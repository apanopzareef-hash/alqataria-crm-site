/* Al Qataria CRM — import screen.
   One place for the three things a new account needs before the team starts:
   team accounts (with a temporary password each), plots, and leads.
   Reads CSV/TSV from a file or a paste. Nothing is written until «استورد» is pressed,
   and the preview shows exactly what will be written. Admin / owner / superadmin only. */

const IL = (a,e)=> (typeof LANG !== 'undefined' && LANG === 'en') ? e : a;

/* ---------------------------------------------------------------- parsing */
function impSplitLine(line, d){
  const out = []; let cur = '', q = false;
  for (let i=0;i<line.length;i++){
    const ch = line[i];
    if(q){
      if(ch === '"'){ if(line[i+1] === '"'){ cur += '"'; i++; } else q = false; }
      else cur += ch;
    } else {
      if(ch === '"') q = true;
      else if(ch === d){ out.push(cur); cur = ''; }
      else cur += ch;
    }
  }
  out.push(cur);
  return out.map(s=>s.trim());
}
function impParse(text){
  const raw = String(text||'').replace(/\r\n?/g,'\n').replace(/^\uFEFF/,'').trim();
  if(!raw) return { error: IL('الملف فاضي','The file is empty') };
  const lines = raw.split('\n').filter(l=>l.trim().length);
  if(lines.length < 2) return { error: IL('محتاج سطر عناوين وسطر بيانات على الأقل','Need a header row and at least one data row') };
  const first = lines[0];
  const d = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
  const headers = impSplitLine(first, d).map(h=>h.replace(/^"|"$/g,'').trim());
  const rows = lines.slice(1).map(l=>impSplitLine(l, d));
  return { headers, rows, delimiter: d === '\t' ? 'TAB' : d };
}

/* header synonyms — Arabic first, then English, then the sheet's own words */
const IMP_SYN = {
  name:   ['الاسم','اسم','اسم العميل','العميل','name','client'],
  phone:  ['الموبايل','موبايل','التليفون','الهاتف','الرقم','phone','mobile','tel'],
  email:  ['الايميل','الإيميل','ايميل','البريد','البريد الالكتروني','email','e-mail','mail'],
  role:   ['الدور','الوظيفة','الصلاحية','role'],
  source: ['المصدر','source'],
  stage:  ['الحالة','المرحلة','stage','status'],
  project:['المشروع','project'],
  assigned:['المندوب','المسؤول','مسؤول','assignee','assigned','owner'],
  follow: ['المتابعة','تاريخ المتابعة','متابعة','follow','follow_up','next'],
  notes:  ['ملاحظات','ملحوظة','notes','note'],
  code:   ['الكود','كود','رقم القطعة','القطعة','code','plot'],
  area:   ['المساحة','مساحة','area','m2'],
  price:  ['السعر','سعر','price','egp']
};
function impCols(headers){
  const map = {};
  headers.forEach((h,i)=>{
    const k = String(h).toLowerCase().trim();
    for(const [field, list] of Object.entries(IMP_SYN)){
      if(map[field] !== undefined) continue;
      if(list.some(w=>k === w.toLowerCase() || k.includes(w.toLowerCase()))) map[field] = i;
    }
  });
  return map;
}

/* value maps */
const IMP_STAGE = {
  'جديد':'new','new':'new','لم يتواصل':'new',
  'كلمناه':'contacted','تم التواصل':'contacted','contacted':'contacted',
  'مؤهل':'qualified','qualified':'qualified',
  'زيارة':'visit','visit':'visit',
  'تفاوض':'negotiation','negotiation':'negotiation',
  'محجوز':'reserved','reserved':'reserved',
  'تم البيع':'won','won':'won','بيع':'won',
  'خسرنا':'lost','lost':'lost','مرفوض':'lost'
};
const IMP_PLOT = {'متاح':'available','available':'available','محجوز':'reserved','reserved':'reserved','مباع':'sold','تم البيع':'sold','sold':'sold'};

/* ---------------------------------------------------------------- state */
const IMP = { plots:null, leads:null, team:null, refs:null, result:null };

async function impRefs(){
  if(IMP.refs) return IMP.refs;
  const [pr, pf, pl] = await Promise.all([
    sb.from('projects').select('id,code,name_ar,name_en'),
    sb.from('profiles').select('id,email,full_name,role'),
    sb.from('plots').select('code')
  ]);
  IMP.refs = {
    projects: pr.data || [],
    people: pf.data || [],
    plotCodes: new Set((pl.data||[]).map(p=>String(p.code).trim().toLowerCase()))
  };
  return IMP.refs;
}

