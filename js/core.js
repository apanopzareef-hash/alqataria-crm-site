/* Al Qataria CRM — core: config, helpers, auth, router, shell */
const INITIAL_HASH = window.location.hash || '';
const sb = supabase.createClient(window.CRM_CONFIG.url, window.CRM_CONFIG.anonKey, {
  auth: { persistSession: true, autoRefreshToken: true }
});

const STAGES = [
  { k:'new',         ar:'جديد',        c:'#6B7A88', bg:'#EEF1F3' },
  { k:'contacted',   ar:'تم التواصل',  c:'#2D6CDF', bg:'#E8F0FE' },
  { k:'qualified',   ar:'مؤهل',        c:'#7A5AF8', bg:'#EFEBFE' },
  { k:'visit',       ar:'زيارة موقع',  c:'#B45309', bg:'#FEF3E2' },
  { k:'negotiation', ar:'تفاوض',       c:'#C2410C', bg:'#FDECE4' },
  { k:'reserved',    ar:'محجوز',       c:'#0F766E', bg:'#E3F5F2' },
  { k:'won',         ar:'تم البيع',    c:'#15803D', bg:'#E6F5EA' },
  { k:'lost',        ar:'خسرناه',      c:'#B91C1C', bg:'#FDECEC' }
];
const ROLES = { sales:'مندوب مبيعات', manager:'مدير مبيعات', admin:'أدمن', owner:'مالك' };
const PLOT_STATUS = { available:{ar:'متاحة', c:'#15803D', bg:'#E6F5EA'}, reserved:{ar:'محجوزة', c:'#0F766E', bg:'#E3F5F2'}, sold:{ar:'مبيعة', c:'#5C6B69', bg:'#EEF1F3'} };
const SOURCES = ['فيسبوك','واتساب','معرض','إحالة','اتصال مباشر','أخرى'];

const state = { me:null, view:'home', leadId:null, filter:'all', q:'', recovery:false };

/* ---------- helpers ---------- */
const $ = (s, r=document) => r.querySelector(s);
const app = () => $('#app');

