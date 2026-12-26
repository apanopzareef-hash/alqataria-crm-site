/* Al Qataria CRM — views: plots, team, money + new lead modal */

/* ---------------- PROJECTS ---------------- */
function fetchProjects(){ return dcLoad('projects', ()=>q(sb.from('projects').select('id,code,name_ar,name_en,city,city_en,area_label,area_label_en,description,description_en,status,sort_order').order('sort_order'), 'projects')); }
function fetchPlots(){ return dcLoad('plots', ()=>q(sb.from('plots').select('id,code,area_m2,price_egp,status,project_id,notes'), 'plots')); }
function fetchDeals(){ return dcLoad('deals', ()=>q(sb.from('deals').select('id,agreed_price_egp,commission_pct,commission_egp,payment_plan,created_at,leads(name),plots!deals_plot_id_fkey(code)').order('created_at',{ascending:false}), 'deals')); }
function projName(p){ return LANG === 'ar' ? p.name_ar : (p.name_en || p.name_ar); }
function projDesc(p){ return LANG === 'ar' ? (p.description||'') : (p.description_en || p.description || ''); }
function projCity(p){ return LANG === 'ar' ? (p.city||'') : (p.city_en || p.city || ''); }
function projArea(p){ return LANG === 'ar' ? (p.area_label||'') : (p.area_label_en || p.area_label || ''); }
function skel(n){
  return `<div class="skel-wrap">${Array.from({length:n}).map(()=>`<div class="skel-card"><div class="skel skel-title"></div><div class="skel skel-line"></div><div class="skel skel-line short"></div></div>`).join('')}</div>`;
}

async function viewProjects(){
  if(!dcPeek('projects') || !dcPeek('plots') || !dcPeek('leads')) app().innerHTML = shell('<div class="page"><div class="page-head"><div><div class="eyebrow">&nbsp;</div><h1>المشاريع</h1></div></div>'+skel(3)+'</div>', 'projects');
  const [projects, plots, leads] = await Promise.all([fetchProjects(), fetchPlots(), fetchLeads()]);
  const cards = projects.map(p=>{
    const units = plots.filter(u=>String(u.project_id)===String(p.id));
    const avail = units.filter(u=>u.status==='available').length;
    const res   = units.filter(u=>u.status==='reserved').length;
    const sold  = units.filter(u=>u.status==='sold').length;
    const pl    = leads.filter(l=>String(l.project_id)===String(p.id));
    const value = units.reduce((s2,u)=>s2+Number(u.price_egp),0);
    return `
    <a class="card proj" href="#/project/${p.id}">
      <div class="proj-top">
        <div>
          <div class="proj-name">${esc(projName(p))}</div>
          <div class="proj-sub">${esc(projCity(p))}${projArea(p) ? ' · ' + esc(projArea(p)) : ''}</div>
        </div>
        <span class="proj-code">${esc(p.code)}</span>
      </div>
      <div class="proj-stats">
        <button type="button" onclick="CRM.kpi('units_all')"><b>${num(units.length)}</b><span>وحدة</span></button>
        <button type="button" onclick="CRM.kpi('units_available')"><b>${num(avail)}</b><span>متاحة</span></button>
        <button type="button" onclick="CRM.kpi('units_reserved')"><b>${num(res)}</b><span>محجوزة</span></button>
        <button type="button" onclick="CRM.kpi('units_sold')"><b>${num(sold)}</b><span>مبيعة</span></button>
        <button type="button" onclick="CRM.kpi('leads_all')"><b>${num(pl.length)}</b><span>ليد</span></button>
      </div>
      <div class="proj-foot">
        <span class="proj-value num">${money(value)}</span>
        <span class="proj-cta">افتح المشروع</span>
      </div>
    </a>`;
  }).join('') || `<div class="card empty"><b>مفيش مشاريع لسه</b>الأدمن يضيف أول مشروع</div>`;

  const html = `
  <div class="page">
    <div class="page-head">
      <div>
        <div class="eyebrow">${num(projects.length)} مشروع · ${num(plots.length)} وحدة</div>
        <h1>المشاريع</h1>
        <p>كل مشروع ليه وحداته وليداته لوحده</p>
      </div>
    </div>
    <div class="projs">${cards}</div>
  </div>`;
  app().innerHTML = shell(html, 'projects');
}

async function viewProject(id){
  if(!dcPeek('plots') || !dcPeek('leads')) app().innerHTML = shell('<div class="page">'+skel(2)+'</div>', 'projects');
  const proj = await q(sb.from('projects').select('*').eq('id', id).single(), 'project');
  const [plots, leads] = await Promise.all([
    q(sb.from('plots').select('id,code,area_m2,price_egp,status,notes,project_id').eq('project_id', id).order('code'), 'plots'),
    fetchLeads()
  ]);
  const mine = leads.filter(l=>String(l.project_id)===String(id));
  const counts = { available:0, reserved:0, sold:0 };
  plots.forEach(p=>{ counts[p.status] = (counts[p.status]||0) + 1; });
  const staff = isStaff();
  const byPlot = {};
  mine.forEach(l=>{ if(l.plot_id) byPlot[l.plot_id] = l; });

  const unitCards = plots.map(p=>{
    const st = PLOT_STATUS[p.status] || PLOT_STATUS.available;
    const lead = byPlot[p.id];
    return `
    <div class="card plot">
      <div class="plot-top">
        <div class="plot-code">${esc(p.code)}</div>
        <span class="badge" style="--c:${st.c}"><i class="dot"></i>${st.ar}</span>
      </div>
      <div class="plot-price num">${money(p.price_egp)}</div>
      <div class="plot-meta"><span dir="ltr">${num(p.area_m2)} م²</span> · سعر المتر ${num(Number(p.price_egp)/Number(p.area_m2))} ج.م</div>
      ${lead ? `<div class="plot-meta" style="margin-top:6px">العميل: <a href="#/lead/${lead.id}" style="color:var(--brand);font-weight:600">${esc(lead.name)}</a></div>` : ''}
      ${p.notes ? `<div class="plot-meta" style="margin-top:6px">${esc(p.notes)}</div>` : ''}
      ${staff ? `
        <select onchange="CRM.setPlotStatus(${p.id}, this.value)">
          <option value="available" ${p.status==='available'?'selected':''}>متاحة</option>
          <option value="reserved" ${p.status==='reserved'?'selected':''}>محجوزة</option>
          <option value="sold" ${p.status==='sold'?'selected':''}>مبيعة</option>
        </select>` : ''}
    </div>`;
  }).join('') || `<div class="card empty"><b>مفيش وحدات في المشروع ده</b>الأدمن يضيف الوحدات</div>`;

  const leadRows = mine.slice(0,12).map(l=>`
    <tr onclick="location.hash='#/lead/${l.id}'" style="cursor:pointer">
      <td data-th="الاسم"><b>${esc(l.name)}</b></td>
      <td data-th="المرحلة">${badge(l.stage)}</td>
      <td data-th="المندوب">${esc(l.profiles?.full_name || '—')}</td>
      <td class="num" data-th="متابعة">${l.next_follow_up ? fmtDate(l.next_follow_up) : '—'}</td>
    </tr>`).join('') || `<tr><td colspan="4" class="empty">مفيش ليدز على المشروع ده</td></tr>`;

  const html = `
  <div class="page">
    <div class="page-head">
      <div>
        <a class="crumb" href="#/projects">المشاريع</a>
        <h1>${esc(projName(proj))}</h1>
        <p>${esc(projCity(proj))}${projArea(proj) ? ' · ' + esc(projArea(proj)) : ''}${projDesc(proj) ? ' · ' + esc(projDesc(proj)) : ''}</p>
      </div>
      <div class="head-actions"><a class="btn btn-sm btn-ghost" href="#/leads">كل الليدز</a></div>
    </div>

    <div class="kpis k5">
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('units_all')"><div class="k-top"><span class="k-ic">${IC.plots}</span><span class="k-label">الوحدات</span></div><div class="k-value">${num(plots.length)}</div><div class="k-foot">إجمالي المشروع</div></button>
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('units_available')"><div class="k-top"><span class="k-ic">${IC.check}</span><span class="k-label">متاحة</span></div><div class="k-value">${num(counts.available)}</div><div class="k-foot">جاهزة للبيع</div></button>
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('units_reserved')"><div class="k-top"><span class="k-ic">${IC.clock}</span><span class="k-label">محجوزة</span></div><div class="k-value">${num(counts.reserved)}</div><div class="k-foot">قيد الحجز</div></button>
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('units_sold')"><div class="k-top"><span class="k-ic">${IC.spark}</span><span class="k-label">مبيعة</span></div><div class="k-value">${num(counts.sold)}</div><div class="k-foot">اتقفلت بالبيع</div></button>
      <button type="button" class="kpi kpi-click accent" onclick="CRM.kpi('units_all')"><div class="k-top"><span class="k-ic">${IC.money}</span><span class="k-label">قيمة الوحدات</span></div><div class="k-value" style="font-size:19px">${money(plots.reduce((s2,p)=>s2+Number(p.price_egp),0))}</div><div class="k-foot">إجمالي</div></button>
    </div>

    <div class="section">
      <div class="card-head"><h2>الوحدات</h2><span class="muted-sm">${num(plots.length)} وحدة</span></div>
      <div class="plots">${unitCards}</div>
    </div>

    <div class="section">
      <div class="card">
        <div class="card-head"><h2>ليدز المشروع</h2><span class="muted-sm">${num(mine.length)} ليد</span><a class="link-more" href="#/leads">كل الليدز</a></div>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>الاسم</th><th>المرحلة</th><th>المندوب</th><th>متابعة</th></tr></thead>
          <tbody>${leadRows}</tbody>
        </table></div>
      </div>
    </div>
  </div>`;
  app().innerHTML = shell(html, 'projects');
}
const viewPlots = viewProjects;

