/* Al Qataria CRM — core: config, helpers, auth, router, shell */
/* the build stamp is read from this script's own ?v= so it can never drift */
const BUILD = (()=>{ try{ const s0=[...document.scripts].map(x=>x.src||'').find(u=>u.includes('js/core.js')); const m=s0&&s0.match(/[?&]v=([^&]+)/); return m?('v'+m[1]):'dev'; }catch(e){ return 'dev'; } })();
const INITIAL_HASH = window.location.hash || '';
const sb = supabase.createClient(window.CRM_CONFIG.url, window.CRM_CONFIG.anonKey, {
  auth: { persistSession: true, autoRefreshToken: true }
});

const STAGES = [
  { k:'new',         ar:'جديد',        c:'#6B7A88', bg:'#EEF1F3' },
  { k:'contacted',   ar:'تم التواصل',  c:'#3E6EA8', bg:'#E8F0FE' },
  { k:'qualified',   ar:'مؤهل',        c:'#6D5BD0', bg:'#EFEBFE' },
  { k:'visit',       ar:'زيارة موقع',  c:'#A9761C', bg:'#FEF3E2' },
  { k:'negotiation', ar:'تفاوض',       c:'#A8552A', bg:'#FDECE4' },
  { k:'reserved',    ar:'محجوز',       c:'#B98A2E', bg:'#F9F0D9' },
  { k:'won',         ar:'تم البيع',    c:'#15803D', bg:'#E6F5EA' },
  { k:'lost',        ar:'خسرناه',      c:'#B23B3B', bg:'#FDECEC' }
];
const ROLES = { sales:'مندوب مبيعات', manager:'مدير مبيعات', admin:'أدمن', owner:'مالك', superadmin:'مدير النظام' };
const PLOT_STATUS = { available:{ar:'متاحة', c:'#15803D', bg:'#E6F5EA'}, reserved:{ar:'محجوزة', c:'#B98A2E', bg:'#F9F0D9'}, sold:{ar:'مبيعة', c:'#5C6B69', bg:'#EEF1F3'} };
const SOURCES = ['فيسبوك','واتساب','معرض','إحالة','اتصال مباشر','أخرى'];

const state = { me:null, view:'home', leadId:null, projectId:null, filter:'all', projFilter:'all', q:'', recovery:false };

/* ---------- helpers ---------- */
const $ = (s, r=document) => r.querySelector(s);
const app = () => $('#app');

function esc(s){ return String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function todayISO(){ const d=new Date(); return d.toISOString().slice(0,10); }
function stageOf(k){ return STAGES.find(s=>s.k===k) || STAGES[0]; }
function badge(k){ const s=stageOf(k); return `<span class="badge" style="--c:${s.c}"><i class="dot"></i>${s.ar}</span>`; }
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
  const el = $('#toast');
  el.textContent = translateText(msg);
  el.className = 'toast' + (isErr ? ' err' : '');
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(()=>{ el.hidden = true; }, 2600);
}
async function q(promise, label){
  const { data, error } = await promise;
  if (error) { console.error(label||'', error); toast('حصل خطأ: ' + (error.message||''), true); throw error; }
  return data;
}

/* ---------- instant data ----------
   Every tab used to re-query Supabase on tap and paint a skeleton until the
   round trip landed; that wait was the "square, then freeze". One cache, warmed
   in parallel right after sign-in, turns a tab switch into a paint, not a request. */
const _dc = Object.create(null);
function dcPeek(key){
  const hit = _dc[key];
  if(hit && hit.v !== undefined) return hit.v;
  try{
    const raw = sessionStorage.getItem('dc:'+key);
    if(raw){ const o = JSON.parse(raw); if(o && o.v !== undefined){ _dc[key] = {v:o.v, t:o.t||0, pending:null}; return o.v; } }
  }catch(e){}
  return undefined;
}
function dcLoad(key, loader, ttl){
  ttl = ttl || 30000;
  const hit = _dc[key];
  if(hit && hit.v !== undefined && !hit.pending && (Date.now()-hit.t) < ttl) return Promise.resolve(hit.v);
  /* stale value: hand it back NOW and refresh underneath. A tab must never wait
     on the network to paint — that wait was the "tap, then freeze" he keeps seeing. */
  if(hit && hit.v !== undefined && !hit.pending){
    const rp = loader().then(function(v){
      _dc[key] = {v:v, t:Date.now(), pending:null};
      try{ sessionStorage.setItem('dc:'+key, JSON.stringify({v:v, t:Date.now()})); }catch(e){}
      quietRefresh();
      return v;
    }, function(){ return hit.v; });
    _dc[key] = {v: hit.v, t: hit.t, pending: rp};
    return Promise.resolve(hit.v);
  }
  if(hit && hit.pending) return hit.pending;
  const p = loader().then(function(v){
    _dc[key] = {v:v, t:Date.now(), pending:null};
    try{ sessionStorage.setItem('dc:'+key, JSON.stringify({v:v, t:Date.now()})); }catch(e){}
    return v;
  }, function(err){
    if(hit && hit.v !== undefined){ _dc[key] = {v:hit.v, t:hit.t, pending:null}; return hit.v; }
    _dc[key] = null; throw err;
  });
  _dc[key] = {v: hit ? hit.v : undefined, t: hit ? hit.t : 0, pending:p};
  return p;
}
/* realtime / after a mutation: mark everything stale, keep the values, so the
   next paint is instant and the fresh copy lands underneath */
