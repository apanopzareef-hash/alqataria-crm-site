/* Al Qataria CRM — views: plots, team, money + new lead modal */

/* ---------------- PLOTS ---------------- */
async function viewPlots(){
  app().innerHTML = shell('<div class="page"><div class="spinner">بتحميل القطع…</div></div>', 'plots');
  const plots = await q(sb.from('plots').select('id,code,area_m2,price_egp,status,notes').order('code'), 'plots');
  const leads = await fetchLeads();
  const byPlot = {};
  leads.forEach(l=>{ if(l.plot_id) byPlot[l.plot_id] = l; });
  const staff = isStaff();

  const counts = { available:0, reserved:0, sold:0 };
  plots.forEach(p=>counts[p.status]++);

  const cards = plots.map(p=>{
    const st = PLOT_STATUS[p.status] || PLOT_STATUS.available;
    const lead = byPlot[p.id];
    return `
    <div class="card plot">
      <div class="plot-top">
        <div class="plot-code">${esc(p.code)}</div>
        <span class="badge" style="color:${st.c};background:${st.bg}"><i class="dot"></i>${st.ar}</span>
      </div>
      <div class="plot-price num">${money(p.price_egp)}</div>
      <div class="plot-meta">${num(p.area_m2)} م² · سعر المتر ${num(Number(p.price_egp)/Number(p.area_m2))} ج.م</div>
      ${lead ? `<div class="plot-meta" style="margin-top:6px">العميل: <a href="#/lead/${lead.id}" style="color:#12604F;font-weight:700">${esc(lead.name)}</a></div>` : ''}
      ${p.notes ? `<div class="plot-meta" style="margin-top:6px">${esc(p.notes)}</div>` : ''}
      ${staff ? `
        <select onchange="CRM.setPlotStatus(${p.id}, this.value)">
          <option value="available" ${p.status==='available'?'selected':''}>متاحة</option>
          <option value="reserved" ${p.status==='reserved'?'selected':''}>محجوزة</option>
          <option value="sold" ${p.status==='sold'?'selected':''}>مبيعة</option>
        </select>` : ''}
    </div>`;
  }).join('');

  const html = `
  <div class="page">
    <div class="page-head">
      <div><h1>القطع</h1><p>مشروع مطروح — ${num(plots.length)} قطعة على النيو كورنيش</p></div>
    </div>
    <div class="kpis" style="margin-bottom:14px">
      <div class="kpi"><div class="k-label">متاحة</div><div class="k-value">${counts.available}</div></div>
      <div class="kpi"><div class="k-label">محجوزة</div><div class="k-value">${counts.reserved}</div></div>
      <div class="kpi"><div class="k-label">مبيعة</div><div class="k-value">${counts.sold}</div></div>
      <div class="kpi gold"><div class="k-label">إجمالي قيمة البلوك</div><div class="k-value" style="font-size:17px">${money(plots.reduce((s,p)=>s+Number(p.price_egp),0))}</div></div>
    </div>
    <div class="plots">${cards}</div>
    ${staff?'':`<p class="demo-note" style="padding:0 4px">تغيير حالة القطع متاح لمدير المبيعات والمالك فقط.</p>`}
  </div>`;
  app().innerHTML = shell(html, 'plots');
}