/* ---------------- TEAM ---------------- */
async function viewTeam(){
  if(!isStaff()){ app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش مسموح</b>الصفحة دي للمدير والمالك بس.</div></div>`, 'home'); return; }
  if(!dcPeek('profiles')) app().innerHTML = shell('<div class="page"><div class="spinner">بتحميل الفريق…</div></div>', 'team');
  const [profiles, leads] = await Promise.all([fetchProfiles(), fetchLeads()]);
  const canEdit = ['admin','owner','superadmin'].includes(state.me.role);

  const rows = profiles.map(p=>{
    const mine = leads.filter(l=>l.assigned_to===p.id);
    const roleCell = canEdit
      ? `<select class="input" style="padding:6px 8px;font-size:12.5px" onchange="CRM.setRole('${p.id}', this.value)">
           ${Object.entries(ROLES).filter(([k])=> k!=='superadmin' || isSuper()).map(([k,v])=>`<option value="${k}" ${p.role===k?'selected':''}>${v}</option>`).join('')}
         </select>`
      : (ROLES[p.role]||p.role);
    const activeCell = canEdit
      ? `<input type="checkbox" ${p.active?'checked':''} onchange="CRM.setActive('${p.id}', this.checked)" style="width:18px;height:18px">`
      : (p.active?'نشط':'موقوف');
    return `<tr>
      <td data-th="الاسم"><b>${esc(p.full_name)}</b>${p.mfa_exempt?' <span class="badge" style="font-size:10.5px">معفي من 2FA</span>':''}<div class="plot-meta" dir="ltr" style="text-align:right">${esc(p.email||'')}</div></td>
      <td data-th="الدور">${roleCell}</td>
      <td class="num" data-th="ليدز">${mine.length}</td>
      <td class="num" data-th="متابعة اليوم">${mine.filter(l=>l.next_follow_up===todayISO()).length}</td>
      <td data-th="نشط">${activeCell}</td>
      <td data-th="رابط الدخول">${canEdit ? `<div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-sm btn-ghost" onclick="CRM.resetLink('${esc(p.email||'')}', '${esc(p.full_name||'')}')">لينك دخول</button>
        <button class="btn btn-sm btn-ghost" onclick="CRM.resetPasswordByEmail('${esc(p.id)}','${esc(p.email||'')}','${esc(p.full_name||'')}')">إيميل إعادة تعيين</button>
        <button class="btn btn-sm btn-ghost" onclick="CRM.resetUserMfa('${esc(p.id)}','${esc(p.full_name||p.email||'')}')">صفّر 2FA</button>
        ${isSuper() && p.id !== state.me.id ? `<button class="btn btn-sm btn-ghost" onclick="CRM.toggleExempt('${esc(p.id)}','${esc(p.full_name||p.email||'')}',${p.mfa_exempt?'true':'false'})">${p.mfa_exempt?'شيل الإعفاء':'إعفاء 2FA'}</button>` : ''}
      </div>` : '—'}</td>
    </tr>`;
  }).join('');

  const html = `
  <div class="page">
    <div class="page-head">
      <div><h1>الفريق</h1><p>${num(profiles.length)} مستخدم — ${num(profiles.filter(p=>p.role==='sales').length)} مندوب مبيعات</p></div>
      ${canEdit ? `<button class="btn btn-sm" onclick="CRM.openInviteModal()">+ أضف مستخدم</button>` : ''}
    </div>
    <div class="card"><div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>الاسم</th><th>الدور</th><th>ليدز</th><th>متابعة اليوم</th><th>نشط</th><th>رابط الدخول</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div></div>
    ${canEdit?'<p class="demo-note" style="padding:0 4px">«أضف مستخدم» بيعمل لينك دعوة جاهز تبعته للمندوب على واتساب، وهو يختار باسورده بنفسه. و«لينك دخول» بيعمل لينك جديد لأي حد نسى باسورده. و«إيميل إعادة تعيين» بيبعت إيميل من Supabase للمستخدم نفسه — الباسورد مش بيتعرض ولا بيتغير غير لما هو يكتبه.</p>':'<p class="demo-note" style="padding:0 4px">تعديل الأدوار متاح للأدمن والمالك فقط.</p>'}
  </div>`;
  app().innerHTML = shell(html, 'team');
}

/* ---------------- MONEY ---------------- */
async function viewMoney(){
  if(!isOwner()){
    app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش مسموح</b>شاشة المال للمالك فقط. قاعدة البيانات نفسها بترفض قراءة التعاقدات لأي دور تاني.</div></div>`, 'home');
    return;
  }
  if(!dcPeek('deals')) app().innerHTML = shell('<div class="page"><div class="spinner">بتحميل التعاقدات…</div></div>', 'money');
  const deals = await fetchDeals();
  const total = deals.reduce((s,d)=>s+Number(d.agreed_price_egp),0);
  const comm = deals.reduce((s,d)=>s+Number(d.commission_egp),0);

  const rows = deals.map(d=>`
    <tr>
      <td data-th="العميل"><b>${esc(d.leads?.name || '—')}</b></td>
      <td data-th="الوحدة">${esc(d.plots?.code || '—')}</td>
      <td class="num" data-th="قيمة التعاقد">${money(d.agreed_price_egp)}</td>
      <td data-th="طريقة السداد">${esc(d.payment_plan || '—')}</td>
      <td class="num" data-th="العمولة">${money(d.commission_egp)}</td>
      <td data-th="التاريخ">${fmtDate(d.created_at)}</td>
    </tr>`).join('');

  const html = `
  <div class="page">
    <div class="page-head">
      <div><h1>التعاقدات</h1><p>${num(deals.length)} تعاقد — أرقام حقيقية من قاعدة البيانات</p></div>
    </div>
    <div class="kpis" style="margin-bottom:14px">
      <button type="button" class="kpi kpi-click accent" onclick="CRM.kpi('deals_all')"><div class="k-label">إجمالي قيمة التعاقدات</div><div class="k-value" style="font-size:19px">${money(total)}</div><div class="k-foot">إجمالي</div></button>
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('deals_all')"><div class="k-label">إجمالي العمولات</div><div class="k-value" style="font-size:19px">${money(comm)}</div><div class="k-foot">0.7% لكل تعاقد</div></button>
    </div>
    <div class="card"><div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>العميل</th><th>القطعة</th><th>قيمة التعاقد</th><th>طريقة السداد</th><th>العمولة</th><th>التاريخ</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6" class="empty">مفيش تعاقدات</td></tr>'}</tbody>
    </table></div></div>
    <p class="demo-note" style="padding:0 4px">الأرقام دي متاحة للمالك بس — المندوب ومدير المبيعات قاعدة البيانات نفسها بترفض تقرأها ليهم.</p>
  </div>`;
  app().innerHTML = shell(html, 'money');
}