function dcStale(){
  for(const k in _dc){ if(_dc[k]) _dc[k].t = 0; }
  try{ Object.keys(sessionStorage).forEach(function(k){ if(k.indexOf('dc:')===0) sessionStorage.removeItem(k); }); }catch(e){}
}
function quietRefresh(){
  if(_qrTimer) clearTimeout(_qrTimer);
  _qrTimer = setTimeout(function(){
    _qrTimer = null;
    if(!state.me) return;
    const ae = document.activeElement;
    const typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
    if(typing || document.querySelector('.modal-back')) return;
    render();
  }, 260);
}
let _qrTimer = null;
function dcClear(){
  for(const k in _dc) delete _dc[k];
  try{ Object.keys(sessionStorage).forEach(function(k){ if(k.indexOf('dc:')===0) sessionStorage.removeItem(k); }); }catch(e){}
}
function dcWarm(){
  try{ Promise.all([fetchLeads(), fetchProjects(), fetchPlots(), fetchProfiles(), fetchDeals()]).catch(function(){}); }catch(e){}
}
const IC = {
  /* one icon family: 24 grid, 1.7 stroke, one copper accent per icon (--accent) */
  home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.6 20V10.4c0-.5.25-1 .68-1.28L12 3.6l7.72 5.52c.43.28.68.78.68 1.28V20"/><path d="M2.6 20h18.8"/><rect class="cu" x="10" y="14.2" width="4" height="5.8" rx="1.2" stroke="none"/></svg>',
  leads:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.6" cy="8" r="3.5"/><path d="M4 19.6c.95-3.3 3.5-5.3 6.6-5.3s5.65 2 6.6 5.3"/><circle class="cu" cx="18.4" cy="6.6" r="2.1" stroke="none"/></svg>',
  plots:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.4 20V9.6l5.2-2.6V20"/><path d="M8.6 20V5.2l6.4 3.1V20"/><path d="M15 20h5.6v-8.4l-5.6-2.2"/><path d="M2.4 20h19.2"/><rect class="cu" x="10.8" y="11.4" width="2.2" height="2.2" rx=".6" stroke="none"/><rect class="cu" x="10.8" y="15.6" width="2.2" height="2.2" rx=".6" stroke="none"/></svg>',
  team:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.2" cy="8.4" r="3.2"/><path d="M3 19.6c.85-3.05 3.3-4.9 6.2-4.9s5.35 1.85 6.2 4.9"/><circle cx="17.6" cy="7.4" r="2.5"/><path d="M16.6 12.3c2.4.25 4.15 1.85 4.8 4.3"/><circle class="cu" cx="9.2" cy="8.4" r="1.1" stroke="none"/></svg>',
  reports:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.4 20V13.4"/><path d="M8.2 20V9.6"/><path d="M13 20v-4.4"/><path d="M17.8 20V7"/><path d="M2.4 20h19.2"/><path class="cu-s" d="m4.6 9.4 4.6-3.2 4.2 2.4 4.4-4.4" stroke-width="1.9"/></svg>',
  money:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.6" y="6.4" width="18.8" height="11.2" rx="2.6"/><path d="M2.6 10.2h18.8"/><circle class="cu" cx="17.2" cy="14.4" r="1.5" stroke="none"/></svg>',
  lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.2 5 6v5.3c0 4.2 2.9 7.7 7 9 4.1-1.3 7-4.8 7-9V6z"/><path class="cu-s" d="m9.1 12.1 2.1 2.1 3.9-4.1" stroke-width="1.9"/></svg>',
  audit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.6 3.4h7L18.4 8v12.6H6.6z"/><path d="M13.4 3.4V8h5"/><path class="cu-s" d="M9.6 12.6h5.2M9.6 16h3.4" stroke-width="1.9"/></svg>',
  grid:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3.4" y="3.4" width="7.2" height="7.2" rx="2"/><rect x="13.4" y="3.4" width="7.2" height="7.2" rx="2"/><rect x="3.4" y="13.4" width="7.2" height="7.2" rx="2"/><rect class="cu" x="13.4" y="13.4" width="7.2" height="7.2" rx="2" stroke="none"/></svg>',
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3h3l1.5 4-2 1.5a12 12 0 0 0 6.5 6.5L17 13l4 1.5v3a2 2 0 0 1-2.2 2A17.5 17.5 0 0 1 3.5 5.2 2 2 0 0 1 5.5 3z"/></svg>',
  wa:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20zm4.5-5.7c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.1-.2 0-.4.1-.5l.6-.7c.1-.2.1-.3 0-.5l-.7-1.6c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6a9 9 0 0 0 3.6 3.2c1.6.6 2.2.6 2.9.5.5-.1 1.3-.5 1.5-1.1.2-.5.2-1 .1-1.1z"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>'
};

Object.assign(IC, {
  users:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16 19v-1.6a3.4 3.4 0 0 0-3.4-3.4H6.4A3.4 3.4 0 0 0 3 17.4V19"/><circle cx="9.5" cy="8" r="3.2"/><path d="M21 19v-1.6a3.4 3.4 0 0 0-2.6-3.3M15.5 5.2a3.2 3.2 0 0 1 0 5.6"/></svg>',
  spark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6.2 6.2l2.1 2.1M15.7 15.7l2.1 2.1M17.8 6.2l-2.1 2.1M8.3 15.7l-2.1 2.1"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M8.4 12.3l2.5 2.5 4.7-4.9"/></svg>'
});
function todayLabel(){
  const d = new Date();
  try{ return new Intl.DateTimeFormat(LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {weekday:'long', day:'numeric', month:'long'}).format(d); }
  catch(e){ return ''; }
}

/* ---------- auth ---------- */
async function loadMe(){
  const { data:{ user } } = await sb.auth.getUser();
  if(!user){ state.me = null; return null; }
  const data = await q(sb.from('profiles').select('*').eq('id', user.id).single(), 'profile');
  state.me = data;
  try{
    const { data: fl } = await sb.auth.mfa.listFactors();
    state.me.mfa_verified = (((fl && fl.totp) || []).some(f => f.status === 'verified'));
  }catch(e){ state.me.mfa_verified = false; }
  return data;
}
async function signIn(email, password){
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  try{ sessionStorage.removeItem('crm.logoutReason'); }catch(e){}
  await loadMe();
  location.hash = '#/';
  render();
  subscribeRealtime();
  idleStart();
}
async function signOut(){
  idleStop();
  try{ localStorage.removeItem(IDLE_KEY); }catch(e){}
  await sb.auth.signOut();
  state.me = null;
  location.hash = '#/';
  render();
}


/* ---------- idle session lock (in-app, free plan) ----------
   30 دقيقة خمول = خروج حقيقي (signOut بيبطّل الريفريش توكن على السيرفر).
   معايرة: ?idle=1 لجعل الحد دقيقة واحدة أثناء الاختبار. */
const IDLE_LIMIT_MIN = Math.max(1, Number(new URLSearchParams(location.search).get('idle')) || 30);
const IDLE_WARN_MIN  = Math.max(0.5, IDLE_LIMIT_MIN - (IDLE_LIMIT_MIN >= 5 ? 5 : IDLE_LIMIT_MIN / 2));
const IDLE_KEY = 'crm.lastActivity';
const IDLE_TICK = 5000;
let idleTick = null, idleWarned = false, lastBeat = 0;

