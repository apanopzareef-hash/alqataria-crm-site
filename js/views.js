/* Al Qataria CRM — views: dashboard, leads, lead detail */

const LEAD_SELECT = 'id,name,phone,source,stage,next_follow_up,notes,assigned_to,plot_id,created_at,updated_at,profiles!leads_assigned_to_fkey(full_name),plots!leads_plot_id_fkey(code)';
const isStaff = () => ['manager','admin','owner'].includes(state.me?.role);
const isOwner = () => state.me?.role === 'owner';

async function fetchLeads(){
  return await q(sb.from('leads').select(LEAD_SELECT).order('updated_at', { ascending:false }), 'leads');
}
async function fetchProfiles(){
  return await q(sb.from('profiles').select('id,full_name,role,email,phone,active').order('role').order('full_name'), 'profiles');
}

/* ---------------- HOME ---------------- */
async function viewHome(){
  app().innerHTML = shell('<div class="page"><div class="spinner">بتحميل…</div></div>', 'home');
  const leads = await fetchLeads();
  const t = todayISO();
  const open = leads.filter(l=>!['won','lost'].includes(l.stage));
  const todayFollow = leads.filter(l=>l.next_follow_up === t);
  const late = leads.filter(l=>l.next_follow_up && l.next_follow_up < t && !['won','lost'].includes(l.stage));
  const won = leads.filter(l=>l.stage==='won');

  let moneyCard = '';
  if(isOwner()){
    const deals = await q(sb.from('deals').select('id,agreed_price_egp,commission_egp'), 'deals');
    const total = deals.reduce((s,d)=>s+Number(d.agreed_price_egp),0);
    const comm = deals.reduce((s,d)=>s+Number(d.commission_egp),0);
    moneyCard = `
      <div class="section">
        <h2>التعاقدات <span>(للمالك فقط)</span></h2>
        <div class="kpis">
          <div class="kpi brand"><div class="k-label">إجمالي قيمة التعاقدات</div><div class="k-value" style="font-size:20px">${money(total)}</div><div class="k-foot">${deals.length} تعاقد</div></div>
          <div class="kpi gold"><div class="k-label">إجمالي العمولات</div><div class="k-value" style="font-size:20px">${money(comm)}</div><div class="k-foot">0.7% لكل تعاقد</div></div>
        </div>
      </div>`;
  }

  const stageBars = STAGES.map(s=>{
    const c = leads.filter(l=>l.stage===s.k).length;
    const pct = leads.length ? Math.round(c/leads.length*100) : 0;
    return `<div class="bar-row"><div>${s.ar}</div><div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${s.c}"></div></div><div class="bar-num">${c}</div></div>`;
  }).join('');

  const followList = (todayFollow.length ? todayFollow : []).concat(late).slice(0,6);
  const followHtml = followList.length ? followList.map(l=>`
    <a class="lead-card" href="#/lead/${l.id}">
      <div class="lead-top">
        <div style="min-width:0">
          <div class="lead-name">${esc(l.name)}</div>
          <div class="lead-meta">
            <span class="follow ${followClass(l.next_follow_up)}">${followLabel(l.next_follow_up)}</span>
            <span>${esc(l.profiles?.full_name || 'غير مسند')}</span>
          </div>
        </div>
        <div class="lead-actions">${badge(l.stage)}</div>
      </div>
    </a>`).join('') : `<div class="empty"><b>مفيش متابعات مستحقة</b>كل حاجة متظبطة النهاردة</div>`;

  let teamHtml = '';
  if(isStaff()){
    const profiles = await fetchProfiles();
    const reps = profiles.filter(p=>p.role==='sales' && p.active);
    const rows = reps.map(p=>{
      const mine = leads.filter(l=>l.assigned_to===p.id);
      const mWon = mine.filter(l=>l.stage==='won').length;
      const mToday = mine.filter(l=>l.next_follow_up===t).length;
      return `<tr><td><b>${esc(p.full_name)}</b></td><td class="num">${mine.length}</td><td class="num">${mine.filter(l=>!['won','lost'].includes(l.stage)).length}</td><td class="num">${mToday}</td><td class="num">${mWon}</td></tr>`;
    }).join('');
    teamHtml = `
      <div class="section">
        <h2>أداء الفريق <span>(كل المندوبين)</span></h2>
        <div class="card"><div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>المندوب</th><th>إجمالي الليدز</th><th>شغال عليها</th><th>متابعة اليوم</th><th>تم البيع</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div></div>
      </div>`;
  }

  const who = isStaff() ? 'كل الفريق' : 'شغلك إنت بس';
  const html = `
  <div class="page">
    <div class="page-head">
      <div>
        <h1>أهلاً ${esc(state.me.full_name.split(' ')[0])}</h1>
        <p>${who} · ${num(leads.length)} ليد</p>
      </div>
      <button class="btn btn-sm" onclick="CRM.openLeadModal()">+ ليد جديد</button>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="k-label">إجمالي الليدز</div><div class="k-value">${num(leads.length)}</div><div class="k-foot">${num(open.length)} لسه شغالين</div></div>
      <div class="kpi"><div class="k-label">جديد</div><div class="k-value">${num(leads.filter(l=>l.stage==='new').length)}</div><div class="k-foot">محتاج تواصل أول</div></div>
      <div class="kpi"><div class="k-label">متابعة اليوم</div><div class="k-value">${num(todayFollow.length)}</div><div class="k-foot">${num(late.length)} متأخرة</div></div>
      <div class="kpi"><div class="k-label">تم البيع</div><div class="k-value">${num(won.length)}</div><div class="k-foot">${leads.length? Math.round(won.length/leads.length*100):0}% تحويل</div></div>
    </div>

    ${moneyCard}

    <div class="section">
      <h2>المتابعات المستحقة</h2>
      <div class="card">${followHtml}</div>
    </div>

    <div class="section">
      <h2>خط البيع <span>(Pipeline)</span></h2>
      <div class="card card-pad"><div class="bars">${stageBars}</div></div>
    </div>

    ${teamHtml}
  </div>`;
  app().innerHTML = shell(html, 'home');
}