/* ---------------- NEW LEAD MODAL ---------------- */
async function openLeadModal(){
  const [profiles, projects, plots] = await Promise.all([isStaff() ? fetchProfiles() : Promise.resolve([]), fetchProjects(), fetchPlots()]);
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `
    <div class="modal">
      <div class="modal-head">
        <h3>ليد جديد</h3>
        <button class="x" onclick="CRM.closeModal()">×</button>
      </div>
      <div class="modal-body">
        <div class="field"><label>الاسم *</label><input class="input" id="nl-name" placeholder="اسم العميل"></div>
        <div class="field"><label>الموبايل *</label><input class="input" id="nl-phone" dir="ltr" placeholder="01xxxxxxxxx"></div>
        <div class="form-row">
          <div class="field"><label>المصدر</label><select class="input" id="nl-source">${SOURCES.map(s=>`<option>${s}</option>`).join('')}</select></div>
          <div class="field"><label>المرحلة</label><select class="input" id="nl-stage">${STAGES.map(s=>`<option value="${s.k}">${s.ar}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>المشروع *</label><select class="input" id="nl-project" onchange="CRM.filterModalPlots()">
          ${projects.map(p=>`<option value="${p.id}" ${String(p.id)===String(projects[0].id)?'selected':''}>${esc(projName(p))}</option>`).join('')}
        </select></div>
        <div class="form-row">
          ${isStaff()?`<div class="field"><label>مسند إلى</label><select class="input" id="nl-assign"><option value="">— أنا —</option>${profiles.filter(p=>p.role==='sales').map(p=>`<option value="${p.id}">${esc(p.full_name)}</option>`).join('')}</select></div>`:''}
          <div class="field"><label>الوحدة</label><select class="input" id="nl-plot"><option value="">—</option>${plots.map(p=>`<option value="${p.id}" data-proj="${p.project_id||''}">${esc(p.code)} — ${PLOT_STATUS[p.status].ar}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>ميعاد المتابعة</label><input class="input" id="nl-follow" type="date" lang="${LANG==='ar'?'ar-EG':'en-GB'}" value="${todayISO()}"></div>
        <div class="field"><label>ملاحظات</label><textarea class="input" id="nl-notes" placeholder="العميل بيسأل عن…"></textarea></div>
      </div>
      <div class="modal-foot">
        <button class="btn" onclick="CRM.createLead()">حفظ الليد</button>
        <button class="btn btn-ghost" onclick="CRM.closeModal()">إلغاء</button>
      </div>
    </div>`;
  document.body.appendChild(back);
  $('#nl-name').focus();
}
function closeModal(){ document.querySelectorAll('.modal-back').forEach(m=>m.remove()); }

Object.assign(window.CRM, {
  openLeadModal, closeModal,

  /* ---- invites + reset links (admin/owner only, enforced server-side) ---- */
  openInviteModal(){
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `
      <div class="modal">
        <div class="modal-head">
          <h3>إضافة مستخدم</h3>
          <button class="x" onclick="CRM.closeModal()">×</button>
        </div>
        <div class="modal-body">
          <div class="field"><label>الإيميل *</label><input class="input" id="inv-email" dir="ltr" placeholder="name@example.com">
            <div class="hint" style="font-size:11.5px;color:var(--muted);margin-top:5px">مش لازم الإيميل ده يشتغل — مفيش أي رسالة بتتبعت عليه. المهم إنه يكون فريد.</div></div>
          <div class="field"><label>الاسم</label><input class="input" id="inv-name" placeholder="اسم المندوب"></div>
          <div class="field"><label>الدور</label><select class="input" id="inv-role">
            ${Object.entries(ROLES).filter(([k])=> k!=='superadmin' || isSuper()).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}
          </select></div>
          <div id="inv-err"></div>
        </div>
        <div class="modal-foot">
          <button class="btn" id="tmp-btn" onclick="CRM.createTemp()">باسورد مؤقت</button>
          <button class="btn btn-ghost" id="inv-btn" onclick="CRM.createInvite()">لينك دعوة</button>
          <button class="btn btn-ghost" onclick="CRM.closeModal()">إلغاء</button>
        </div>
      </div>`;
    document.body.appendChild(back);
    $('#inv-email').focus();
  },

  async createInvite(){
    const email = ($('#inv-email').value||'').trim();
    if(!email){ toast('اكتب الإيميل', true); return; }
    const btn = $('#inv-btn'); btn.disabled = true; btn.textContent = 'بيعمل اللينك…';
    try{
      const { data, error } = await sb.functions.invoke('admin-users', { body: {
        action: 'invite', email,
        full_name: ($('#inv-name').value||'').trim(),
        role: $('#inv-role').value,
        redirect_to: location.origin + location.pathname + '?v=' + Date.now()
      }});
      if(error) throw error;
      if(!data || data.error) throw new Error(data?.error || 'فشل إنشاء اللينك');
      closeModal();
      showLinkModal('لينك دعوة ' + esc(email), data.link, 'ابعت اللينك ده للمندوب على واتساب. أول ما يفتحه هيختار باسورده بنفسه.');
      render();
    }catch(e){
      const box = $('#inv-err'); if(box) box.innerHTML = `<div class="err">${esc(e.message||'حصل خطأ')}</div>`;
      btn.disabled = false; btn.textContent = 'اعمل لينك الدعوة';
    }
  },

  copyTemp(pw){
    const done = ()=>{ const b=$('#tmp-copy'); if(b){ b.textContent = (typeof LANG==='undefined'||LANG==='ar')?'اتنسخ':'Copied'; } };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(pw).then(done).catch(()=>{ const b=$('#tmp-copy'); if(b) b.textContent='حدد وانسخ'; });
    } else { const b=$('#tmp-copy'); if(b) b.textContent='حدد وانسخ'; }
  },

  async createTemp(){
    const email = ($('#inv-email').value||'').trim();
    if(!email || email.indexOf('@') < 1){ toast('اكتب إيميل فريد (أي شكل فيه @)', true); return; }
    const btn = $('#tmp-btn'); btn.disabled = true; btn.textContent = 'بيعمل الحساب…';
    try{
      const { data, error } = await sb.functions.invoke('admin-users', { body: {
        action: 'create_temp', email,
        full_name: ($('#inv-name').value||'').trim(),
        role: $('#inv-role').value
      }});
      if(error) throw error;
      if(!data || data.error) throw new Error(data?.error || 'فشل إنشاء الحساب');
      closeModal();
      showTempModal(data.email, data.password);
      render();
    }catch(e){
      const box = $('#inv-err'); if(box) box.innerHTML = `<div class="err">${esc(e.message||'حصل خطأ')}</div>`;
      btn.disabled = false; btn.textContent = 'حساب بباسورد مؤقت';
    }
  },

  async resetLink(email, name){
    if(!email){ toast('المستخدم ده مش عليه إيميل', true); return; }
    try{
      const { data, error } = await sb.functions.invoke('admin-users', { body: {
        action: 'reset_link', email,
        redirect_to: location.origin + location.pathname + '?v=' + Date.now()
      }});
      if(error) throw error;
      if(!data || data.error) throw new Error(data?.error || 'فشل إنشاء اللينك');
      showLinkModal('لينك دخول ' + esc(name||email), data.link, 'ابعت اللينك ده للمستخدم. أول ما يفتحه هيختار باسورد جديد.');
    }catch(e){ toast(e.message||'حصل خطأ', true); }
  },
  async toggleExempt(userId, name, currentlyExempt){
    const on = !currentlyExempt;
    let reason = null;
    if(on){
      reason = prompt('إعفاء مؤقت من التحقق بخطوتين لحساب ' + (name||'') + '. اكتب السبب (بيتسجل في سجل العمليات):', 'مش قادر يفعّل دلوقتي');
      if(reason === null) return;
    } else {
      if(!confirm(translateText('هنشيل الإعفاء من حساب ' + (name||'') + '؟ هيتطلب منه تفعيل التحقق بخطوتين.'))) return;
    }
    try{
      const { data, error } = await sb.rpc('set_mfa_exemption', { p_user: userId, p_exempt: on, p_reason: reason });
      if(error) throw error;
      if(!data || !data.ok) throw new Error('فشل');
      toast(on ? 'اتعمل إعفاء مؤقت — متسجل في السجل' : 'اتشال الإعفاء');
      render();
    }catch(e){ toast('مش قادر: ' + ((e && e.message) || ''), true); }
  },
  async resetUserMfa(userId, name){
    const ok = confirm(translateText('هنشيل تطبيق التحقق بخطوتين من حساب ' + (name||'') + '. المستخدم هيدخل بالباسورد بس لحد ما يفعّلها تاني، وأكواد الاسترجاع القديمة هتبطل. نكمل؟'));
    if(!ok) return;
    try{
      const { data, error } = await sb.functions.invoke('admin-users', { body: { action:'mfa_reset', user_id: userId } });
      if(error) throw error;
      if(!data || data.error) throw new Error((data && data.error) || 'فشل');
      toast(data.removed ? ('اتشال ' + num(data.removed) + ' عامل تحقق من الحساب') : 'الحساب أصلاً مش مفعّل عليه تحقق بخطوتين');
    }catch(e){ toast('مش قادر: ' + ((e && e.message) || ''), true); }
  },
  async resetPasswordByEmail(userId, email, name){
    if(!email){ toast('المستخدم ده مش عليه إيميل', true); return; }
    const ok = confirm(translateText('هنبعت إيميل إعادة تعيين كلمة المرور لـ ' + (name||email) + '. الباسورد نفسه مش هيتغير ولا هيتعرض لحد. نكمل؟'));
    if(!ok) return;
    const redirectTo = location.origin + location.pathname + '?v=' + Date.now();
    let emailErr = null;
    try{
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
      if(error) throw error;
      try{ await sb.rpc('log_event', { p_action:'password_reset_email', p_target_table:'profiles', p_target_id:String(userId||''), p_details:{ email } }); }catch(e){}
      toast('إيميل إعادة التعيين اتبعت لـ ' + email);
      return;
    }catch(e){ emailErr = (e && e.message) || String(e); }
    /* الإيميل مش متاح (سيرفر الإيميل الافتراضي أو دومين تجريبي) — بنعمل لينك إعادة تعيين بدله */
    try{
      const { data, error } = await sb.functions.invoke('admin-users', { body: { action:'reset_link', email, redirect_to: redirectTo } });
      if(error) throw error;
      if(!data || data.error) throw new Error((data && data.error) || 'فشل إنشاء اللينك');
      try{ await sb.rpc('log_event', { p_action:'password_reset_link', p_target_table:'profiles', p_target_id:String(userId||''), p_details:{ email, email_error: emailErr } }); }catch(e){}
      showLinkModal('لينك إعادة تعيين ' + esc(name||email), data.link, 'سيرفر الإيميل مش متاح للعناوين دي، فبنينا لينك إعادة تعيين بدله. ابعته للمستخدم على واتساب — أول ما يفتحه هيختار باسورد جديد، والباسورد مش بيتعرض ولا بيتغير غير لما هو يكتبه.');
    }catch(e){
      toast('مش قادر أبعت الإيميل ولا أعمل لينك: ' + ((e && e.message) || ''), true);
    }
  },
  filterModalPlots(){
    const sel = $('#nl-project'); const plot = $('#nl-plot');
    if(!sel || !plot) return;
    const pid = sel.value;
    [...plot.options].forEach(o=>{
      if(!o.value) return;
      const match = String(o.dataset.proj||'') === String(pid);
      o.hidden = !match; o.disabled = !match;
    });
    const first = [...plot.options].find(o=>o.value && !o.disabled);
    plot.value = first ? first.value : '';
  },
  async createLead(){
    const name = ($('#nl-name').value||'').trim();
    const phone = ($('#nl-phone').value||'').trim();
    if(!name || !phone){ toast('الاسم والموبايل مطلوبين', true); return; }
    const assignEl = $('#nl-assign');
    const payload = {
      name, phone,
      source: $('#nl-source').value,
      stage: $('#nl-stage').value,
      assigned_to: assignEl && assignEl.value ? assignEl.value : state.me.id,
      project_id: ($('#nl-project') && $('#nl-project').value) || null,
      plot_id: $('#nl-plot').value || null,
      next_follow_up: $('#nl-follow').value || null,
      notes: ($('#nl-notes').value||'').trim() || null,
      created_by: state.me.id
    };
    try{
      const row = await q(sb.from('leads').insert(payload).select('id').single(), 'insert lead');
      dcStale();
      closeModal(); toast('تم إضافة الليد');
      location.hash = '#/lead/' + row.id;
      render();
    }catch(e){ /* toast already shown by q() */ }
  },
  async setPlotStatus(id, status){
    await q(sb.from('plots').update({ status }).eq('id', id).select('id'), 'plot status');
    dcStale();
    toast('تم تحديث حالة القطعة'); render();
  },
  async setRole(id, role){
    await q(sb.from('profiles').update({ role }).eq('id', id).select('id'), 'set role');
    dcStale();
    toast('تم تغيير الدور'); render();
  },
  async setActive(id, active){
    await q(sb.from('profiles').update({ active }).eq('id', id).select('id'), 'set active');
    dcStale();
    toast(active ? 'تم تفعيل المستخدم' : 'تم إيقاف المستخدم'); render();
  }
});

/* ---- link dialog (copy / WhatsApp share) ---- */
function showTempModal(email, password){
  if(!password){ toast('مقدرتش أطلع الباسورد', true); return; }
  const ar = (typeof LANG === 'undefined' || LANG === 'ar');
  const msg = encodeURIComponent((ar
    ? `أهلاً، ده حسابك على نظام القطرية للمبيعات.\nالإيميل: ${email}\nالباسورد المؤقت: ${password}\nأول ما تدخل هتختار باسورد خاص بيك.`
    : `Hello, this is your Al Qataria sales account.\nEmail: ${email}\nTemporary password: ${password}\nYou will choose your own password on first sign-in.`));
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `
    <div class="modal">
      <div class="modal-head">
        <h3>${ar ? 'باسورد مؤقت — بيتعرض مرة واحدة' : 'Temporary password — shown once'}</h3>
        <button class="x" onclick="CRM.closeModal()">×</button>
      </div>
      <div class="modal-body">
        <p class="lead" style="margin-bottom:12px">${ar
          ? 'انسخ الباسورد وابعته للمستخدم على واتساب. لو قفلت النافذة مش هتقدر تشوفه تاني — تعمل له باسورد جديد بدل ما تدوّر عليه.'
          : 'Copy this and send it to the person on WhatsApp. Once you close this, it cannot be shown again — reset it instead of looking for it.'}</p>
        <div class="field"><label>${ar ? 'الإيميل' : 'Email'}</label>
          <div class="code-box" dir="ltr" style="font-family:ui-monospace,Menlo,monospace;font-size:13.5px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2,#f6f2ec)">${esc(email)}</div></div>
        <div class="field"><label>${ar ? 'الباسورد المؤقت' : 'Temporary password'}</label>
          <div style="display:flex;gap:8px;align-items:stretch">
            <div id="tmp-pw" dir="ltr" style="flex:1;font-family:ui-monospace,Menlo,monospace;font-size:17px;letter-spacing:1px;font-weight:700;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2,#f6f2ec)">${esc(password)}</div>
            <button class="btn btn-sm" id="tmp-copy" onclick="CRM.copyTemp('${esc(password)}')">${ar ? 'انسخ' : 'Copy'}</button>
          </div></div>
        <div class="field"><label>${ar ? 'رسالة واتساب جاهزة' : 'Ready WhatsApp message'}</label>
          <a class="btn btn-ghost btn-block" href="https://wa.me/?text=${msg}" target="_blank" rel="noopener">${ar ? 'ابعت على واتساب' : 'Send on WhatsApp'}</a></div>
      </div>
      <div class="modal-foot">
        <button class="btn" onclick="CRM.closeModal()">${ar ? 'تم، قفلت' : 'Done'}</button>
      </div>
    </div>`;
  document.body.appendChild(back);
}

function showLinkModal(title, link, hint){
  if(!link){ toast('مقدرتش أطلع اللينك', true); return; }
  const msg = encodeURIComponent(`أهلاً، ده لينك الدخول على نظام القطرية للمبيعات. افتحه واختار كلمة المرور بتاعتك:\n${link}`);
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `
    <div class="modal">
      <div class="modal-head">
        <h3>${title}</h3>
        <button class="x" onclick="CRM.closeModal()">×</button>
      </div>
      <div class="modal-body">
        <p class="plot-meta" style="margin-top:0">${hint||''}</p>
        <div class="field">
          <label>اللينك</label>
          <input class="input" id="share-link" dir="ltr" readonly value="${esc(link)}" onclick="this.select()">
        </div>
        <p class="plot-meta">اللينك صالح مرة واحدة، وبيخلص بعد ساعة.</p>
      </div>
      <div class="modal-foot" style="flex-wrap:wrap">
        <button class="btn btn-sm" onclick="CRM.copyLink()">انسخ اللينك</button>
        <a class="btn btn-sm btn-gold" target="_blank" rel="noopener" href="https://wa.me/?text=${msg}">ابعته واتساب</a>
        <button class="btn btn-sm btn-ghost" onclick="CRM.closeModal()">تمام</button>
      </div>
    </div>`;
  document.body.appendChild(back);
}
Object.assign(window.CRM, {
  showLinkModal,
  async copyLink(){
    const el = $('#share-link');
    if(!el) return;
    try{
      await navigator.clipboard.writeText(el.value);
      toast('اللينك اتنسخ');
    }catch(e){
      el.select();
      document.execCommand('copy');
      toast('اللينك اتنسخ');
    }
  }
});

/* ---------------- REPORTS ---------------- */
/* the user reads dd/mm/yyyy; the app stores yyyy-mm-dd */
function fmtDmy(iso){ const p=String(iso||'').split('-'); return p.length===3 ? `${p[2]}/${p[1]}/${p[0]}` : ''; }
function parseDmy(v){
  const s0=String(v||'').trim(); if(!s0) return '';
  let m=s0.match(/^(\d{4})-(\d{2})-(\d{2})$/); if(m) return `${m[1]}-${m[2]}-${m[3]}`;
  m=s0.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/); if(!m) return '';
  let d=+m[1], mo=+m[2], y=+m[3]; if(y<100) y+=2000;
  if(mo>12 && d<=12){ const t=d; d=mo; mo=t; }
  if(mo<1||mo>12||d<1||d>31) return '';
  const dt=new Date(y,mo-1,d);
  if(dt.getFullYear()!==y||dt.getMonth()!==mo-1||dt.getDate()!==d) return '';
  return `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
let REPORT_PERIOD = 30; // days; 0 = all time
let REPORT_RANGE = null; // {from:'YYYY-MM-DD', to:'YYYY-MM-DD'} — a custom range beats the presets
let REPORT_MODEL = null;
async function viewReports(){
  if(!isStaff()){ app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش مسموح</b>التقارير للمدير والمالك بس.</div></div>`, 'home'); return; }
  if(!dcPeek('leads') || !dcPeek('profiles')) app().innerHTML = shell('<div class="page"><div class="spinner">بنجهز التقارير…</div></div>', 'reports');
  const [leads, profiles] = await Promise.all([fetchLeads(), fetchProfiles()]);
  const cutoff = REPORT_RANGE ? new Date(REPORT_RANGE.from + 'T00:00:00')
               : (REPORT_PERIOD ? new Date(Date.now() - REPORT_PERIOD*86400000) : null);
  const until  = REPORT_RANGE ? new Date(REPORT_RANGE.to + 'T23:59:59') : null;
  /* the drill-down behind every card uses this exact window */
  window.REPORT_SCOPE = { from: cutoff, to: until };
  const inPeriod = leads.filter(l => {
    const d = new Date(l.created_at);
    if(cutoff && d < cutoff) return false;
    if(until && d > until) return false;
    return true;
  });
  const t = todayISO();

  const won = inPeriod.filter(l=>l.stage==='won').length;
  const lost = inPeriod.filter(l=>l.stage==='lost').length;
  const overdue = inPeriod.filter(l=>l.next_follow_up && l.next_follow_up < t && !['won','lost'].includes(l.stage));
  const conv = inPeriod.length ? Math.round(won/inPeriod.length*100) : 0;

  const reps = profiles.filter(p=>p.role==='sales');
  const repRows = reps.map(p=>{
    const mine = inPeriod.filter(l=>l.assigned_to===p.id);
    const w = mine.filter(l=>l.stage==='won').length;
    const od = mine.filter(l=>l.next_follow_up && l.next_follow_up < t && !['won','lost'].includes(l.stage)).length;
    const active = mine.filter(l=>!['won','lost'].includes(l.stage)).length;
    const c = mine.length ? Math.round(w/mine.length*100) : 0;
    return { p, total: mine.length, active, won: w, overdue: od, conv: c };
  }).sort((a,b)=> b.total - a.total);

  const maxTotal = Math.max(1, ...repRows.map(r=>r.total));
  const repTable = repRows.map(r=>`
    <tr>
      <td data-th="المندوب"><b>${esc(r.p.full_name)}</b></td>
      <td class="num" data-th="ليدز">${r.total}</td>
      <td class="num" data-th="شغال عليها">${r.active}</td>
      <td class="num" data-th="تم البيع">${r.won}</td>
      <td class="num" data-th="التحويل">${r.conv}%</td>
      <td class="num" data-th="متأخرة" style="color:${r.overdue?'#B91C1C':'inherit'};font-weight:${r.overdue?'700':'400'}">${r.overdue}</td>
    </tr>`).join('');

  const stageBars = STAGES.map(s=>{
    const c = inPeriod.filter(l=>l.stage===s.k).length;
    const pct = inPeriod.length ? Math.round(c/inPeriod.length*100) : 0;
    return `<div class="bar-row"><div>${s.ar}</div><div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${s.c}"></div></div><div class="bar-num">${c}</div></div>`;
  }).join('');

  const sources = {};
  inPeriod.forEach(l=>{ sources[l.source||'أخرى'] = (sources[l.source||'أخرى']||0)+1; });
  const sourceRows = Object.entries(sources).sort((a,b)=>b[1]-a[1]).map(([k,v])=>{
    const pct = Math.round(v/inPeriod.length*100);
    return `<div class="bar-row"><div>${esc(k)}</div><div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:var(--brand)"></div></div><div class="bar-num">${v}</div></div>`;
  }).join('');

  const overdueList = overdue.slice(0,8).map(l=>`
    <a class="lead-card" href="#/lead/${l.id}">
      <div class="lead-top">
        <div style="min-width:0">
          <div class="lead-name">${esc(l.name)}</div>
          <div class="lead-meta"><span class="follow late">${followLabel(l.next_follow_up)}</span><span>${esc(l.profiles?.full_name||'')}</span></div>
        </div>
        <div class="lead-actions">${badge(l.stage)}</div>
      </div>
    </a>`).join('') || `<div class="empty" style="padding:18px"><b>مفيش متابعات متأخرة</b>الفريق ملتزم</div>`;

  const srcEntries = Object.entries(sources || {}).sort((a,b)=>b[1]-a[1]);
  REPORT_MODEL = {
    period: REPORT_PERIOD,
    range: REPORT_RANGE,
    generatedAt: new Date(),
    kpis: { total: inPeriod.length, fresh: inPeriod.filter(l=>l.stage==='new').length, won, lost, conv, overdue: overdue.length },
    reps: repRows.map(r=>({ name:r.p.full_name, total:r.total, active:r.active, won:r.won, conv:r.conv, overdue:r.overdue })),
    stages: STAGES.map(st=>({ label: st.ar, n: inPeriod.filter(l=>l.stage===st.k).length })),
    sources: srcEntries
  };
  const html = `
  <div class="page">
    <div class="page-head">
      <div><h1>التقارير</h1><p>${REPORT_RANGE ? 'من '+fmtDate(REPORT_RANGE.from)+' إلى '+fmtDate(REPORT_RANGE.to) : (REPORT_PERIOD? 'آخر '+REPORT_PERIOD+' يوم' : 'كل الفترة')} · ${num(inPeriod.length)} ليد</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <button class="fchip ${REPORT_PERIOD===30?'active':''}" onclick="CRM.setPeriod(30)">٣٠ يوم</button>
        <button class="fchip ${REPORT_PERIOD===90?'active':''}" onclick="CRM.setPeriod(90)">٩٠ يوم</button>
        <button class="fchip ${REPORT_PERIOD===0?'active':''}" onclick="CRM.setPeriod(0)">الكل</button>
        <span class="range-pick">
          <input class="input fdate" id="rep-from" type="text" inputmode="numeric" autocomplete="off" placeholder="${LANG==='ar'?'يوم/شهر/سنة':'dd/mm/yyyy'}" aria-label="${LANG==='ar'?'من تاريخ':'From date'}" value="${REPORT_RANGE?fmtDmy(REPORT_RANGE.from):''}">
          <span class="range-sep">→</span>
          <input class="input fdate" id="rep-to" type="text" inputmode="numeric" autocomplete="off" placeholder="${LANG==='ar'?'يوم/شهر/سنة':'dd/mm/yyyy'}" aria-label="${LANG==='ar'?'إلى تاريخ':'To date'}" value="${REPORT_RANGE?fmtDmy(REPORT_RANGE.to):''}">
          <button class="fchip ${REPORT_RANGE?'active':''}" onclick="CRM.setRange()">${LANG==='ar'?'تطبيق':'Apply'}</button>
        </span>
        <span class="export-row">
          <button class="btn-export" onclick="CRM.exportXlsx()" title="تصدير Excel">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 20h16"/></svg>
            Excel</button>
          <button class="btn-export" onclick="CRM.exportPdf()" title="تصدير PDF">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h4"/></svg>
            PDF</button>
        </span>
      </div>
    </div>

    <div class="kpis k6">
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('leads_all')"><div class="k-label">إجمالي الليدز</div><div class="k-value">${num(inPeriod.length)}</div><div class="k-foot">في الفترة المختارة</div></button>
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('leads_new')"><div class="k-label">جديد</div><div class="k-value">${num(inPeriod.filter(l=>l.stage==='new').length)}</div><div class="k-foot">محتاج تواصل أول</div></button>
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('leads_won')"><div class="k-label">تم البيع</div><div class="k-value">${num(won)}</div><div class="k-foot">اتقفلوا بنجاح</div></button>
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('leads_lost')"><div class="k-label">خسرناهم</div><div class="k-value">${num(lost)}</div><div class="k-foot">اتقفلوا بخسارة</div></button>
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('leads_conv')"><div class="k-label">نسبة التحويل</div><div class="k-value">${conv}%</div><div class="k-foot">من إجمالي الليدز</div></button>
      <button type="button" class="kpi kpi-click" onclick="CRM.kpi('leads_late')" ><div class="k-label">متابعات متأخرة</div><div class="k-value">${num(overdue.length)}</div><div class="k-foot">محتاجة تدخل</div></button>
    </div>

    <div class="section">
      <h2>الأداء لكل مندوب</h2>
      <div class="card"><div class="tbl-wrap"><table class="tbl">
        <thead><tr><th>المندوب</th><th>ليدز</th><th>شغال عليها</th><th>تم البيع</th><th>التحويل</th><th>متأخرة</th></tr></thead>
        <tbody>${repTable}</tbody>
      </table></div></div>
    </div>

    <div class="section">
      <h2>المراحل</h2>
      <div class="card card-pad"><div class="bars">${stageBars}</div></div>
    </div>

    <div class="section">
      <h2>مصادر الليدز</h2>
      <div class="card card-pad"><div class="bars">${sources.length?sources:''}${sourceRows}</div></div>
    </div>

    <div class="section">
      <h2>المتابعات المتأخرة</h2>
      <div class="card">${overdueList}</div>
    </div>
  </div>`;
  app().innerHTML = shell(html, 'reports');
}
/* ---------------- REPORT EXPORT ---------------- */
function reportLabels(){
  const ar = LANG === 'ar';
  return {
    ar,
    title: ar ? 'تقرير المبيعات — القطرية للتطوير العقاري' : 'Sales report — Al Qataria Development',
    period: (p) => ar ? (p ? `آخر ${p} يوم` : 'كل الفترة') : (p ? `Last ${p} days` : 'All time'),
    generated: ar ? 'تاريخ التصدير' : 'Generated',
    kpiHead: ar ? ['المؤشر','القيمة'] : ['Metric','Value'],
    kpiLabels: ar ? ['إجمالي الليدز','جديد','تم البيع','خسرناهم','نسبة التحويل','متابعات متأخرة']
                  : ['Total leads','New','Won','Lost','Conversion','Overdue follow-ups'],
    repHead: ar ? ['المندوب','ليدز','شغال عليها','تم البيع','التحويل %','متأخرة']
                : ['Rep','Leads','In progress','Won','Conversion %','Overdue'],
    stageHead: ar ? ['المرحلة','عدد الليدز'] : ['Stage','Leads'],
    sourceHead: ar ? ['المصدر','عدد الليدز'] : ['Source','Leads'],
    sheet: ar ? 'التقرير' : 'Report',
    file: (ext) => {
      const d = new Date();
      const iso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      const per = REPORT_PERIOD ? `${REPORT_PERIOD}d` : 'all';
      return `AlQataria-Report-${iso}-${per}.${ext}`;
    }
  };
}
function reportKpiValues(m){
  return [m.kpis.total, m.kpis.fresh, m.kpis.won, m.kpis.lost, `${m.kpis.conv}%`, m.kpis.overdue];
}
Object.assign(window.CRM, {
  setPeriod(d){
    REPORT_PERIOD = d; REPORT_RANGE = null;
    window.REPORT_SCOPE = d ? { from: new Date(Date.now() - d*86400000), to: null } : null;
    render();
  },
  setRange(){
    const f = $('#rep-from'), tt = $('#rep-to');
    const from = parseDmy(f && f.value), to = parseDmy(tt && tt.value);
    if(!from || !to) return toast(LANG==='ar' ? 'اكتب التاريخ بالشكل يوم/شهر/سنة' : 'Use dd/mm/yyyy', true);
    if(from > to) return toast(LANG==='ar' ? 'تاريخ البداية بعد النهاية' : 'Start date is after the end date', true);
    REPORT_RANGE = { from, to };
    window.REPORT_SCOPE = { from: new Date(from + 'T00:00:00'), to: new Date(to + 'T23:59:59') };
    render();
  },

  exportXlsx(){
    if(!REPORT_MODEL) return toast(LANG==='ar' ? 'افتح التقارير الأول' : 'Open reports first', true);
    const L = reportLabels(), m = REPORT_MODEL, k = reportKpiValues(m);
    const rows = [];
    rows.push({cells:[L.title], style:1});
    rows.push([m.range ? `من ${m.range.from} إلى ${m.range.to}` : L.period(m.period)]);
    rows.push([`${L.generated}: ${fmtDate(new Date().toISOString())}`]);
    rows.push([]);
    rows.push({cells:L.kpiHead, style:2});
    L.kpiLabels.forEach((label, i) => rows.push([label, k[i]]));
    rows.push([]);
    rows.push({cells:L.repHead, style:2});
    m.reps.forEach(r => rows.push([r.name, r.total, r.active, r.won, `${r.conv}%`, r.overdue]));
    rows.push([]);
    rows.push({cells:L.stageHead, style:2});
    m.stages.forEach(st => rows.push([st.label, st.n]));
    rows.push([]);
    rows.push({cells:L.sourceHead, style:2});
    m.sources.forEach(([name, n]) => rows.push([name, n]));

    const bytes = CRMX.buildXlsx(L.sheet, rows, [26, 12, 14, 12, 14, 12]);
    CRMX.download(bytes, L.file('xlsx'));
    toast(LANG==='ar' ? 'ملف Excel اتنزل' : 'Excel file downloaded');
  },

  exportPdf(){
    if(!REPORT_MODEL) return toast(LANG==='ar' ? 'افتح التقارير الأول' : 'Open reports first', true);
    const L = reportLabels(), m = REPORT_MODEL, k = reportKpiValues(m);
    const dir = L.ar ? 'rtl' : 'ltr';
    const font = new URL('assets/fonts/plex-ar-400.woff2', location.href).href;
    const font6 = new URL('assets/fonts/plex-ar-600.woff2', location.href).href;
    const logo = new URL('assets/logo-mark.svg', location.href).href;
    const kpiCells = L.kpiLabels.map((label, i) =>
      `<div class="kpi"><div class="kl">${esc(label)}</div><div class="kv">${esc(String(k[i]))}</div></div>`).join('');
    const repRows = m.reps.map(r =>
      `<tr><td class="name">${esc(r.name)}</td><td>${r.total}</td><td>${r.active}</td><td>${r.won}</td><td>${r.conv}%</td><td>${r.overdue}</td></tr>`).join('');
    const stageRows = m.stages.map(st => `<tr><td class="name">${esc(st.label)}</td><td>${st.n}</td></tr>`).join('');
    const srcRows = m.sources.map(([name, n]) => `<tr><td class="name">${esc(name)}</td><td>${n}</td></tr>`).join('');
    const filename = L.file('pdf');

    const doc = `<!DOCTYPE html><html lang="${L.ar?'ar':'en'}" dir="${dir}"><head><meta charset="utf-8">
<title>${esc(filename)}</title>
<style>
@font-face{font-family:'Plex AR';src:url('${font}') format('woff2');font-weight:400 500;font-display:swap}
@font-face{font-family:'Plex AR';src:url('${font6}') format('woff2');font-weight:600 900;font-display:swap}
@page{size:A4; margin:14mm 12mm}
*{box-sizing:border-box}
body{margin:0; font-family:'Plex AR',system-ui,sans-serif; color:#1C1712; font-size:11.5pt; line-height:1.55}
.head{display:flex; align-items:center; gap:12px; border-bottom:2px solid #B98A2E; padding-bottom:10px; margin-bottom:14px}
.head img{width:44px; height:44px}
.head h1{font-size:15pt; margin:0; font-weight:600}
.head .sub{color:#6D7686; font-size:9.5pt; margin-top:2px}
.kpis{display:grid; grid-template-columns:repeat(6,1fr); gap:6px; margin:12px 0 16px}
.kpi{border:1px solid #E6E0D0; border-radius:8px; padding:7px 8px}
.kpi .kl{font-size:8.5pt; color:#6D7686}
.kpi .kv{font-size:15pt; font-weight:600; font-variant-numeric:tabular-nums}
h2{font-size:11.5pt; margin:16px 0 6px; font-weight:600}
table{width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums}
th,td{padding:5px 7px; border-bottom:1px solid #E6E0D0; text-align:start; font-size:10pt}
th{background:#F7EEDC; font-weight:600}
td.name{font-weight:600}
.foot{margin-top:14px; color:#6D7686; font-size:8.5pt}
</style></head><body>
<div class="head">
  <img src="${logo}" alt="">
  <div><h1>${esc(L.title)}</h1><div class="sub">${esc(L.period(m.period))} · ${esc(L.generated)}: ${esc(fmtDate(new Date().toISOString()))}</div></div>
</div>
<div class="kpis">${kpiCells}</div>
<h2>${esc(L.repHead[0])}</h2>
<table><thead><tr>${L.repHead.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${repRows}</tbody></table>
<h2>${esc(L.stageHead[0])}</h2>
<table><thead><tr>${L.stageHead.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${stageRows}</tbody></table>
<h2>${esc(L.sourceHead[0])}</h2>
<table><thead><tr>${L.sourceHead.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${srcRows}</tbody></table>
<div class="foot">${esc(L.title)} · ${esc(filename)}</div>
</body></html>`;

    const w = window.open('', '_blank');
    if(!w) return toast(LANG==='ar' ? 'المتصفح منع النافذة — اسمح بالـpopup' : 'Popup blocked', true);
    w.document.open(); w.document.write(doc); w.document.close();
    w.focus();
    setTimeout(() => { try { w.print(); } catch(e){} }, 700);
  }
});