function idleMark(force){
  if(!state.me) return;
  const now = Date.now();
  if(!force && now - lastBeat < 3000) return;
  lastBeat = now;
  try{ localStorage.setItem(IDLE_KEY, String(now)); }catch(e){}
  if(idleWarned) idleHideWarn();
}
function idleLast(){
  try{ return Number(localStorage.getItem(IDLE_KEY)) || Date.now(); }catch(e){ return Date.now(); }
}
function idleCheck(){
  if(!state.me){ idleStop(); return; }
  const idleMs = Date.now() - idleLast();
  const limitMs = IDLE_LIMIT_MIN * 60000;
  const warnMs = IDLE_WARN_MIN * 60000;
  if(idleMs >= limitMs){ idleLock(); return; }
  if(idleMs >= warnMs) idleShowWarn(Math.max(0, Math.ceil((limitMs - idleMs)/1000)));
  else if(idleWarned) idleHideWarn();
}
function idleShowWarn(secs){
  idleWarned = true;
  let el = document.getElementById('idle-warn');
  if(!el){
    el = document.createElement('div');
    el.id = 'idle-warn';
    el.className = 'idle-warn';
    document.body.appendChild(el);
  }
  const modalOpen = !!document.querySelector('.modal, .sheet, [role="dialog"], .modal-card');
  const mm = String(Math.floor(secs/60)), ss = String(secs%60).padStart(2,'0');
  el.innerHTML = `<div class="idle-warn-txt">
      <b>الجلسة هتقفل بعد ${mm}:${ss}</b>
      <span>${modalOpen ? 'فيه فورم مفتوح لسه متحفظش — احفظه دلوقتي أو اضغط «أنا موجود».' : 'لو مش شغال، سجّل خروج تلقائي.'}</span>
    </div>
    <button class="btn btn-sm" onclick="CRM.idleStay()">أنا موجود</button>`;
}
function idleHideWarn(){
  idleWarned = false;
  const el = document.getElementById('idle-warn');
  if(el) el.remove();
}
async function idleLock(){
  idleStop(); idleHideWarn();
  try{ sessionStorage.setItem('crm.logoutReason','idle'); }catch(e){}
  try{ await sb.auth.signOut(); }catch(e){}
  state.me = null;
  location.hash = '#/';
  render();
}
function idleStart(){
  if(idleTick) return;
  idleMark(true);
  const evs = ['mousemove','mousedown','keydown','touchstart','scroll','wheel','focus'];
  evs.forEach(e => window.addEventListener(e, () => idleMark(false), { passive:true }));
  window.addEventListener('storage', (ev) => { if(ev.key === IDLE_KEY) idleCheck(); });
  document.addEventListener('visibilitychange', () => { if(!document.hidden) idleCheck(); });
  idleTick = setInterval(idleCheck, IDLE_TICK);
}
function idleStop(){
  if(idleTick){ clearInterval(idleTick); idleTick = null; }
  idleHideWarn();
}

/* ---------- shell ---------- */
function navItems(){
  const r = state.me?.role;
  /* the three the team touches every day sit in the bar; everything else flies
     out of «المزيد» (the last slot), in the same order the drawer shows it.   */
  const items = [
    { id:'home',  ar:'الرئيسية', ic:IC.home,  href:'#/', primary:true },
    { id:'leads', ar:'الليدز',   ic:IC.leads, href:'#/leads', primary:true },
    { id:'projects', ar:'المشاريع', ic:IC.plots, href:'#/projects', primary:true }
  ];
  const staffRole = ['manager','admin','owner','superadmin'].includes(r);
  const bossRole  = ['owner','superadmin'].includes(r);
  if(staffRole) items.push({ id:'reports', ar:'التقارير', ic:IC.reports, href:'#/reports' });
  if(staffRole) items.push({ id:'team', ar:'الفريق', ic:IC.team, href:'#/team' });
  if(['admin','superadmin'].includes(r)) items.push({ id:'audit', ar:'سجل العمليات', ic:IC.audit, href:'#/audit' });
  /* admin-only marketing screen (#/marketing) */
  if(['admin','superadmin'].includes(r)) items.push({ id:'marketing', ar:'التسويق', ic:IC.reports, href:'#/marketing' });
  /* admin-only data import (#/import): accounts, plots, leads in one place */
  if(['admin','owner','superadmin'].includes(r)) items.push({ id:'import', ar:'استيراد', ic:IC.team, href:'#/import' });
  items.push({ id:'security', ar:'الأمان', ic:IC.lock, href:'#/security' });
  if(bossRole)  items.push({ id:'money', ar:'المال', ic:IC.money, href:'#/money' });
  return items;
}
function shell(inner, active){
  const me = state.me;
  const items = navItems();
  const navHtml = items.map(i=>`<button class="nav-item ${active===i.id?'active':''}" onclick="CRM.go('${i.href}')"><span class="ic">${i.ic}</span>${i.ar}</button>`).join('');
  /* --- the bar: three daily tabs + «المزيد» as the fourth slot.
     The overflow set flies out of that button itself; nothing else in the bar. --- */
  const primary = items.filter(i=>i.primary);
  const overflow = items.filter(i=>!i.primary);
  const inMore = overflow.some(i=>i.id === active);
  /* one overflow item is not a menu: it takes the fourth slot itself and there is
     no «المزيد» at all (the sales rep's bar). Two or more and the button is back. */
  const promote = overflow.length <= 1;
  const barItems = promote ? primary.concat(overflow) : primary;
  const slotHtml = i=>`<button class="slot ${active===i.id?'active':''}" onclick="CRM.pick('${i.href}',this.querySelector('.ic'))"><span class="ic">${i.ic}</span><span class="slot-lbl">${i.ar}</span></button>`;
  const bottomHtml = barItems.map(slotHtml).join('');
  const moreBtnHtml = promote ? '' : `<button class="slot more ${inMore?'active':''}" id="more-btn" aria-haspopup="true" aria-expanded="false" aria-controls="more-stack" onclick="CRM.toggleMore()"><span class="ic">${IC.grid}</span><span class="slot-lbl">المزيد</span></button>`;
  const flyHtml = promote ? '' : overflow.map((i,idx)=>`<button class="fly ${active===i.id?'on':''}" style="--i:${idx}" onclick="CRM.pick('${i.href}',this.querySelector('.ic'))"><span class="ic">${i.ic}</span><span class="lbl">${i.ar}</span></button>`).join('');
  const slotsN = barItems.length + (promote ? 0 : 1);
  return `
  <div class="drawer-bg" id="drawer-bg" onclick="CRM.closeDrawer()"></div>
  <div class="shell">
    <aside class="sidebar" id="sidebar">
      <div class="brand-line">
        <img class="brand-logo" src="assets/logo-mark.svg" alt="Al Qataria">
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
      <div class="switch-group" style="padding:10px 8px 0;gap:6px">${themeSwitch()}${langSwitch()}</div>
      <button class="icon-ghost" style="margin:8px;font-size:12px;justify-content:flex-start;gap:8px;color:var(--muted)" onclick="CRM.signOut()">${t('تسجيل الخروج')}</button>
      <div class="build-stamp">${BUILD}${DEMO_MODE ? ' · نسخة العرض' : ''}</div>
    </aside>
    <div class="main">
      <div class="topbar">
        <button class="menu-btn" onclick="CRM.openDrawer()" aria-label="${t('القائمة')}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
        <img class="brand-logo" src="assets/logo-mark.svg" alt="Al Qataria">
        <div>
          <div class="title">القطرية للتطوير العقاري</div>
          <div class="sub">${esc(me.full_name)} · ${ROLES[me.role]||me.role} · <span class="build-in">${BUILD}</span></div>
        </div>
        <div class="switch-group">${themeSwitch()}${langSwitch()}</div>
        <button class="avatar" onclick="CRM.signOut()" title="${t('تسجيل الخروج')}">${esc(initials(me.full_name))}</button>
      </div>
      ${inner}
      ${promote ? '' : `<div class="moreveil" id="more-veil" onclick="CRM.closeMore()"></div>
      <div class="morestack" id="more-stack" aria-hidden="true">${flyHtml}<div class="more-ver">${BUILD}</div></div>`}
      <nav class="bottomnav" id="bottomnav" aria-label="${t('القائمة')}">
        <div class="slots" style="--slots:${slotsN}">${bottomHtml}${moreBtnHtml}</div>
      </nav>
    </div>
  </div>`;
}