/* ---------------- LEADS LIST ---------------- */
async function viewLeads(){
  app().innerHTML = shell('<div class="page"><div class="spinner">بتحميل الليدز…</div></div>', 'leads');
  const leads = await fetchLeads();
  state._leads = leads;
  const chips = [{k:'all', ar:'الكل'}].concat(STAGES.map(s=>({k:s.k, ar:s.ar})));
  const chipHtml = chips.map(c=>`<button class="fchip ${state.filter===c.k?'active':''}" onclick="CRM.setFilter('${c.k}')">${c.ar}${c.k!=='all' ? ' ('+leads.filter(l=>l.stage===c.k).length+')' : ''}</button>`).join('');
  const html = `
  <div class="page">
    <div class="page-head">
      <div><h1>الليدز</h1><p>${num(leads.length)} ليد ${isStaff()?'— كل الفريق':'— الخاصين بيك'}</p></div>
      <button class="btn btn-sm" onclick="CRM.openLeadModal()">+ ليد جديد</button>
    </div>
    <div class="toolbar">
      <div class="search">
        <span class="mag" style="width:16px;height:16px">${IC.search}</span>
        <input class="input" id="lead-search" placeholder="ابحث بالاسم أو الرقم" value="${esc(state.q)}" oninput="CRM.search(this.value)">
      </div>
    </div>
    <div class="filters">${chipHtml}</div>
    <div class="card" id="leads-list">${leadsListHtml(leads)}</div>
  </div>`;
  app().innerHTML = shell(html, 'leads');
  bindLeadCards();
}
function leadsListHtml(leads){
  const t = todayISO();
  let list = leads;
  if(state.filter !== 'all') list = list.filter(l=>l.stage===state.filter);
  if(state.q){
    const s = state.q.trim().toLowerCase();
    list = list.filter(l=> (l.name||'').toLowerCase().includes(s) || (l.phone||'').includes(s));
  }
  if(!list.length) return `<div class="empty"><b>مفيش نتايج</b>جرّب فلتر تاني أو ابحث برقم مختلف</div>`;
  return list.map(l=>`
    <a class="lead-card" href="#/lead/${l.id}" data-lead="${l.id}">
      <div class="lead-top">
        <div class="avatar" style="background:#EEF4F2;color:#12604F">${esc(initials(l.name))}</div>
        <div style="min-width:0;flex:1">
          <div class="lead-name">${esc(l.name)}</div>
          <div class="lead-meta">
            <span dir="ltr">${esc(l.phone)}</span>
            <span>· ${esc(l.source||'—')}</span>
            ${isStaff()? `<span>· ${esc(l.profiles?.full_name||'غير مسند')}</span>`:''}
            ${l.plots?.code? `<span>· ${esc(l.plots.code)}</span>`:''}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
          ${badge(l.stage)}
          <span class="follow ${followClass(l.next_follow_up)}">${followLabel(l.next_follow_up)}</span>
        </div>
      </div>
    </a>`).join('');
}
function bindLeadCards(){ /* links are anchors; nothing needed */ }