/* ---------------------------------------------------------------- team rows */
function impTeamRows(parsed){
  const c = impCols(parsed.headers);
  if(c.name === undefined && c.email === undefined) return { error: IL('محتاج عمود الاسم والإيميل','Need a name column and an email column') };
  const out = [], seen = new Set();
  parsed.rows.forEach((r,i)=>{
    const name = (r[c.name]||'').trim();
    const email = (r[c.email]||'').trim().toLowerCase();
    const role = (r[c.role]||'sales').trim().toLowerCase();
    if(!name && !email) return;
    let err = '';
    if(!name) err = IL('الاسم ناقص','Name missing');
    else if(!email || email.indexOf('@') < 1) err = IL('الإيميل مش مظبوط','Email looks wrong');
    else if(seen.has(email)) err = IL('مكرر في الملف','Duplicate in file');
    if(!err) seen.add(email);
    out.push({ line:i+2, name, email, role: ['sales','manager','admin','owner'].includes(role) ? role : 'sales', err });
  });
  return { rows: out };
}

/* ---------------------------------------------------------------- plot rows */
function impPlotRows(parsed){
  const c = impCols(parsed.headers);
  if(c.code === undefined) return { error: IL('محتاج عمود الكود','Need a code column') };
  const refs = IMP.refs || { projects:[], plotCodes:new Set() };
  const byProj = {};
  refs.projects.forEach(p=>{ byProj[String(p.code).toLowerCase()] = p.id; byProj[String(p.name_ar).toLowerCase()] = p.id; if(p.name_en) byProj[String(p.name_en).toLowerCase()] = p.id; });
  const out = [], seen = new Set();
  parsed.rows.forEach((r,i)=>{
    const code = (r[c.code]||'').trim();
    if(!code) return;
    const area = parseFloat(String(r[c.area]||'').replace(/[^\d.]/g,''));
    const price = parseFloat(String(r[c.price]||'').replace(/[^\d.]/g,''));
    const stRaw = (r[c.status !== undefined ? c.status : c.stage] || '').trim().toLowerCase();
    const status = IMP_PLOT[stRaw] || 'available';
    const projRaw = (r[c.project]||'').trim().toLowerCase();
    const project_id = byProj[projRaw] ?? null;
    let err = '';
    if(seen.has(code.toLowerCase())) err = IL('مكرر في الملف','Duplicate in file');
    else if(refs.plotCodes.has(code.toLowerCase())) err = IL('القطعة موجودة بالفعل','Already in the system');
    else if(!(area > 0)) err = IL('المساحة ناقصة','Area missing');
    else if(!(price > 0)) err = IL('السعر ناقص','Price missing');
    if(!err) seen.add(code.toLowerCase());
    out.push({ line:i+2, code, area_m2:area||null, price_egp:price||null, status, project_id, notes:(r[c.notes]||'').trim()||null, err });
  });
  return { rows: out };
}

/* ---------------------------------------------------------------- lead rows */
function impLeadRows(parsed){
  const c = impCols(parsed.headers);
  if(c.name === undefined || c.phone === undefined) return { error: IL('محتاج عمود الاسم والموبايل','Need a name column and a phone column') };
  const refs = IMP.refs || { projects:[], people:[] };
  const byProj = {};
  refs.projects.forEach(p=>{ byProj[String(p.code).toLowerCase()] = p.id; byProj[String(p.name_ar).toLowerCase()] = p.id; if(p.name_en) byProj[String(p.name_en).toLowerCase()] = p.id; });
  const byPerson = {};
  refs.people.forEach(p=>{ if(p.email) byPerson[String(p.email).toLowerCase()] = p.id; if(p.full_name) byPerson[String(p.full_name).toLowerCase()] = p.id; });
  const out = [], seen = new Set();
  parsed.rows.forEach((r,i)=>{
    const name = (r[c.name]||'').trim();
    const phone = String(r[c.phone]||'').replace(/\s/g,'');
    if(!name && !phone) return;
    const digits = phone.replace(/[^\d+]/g,'');
    const stage = IMP_STAGE[String(r[c.stage]||'').trim().toLowerCase()] || 'new';
    const projRaw = (r[c.project]||'').trim().toLowerCase();
    const asgRaw = (r[c.assigned]||'').trim().toLowerCase();
    const follow = (r[c.follow]||'').trim();
    let err = '';
    if(!name) err = IL('الاسم ناقص','Name missing');
    else if(digits.length < 8) err = IL('الموبايل ناقص','Phone missing');
    else if(seen.has(digits)) err = IL('مكرر في الملف','Duplicate in file');
    if(!err) seen.add(digits);
    out.push({
      line:i+2, name, phone: digits, source: (r[c.source]||'').trim() || IL('اتصال مباشر','Direct'),
      stage, project_id: byProj[projRaw] ?? null, assigned_to: byPerson[asgRaw] ?? null,
      next_follow_up: /^\d{4}-\d{2}-\d{2}$/.test(follow) ? follow : null,
      notes: (r[c.notes]||'').trim() || null, err
    });
  });
  return { rows: out };
}