/* ---------- «المزيد»: the overflow tabs fly out of the button itself ----------
   Nothing is guessed about which side it opens on: the stack is anchored to
   whichever edge the button sits nearest, so Arabic and English both work, and
   the whole screen behind it goes glassy instead of a solid panel.            */
let moreOpen = false;
function moreBtnEl(){ return document.getElementById('more-btn'); }
function moreStackEl(){ return document.getElementById('more-stack'); }
function openMore(){
  const st = moreStackEl(), btn = moreBtnEl();
  if(!st || !btn) return;
  const r = btn.getBoundingClientRect();
  const left = (r.left + r.width / 2) < (window.innerWidth / 2);
  st.dataset.anchor = left ? 'l' : 'r';
  /* centre the 56px icon on the button it comes out of */
  const cx = r.left + r.width / 2;
  st.style.left  = left ? Math.max(12, Math.round(cx - 28)) + 'px' : 'auto';
  st.style.right = left ? 'auto' : Math.max(12, Math.round(window.innerWidth - cx - 28)) + 'px';
  st.style.bottom = Math.round(window.innerHeight - r.top + 14) + 'px';
  st.setAttribute('aria-hidden', 'false');
  btn.setAttribute('aria-expanded', 'true');
  document.getElementById('more-veil')?.classList.add('on');
  document.body.classList.add('more-open');
  moreOpen = true;
  requestAnimationFrame(()=>st.classList.add('open'));
}
function closeMore(){
  const st = moreStackEl();
  if(st){ st.classList.remove('open'); st.setAttribute('aria-hidden', 'true'); }
  document.getElementById('more-veil')?.classList.remove('on');
  moreBtnEl()?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('more-open');
  moreOpen = false;
}
function toggleMore(){ moreOpen ? closeMore() : openMore(); }

/* ---------- tab pick: the new screen is swept in from the icon you tapped ----
   Same family as the light/dark switch, faster (430ms). Falls back to a plain
   route change when View Transitions or motion are not available.            */
const NAV_SWEEP_MS = 280;
function navSweep(originEl, apply){
  const root = document.documentElement;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* a full-screen clip-path wipe is the most expensive thing we can ask an
     Android GPU to do; on touch the tab swap is instant, no transition at all */
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if(reduce || coarse || typeof document.startViewTransition !== 'function') return Promise.resolve(apply());
  let x = Math.round(window.innerWidth / 2), y = Math.round(window.innerHeight - 60);
  try{
    const r = originEl && originEl.getBoundingClientRect ? originEl.getBoundingClientRect() : null;
    if(r && r.width){ x = Math.round(r.left + r.width / 2); y = Math.round(r.top + r.height / 2); }
  }catch(e){}
  root.style.setProperty('--wipe-x', x + 'px');
  root.style.setProperty('--wipe-y', y + 'px');
  root.style.setProperty('--wipe-r-max', Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 160) + 'px');
  root.style.setProperty('--sweep-ms', NAV_SWEEP_MS + 'ms');
  const soft = !!(window.CSS && typeof CSS.registerProperty === 'function');
  root.classList.add('theme-swapping', soft ? 'wipe-mask' : 'wipe-clip');
  let done = false, vt = null;
  function cleanup(){
    if(done) return; done = true;
    root.classList.remove('theme-swapping', 'wipe-mask', 'wipe-clip');
    ['--wipe-x','--wipe-y','--wipe-r-max','--sweep-ms'].forEach(p=>root.style.removeProperty(p));
    clearTimeout(watchdog);
  }
  const watchdog = setTimeout(()=>{ try{ vt && vt.skipTransition && vt.skipTransition(); }catch(e){} cleanup(); }, NAV_SWEEP_MS + 1400);
  try{
    vt = document.startViewTransition(async ()=>{ try{ await apply(); }catch(e){} });
    if(vt && vt.finished) vt.finished.then(cleanup, cleanup);
    else setTimeout(cleanup, NAV_SWEEP_MS + 200);
  }catch(e){ cleanup(); return Promise.resolve(apply()); }
  return Promise.resolve();
}
async function pickTab(href, originEl){
  closeMore(); CRM.closeDrawer();
  if(location.hash === href){ await render(); return; }
  await navSweep(originEl, ()=>{
    try{ history.pushState(null, '', href); }catch(e){ location.hash = href; }
    /* paint the new shell on the next frame and let the data land under the
       sweep — waiting for every query first is what made the tap feel slow. */
    Promise.resolve().then(()=>render()).catch(()=>{});
    return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  });
}


/* ---------- scroll guard ----------
   A drawer scroll-lock or a stray full-screen overlay is the only way this app
   can stop scrolling, so every route change and first input clears any that is
   no longer legitimate. Cheap, idempotent, never touches a live modal/drawer. */
function scrollGuard(){
  const de = document.documentElement, b = document.body;
  const drawerLive = !!document.querySelector('.sidebar.open');
  const modalLive  = !!document.querySelector('.modal-back');
  const moreLive   = !!document.querySelector('.morestack.open');
  if (b.classList.contains('drawer-open') && !drawerLive) b.classList.remove('drawer-open');
  if (!drawerLive && !modalLive && !moreLive){
    if (getComputedStyle(b).overflowY === 'hidden')  b.style.overflowY  = 'visible';
    if (getComputedStyle(de).overflowY === 'hidden') de.style.overflowY = 'visible';
  }
  document.querySelectorAll('body > .drawer-bg').forEach(el=>{
    if (!el.classList.contains('on') && getComputedStyle(el).pointerEvents !== 'none') el.style.pointerEvents = 'none';
  });
}