/* ---------------- LEAD DETAIL ---------------- */
async function viewLead(id){
  app().innerHTML = shell('<div class="page"><div class="spinner">بتحميل الليد…</div></div>', 'leads');
  const lead = await q(sb.from('leads').select(LEAD_SELECT).eq('id', id).single(), 'lead');
  const acts = await q(sb.from('activities').select('id,kind,body,created_at,profiles!activities_author_id_fkey(full_name)').eq('lead_id', id).order('created_at',{ascending:false}), 'activities');
  const profiles = isStaff() ? await fetchProfiles() : [];
  const plots = await q(sb.from('plots').select('id,code,status'), 'plots');
  const idx = STAGES.findIndex(s=>s.k===lead.stage);
  const files = await q(sb.from('lead_files').select('id,name,path,size_bytes,mime_type,created_at,profiles!lead_files_uploaded_by_fkey(full_name)').eq('lead_id', id).order('created_at',{ascending:false}), 'lead_files');
  const fmtSize = (b)=> !b ? '—' : (b < 1024*1024 ? Math.round(b/1024)+' ك.ب' : (b/1024/1024).toFixed(1)+' م.ب');
  const filesHtml = files.length ? files.map(f=>`
    <div class="row" style="padding:10px 0">
      <div class="act-ic">📎</div>
      <div class="grow">
        <div class="t" style="font-size:13.5px">${esc(f.name)}</div>
        <div class="s">${fmtSize(f.size_bytes)} · ${fmtDate(f.created_at)} · ${esc(f.profiles?.full_name||'')}</div>
      </div>
      <button class="icon-btn" title="تحميل" onclick="CRM.downloadFile('${esc(f.path)}')">↓</button>
      <button class="icon-btn" title="حذف" onclick="CRM.deleteFile(${f.id}, '${esc(f.path)}')">×</button>
    </div>`).join('') : `<div class="empty" style="padding:18px"><b>مفيش مرفقات</b>ارفع عقد أو صورة بطاقة أو أي ورقة على الليد</div>`;

  const stepper = STAGES.map((s,i)=>{
    const cls = i < idx ? 'done' : (i===idx ? 'current' : '');
    return `<button class="step ${cls}" onclick="CRM.setStage(${lead.id},'${s.k}')">${s.ar}</button>`;
  }).join('');

  const actIcon = { call:'📞', whatsapp:'💬', meeting:'🤝', note:'📝', stage_change:'🔀', assignment:'👤' };
  const actsHtml = acts.length ? acts.map(a=>`
    <div class="act">
      <div class="act-ic">${actIcon[a.kind]||'•'}</div>
      <div>
        <div class="act-body">${esc(a.body)}</div>
        <div class="act-meta">${esc(a.profiles?.full_name||'—')} · ${fmtDateTime(a.created_at)}</div>
      </div>
    </div>`).join('') : `<div class="empty"><b>مفيش نشاط مسجّل</b>أول ما تكلم العميل سجّل مكالمة أو ملاحظة</div>`;

  const assignSelect = isStaff() ? `
    <div class="field" style="margin-top:12px">
      <label>مسند إلى</label>
      <select class="input" onchange="CRM.assign(${lead.id}, this.value)">
        <option value="">— غير مسند —</option>
        ${profiles.filter(p=>p.role==='sales'||p.id===lead.assigned_to).map(p=>`<option value="${p.id}" ${p.id===lead.assigned_to?'selected':''}>${esc(p.full_name)}</option>`).join('')}
      </select>
    </div>` : '';

  const html = `
  <div class="page">
    <div style="margin-bottom:10px">
      <button class="icon-btn" onclick="location.hash='#/leads'" title="رجوع">${IC.back}</button>
    </div>

    <div class="card detail-head">
      <div style="display:flex;align-items:flex-start;gap:12px">
        <div class="avatar" style="width:46px;height:46px;font-size:15px;background:#EEF4F2;color:#12604F">${esc(initials(lead.name))}</div>
        <div style="flex:1;min-width:0">
          <h2 class="detail-name">${esc(lead.name)}</h2>
          <div class="detail-sub" dir="ltr" style="text-align:right">${esc(lead.phone)}</div>
          <div style="margin-top:8px">${badge(lead.stage)}</div>
        </div>
      </div>
      <div class="quick">
        <a class="btn btn-sm btn-ghost" href="tel:${esc(lead.phone)}"><span style="width:15px;height:15px;display:inline-block">${IC.phone}</span> اتصال</a>
        <a class="btn btn-sm btn-ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(String(lead.phone).replace(/[^0-9]/g,''))}"><span style="width:15px;height:15px;display:inline-block">${IC.wa}</span> واتساب</a>
        <button class="btn btn-sm btn-ghost" onclick="CRM.focusNote()">+ ملاحظة</button>
      </div>
    </div>

    <div class="section">
      <h2>مرحلة البيع</h2>
      <div class="stepper">${stepper}</div>
    </div>

    <div class="section">
      <h2>البيانات</h2>
      <div class="card card-pad">
        <div class="info-grid">
          <div class="info"><div class="l">المصدر</div><div class="v">${esc(lead.source||'—')}</div></div>
          <div class="info"><div class="l">القطعة</div><div class="v">${esc(lead.plots?.code||'—')}</div></div>
          <div class="info"><div class="l">المندوب</div><div class="v">${esc(lead.profiles?.full_name||'غير مسند')}</div></div>
          <div class="info"><div class="l">تاريخ الإضافة</div><div class="v">${fmtDate(lead.created_at)}</div></div>
        </div>
        <div class="field" style="margin-top:12px">
          <label>ميعاد المتابعة</label>
          <input class="input" type="date" value="${lead.next_follow_up||''}" onchange="CRM.setFollowUp(${lead.id}, this.value)">
        </div>
        ${assignSelect}
        <div class="field">
          <label>ملاحظات</label>
          <textarea class="input" id="lead-notes" placeholder="تفاصيل عن العميل، احتياجه، اعتراضاته…">${esc(lead.notes||'')}</textarea>
          <button class="btn btn-sm" style="margin-top:8px" onclick="CRM.saveNotes(${lead.id})">حفظ الملاحظات</button>
        </div>
      </div>
    </div>

    <div class="section">
      <h2>المرفقات <span>(حد أقصى ١٠ ميجا للملف)</span></h2>
      <div class="card card-pad">
        <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
          <input type="file" id="file-input" style="display:none" onchange="CRM.uploadFile(${lead.id})">
          <button class="btn btn-sm" onclick="document.getElementById('file-input').click()">+ ارفع ملف</button>
          <span class="plot-meta">صور أو PDF أو Word/Excel — الملفات خاصة</span>
        </div>
        <div>${filesHtml}</div>
      </div>
    </div>

    <div class="section">
      <h2>النشاط</h2>
      <div class="card card-pad">
        <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
          <button class="btn btn-sm btn-ghost" onclick="CRM.logAct(${lead.id},'call')">📞 مكالمة</button>
          <button class="btn btn-sm btn-ghost" onclick="CRM.logAct(${lead.id},'whatsapp')">💬 واتساب</button>
          <button class="btn btn-sm btn-ghost" onclick="CRM.logAct(${lead.id},'meeting')">🤝 مقابلة</button>
        </div>
        <div class="timeline">${actsHtml}</div>
        <div class="field" style="margin-top:12px">
          <label>إضافة ملاحظة سريعة</label>
          <textarea class="input" id="quick-note" placeholder="اكتب اللي حصل…"></textarea>
          <button class="btn btn-sm" style="margin-top:8px" onclick="CRM.addNote(${lead.id})">إضافة</button>
        </div>
      </div>
    </div>
  </div>`;
  app().innerHTML = shell(html, 'leads');
}