/* ---------------------------------------------------------------- screen */
function impTitle(kind){
  if(kind === 'team') return { title: IL('١) الفريق — حسابات بباسورد مؤقت','1) Team — accounts with a temporary password'),
    hint: IL('الاسم والإيميل والدور. كل حساب بيطلع بباسورد مؤقت بيتعرض مرة واحدة، وأول دخول بيطلب تغييره. الإيميل مش لازم يشتغل — المهم إنه فريد.','Name, email and role. Each account gets a temporary password shown once, and the first sign-in asks for a new one. The email does not have to work — it only has to be unique.'),
    cols: 'name,email,role   —   مثال: أحمد,ahmed@alqataria.local,sales' };
  if(kind === 'plots') return { title: IL('٢) القطع','2) Plots'),
    hint: IL('كود القطعة والمساحة والسعر والحالة والمشروع.','Plot code, area, price, status and project.'),
    cols: 'code,area,price,status,project   —   مثال: MTR-118,420,2100000,متاح,مطروح' };
  return { title: IL('٣) الليدز','3) Leads'),
    hint: IL('الاسم والموبايل والمصدر والمرحلة والمشروع والمندوب.','Name, phone, source, stage, project and owner.'),
    cols: 'name,phone,source,stage,project,assigned   —   مثال: سامي,01000000000,فيسبوك,جديد,مطروح,sales1@alqataria.dev' };
}
function impCard(kind, title, hint, cols){
  if(!title){ const t = impTitle(kind); title = t.title; hint = t.hint; cols = t.cols; }
  const raw = (IMP[kind] && IMP[kind].raw) || '';
  const s = IMP[kind] || {};
  const rows = s.rows || [];
  const bad = rows.filter(r=>r.err).length;
  const good = rows.length - bad;
  const preview = rows.slice(0,6);
  const cells = r => {
    if(kind === 'team')   return [r.name, r.email, r.role];
    if(kind === 'plots')  return [r.code, r.area_m2 ?? '—', r.price_egp ? Number(r.price_egp).toLocaleString('en-US') : '—', IL({available:'متاح',reserved:'محجوز',sold:'مباع'}[r.status],r.status)];
    return [r.name, r.phone, r.source, r.stage, r.assigned_to ? '✓' : '—'];
  };
  return `
  <div class="card imp-card" id="imp-${kind}">
    <div class="imp-head">
      <div><h2>${title}</h2><p class="imp-hint">${hint}</p></div>
      ${rows.length ? `<div class="imp-count">${good} ${IL('جاهز','ready')}${bad?` · <b class="imp-bad">${bad} ${IL('فيه مشكلة','with a problem')}</b>`:''}</div>` : ''}
    </div>
    <div class="imp-tools">
      <label class="btn btn-sm btn-ghost imp-file">${IL('اختار ملف CSV','Choose a CSV file')}
        <input type="file" accept=".csv,.tsv,.txt,text/csv" onchange="CRM.impFile(event,'${kind}')" hidden>
      </label>
      <button class="btn btn-sm btn-ghost" onclick="CRM.impSample('${kind}')">${IL('الأعمدة المطلوبة','Required columns')}</button>
    </div>
    <textarea class="input imp-paste" id="imp-paste-${kind}" rows="3" placeholder="${cols}" oninput="CRM.impPaste('${kind}', this.value)">${esc(raw)}</textarea>
    ${rows.length ? `
      <div class="tbl-wrap"><table class="tbl imp-tbl">
        <thead><tr>${(kind==='team'?[IL('الاسم','Name'),IL('الإيميل','Email'),IL('الدور','Role')]:kind==='plots'?[IL('الكود','Code'),IL('المساحة','Area'),IL('السعر','Price'),IL('الحالة','Status')]:[IL('الاسم','Name'),IL('الموبايل','Phone'),IL('المصدر','Source'),IL('المرحلة','Stage'),IL('المندوب','Owner')]).map(h=>`<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${preview.map(r=>{
          const labels = kind==='team' ? [IL('الاسم','Name'),IL('الإيميل','Email'),IL('الدور','Role')]
                       : kind==='plots' ? [IL('الكود','Code'),IL('المساحة','Area'),IL('السعر','Price'),IL('الحالة','Status')]
                       : [IL('الاسم','Name'),IL('الموبايل','Phone'),IL('المصدر','Source'),IL('المرحلة','Stage'),IL('المندوب','Owner')];
          return `<tr class="${r.err?'imp-row-bad':''}">${cells(r).map((v,i)=>`<td data-th="${labels[i]||''}">${esc(String(v))}</td>`).join('')}<td class="imp-note" data-th="${IL('مشكلة','Problem')}">${r.err?esc(r.err):''}</td></tr>`;
        }).join('')}</tbody>
      </table></div>
      ${rows.length>6?`<div class="imp-more">${IL('و','and')} ${rows.length-6} ${IL('صف كمان','more rows')}</div>`:''}
      <button class="btn imp-go" ${good?'':'disabled'} onclick="CRM.impCommit('${kind}')">${kind==='team'?IL('اعمل الحسابات','Create the accounts'):IL('استورد','Import')} ${good?`(${good})`:''}</button>
    ` : ''}
    <div id="imp-out-${kind}"></div>
  </div>`;
}

function viewImport(){
  const r = state.me?.role;
  if(!['admin','owner','superadmin'].includes(r)){
    app().innerHTML = shell(`<div class="page"><div class="card empty"><b>${IL('مش مسموح','Not allowed')}</b>${IL('شاشة الاستيراد للإدارة بس.','The import screen is for admins only.')}</div></div>`, 'home');
    return;
  }
  const html = `
  <div class="page">
    <div class="page-head">
      <div><div class="eyebrow">${IL('من ملفه لسيستمه','From his file to the system')}</div><h1>${IL('استيراد البيانات','Import data')}</h1></div>
    </div>
    <div class="imp-intro card">
      <b>${IL('تلات خطوات، ومفيش حاجة بتتكتب غير لما تدوس استورد.','Three steps, and nothing is written until you press import.')}</b>
      <span>${IL('الملف CSV أو انسخ الصفوف من الشيت والصقها هنا. المعاينة بتوريك كل صف قبل الحفظ، والمكرر بيتشال لوحده.','A CSV file, or copy the rows from the sheet and paste them here. The preview shows every row before saving, and duplicates are skipped.')}</span>
    </div>
    ${impCard('team')}
    ${impCard('plots')}
    ${impCard('leads')}
  </div>`;
  app().innerHTML = shell(html, 'import');
  translateDom(app());
}

/* ---------------------------------------------------------------- wiring */
Object.assign(window.CRM, {
  impSample(kind){
    const cols = kind==='team' ? 'name,email,role' : kind==='plots' ? 'code,area,price,status,project' : 'name,phone,source,stage,project,assigned';
    toast(cols);
  },
  impFile(ev, kind){
    const f = ev.target.files && ev.target.files[0];
    if(!f) return;
    const rd = new FileReader();
    rd.onload = () => CRM.impPaste(kind, String(rd.result||''));
    rd.readAsText(f, 'utf-8');
  },
  async impPaste(kind, text){
    const p = impParse(text);
    const box = document.getElementById('imp-out-'+kind);
    if(box) box.innerHTML = '';
    if(p.error){ IMP[kind] = null; toast(p.error, true); return impRefresh(kind); }
    await impRefs();
    const res = kind==='team' ? impTeamRows(p) : kind==='plots' ? impPlotRows(p) : impLeadRows(p);
    if(res.error){ IMP[kind] = null; toast(res.error, true); return impRefresh(kind); }
    IMP[kind] = { rows: res.rows, headers: p.headers, raw: text };
    impRefresh(kind);
  },
  async impCommit(kind){
    const s = IMP[kind]; if(!s) return;
    const good = s.rows.filter(r=>!r.err);
    if(!good.length) return;
    const btn = document.querySelector(`#imp-${kind} .imp-go`);
    if(btn){ btn.disabled = true; btn.textContent = IL('بيستورد…','Importing…'); }
    try{
      if(kind === 'team'){
        const done = [];
        for(const row of good){
          const { data, error } = await sb.functions.invoke('admin-users', { body: { action:'create_temp', email: row.email, full_name: row.name, role: row.role } });
          if(error || !data || data.error) done.push({ email: row.email, name: row.name, error: (data && data.error) || (error && error.message) || 'فشل' });
          else done.push({ email: data.email, name: row.name, password: data.password });
        }
        impTeamResult(done);
        IMP.team = null;
        render();
        return;
      }
      const table = kind === 'plots' ? 'plots' : 'leads';
      const payload = good.map(r=>{
        const o = {};
        if(kind === 'plots'){ Object.assign(o, { code:r.code, area_m2:r.area_m2, price_egp:r.price_egp, status:r.status, project_id:r.project_id, notes:r.notes }); }
        else { Object.assign(o, { name:r.name, phone:r.phone, source:r.source, stage:r.stage, project_id:r.project_id, assigned_to:r.assigned_to, next_follow_up:r.next_follow_up, notes:r.notes, created_by: state.me.id }); }
        return o;
      });
      let inserted = 0, failed = null;
      for(let i=0;i<payload.length;i+=200){
        const chunk = payload.slice(i, i+200);
        const { error, count } = await sb.from(table).insert(chunk, { count:'exact' });
        if(error){ failed = error.message; break; }
        inserted += chunk.length;
      }
      const box = document.getElementById('imp-out-'+kind);
      if(box) box.innerHTML = failed
        ? `<div class="imp-result bad"><b>${IL('وقف عند','Stopped at')} ${inserted}</b><span>${esc(failed)}</span></div>`
        : `<div class="imp-result ok"><b>${IL('اتضاف','Added')} ${inserted} ${IL('صف','rows')}</b><span>${IL('البيانات ظهرت في التطبيق على طول.','The data is in the app already.')}</span></div>`;
      /* the leads screen refreshes itself on realtime, which wipes the note — say it out loud too */
      toast(failed ? IL('وقف الاستيراد: ','Import stopped: ')+failed
                   : IL('اتضاف ','Added ')+inserted+IL(' صف',' rows'), !!failed);
      if(inserted){
        dcClear && dcClear();
        IMP[kind] = null;
        IMP.refs = null;
      }
    }catch(e){
      const box = document.getElementById('imp-out-'+kind);
      if(box) box.innerHTML = `<div class="imp-result bad"><b>${IL('حصل خطأ','Error')}</b><span>${esc(e.message||'')}</span></div>`;
    }
  }
});