function esc(s){ return String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function money(n){ return new Intl.NumberFormat('en-US').format(Math.round(Number(n||0))) + ' ج.م'; }
function num(n){ return new Intl.NumberFormat('en-US').format(Number(n||0)); }
function todayISO(){ const d=new Date(); return d.toISOString().slice(0,10); }
function fmtDate(iso){
  if(!iso) return '—';
  const d = new Date(iso.length<=10 ? iso+'T12:00:00' : iso);
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn',{day:'numeric',month:'short'}).format(d);
}
function fmtDateTime(iso){
  if(!iso) return '—';
  const d = new Date(iso);
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(d);
}
function stageOf(k){ return STAGES.find(s=>s.k===k) || STAGES[0]; }
function badge(k){ const s=stageOf(k); return `<span class="badge" style="color:${s.c};background:${s.bg}"><i class="dot"></i>${s.ar}</span>`; }
function initials(name){ return (name||'؟').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join(''); }
function followClass(d){
  if(!d) return '';
  const t = todayISO();
  if(d === t) return 'today';
  if(d < t) return 'late';
  return '';
}
function followLabel(d){
  if(!d) return 'بدون متابعة';
  const t = todayISO();
  if(d === t) return 'متابعة اليوم';
  if(d < t) return 'متأخرة ' + fmtDate(d);
  return fmtDate(d);
}
function toast(msg, isErr){
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast' + (isErr ? ' err' : '');
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(()=>{ t.hidden = true; }, 2600);
}
async function q(promise, label){
  const { data, error } = await promise;
  if (error) { console.error(label||'', error); toast('حصل خطأ: ' + (error.message||''), true); throw error; }
  return data;
}
const IC = {
  home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
  leads:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/></svg>',
  plots:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-6h6v6"/></svg>',
  team:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 11a3 3 0 1 0 0-6"/><path d="M18 20a5.5 5.5 0 0 0-2-4.3"/></svg>',
  reports:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  money:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.01M18 12h.01"/></svg>',
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3h3l1.5 4-2 1.5a12 12 0 0 0 6.5 6.5L17 13l4 1.5v3a2 2 0 0 1-2.2 2A17.5 17.5 0 0 1 3.5 5.2 2 2 0 0 1 5.5 3z"/></svg>',
  wa:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20zm4.5-5.7c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.1-.2 0-.4.1-.5l.6-.7c.1-.2.1-.3 0-.5l-.7-1.6c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6a9 9 0 0 0 3.6 3.2c1.6.6 2.2.6 2.9.5.5-.1 1.3-.5 1.5-1.1.2-.5.2-1 .1-1.1z"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>'
};

/* ---------- auth ---------- */
async function loadMe(){
  const { data:{ user } } = await sb.auth.getUser();
  if(!user){ state.me = null; return null; }
  const data = await q(sb.from('profiles').select('*').eq('id', user.id).single(), 'profile');
  state.me = data;
  return data;
}
async function signIn(email, password){
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await loadMe();
  location.hash = '#/';
  render();
}
async function signOut(){
  await sb.auth.signOut();
  state.me = null;
  location.hash = '#/';
  render();
}

/* ---------- shell ---------- */
function navItems(){
  const r = state.me?.role;
  const items = [
    { id:'home',  ar:'الرئيسية', ic:IC.home,  href:'#/' },
    { id:'leads', ar:'الليدز',   ic:IC.leads, href:'#/leads' },
    { id:'plots', ar:'القطع',    ic:IC.plots, href:'#/plots' }
  ];
  if(r==='manager'||r==='admin'||r==='owner') items.push({ id:'reports', ar:'التقارير', ic:IC.reports, href:'#/reports' });
  if(r==='manager'||r==='admin'||r==='owner') items.push({ id:'team', ar:'الفريق', ic:IC.team, href:'#/team' });
  if(r==='owner') items.push({ id:'money', ar:'المال', ic:IC.money, href:'#/money' });
  return items;
}
function shell(inner, active){
  const me = state.me;
  const items = navItems();
  const navHtml = items.map(i=>`<button class="nav-item ${active===i.id?'active':''}" onclick="location.hash='${i.href}'"><span class="ic">${i.ic}</span>${i.ar}</button>`).join('');
  const bottomHtml = items.map(i=>`<button class="${active===i.id?'active':''}" onclick="location.hash='${i.href}'"><span class="ic">${i.ic}</span>${i.ar}</button>`).join('');
  return `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand-line">
        <div class="brand-mark">ق</div>
        <div>
          <div class="brand-name">القطرية</div>
          <div class="brand-sub">للتطوير العقاري</div>
        </div>
      </div>
      ${navHtml}
      <div class="spacer"></div>
      <div class="me">
        <div class="avatar">${esc(initials(me.full_name))}</div>
        <div style="min-width:0">
          <div class="me-name">${esc(me.full_name)}</div>
          <div class="me-role">${ROLES[me.role]||me.role}</div>
        </div>
      </div>
      <button class="logout" onclick="CRM.signOut()">تسجيل الخروج</button>
    </aside>
    <div class="main">
      <div class="topbar">
        <div class="brand-mark">ق</div>
        <div>
          <div class="title">القطرية للتطوير العقاري</div>
          <div class="sub">${esc(me.full_name)} · ${ROLES[me.role]||me.role}</div>
        </div>
        <button class="avatar" onclick="CRM.signOut()" title="تسجيل الخروج">${esc(initials(me.full_name))}</button>
      </div>
      ${inner}
      <nav class="bottomnav">${bottomHtml}</nav>
    </div>
  </div>`;
}

/* ---------- router ---------- */
function route(){
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/').filter(Boolean);
  if(parts[0] === 'lead' && parts[1]) { state.view='lead'; state.leadId = parts[1]; return; }
  state.view = parts[0] || 'home';
}
async function render(){
  if(state.recovery){ app().innerHTML = resetHtml(); bindReset(); return; }
  if(!state.me){ app().innerHTML = loginHtml(); return; }
  route();
  try{
    if(state.view === 'home')  return await viewHome();
    if(state.view === 'leads') return await viewLeads();
    if(state.view === 'lead')  return await viewLead(state.leadId);
    if(state.view === 'plots') return await viewPlots();
    if(state.view === 'reports') return await viewReports();
    if(state.view === 'team')  return await viewTeam();
    if(state.view === 'money') return await viewMoney();
    return await viewHome();
  } catch(e){
    app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش قادر أحمّل الصفحة</b>${esc(e.message||'')}</div></div>`, state.view);
  }
}

/* login screen */
function loginHtml(){
  return `
  <div class="login-wrap">
    <div class="login-art">
      <div class="brand-line">
        <div class="brand-mark">ق</div>
        <div>
          <div class="brand-name">القطرية للتطوير العقاري</div>
          <div class="brand-sub">Al Qataria Development</div>
        </div>
      </div>
      <div class="art-copy">
        <h1>نظام إدارة المبيعات<br>والليدز</h1>
        <p>الليدز، مراحل البيع، القطع، والمتابعات — كلها في مكان واحد، وكل مندوب بيشوف شغله هو بس.</p>
        <div class="art-facts">
          <div class="art-fact"><b>10</b><span>قطع — مطروح</span></div>
          <div class="art-fact"><b>411 م²</b><span>مساحة القطعة</span></div>
          <div class="art-fact"><b>7</b><span>مندوبين</span></div>
        </div>
      </div>
      <div style="font-size:11.5px;color:#8FB0A7">نسخة تجريبية — بيانات وهمية للعرض فقط</div>
    </div>
    <div class="login-panel">
      <div class="login-card">
        <h2>تسجيل الدخول</h2>
        <p class="lead">ادخل بإيميل الشركة والباسورد.</p>
        <div id="login-err"></div>
        <form id="login-form">
          <div class="field">
            <label for="email">البريد الإلكتروني</label>
            <input class="input" id="email" type="email" dir="ltr" autocomplete="username" placeholder="name@alqataria.dev" required>
          </div>
          <div class="field">
            <label for="password">كلمة المرور</label>
            <input class="input" id="password" type="password" dir="ltr" autocomplete="current-password" placeholder="••••••••" required>
          </div>
          <button class="btn btn-block" id="login-btn" type="submit">دخول</button>
        </form>
        <div style="text-align:center;margin-top:10px">
          <a href="#" onclick="CRM.toggleForgot(); return false" style="font-size:12.5px;color:var(--brand2);font-weight:600">نسيت كلمة المرور؟</a>
        </div>
        <div id="forgot-box" class="hidden" style="margin-top:12px;padding-top:12px;border-top:1px dashed var(--line)">
          <div class="field">
            <label for="forgot-email">إيميلك عشان نبعتلك رابط الاستعادة</label>
            <input class="input" id="forgot-email" type="email" dir="ltr" placeholder="name@alqataria.dev">
          </div>
          <button class="btn btn-ghost btn-block" id="forgot-btn" onclick="CRM.sendReset()">ابعت رابط الاستعادة</button>
        </div>
        <div class="quick-logins">
          <p>دخول سريع للعرض:</p>
          <div class="quick-row">
            <button class="chip-btn" onclick="CRM.quick('sales1@alqataria.dev','Sales#2027')">مندوب مبيعات</button>
            <button class="chip-btn" onclick="CRM.quick('manager@alqataria.dev','Manager#2027')">مدير مبيعات</button>
            <button class="chip-btn" onclick="CRM.quick('owner@alqataria.dev','Owner#2027')">المالك</button>
            <button class="chip-btn" onclick="CRM.quick('admin@alqataria.dev','Admin#2027')">أدمن</button>
          </div>
        </div>
        <p class="demo-note">نسخة تجريبية ببيانات وهمية — مبنية على قاعدة بيانات حقيقية بصلاحيات على مستوى الصفوف.</p>
      </div>
    </div>
  </div>`;
}
function bindLogin(){
  const f = $('#login-form');
  if(!f) return;
  f.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const btn = $('#login-btn'); btn.disabled = true; btn.textContent = 'بيدخل…';
    try { await signIn($('#email').value.trim(), $('#password').value); }
    catch(err){ $('#login-err').innerHTML = `<div class="err">${esc(err.message || 'بيانات الدخول غلط')}</div>`; }
    finally { btn.disabled = false; btn.textContent = 'دخول'; }
  });
}

window.CRM = { signOut, render,
  toggleForgot(){ const b = $('#forgot-box'); if(b) b.classList.toggle('hidden'); },
  async sendReset(){
    const email = ($('#forgot-email')?.value || '').trim();
    if(!email) return toast('اكتب إيميلك الأول', true);
    const btn = $('#forgot-btn');
    if(btn){ btn.disabled = true; btn.textContent = 'بيبعت…'; }
    const redirectTo = location.origin + location.pathname + '?v=' + Date.now();
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
    if(btn){ btn.disabled = false; btn.textContent = 'ابعت رابط الاستعادة'; }
    if(error) return toast('مقدرتش أبعت الرابط: ' + error.message, true);
    toast('لو الإيميل ده مسجّل عندنا، الرابط في السكة');
  },
  quick: async (email, password) => {
    try { await signIn(email, password); } catch(e){ toast(e.message, true); }
  }
};

/* ---------- password reset / invite landing ---------- */
function resetHtml(){
  const invited = /type=invite/.test(INITIAL_HASH);
  return `
  <div class="login-wrap">
    <div class="login-art">
      <div class="brand-line">
        <div class="brand-mark">ق</div>
        <div>
          <div class="brand-name">القطرية للتطوير العقاري</div>
          <div class="brand-sub">Al Qataria Development</div>
        </div>
      </div>
      <div class="art-copy">
        <h1>${invited ? 'أهلاً بيك في الفريق' : 'كلمة مرور جديدة'}</h1>
        <p>${invited ? 'اختار كلمة المرور بتاعتك وابدأ شغل.' : 'اكتب كلمة مرور جديدة لحسابك.'}</p>
      </div>
      <div style="font-size:11.5px;color:#8FB0A7">نسخة تجريبية — بيانات وهمية للعرض فقط</div>
    </div>
    <div class="login-panel">
      <div class="login-card">
        <h2>${invited ? 'تعيين كلمة المرور' : 'كلمة مرور جديدة'}</h2>
        <p class="lead">${invited ? 'دي أول مرة تدخل، فاختار باسورد.' : 'اختار باسورد جديد وقوي.'}</p>
        <div id="reset-err"></div>
        <form id="reset-form">
          <div class="field">
            <label for="np1">كلمة المرور الجديدة</label>
            <input class="input" id="np1" type="password" dir="ltr" autocomplete="new-password" minlength="8" required>
          </div>
          <div class="field">
            <label for="np2">تأكيد كلمة المرور</label>
            <input class="input" id="np2" type="password" dir="ltr" autocomplete="new-password" minlength="8" required>
          </div>
          <button class="btn btn-block" id="reset-btn" type="submit">حفظ كلمة المرور</button>
        </form>
      </div>
    </div>
  </div>`;
}
function bindReset(){
  const f = $('#reset-form');
  if(!f) return;
  f.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const p1 = $('#np1').value, p2 = $('#np2').value;
    const errBox = $('#reset-err');
    errBox.innerHTML = '';
    if(p1 !== p2){ errBox.innerHTML = '<div class="err">كلمتين المرور مش متطابقين</div>'; return; }
    if(p1.length < 8){ errBox.innerHTML = '<div class="err">لازم ٨ حروف على الأقل</div>'; return; }
    const btn = $('#reset-btn'); btn.disabled = true; btn.textContent = 'بيحفظ…';
    try{
      const { error } = await sb.auth.updateUser({ password: p1 });
      if(error) throw error;
      state.recovery = false;
      history.replaceState(null, '', location.pathname);
      await loadMe();
      toast('تم حفظ كلمة المرور');
      location.hash = '#/';
      render();
    }catch(err){
      errBox.innerHTML = `<div class="err">${esc(err.message || 'مقدرتش أحفظ كلمة المرور')}</div>`;
      btn.disabled = false; btn.textContent = 'حفظ كلمة المرور';
    }
  });
}

/* boot */
(async function boot(){
  if(/type=(recovery|invite)/.test(INITIAL_HASH)) state.recovery = true;
  const { data:{ session } } = await sb.auth.getSession();
  if(session) { try { await loadMe(); } catch(e){} }
  render();
  bindLogin();
  window.addEventListener('hashchange', ()=>{ render(); bindLogin(); });
  sb.auth.onAuthStateChange((evt)=>{ if(evt === 'SIGNED_OUT'){ state.me=null; render(); } if(evt === 'PASSWORD_RECOVERY'){ state.recovery = true; render(); } });
})();