/* ---------------- actions ---------------- */
async function patchLead(id, payload){
  await q(sb.from('leads').update(payload).eq('id', id).select('id'), 'patch lead');
}
Object.assign(window.CRM, {
  setFilter(k){ state.filter = k; render(); },
  async uploadFile(leadId){
    const inp = document.getElementById('file-input');
    const f = inp && inp.files && inp.files[0];
    if(!f) return;
    if(f.size > 10*1024*1024){ toast('الحد الأقصى ١٠ ميجا', true); inp.value=''; return; }
    const safe = f.name.replace(/[^\w.\-]+/g,'_').slice(-60);
    const path = leadId + '/' + Date.now() + '-' + safe;
    toast('بيرفع…');
    const up = await sb.storage.from('lead-files').upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false });
    if(up.error){ toast('فشل الرفع: ' + up.error.message, true); inp.value=''; return; }
    const row = await sb.from('lead_files').insert({ lead_id: leadId, name: f.name, path, size_bytes: f.size, mime_type: f.type || null, uploaded_by: state.me.id });
    if(row.error){ await sb.storage.from('lead-files').remove([path]); toast('فشل الحفظ: ' + row.error.message, true); inp.value=''; return; }
    toast('تم رفع الملف');
    render();
  },
  async downloadFile(path){
    const { data, error } = await sb.storage.from('lead-files').createSignedUrl(path, 120);
    if(error || !data) return toast('مقدرتش أفتح الملف', true);
    window.open(data.signedUrl, '_blank');
  },
  async deleteFile(id, path){
    if(!confirm('تحذف الملف؟')) return;
    const r1 = await sb.storage.from('lead-files').remove([path]);
    if(r1.error) return toast('فشل الحذف: ' + r1.error.message, true);
    const r2 = await sb.from('lead_files').delete().eq('id', id);
    if(r2.error) return toast('فشل الحذف: ' + r2.error.message, true);
    toast('تم حذف الملف');
    render();
  },
  search(v){ state.q = v; const box = $('#leads-list'); if(box) box.innerHTML = leadsListHtml(state._leads || []); },
  async setStage(id, stage){ await patchLead(id, { stage }); toast('تم تحديث المرحلة'); render(); },
  async setFollowUp(id, date){ await patchLead(id, { next_follow_up: date || null }); toast('تم تحديث المتابعة'); },
  async assign(id, userId){ await patchLead(id, { assigned_to: userId || null }); toast('تم إسناد الليد'); render(); },
  async saveNotes(id){ const v = $('#lead-notes').value; await patchLead(id, { notes: v }); toast('تم حفظ الملاحظات'); },
  focusNote(){ const el = $('#quick-note'); if(el) el.focus(); },
  async logAct(id, kind){
    const label = { call:'مكالمة', whatsapp:'رسالة واتساب', meeting:'مقابلة' }[kind];
    await q(sb.from('activities').insert({ lead_id:id, author_id:state.me.id, kind, body: label + ' — ' + state.me.full_name }), 'log act');
    toast('تم تسجيل ' + label); render();
  },
  async addNote(id){
    const el = $('#quick-note'); const body = (el?.value||'').trim();
    if(!body){ toast('اكتب الملاحظة الأول', true); return; }
    await q(sb.from('activities').insert({ lead_id:id, author_id:state.me.id, kind:'note', body }), 'add note');
    el.value=''; toast('تمت الإضافة'); render();
  }
});