/* ---------------- TEAM ---------------- */
async function viewTeam(){
  if(!isStaff()){ app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش مسموح</b>الصفحة دي للمدير والمالك بس.</div></div>`, 'home'); return; }
  app().innerHTML = shell('<div class="page"><div class="spinner">بتحميل الفريق…</div></div>', 'team');
  const profiles = await fetchProfiles();
  const leads = await fetchLeads();
  const canEdit = ['admin','owner'].includes(state.me.role);

  const rows = profiles.map(p=>{
    const mine = leads.filter(l=>l.assigned_to===p.id);
    const roleCell = canEdit
      ? `<select class="input" style="padding:6px 8px;font-size:12.5px" onchange="CRM.setRole('${p.id}', this.value)">
           ${Object.entries(ROLES).map(([k,v])=>`<option value="${k}" ${p.role===k?'selected':''}>${v}</option>`).join('')}
         </select>`
      : (ROLES[p.role]||p.role);
    const activeCell = canEdit
      ? `<input type="checkbox" ${p.active?'checked':''} onchange="CRM.setActive('${p.id}', this.checked)" style="width:18px;height:18px">`
      : (p.active?'نشط':'موقوف');
    return `<tr>
      <td><b>${esc(p.full_name)}</b><div class="plot-meta" dir="ltr" style="text-align:right">${esc(p.email||'')}</div></td>
      <td>${roleCell}</td>
      <td class="num">${mine.length}</td>
      <td class="num">${mine.filter(l=>l.next_follow_up===todayISO()).length}</td>
      <td>${activeCell}</td>
      <td>${canEdit ? `<button class="btn btn-sm btn-ghost" onclick="CRM.resetLink('${esc(p.email||'')}', '${esc(p.full_name||'')}')">لينك دخول</button>` : '—'}</td>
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
    ${canEdit?'<p class="demo-note" style="padding:0 4px">«أضف مستخدم» بيعمل لينك دعوة جاهز تبعته للمندوب على واتساب، وهو يختار باسورده بنفسه. و«لينك دخول» بيعمل لينك جديد لأي حد نسى باسورده. مفيش إيميلات بتتبعت من النظام.</p>':'<p class="demo-note" style="padding:0 4px">تعديل الأدوار متاح للأدمن والمالك فقط.</p>'}
  </div>`;
  app().innerHTML = shell(html, 'team');
}

/* ---------------- MONEY ---------------- */
async function viewMoney(){
  if(!isOwner()){
    app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش مسموح</b>شاشة المال للمالك فقط. قاعدة البيانات نفسها بترفض قراءة التعاقدات لأي دور تاني.</div></div>`, 'home');
    return;
  }
  app().innerHTML = shell('<div class="page"><div class="spinner">بتحميل التعاقدات…</div></div>', 'money');
  const deals = await q(sb.from('deals').select('id,agreed_price_egp,commission_pct,commission_egp,payment_plan,created_at,leads(name),plots!deals_plot_id_fkey(code)').order('created_at',{ascending:false}), 'deals');
  const total = deals.reduce((s,d)=>s+Number(d.agreed_price_egp),0);
  const comm = deals.reduce((s,d)=>s+Number(d.commission_egp),0);

  const rows = deals.map(d=>`
    <tr>
      <td><b>${esc(d.leads?.name || '—')}</b></td>
      <td>${esc(d.plots?.code || '—')}</td>
      <td class="num">${money(d.agreed_price_egp)}</td>
      <td>${esc(d.payment_plan || '—')}</td>
      <td class="num">${money(d.commission_egp)}</td>
      <td>${fmtDate(d.created_at)}</td>
    </tr>`).join('');

  const html = `
  <div class="page">
    <div class="page-head">
      <div><h1>التعاقدات</h1><p>${num(deals.length)} تعاقد — أرقام حقيقية من قاعدة البيانات</p></div>
    </div>
    <div class="kpis" style="margin-bottom:14px">
      <div class="kpi brand"><div class="k-label">إجمالي قيمة التعاقدات</div><div class="k-value" style="font-size:19px">${money(total)}</div></div>
      <div class="kpi gold"><div class="k-label">إجمالي العمولات</div><div class="k-value" style="font-size:19px">${money(comm)}</div></div>
    </div>
    <div class="card"><div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>العميل</th><th>القطعة</th><th>قيمة التعاقد</th><th>طريقة السداد</th><th>العمولة</th><th>التاريخ</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6" class="empty">مفيش تعاقدات</td></tr>'}</tbody>
    </table></div></div>
    <p class="demo-note" style="padding:0 4px">الأرقام دي متاحة للمالك بس — المندوب ومدير المبيعات بياخدوا "permission denied" من قاعدة البيانات لو حاولوا يقرأوها.</p>
  </div>`;
  app().innerHTML = shell(html, 'money');
}