/* ---------- KPI drill-down ---------------------------------------------------
   Every stat tile opens the exact records behind its number in a glass sheet.
   Nothing navigates away: it is an overlay, Esc and the backdrop close it.     */
const KPI_DEFS = {
  leads_all:      { title:'إجمالي الليدز', kind:'leads' },
  leads_new:      { title:'جديد',          kind:'leads', filter:l => l.stage === 'new' },
  leads_today:    { title:'متابعة اليوم',  kind:'leads', filter:l => l.next_follow_up === todayISO() },
  leads_late:     { title:'متأخرة',        kind:'leads', filter:l => l.next_follow_up && l.next_follow_up < todayISO() },
  leads_won:      { title:'تم البيع',      kind:'leads', filter:l => l.stage === 'won' },
  leads_conv:     { title:'نسبة التحويل',  kind:'leads', filter:l => l.stage === 'won', note:'الليدز اللي وصلوا للبيع' },
  leads_lost:     { title:'خسرناهم',        kind:'leads', filter:l => l.stage === 'lost' },
  deals_all:      { title:'التعاقدات',     kind:'deals' },
  units_all:      { title:'الوحدات',       kind:'units' },
  units_available:{ title:'متاحة',         kind:'units', filter:p => p.status === 'available' },
  units_reserved: { title:'محجوزة',        kind:'units', filter:p => p.status === 'reserved' },
  units_sold:     { title:'مبيعة',         kind:'units', filter:p => p.status === 'sold' }
};
function kpiRowLead(l){
  const st = stageOf(l.stage);
  return `<button class="g-row" onclick="CRM.closeModal(); location.hash='#/lead/${esc(l.id)}'">
    <span class="g-av">${esc(initials(l.name))}</span>
    <span class="g-main"><b>${esc(l.name||'—')}</b><span class="g-sub" dir="ltr">${esc(l.phone||'')}</span></span>
    <span class="g-meta"><span class="badge" style="--c:${st.c}"><i class="dot"></i>${t(st.ar)}</span>
      <span class="g-date">${l.next_follow_up ? fmtDate(l.next_follow_up) : t('بدون متابعة')}</span></span>
  </button>`;
}
function kpiRowDeal(d){
  return `<div class="g-row g-static">
    <span class="g-av">${esc(initials(d.leads?.name||'—'))}</span>
    <span class="g-main"><b>${esc(d.leads?.name||'—')}</b><span class="g-sub">${esc(d.plots?.code||'')}</span></span>
    <span class="g-meta"><b class="g-num">${money(d.agreed_price_egp)}</b><span class="g-date">${fmtDate(d.created_at)}</span></span>
  </div>`;
}
function kpiRowUnit(p){
  const st = PLOT_STATUS[p.status] || PLOT_STATUS.available;
  return `<div class="g-row g-static">
    <span class="g-av">${esc(String(p.code||'').replace(/[^0-9A-Za-z-]/g,'').slice(0,3))}</span>
    <span class="g-main"><b dir="ltr">${esc(p.code||'')}</b><span class="g-sub">${esc(p.projects?.name_ar||'')} · ${num(p.area_m2)} ${t('م²')}</span></span>
    <span class="g-meta"><b class="g-num">${money(p.price_egp)}</b><span class="badge" style="--c:${st.c}"><i class="dot"></i>${t(st.ar)}</span></span>
  </div>`;
}
async function kpiOpen(kind){
  const def = KPI_DEFS[kind];
  if(!def || !state.me) return;
  closeModal();
  const back = document.createElement('div');
  back.className = 'modal-back g-back';
  back.addEventListener('mousedown', e => { if(e.target === back) closeModal(); });
  back.innerHTML = `<div class="g-modal" role="dialog" aria-modal="true">
      <div class="g-head">
        <div class="g-titles">
          ${def.note ? `<span class="g-eyebrow">${esc(def.note)}</span>` : ''}
          <h3>${esc(def.title)} <span class="g-count" id="g-count">…</span></h3>
        </div>
        <button class="g-x" aria-label="${t('إغلاق')}" onclick="CRM.closeModal()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="g-body" id="g-body"><div class="g-load"><span class="spin"></span>${t('بتحميل…')}</div></div>
    </div>`;
  document.body.appendChild(back);
  let rows = [];
  const scope = (def.kind === 'leads' && state.view === 'reports') ? window.REPORT_SCOPE : null;
  try{
    if(def.kind === 'leads'){
      rows = await q(sb.from('leads').select(LEAD_SELECT).order('updated_at', { ascending:false }), 'kpi leads');
      /* a zero card must open zero rows: same period, same filter */
      if(scope){
        rows = rows.filter(l => {
          const d = new Date(l.created_at);
          if(scope.from && d < scope.from) return false;
          if(scope.to && d > scope.to) return false;
          return true;
        });
      }
    } else if(def.kind === 'deals'){
      rows = await q(sb.from('deals').select('id,agreed_price_egp,commission_egp,created_at,leads(name),plots!deals_plot_id_fkey(code)').order('created_at', { ascending:false }), 'kpi deals');
    } else {
      rows = await q(sb.from('plots').select('id,code,area_m2,price_egp,status,projects(name_ar)').order('code'), 'kpi units');
    }
  }catch(e){
    const b = document.getElementById('g-body');
    if(b) b.innerHTML = `<div class="g-empty">${t('مش قادر أقرأ البيانات')}</div>`;
    return;
  }
  const list = def.filter ? rows.filter(def.filter) : rows;
  const body = document.getElementById('g-body');
  const cnt = document.getElementById('g-count');
  if(cnt) cnt.textContent = fmtNum(list.length);
  if(!body) return;
  if(!list.length){ body.innerHTML = `<div class="g-empty">${t('مفيش حاجة هنا')}</div>`; return; }
  const render = def.kind === 'leads' ? kpiRowLead : (def.kind === 'deals' ? kpiRowDeal : kpiRowUnit);
  body.innerHTML = list.map(render).join('');
  translateDom(back);
}