function impRefresh(kind){
  const host = document.getElementById('imp-'+kind);
  if(!host) return;
  const fresh = document.createElement('div');
  fresh.innerHTML = impCard(kind);
  host.replaceWith(fresh.firstElementChild);
}

function impTeamResult(done){
  const ok = done.filter(d=>d.password), bad = done.filter(d=>!d.password);
  const rows = ok.map(d=>`<tr><td>${esc(d.name)}</td><td dir="ltr">${esc(d.email)}</td><td dir="ltr" class="imp-pw">${esc(d.password)}</td></tr>`).join('');
  const csv = ['name,email,temp_password'].concat(ok.map(d=>[d.name,d.email,d.password].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(','))).join('\n');
  const box = document.createElement('div');
  box.className = 'modal-back';
  box.innerHTML = `
    <div class="modal">
      <div class="modal-head"><h3>${IL('الحسابات اتعملت — الباسوردات بتتعرض مرة واحدة','Accounts created — passwords shown once')}</h3>
        <button class="x" onclick="CRM.closeModal()">×</button></div>
      <div class="modal-body">
        <p class="lead">${IL('انسخ الجدول ده دلوقتي. لو قفلت النافذة، الباسوردات مش هتظهر تاني — تعمل لكل واحد باسورد جديد من شاشة الفريق.','Copy this table now. Once you close this, the passwords cannot be shown again — reset them from the Team screen instead.')}</p>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>${IL('الاسم','Name')}</th><th>${IL('الإيميل','Email')}</th><th>${IL('الباسورد المؤقت','Temp password')}</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${bad.length?`<div class="imp-result bad" style="margin-top:10px"><b>${bad.length} ${IL('فشلوا','failed')}</b><span>${bad.map(b=>esc(b.email+': '+b.error)).join('<br>')}</span></div>`:''}
      </div>
      <div class="modal-foot">
        <button class="btn" onclick="CRM.impDownload(${JSON.stringify(csv).replace(/"/g,'&quot;')})">${IL('نزّل CSV','Download CSV')}</button>
        <button class="btn btn-ghost" onclick="CRM.closeModal()">${IL('تم','Done')}</button>
      </div>
    </div>`;
  document.body.appendChild(box);
}

Object.assign(window.CRM, {
  impDownload(csv){
    const blob = new Blob(['\ufeff'+csv], { type:'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'alqataria-accounts.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }
});