/* ---------------- NEW LEAD MODAL ---------------- */
async function openLeadModal(){
  const profiles = isStaff() ? await fetchProfiles() : [];
  const plots = await q(sb.from('plots').select('id,code,status').order('code'), 'plots');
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
        <div class="form-row">
          ${isStaff()?`<div class="field"><label>مسند إلى</label><select class="input" id="nl-assign"><option value="">— أنا —</option>${profiles.filter(p=>p.role==='sales').map(p=>`<option value="${p.id}">${esc(p.full_name)}</option>`).join('')}</select></div>`:''}
          <div class="field"><label>القطعة</label><select class="input" id="nl-plot"><option value="">—</option>${plots.map(p=>`<option value="${p.id}">${esc(p.code)} — ${PLOT_STATUS[p.status].ar}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>ميعاد المتابعة</label><input class="input" id="nl-follow" type="date" value="${todayISO()}"></div>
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
          <div class="field"><label>الإيميل *</label><input class="input" id="inv-email" dir="ltr" placeholder="name@example.com"></div>
          <div class="field"><label>الاسم</label><input class="input" id="inv-name" placeholder="اسم المندوب"></div>
          <div class="field"><label>الدور</label><select class="input" id="inv-role">
            ${Object.entries(ROLES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}
          </select></div>
          <div id="inv-err"></div>
        </div>
        <div class="modal-foot">
          <button class="btn" id="inv-btn" onclick="CRM.createInvite()">اعمل لينك الدعوة</button>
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
      plot_id: $('#nl-plot').value || null,
      next_follow_up: $('#nl-follow').value || null,
      notes: ($('#nl-notes').value||'').trim() || null,
      created_by: state.me.id
    };
    try{
      const row = await q(sb.from('leads').insert(payload).select('id').single(), 'insert lead');
      closeModal(); toast('تم إضافة الليد');
      location.hash = '#/lead/' + row.id;
      render();
    }catch(e){ /* toast already shown by q() */ }
  },
  async setPlotStatus(id, status){
    await q(sb.from('plots').update({ status }).eq('id', id).select('id'), 'plot status');
    toast('تم تحديث حالة القطعة'); render();
  },
  async setRole(id, role){
    await q(sb.from('profiles').update({ role }).eq('id', id).select('id'), 'set role');
    toast('تم تغيير الدور'); render();
  },
  async setActive(id, active){
    await q(sb.from('profiles').update({ active }).eq('id', id).select('id'), 'set active');
    toast(active ? 'تم تفعيل المستخدم' : 'تم إيقاف المستخدم'); render();
  }
});

/* ---- link dialog (copy / WhatsApp share) ---- */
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
let REPORT_PERIOD = 30; // days; 0 = all time
async function viewReports(){
  if(!isStaff()){ app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش مسموح</b>التقارير للمدير والمالك بس.</div></div>`, 'home'); return; }
  app().innerHTML = shell('<div class="page"><div class="spinner">بنجهز التقارير…</div></div>', 'reports');
  const [leads, profiles] = await Promise.all([fetchLeads(), fetchProfiles()]);
  const cutoff = REPORT_PERIOD ? new Date(Date.now() - REPORT_PERIOD*86400000) : null;
  const inPeriod = cutoff ? leads.filter(l => new Date(l.created_at) >= cutoff) : leads;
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
      <td><b>${esc(r.p.full_name)}</b></td>
      <td class="num">${r.total}</td>
      <td class="num">${r.active}</td>
      <td class="num">${r.won}</td>
      <td class="num">${r.conv}%</td>
      <td class="num" style="color:${r.overdue?'#B91C1C':'inherit'};font-weight:${r.overdue?'700':'400'}">${r.overdue}</td>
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
    return `<div class="bar-row"><div>${esc(k)}</div><div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:#12604F"></div></div><div class="bar-num">${v}</div></div>`;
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

  const html = `
  <div class="page">
    <div class="page-head">
      <div><h1>التقارير</h1><p>${REPORT_PERIOD? 'آخر '+REPORT_PERIOD+' يوم' : 'كل الفترة'} · ${num(inPeriod.length)} ليد</p></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="fchip ${REPORT_PERIOD===30?'active':''}" onclick="CRM.setPeriod(30)">٣٠ يوم</button>
        <button class="fchip ${REPORT_PERIOD===90?'active':''}" onclick="CRM.setPeriod(90)">٩٠ يوم</button>
        <button class="fchip ${REPORT_PERIOD===0?'active':''}" onclick="CRM.setPeriod(0)">الكل</button>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="k-label">إجمالي الليدز</div><div class="k-value">${num(inPeriod.length)}</div><div class="k-foot">${num(inPeriod.filter(l=>l.stage==='new').length)} جديد</div></div>
      <div class="kpi"><div class="k-label">تم البيع</div><div class="k-value">${num(won)}</div><div class="k-foot">${num(lost)} خسرناهم</div></div>
      <div class="kpi"><div class="k-label">نسبة التحويل</div><div class="k-value">${conv}%</div><div class="k-foot">من إجمالي الليدز</div></div>
      <div class="kpi gold"><div class="k-label">متابعات متأخرة</div><div class="k-value">${num(overdue.length)}</div><div class="k-foot">محتاجة تدخل</div></div>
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
Object.assign(window.CRM, {
  setPeriod(d){ REPORT_PERIOD = d; render(); }
});