/* ---------- router ---------- */
function route(){
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/').filter(Boolean);
  if(parts[0] === 'lead' && parts[1]) { state.view='lead'; state.leadId = parts[1]; return; }
  if(parts[0] === 'project' && parts[1]) { state.view='project'; state.projectId = parts[1]; return; }
  state.view = parts[0] || 'home';
}
async function render(){
  /* a fresh shell is about to be painted: the fly-out stack went with the old one */
  moreOpen = false; document.body.classList.remove('more-open');
  if(state.recovery){ app().innerHTML = resetHtml(); bindReset(); translateDom(app()); return; }
  if(!state.me){ app().innerHTML = loginHtml(); translateDom(app()); return; }
  if(state.me && state.me.must_change_password){ state.forcePw = true; app().innerHTML = resetHtml('force'); bindReset(); translateDom(app()); return; }
  if(await mfaGate()){ app().innerHTML = mfaScreen(); translateDom(app()); return; }
  if(forceEnrollNeeded()){ app().innerHTML = forceEnrollScreen(); translateDom(app()); return; }
  route();
  try{
    if(state.view === 'home')       await viewHome();
    else if(state.view === 'leads') await viewLeads();
    else if(state.view === 'lead')  await viewLead(state.leadId);
    else if(state.view === 'projects') await viewProjects();
    else if(state.view === 'project')  await viewProject(state.projectId);
    else if(state.view === 'plots')    await viewProjects();
    else if(state.view === 'reports') await viewReports();
    else if(state.view === 'team')  await viewTeam();
    else if(state.view === 'money') await viewMoney();
    else if(state.view === 'audit') await viewAudit();
    else if(state.view === 'marketing') viewMarketing();
    else if(state.view === 'import') viewImport();
    else if(state.view === 'security') await viewSecurity();
    else await viewHome();
    translateDom(app());
    scrollGuard();
    return;
  } catch(e){
    app().innerHTML = shell(`<div class="page"><div class="card empty"><b>مش قادر أحمّل الصفحة</b>${esc(e.message||'')}</div></div>`, state.view);
  }
}

/* login screen */
const DEMO_MODE = (typeof window !== "undefined" && window.DEMO_MODE !== undefined) ? !!window.DEMO_MODE : false;

/* ---------------------------------------------------------------- login hero
   Three lines: a quiet lead-in, one big copper word, a quiet close.
   Swap the words in HERO_VARIANTS — nothing else needs to change.
   `?hero=legacy` or `?hero=value` renders an alternate for comparison.      */
const HERO_VARIANTS = {
  ground: { en:{ a:'from the', b:'GROUND', c:'up' },           ar:{ a:'من',  b:'الأرض', c:'للفوق' } },
  legacy: { en:{ a:'',         b:'Land.',  c:'Then legacy.' }, ar:{ a:'',    b:'أرض.',  c:'وبعدها إرث.' } },
  value:  { en:{ a:'Where',    b:'value',  c:'begins.' },      ar:{ a:'حيث', b:'تبدأ',  c:'القيمة.' } }
};
const HERO_PICK = (()=>{ try{ return new URLSearchParams(location.search).get('hero') || 'ground'; }catch(e){ return 'ground'; } })();
const HERO_SUB = {
  ar:'مساحة عمل هادية ودقيقة لفريق مبيعات الأراضي والعقارات — من أول مكالمة للعقد الموقّع.',
  en:'A quiet, precise workspace for a land and property sales team — from the first call to the signed contract.'
};
const HERO_FACTS = {
  ar:[['18','وحدة'],['411','فدان'],['7','مندوبين']],
  en:[['18','Units'],['411','Feddan'],['7','Sales reps']]
};
function doorSvg(){
  return `<svg class="door" viewBox="0 0 250 320" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="dgOpen" x1=".2" y1="0" x2=".8" y2="1">
        <stop offset="0" stop-color="#FFF6EC"/><stop offset=".42" stop-color="#FBE3C4"/>
        <stop offset=".74" stop-color="#D2955F"/><stop offset="1" stop-color="#9C5628"/>
      </linearGradient>
      <radialGradient id="dgGlow" cx=".58" cy=".34" r=".66">
        <stop offset="0" stop-color="#FFF8F0" stop-opacity=".98"/><stop offset=".55" stop-color="#FBE3C4" stop-opacity=".55"/>
        <stop offset="1" stop-color="#DCA173" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="dgPanel" x1="0" y1="0" x2="1" y2=".18">
        <stop offset="0" stop-color="#B0703F"/><stop offset=".5" stop-color="#7E3F19"/><stop offset="1" stop-color="#3A2410"/>
      </linearGradient>
      <linearGradient id="dgSpill" x1=".4" y1="0" x2=".6" y2="1">
        <stop offset="0" stop-color="#FBE3C4" stop-opacity=".88"/><stop offset=".55" stop-color="#DCA173" stop-opacity=".28"/>
        <stop offset="1" stop-color="#DCA173" stop-opacity="0"/>
      </linearGradient>
      <clipPath id="dgClip"><path d="M56 26 L158 26 L170 292 L42 292 Z"/></clipPath>
    </defs>
    <path d="M40 286 L172 286 L250 320 L0 320 Z" fill="url(#dgSpill)"/>
    <ellipse cx="120" cy="300" rx="118" ry="15" fill="#F2C39B" opacity=".22"/>
    <path d="M56 26 L158 26 L170 292 L42 292 Z" fill="url(#dgOpen)"/>
    <g clip-path="url(#dgClip)">
      <circle cx="150" cy="132" r="88" fill="url(#dgGlow)"/>
      <g fill="#6E4A28" opacity=".52">
        <rect x="48" y="196" width="20" height="96"/><rect x="72" y="170" width="15" height="122"/>
        <rect x="91" y="206" width="21" height="86"/><rect x="116" y="184" width="16" height="108"/>
        <rect x="136" y="212" width="19" height="80"/><rect x="100" y="140" width="9" height="66"/>
        <rect x="126" y="160" width="7" height="46"/><rect x="80" y="156" width="6" height="40"/>
        <rect x="148" y="176" width="6" height="36"/>
      </g>
      <g fill="#FFF6EC" opacity=".5">
        <rect x="76" y="196" width="3" height="3"/><rect x="120" y="200" width="3" height="3"/>
        <rect x="140" y="228" width="3" height="3"/><rect x="95" y="222" width="3" height="3"/>
      </g>
      <rect x="36" y="286" width="140" height="10" fill="#6E4A28" opacity=".4"/>
    </g>
    <path d="M56 26 L158 26 L170 292 L42 292" stroke="#DCA173" stroke-width="5" stroke-linejoin="round"/>
    <path d="M158 26 L222 6 L238 270 L170 292 Z" fill="url(#dgPanel)" stroke="#F2C39B" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M166 38 L214 22" stroke="#F7DCC0" stroke-width="1.3" opacity=".6"/>
    <circle cx="226" cy="150" r="3" fill="#F9D2A6"/>
  </svg>`;
}
function heroHtml(){
  const ar = LANG === 'ar';
  return `
      <div class="art-copy hero poster">
        <div class="hero-eyebrow">${ar ? 'تطوير عقاري · مصر' : 'AL QATARIA DEVELOPMENT'}</div>
        <div class="poster-grid">
          <div class="poster-txt">
            <span class="pl pl-a">${ar ? 'حوّل كل' : 'Turn every'}</span>
            <span class="pl pl-b"><span class="bar">${ar ? 'فرصة' : 'opportunity'}</span></span>
            <span class="pl pl-c">${ar ? '<em>لنجاح.</em>' : 'into <em>success.</em>'}
              <svg class="swoosh" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true">
              <defs><linearGradient id="swg" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stop-color="#E6C27A" stop-opacity="0"/><stop offset=".25" stop-color="#E6C27A"/>
                <stop offset=".8" stop-color="#B98A2E"/><stop offset="1" stop-color="#B98A2E" stop-opacity=".2"/>
              </linearGradient></defs>
              <path d="M6 21C70 7 168 2 294 13" stroke="url(#swg)" stroke-width="3.4" stroke-linecap="round"/>
              </svg>
            </span>
          </div>
          <div class="poster-door">${doorSvg()}</div>
        </div>
      </div>`;
}