/* ------------------------------------------------ audit log (admin / system admin) */
const AUDIT_LABELS = { INSERT:'إنشاء', UPDATE:'تعديل', DELETE:'حذف' };
const AUDIT_TABLES = { leads:'ليدز', deals:'تعاقدات', plots:'قطع', profiles:'مستخدمين', lead_files:'مرفقات' };

async function viewAudit(){
  const r = state.me?.role;
  if(!['admin','superadmin'].includes(r)){
    app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش مسموح</b>سجل العمليات للأدمن ومدير النظام بس.</div></div>`, 'home');
    return;
  }
  app().innerHTML = shell('<div class="page"><div class="spinner">بنجيب السجل…</div></div>', 'audit');
  let rows = [];
  try{
    const res = await sb.from('audit_log').select('id,at,actor_email,table_name,op,row_id').order('id', { ascending:false }).limit(200);
    if(res.error) throw res.error;
    rows = res.data || [];
  }catch(e){
    app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش قادر أقرأ السجل</b>${esc(e.message||'')}</div></div>`, 'audit');
    return;
  }
  const cards = rows.length ? rows.map(x=>`
    <div class="audit-row">
      <div class="audit-main"><b>${esc(AUDIT_LABELS[x.op]||x.op)}</b> · ${esc(AUDIT_TABLES[x.table_name]||x.table_name)} <span class="audit-id">#${esc(String(x.row_id||''))}</span></div>
      <div class="audit-meta">${esc(x.actor_email||'—')} · ${esc(fmtDateTime(x.at))}</div>
    </div>`).join('') : `<div class="empty"><b>السجل فاضي</b>أول ما حد يعدل ليد أو تعاقد هيظهر هنا</div>`;
  app().innerHTML = shell(`
    <div class="page">
      <div class="page-head"><div><h1>سجل العمليات</h1><p class="page-sub">آخر ٢٠٠ عملية على الليدز والتعاقدات والقطع والمستخدمين. مين عمل إيه وامتى.</p></div></div>
      <div class="card audit-list">${cards}</div>
    </div>`, 'audit');
  translateDom(app());
}