function loginHtml(){
  const ar = LANG === 'ar';
  let why = '';
  try{
    const r = sessionStorage.getItem('crm.logoutReason');
    if(r === 'idle'){ why = `<div class="login-note">قفلنا الجلسة بعد خمول. ادخل تاني وأي شغل محفوظ هتلاقيه زي ما هو.</div>`; }
  }catch(e){}
  const phrase = ar
    ? `<span class="ap-a">حوّل كل</span><span class="ap-b"><span class="bar">فرصة</span></span><span class="ap-c"><em>لنجاح.</em>${swooshSvg()}</span>`
    : `<span class="ap-a">Turn every</span><span class="ap-b"><span class="bar">opportunity</span></span><span class="ap-c"><em>into success.</em>${swooshSvg()}</span>`;
  return `
  <div class="auth">
    <div class="auth-tools">${themeSwitch()}${langSwitch()}</div>
    <div class="auth-col">
      <div class="auth-brand">
        <img class="auth-logo" src="assets/logo-mark.svg" alt="Al Qataria">
        <div class="auth-name">${ar ? 'القطرية للتطوير العقاري' : 'Al Qataria Development'}</div>
      </div>
      <div class="auth-phrase">${phrase}</div>
      ${why}
      <div class="auth-actions">
        <button class="btn auth-primary" type="button" onclick="CRM.authForm()">${ar ? 'تسجيل الدخول' : 'Sign in'}</button>
        ${DEMO_MODE ? `<button class="btn auth-secondary" type="button" onclick="CRM.authQuick()">
          <span class="auth-sec-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v10"/><path d="M8.5 6.5 12 3l3.5 3.5"/><path d="M5 14v4.5A2.5 2.5 0 0 0 7.5 21h9A2.5 2.5 0 0 0 19 18.5V14"/></svg></span>
          ${ar ? 'دخول سريع للعرض' : 'Quick demo access'}</button>` : ''}
      </div>
      <div class="auth-form hidden" id="auth-form">
        <div id="login-err"></div>
        <form id="login-form">
          <div class="field">
            <label for="email">${ar ? 'البريد الإلكتروني' : 'Email'}</label>
            <input class="input" id="email" type="email" dir="ltr" autocomplete="username" placeholder="name@alqataria.dev" required>
          </div>
          <div class="field">
            <label for="password">${ar ? 'كلمة المرور' : 'Password'}</label>
            <input class="input" id="password" type="password" dir="ltr" autocomplete="current-password" placeholder="••••••••" required>
          </div>
          <button class="btn btn-block" id="login-btn" type="submit">${ar ? 'دخول' : 'Sign in'}</button>
        </form>
        <div style="text-align:center;margin-top:10px">
          <a href="#" onclick="CRM.toggleForgot(); return false" style="font-size:12.5px;color:var(--brand2);font-weight:600">${ar ? 'نسيت كلمة المرور؟' : 'Forgot password?'}</a>
        </div>
        <div id="forgot-box" class="hidden" style="margin-top:12px;padding-top:12px;border-top:1px dashed var(--line)">
          <div class="field">
            <label for="forgot-email">${ar ? 'إيميلك عشان نبعتلك رابط الاستعادة' : 'Your email for the reset link'}</label>
            <input class="input" id="forgot-email" type="email" dir="ltr" placeholder="name@alqataria.dev">
          </div>
          <button class="btn btn-ghost btn-block" id="forgot-btn" onclick="CRM.sendReset()">${ar ? 'ابعت رابط الاستعادة' : 'Send reset link'}</button>
        </div>
      </div>
      ${DEMO_MODE ? `<div class="auth-quick hidden" id="auth-quick">
        <button class="chip-btn" onclick="CRM.quick('sales1@alqataria.dev','Sales#2027')">${ar ? 'مندوب مبيعات' : 'Sales rep'}</button>
        <button class="chip-btn" onclick="CRM.quick('manager@alqataria.dev','Manager#2027')">${ar ? 'مدير مبيعات' : 'Sales manager'}</button>
        <button class="chip-btn" onclick="CRM.quick('owner@alqataria.dev','Owner#2027')">${ar ? 'المالك' : 'Owner'}</button>
        <button class="chip-btn" onclick="CRM.quick('admin@alqataria.dev','Admin#2027')">${ar ? 'أدمن' : 'Admin'}</button>
      </div>` : ''}
      <div class="auth-door">${doorSvg()}</div>
      <div class="auth-note">${DEMO_MODE ? (ar ? 'نسخة تجريبية — بيانات وهمية للعرض فقط' : 'Demo build — sample data only') + ' · ' : ''}${BUILD}</div>
    </div>
  </div>`;
}
function swooshSvg(){
  return `<svg class="swoosh" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="swg2" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#F2C39B" stop-opacity="0"/><stop offset=".25" stop-color="#F2C39B"/>
      <stop offset=".8" stop-color="#9C5628"/><stop offset="1" stop-color="#9C5628" stop-opacity=".2"/>
    </linearGradient></defs>
    <path d="M6 21C70 7 168 2 294 13" stroke="url(#swg2)" stroke-width="3.4" stroke-linecap="round"/></svg>`;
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

function themeSwitch(){
  return `<button class="switch" onclick="CRM.toggleTheme(this)" title="${themeTitle()}" aria-label="${themeTitle()}">
    <span class="ic-wrap">
      <svg class="ico-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2.5 12h2M19.5 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/></svg>
      <svg class="ico-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>
    </span>
    <span class="lbl">${themeLabel()}</span></button>`;
}
function langSwitch(){
  return `<div class="seg" role="group" aria-label="${LANG === 'ar' ? 'اللغة' : 'Language'}">
    <button type="button" class="${LANG==='ar'?'on':''}" onclick="CRM.setLang('ar')" aria-pressed="${LANG==='ar'}">AR</button>
    <button type="button" class="${LANG==='en'?'on':''}" onclick="CRM.setLang('en')" aria-pressed="${LANG==='en'}">EN</button>
  </div>`;
}

window.CRM = { signOut, render, idleStay: () => { idleMark(true); idleHideWarn(); }, idleLeft: () => Math.round((IDLE_LIMIT_MIN*60000 - (Date.now()-idleLast()))/1000),
  openDrawer(){ document.getElementById('sidebar')?.classList.add('open'); document.getElementById('drawer-bg')?.classList.add('on'); document.body.classList.add('drawer-open'); },
  closeDrawer(){ document.getElementById('sidebar')?.classList.remove('open'); document.getElementById('drawer-bg')?.classList.remove('on'); document.body.classList.remove('drawer-open'); },
  toggleTheme(el){ swapThemeAnimated(el); },
  go(h){ CRM.closeDrawer(); closeMore(); if (location.hash === h) render(); else location.hash = h; },
  pick(href, el){ return pickTab(href, el); },
  toggleMore(){ toggleMore(); },
  closeMore(){ closeMore(); },
  kpi(kind){ kpiOpen(kind); },
  toggleLang(){ applyLang(LANG === 'ar' ? 'en' : 'ar'); render(); },
  setLang(l){ if(l === LANG) return; applyLang(l); render(); },
  toggleForgot(){ const b = $('#forgot-box'); if(b) b.classList.toggle('hidden'); },
  authForm(){ const f = $('#auth-form'); if(!f) return; f.classList.remove('hidden'); const e = $('#email'); if(e) setTimeout(()=>e.focus(), 60); },
  authQuick(){ const q2 = $('#auth-quick'); if(!q2) return; q2.classList.toggle('hidden'); },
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
function resetHtml(mode){
  const invited = /type=invite/.test(INITIAL_HASH);
  const force = mode === 'force';
  const ar = LANG === 'ar';
  const head = force ? (ar ? 'خطوة أمان أخيرة' : 'One security step')
            : invited ? (ar ? 'أهلاً بيك في الفريق' : 'Welcome to the team')
            : (ar ? 'كلمة مرور جديدة' : 'New password');
  const sub = force ? (ar ? 'الباسورد اللي معاك مؤقت. اختار باسورد خاص بيك دلوقتي قبل ما تبدأ.' : 'The password you were given is temporary. Choose your own before you start.')
           : invited ? (ar ? 'اختار كلمة المرور بتاعتك وابدأ شغل.' : 'Choose your password and get started.')
           : (ar ? 'اكتب كلمة مرور جديدة لحسابك.' : 'Enter a new password for your account.');
  const h2 = force ? (ar ? 'تعيين باسوردك' : 'Set your password')
           : invited ? (ar ? 'تعيين كلمة المرور' : 'Set your password')
           : (ar ? 'كلمة مرور جديدة' : 'New password');
  const lead = force ? (ar ? 'دي أول مرة تدخل، فاختار باسورد خاص بيك.' : 'This is your first sign-in. Choose your own password.')
             : invited ? (ar ? 'دي أول مرة تدخل، فاختار باسورد.' : 'This is your first time, so choose a password.')
             : (ar ? 'اختار باسورد جديد وقوي.' : 'Choose a new, strong password.');
  return `
  <div class="login-wrap">
    <div class="login-art">
      <div class="login-tools">${themeSwitch()}${langSwitch()}</div>
      <div class="brand-line">
        <img class="brand-logo" src="assets/logo-mark.svg" alt="Al Qataria">
        <div>
          <div class="brand-name">القطرية للتطوير العقاري</div>
        </div>
      </div>
      <div class="art-copy">
        <h1>${head}</h1>
        <p>${sub}</p>
      </div>
      ${DEMO_MODE ? `<div style="font-size:11.5px;color:#93A0B4">نسخة تجريبية — بيانات وهمية للعرض فقط</div>` : ''}
    </div>
    <div class="login-panel">
      <div class="login-card">
        <h2>${h2}</h2>
        <p class="lead">${lead}</p>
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
      if(state.forcePw){
        try{ await sb.rpc('clear_must_change_password'); }catch(e){}
        state.forcePw = false;
        if(state.me) state.me.must_change_password = false;
      }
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
let _rtTimer = null, _rtChannel = null;
function scheduleRefresh(){
  if(_rtTimer) return;
  _rtTimer = setTimeout(async ()=>{
    _rtTimer = null;
    if(!state.me) return;
    const ae = document.activeElement;
    const typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
    if(typing || document.querySelector('.modal-back')) { scheduleRefresh(); return; }
    dcStale();
    await render();
  }, 900);
}
function subscribeRealtime(){
  if(_rtChannel || !sb.channel) return;
  try{
    _rtChannel = sb.channel('crm-live-' + (state.me ? state.me.id : 'anon'))
      .on('postgres_changes', { event:'*', schema:'public', table:'leads' }, scheduleRefresh)
      .on('postgres_changes', { event:'*', schema:'public', table:'activities' }, scheduleRefresh)
      .subscribe();
  }catch(e){ _rtChannel = null; }
}
(async function boot(){
  applyTheme(THEME);
  applyLang(LANG);
  if(/type=(recovery|invite)/.test(INITIAL_HASH)) state.recovery = true;
  const { data:{ session } } = await sb.auth.getSession();
  if(session) { try { await loadMe(); } catch(e){} }
  render();
  if(state.me){ dcWarm(); subscribeRealtime(); idleStart(); }
  bindLogin();
  window.addEventListener('hashchange', ()=>{ CRM.closeDrawer(); scrollGuard(); render(); bindLogin(); });
  /* self-healing: nothing we render may leave the page unable to scroll */
  ['touchstart','wheel','keydown'].forEach(ev => window.addEventListener(ev, scrollGuard, { passive:true }));
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) scrollGuard(); });
  window.addEventListener('pageshow', scrollGuard);
  document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape'){ const m=document.querySelector('.modal-back'); if(m){ m.remove(); } else if(moreOpen){ closeMore(); } } });
  /* the fly-out belongs to the phone bar: never leave it open across a resize */
  window.addEventListener('resize', ()=>{ if(window.innerWidth >= 960 && moreOpen) closeMore(); });
  if (typeof _watch === 'function') _watch();
  sb.auth.onAuthStateChange((evt)=>{
    if(evt === 'SIGNED_IN' && state.me){ subscribeRealtime(); idleStart(); }
    if(evt === 'SIGNED_OUT'){ state.me=null; if(_rtChannel){ try{ sb.removeChannel(_rtChannel); }catch(e){} _rtChannel=null; } render(); } if(evt === 'PASSWORD_RECOVERY'){ state.recovery = true; render(); } });
})();