/* ------------------------------------------------ MFA (TOTP) */
let MFA_PENDING = null;
let MFA_NEED = null;

function forceEnrollNeeded(){
  const cfg = window.CRM_CONFIG || {};
  if(!cfg.forceMfaEnroll) return false;
  const me = state.me;
  if(!me) return false;
  /* superadmin مقصود إنه بره الإجبار: هو المسار الآمن اللي بيعمل إعفاء لغيره */
  if(!['admin','owner'].includes(me.role)) return false;
  if(me.mfa_exempt) return false;
  return !me.mfa_verified;
}
function forceEnrollScreen(){
  const qr = MFA_PENDING && MFA_PENDING.qr;
  return `<div class="login-wrap">
    <div class="login-art">
      <div class="brand-line">
        <img class="brand-logo" src="assets/logo-mark.svg" alt="Al Qataria">
        <div><div class="brand-name">القطرية للتطوير العقاري</div></div>
      </div>
      <div class="art-copy">
        <h1>خطوة أمان أخيرة</h1>
        <p>حسابك من الإدارة، فلازم تفعّل التحقق بخطوتين قبل ما تبدأ الشغل. دقيقة واحدة وخلاص.</p>
      </div>
    </div>
    <div class="login-panel">
      <div class="login-card">
        <h2>فعّل التحقق بخطوتين</h2>
        <p class="lead">حسابك من الإدارة أو المالك، والتفعيل إجباري في نسخة الإنتاج.</p>
        ${qr ? `
          <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start;margin-bottom:14px">
            <img src="${esc(qr)}" alt="QR" style="width:150px;height:150px;background:#fff;padding:7px;border-radius:10px">
            <div style="min-width:190px">
              <p style="font-size:12px;color:var(--muted);margin:0 0 6px">أو اكتب المفتاح في التطبيق يدويًا:</p>
              <code dir="ltr" style="display:block;background:var(--surface-3);padding:8px 10px;border-radius:8px;font-size:12px;word-break:break-all">${esc(MFA_PENDING.secret)}</code>
            </div>
          </div>
          <div class="field"><label for="fe-code">الكود من التطبيق</label>
            <input class="input" id="fe-code" inputmode="numeric" maxlength="6" dir="ltr" placeholder="123456"></div>
          <button class="btn btn-block" onclick="CRM.forceConfirm()">فعّل وادخل</button>
          <button class="btn btn-ghost btn-block" style="margin-top:8px" onclick="CRM.forceCancel()">إلغاء</button>
        ` : `<button class="btn btn-block" onclick="CRM.forceStart()">ابدأ التفعيل</button>`}
        <p class="demo-note" style="margin-top:14px">مش قادر تفعّل دلوقتي؟ السوبر أدمن يقدر يعمل إعفاء مؤقت لحسابك من شاشة الفريق، والإعفاء بيتسجل في سجل العمليات.</p>
        <p style="margin-top:8px;text-align:center"><a href="#" onclick="CRM.signOut(); return false" style="font-size:12.5px;color:var(--muted)">تسجيل الخروج</a></p>
      </div>
    </div>
  </div>`;
}
async function forceStart(){
  try{
    const { data, error } = await sb.auth.mfa.enroll({ factorType:'totp', friendlyName:'Al Qataria CRM' });
    if(error) throw error;
    MFA_PENDING = { factorId:data.id, secret:data.totp.secret, qr:data.totp.qr_code };
    render();
  }catch(e){ toast('مش قادر أبدأ التفعيل: ' + ((e && e.message) || ''), true); }
}
async function forceCancel(){
  if(MFA_PENDING){ try{ await sb.auth.mfa.unenroll({ factorId: MFA_PENDING.factorId }); }catch(e){} }
  MFA_PENDING = null; render();
}
async function forceConfirm(){
  const el = document.getElementById('fe-code');
  const code = (el && el.value || '').replace(/\D/g,'').trim();
  if(code.length !== 6) return toast('اكتب ٦ أرقام');
  try{
    const { data: ch, error: e1 } = await sb.auth.mfa.challenge({ factorId: MFA_PENDING.factorId });
    if(e1) throw e1;
    const { error } = await sb.auth.mfa.verify({ factorId: MFA_PENDING.factorId, challengeId: ch.id, code });
    if(error) throw error;
    MFA_PENDING = null;
    await loadMe();
    render();
    toast('تمام — التحقق بخطوتين اتفعّل');
  }catch(e){ toast('الكود غلط أو حصلت مشكلة: ' + ((e && e.message) || ''), true); }
}

async function mfaGate(){
  MFA_NEED = null;
  try{
    const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if(data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2'){
      const { data: fl } = await sb.auth.mfa.listFactors();
      const f = ((fl && fl.totp) || []).find(x => x.status === 'verified');
      if(f){ MFA_NEED = f.id; return true; }
    }
  }catch(e){}
  return false;
}
function showCodesModal(codes){
  window.__codes = codes || [];
  const back = document.createElement('div');
  back.className = 'modal-back';
  const cells = (codes||[]).map(c=>`<span class="rc">${esc(String(c).slice(0,5))}-${esc(String(c).slice(5))}</span>`).join('');
  back.innerHTML = `
    <div class="modal">
      <div class="modal-head"><h3>أكواد الاسترجاع</h3><button class="x" onclick="CRM.closeModal()">×</button></div>
      <div class="modal-body">
        <p style="font-size:13px;margin:0 0 6px">كل كود بيستخدم مرة واحدة وبيشيل التحقق بخطوتين من حسابك لو التليفون ضاع.</p>
        <p style="font-size:13px;margin:0 0 12px;font-weight:600">الأكواد دي هتظهر مرة واحدة بس — نزّلها أو اكتبها في مكان آمن دلوقتي.</p>
        <div class="codes-grid">${cells}</div>
      </div>
      <div class="modal-foot">
        <button class="btn" onclick="CRM.downloadCodes()">نزّل الأكواد</button>
        <button class="btn btn-ghost" onclick="CRM.closeModal()">حفظتهم</button>
      </div>
    </div>`;
  document.body.appendChild(back);
}
function downloadCodes(){
  const codes = window.__codes || [];
  if(!codes.length) return;
  const me = (state.me && state.me.email) || '';
  const lines = [
    'Al Qataria CRM — recovery codes',
    'Account: ' + me,
    'Generated: ' + new Date().toLocaleString('en-GB'),
    '',
    'Each code works once. Using a code removes two-step verification from the account',
    'so you can sign in with your password again, then set up the authenticator again.',
    '',
    ...codes.map((c,i)=> (i+1) + '. ' + String(c).slice(0,5) + '-' + String(c).slice(5)),
    ''
  ].join('\n');
  const blob = new Blob([lines], { type:'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'alqataria-recovery-codes.txt';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}
function openRecoveryModal(){
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `
    <div class="modal">
      <div class="modal-head"><h3>كود استرجاع</h3><button class="x" onclick="CRM.closeModal()">×</button></div>
      <div class="modal-body">
        <p style="font-size:13px;margin:0 0 12px">اكتب واحد من أكواد الاسترجاع اللي حفظتها وقت التفعيل. الكود بيستخدم مرة واحدة وبيشيل التحقق بخطوتين من حسابك.</p>
        <input class="input" id="rc-code" dir="ltr" placeholder="XXXXX-XXXXX" style="letter-spacing:.08em">
      </div>
      <div class="modal-foot">
        <button class="btn" onclick="CRM.redeemCode()">استخدم الكود</button>
        <button class="btn btn-ghost" onclick="CRM.closeModal()">إلغاء</button>
      </div>
    </div>`;
  document.body.appendChild(back);
  setTimeout(()=>{ const el=document.getElementById('rc-code'); if(el) el.focus(); },50);
}
async function redeemCode(){
  const el = document.getElementById('rc-code');
  const code = (el && el.value || '').trim();
  if(!code) return toast('اكتب الكود');
  try{
    const { data, error } = await sb.rpc('redeem_recovery_code', { p_code: code });
    if(error) throw error;
    if(!data || !data.ok){ toast('الكود غلط أو اتستخدم قبل كده', true); return; }
    toast('اتشال التحقق بخطوتين — ادخل بالباسورد وفعّله تاني');
    setTimeout(()=>location.reload(), 1200);
  }catch(e){ toast('مش قادر: ' + ((e && e.message) || ''), true); }
}

function mfaScreen(){
  return `<div class="login-wrap">
    <div class="login-art">
      <div class="brand-line">
        <img class="brand-logo" src="assets/logo-mark.svg" alt="Al Qataria">
        <div><div class="brand-name">القطرية للتطوير العقاري</div></div>
      </div>
      <div class="art-copy">
        <h1>كود التحقق</h1>
        <p>حسابك عليه تحقق بخطوتين. افتح تطبيق المصادقة واكتب الكود الست أرقام.</p>
      </div>
    </div>
    <div class="login-panel">
      <div class="login-card">
        <h2>تحقق بخطوتين</h2>
        <p class="lead">الكود بيتغير كل ٣٠ ثانية.</p>
        <div class="field"><label for="mfa-code">الكود</label>
          <input class="input" id="mfa-code" inputmode="numeric" maxlength="6" dir="ltr" placeholder="123456" autocomplete="one-time-code"></div>
        <button class="btn btn-block" id="mfa-btn" onclick="CRM.mfaVerifyLogin()">تأكيد</button>
        <p style="margin-top:10px;text-align:center"><a href="#" onclick="CRM.openRecoveryModal(); return false" style="font-size:12.5px">عندك كود استرجاع؟</a></p>
        <p style="margin-top:14px;text-align:center"><a href="#" onclick="CRM.signOut(); return false" style="font-size:12.5px;color:var(--muted)">تسجيل الخروج</a></p>
      </div>
    </div>
  </div>`;
}
async function mfaVerifyLogin(){
  const el = document.getElementById('mfa-code');
  const code = (el && el.value || '').replace(/\D/g,'').trim();
  if(code.length !== 6) return toast('اكتب ٦ أرقام');
  const { data: ch, error: e1 } = await sb.auth.mfa.challenge({ factorId: MFA_NEED });
  if(e1) return toast(e1.message);
  const { error } = await sb.auth.mfa.verify({ factorId: MFA_NEED, challengeId: ch.id, code });
  if(error) return toast('الكود غلط، جرّب الكود اللي بعده');
  MFA_NEED = null;
  await loadMe();
  render();
}

async function viewSecurity(){
  app().innerHTML = shell('<div class="page"><div class="spinner">بنجهز إعدادات الأمان…</div></div>', 'security');
  let factors = [];
  try{
    const { data, error } = await sb.auth.mfa.listFactors();
    if(error) throw error;
    factors = (data && data.totp) || [];
  }catch(e){
    app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش قادر أقرأ إعدادات الحساب</b>${esc(e.message||'')}</div></div>`, 'security');
    return;
  }
  const verified = factors.filter(f => f.status === 'verified');
  let codesLeft = null;
  try{ const { data } = await sb.rpc('recovery_codes_left'); codesLeft = data; }catch(e){}
  const rows = verified.map(f => `<div class="audit-row"><div class="audit-main"><b>${esc(f.friendly_name || 'تطبيق مصادقة')}</b> · مفعّل</div>
    <div class="audit-meta">اتضاف ${esc(fmtDate(f.created_at))} <button class="btn btn-sm btn-ghost" style="margin-inline-start:8px" onclick="CRM.mfaRemove('${esc(f.id)}')">إلغاء التفعيل</button></div></div>`).join('');

  const enrollBox = MFA_PENDING ? `
    <div class="card" style="padding:18px">
      <h3 style="margin:0 0 8px">١) امسح الكود</h3>
      <div style="display:flex; gap:18px; flex-wrap:wrap; align-items:flex-start">
        <img src="${esc(MFA_PENDING.qr)}" alt="QR" style="width:180px;height:180px;background:#fff;padding:8px;border-radius:10px">
        <div style="min-width:220px">
          <p style="font-size:12.5px;color:var(--muted);margin:0 0 6px">أو اكتب المفتاح ده في التطبيق يدويًا:</p>
          <code dir="ltr" style="display:block;background:var(--surface-3);padding:8px 10px;border-radius:8px;font-size:12.5px;letter-spacing:.06em;word-break:break-all">${esc(MFA_PENDING.secret)}</code>
        </div>
      </div>
      <h3 style="margin:18px 0 8px">٢) اكتب الكود اللي ظهر في التطبيق</h3>
      <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center">
        <input class="input" id="mfa-enroll-code" inputmode="numeric" maxlength="6" dir="ltr" placeholder="123456" style="max-width:160px">
        <button class="btn" onclick="CRM.mfaConfirm()">فعّل</button>
        <button class="btn btn-ghost" onclick="CRM.mfaCancel()">إلغاء</button>
      </div>
    </div>` : `
    <div class="card" style="padding:18px">
      <p style="margin:0 0 12px;font-size:13.5px">التحقق بخطوتين بيحمي حسابك لو حد عرف الباسورد. بنستخدم تطبيق مصادقة على تليفونك — أي تطبيق بيدعم أكواد التحقق المؤقتة.</p>
      <button class="btn" onclick="CRM.mfaStart()">فعّل التحقق بخطوتين</button>
    </div>`;

  app().innerHTML = shell(`
    <div class="page">
      <div class="page-head"><div><h1>الأمان</h1><p class="page-sub">التحقق بخطوتين وتأمين حسابك.</p></div></div>
      <div class="card" style="padding:18px; margin-bottom:14px">
        <h3 style="margin:0 0 6px">التحقق بخطوتين</h3>
        ${verified.length ? `<div class="audit-list">${rows}</div>` : `<p style="font-size:13px;color:var(--muted);margin:0 0 12px">مش مفعّل على حسابك.</p>`}
      </div>
      ${verified.length ? `<div class="card" style="padding:18px; margin-bottom:14px">
        <h3 style="margin:0 0 6px">أكواد الاسترجاع</h3>
        <p style="font-size:13px;color:var(--muted);margin:0 0 12px">${codesLeft == null ? '—' : (codesLeft > 0 ? ('فاضل ' + num(codesLeft) + ' كود صالح — كل كود بيستخدم مرة واحدة وبيشيل التحقق لو التليفون ضاع.') : 'مفيش أكواد صالحة. اعمل أكواد جديدة واحفظها.')}</p>
        <button class="btn btn-sm" onclick="CRM.newCodes()">أكواد استرجاع جديدة</button>
      </div>` : ''}
      ${verified.length ? '' : enrollBox}
    </div>`, 'security');
  translateDom(app());
}

async function mfaStart(){
  try{
    const { data, error } = await sb.auth.mfa.enroll({ factorType:'totp', friendlyName:'Al Qataria CRM' });
    if(error) throw error;
    MFA_PENDING = { factorId: data.id, secret: data.totp.secret, qr: data.totp.qr_code };
    await viewSecurity();
  }catch(e){ toast('مش قادر أبدأ التفعيل: ' + (e.message||'')); }
}
function mfaCancel(){
  if(MFA_PENDING) sb.auth.mfa.unenroll({ factorId: MFA_PENDING.factorId }).catch(()=>{});
  MFA_PENDING = null; viewSecurity();
}
async function mfaConfirm(){
  const el = document.getElementById('mfa-enroll-code');
  const code = (el && el.value || '').replace(/\D/g,'').trim();
  if(code.length !== 6) return toast('اكتب ٦ أرقام');
  try{
    const { data: ch, error: e1 } = await sb.auth.mfa.challenge({ factorId: MFA_PENDING.factorId });
    if(e1) throw e1;
    const { error } = await sb.auth.mfa.verify({ factorId: MFA_PENDING.factorId, challengeId: ch.id, code });
    if(error) throw error;
    MFA_PENDING = null;
    toast('التحقق بخطوتين اتفعّل');
    let codes = null;
    try{ const { data } = await sb.rpc('generate_recovery_codes', { p_count: 10 }); codes = data; }catch(e){}
    await viewSecurity();
    if(codes && codes.length) showCodesModal(codes);
  }catch(e){ toast('الكود غلط أو حصلت مشكلة: ' + (e.message||'')); }
}
async function newCodes(){
  if(!confirm(translateText('هنعمل ١٠ أكواد جديدة، والأكواد القديمة هتبطل. نكمل؟'))) return;
  try{
    const { data, error } = await sb.rpc('generate_recovery_codes', { p_count: 10 });
    if(error) throw error;
    showCodesModal(data);
    await viewSecurity();
  }catch(e){ toast('مش قادر: ' + ((e && e.message) || ''), true); }
}
async function mfaRemove(factorId){
  if(!confirm(translateText('متأكد إنك عايز تلغي التحقق بخطوتين؟'))) return;
  try{
    const { error } = await sb.auth.mfa.unenroll({ factorId });
    if(error) throw error;
    toast('اتلغى'); await viewSecurity();
  }catch(e){ toast('مش قادر ألغي: ' + (e.message||'')); }
}

Object.assign(window.CRM, { mfaVerifyLogin, mfaStart, mfaConfirm, mfaCancel, mfaRemove, newCodes, openRecoveryModal, redeemCode, downloadCodes, showCodesModal, forceStart, forceConfirm, forceCancel, toggleExempt });
