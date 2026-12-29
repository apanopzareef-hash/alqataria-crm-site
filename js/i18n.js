/* Al Qataria CRM — i18n + theme.
   Arabic is the source language; English is a dictionary applied after render.
   Direction, font, dates and currency follow the active language. */

const LANG_KEY = 'crm.lang';
const THEME_KEY = 'crm.theme';

let LANG = localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'ar';
let THEME = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';

/* ---------------------------------------------------------------- theme */
function applyTheme(t){
  THEME = (t === 'dark') ? 'dark' : 'light';
  const root = document.documentElement;
  root.setAttribute('data-theme', THEME);
  applySkin();
  root.style.colorScheme = THEME;
  root.style.backgroundColor = THEME === 'dark' ? '#070B14' : '#F7F4ED';
  try{ localStorage.setItem(THEME_KEY, THEME); }catch(e){}
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME === 'dark' ? '#0B1424' : '#B98A2E');
  syncThemeSwitches();
}
function toggleTheme(){ applyTheme(THEME === 'dark' ? 'light' : 'dark'); }

/* the look itself is a skin, not hard-baked: one attribute picks every colour */
function applySkin(){
  const s = (window.CRM_CONFIG && window.CRM_CONFIG.skin) || 'gold';
  document.documentElement.setAttribute('data-skin', s);
}

/* the switch carries both icons; CSS shows the right one, we only relabel it */
function themeLabel(){ const dark = THEME === 'dark';
  return LANG === 'ar' ? (dark ? 'فاتح' : 'غامق') : (dark ? 'Light' : 'Dark'); }
function themeTitle(){ const dark = THEME === 'dark';
  return LANG === 'ar' ? (dark ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الغامق')
                       : (dark ? 'Switch to light mode' : 'Switch to dark mode'); }
function syncThemeSwitches(){
  document.querySelectorAll('.switch').forEach(b=>{
    b.title = themeTitle();
    b.setAttribute('aria-label', themeTitle());
    const lbl = b.querySelector('.lbl');
    if (lbl) lbl.textContent = themeLabel();
  });
}

/* ------------------------------------------------------------ theme sweep
   The new theme is drawn on from the toggle: a soft-edged circle of the new
   snapshot grows over the old one. View Transitions keep it off the layout, so
   nothing reflows. A watchdog plus skip-on-scroll mean an overlay can never be
   left behind: if the animation is interrupted the theme is already applied and
   the transition is skipped, never frozen.                                        */
const THEME_SWEEP_MS = 600;
function swapThemeAnimated(originEl){
  const next = THEME === 'dark' ? 'light' : 'dark';
  const root = document.documentElement;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || typeof document.startViewTransition !== 'function'){ applyTheme(next); return; }

  let x = Math.round(window.innerWidth / 2), y = 90;
  try{
    const r = originEl && originEl.getBoundingClientRect ? originEl.getBoundingClientRect() : null;
    if (r && r.width) { x = Math.round(r.left + r.width / 2); y = Math.round(r.top + r.height / 2); }
  }catch(e){}
  root.style.setProperty('--wipe-x', x + 'px');
  root.style.setProperty('--wipe-y', y + 'px');
  const far = Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 160);
  root.style.setProperty('--wipe-r-max', far + 'px');
  const soft = !!(window.CSS && typeof CSS.registerProperty === 'function');
  root.classList.add('theme-swapping', soft ? 'wipe-mask' : 'wipe-clip');

  let vt = null, finished = false, watchdog = null;
  function cleanup(){
    if (finished) return; finished = true;
    root.classList.remove('theme-swapping', 'wipe-mask', 'wipe-clip');
    root.style.removeProperty('--wipe-x');
    root.style.removeProperty('--wipe-y');
    root.style.removeProperty('--wipe-r-max');
    if (watchdog) clearTimeout(watchdog);
    document.removeEventListener('scroll', abort, true);
  }
  function abort(){
    try{ if (vt && vt.skipTransition) vt.skipTransition(); }catch(e){}
    cleanup();
  }
  try{
    vt = document.startViewTransition(() => { applyTheme(next); });
    if (vt && vt.finished) vt.finished.then(cleanup, cleanup);
    else setTimeout(cleanup, THEME_SWEEP_MS + 150);
  }catch(e){ applyTheme(next); cleanup(); return; }
  watchdog = setTimeout(abort, THEME_SWEEP_MS + 500);
  document.addEventListener('scroll', abort, { capture:true, passive:true });
  window.addEventListener('pagehide', cleanup, { once:true });
}

/* --------------------------------------------------------------- language */
function applyLang(l){
  LANG = l === 'en' ? 'en' : 'ar';
  localStorage.setItem(LANG_KEY, LANG);
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG === 'en' ? 'ltr' : 'rtl';
  try{ document.title = LANG === 'en'
    ? 'Al Qataria Development — Sales & leads'
    : 'القطرية للتطوير العقاري — نظام إدارة المبيعات'; }catch(e){}
  /* make sure whatever is already rendered follows the switch */
  try{ if (typeof translateDom === 'function' && document.body) translateDom(document.body); }catch(e){}
}

/* ------------------------------------------------------------------ dict */
const DICT = {
  // brand / shell
  'القطرية': 'Al Qataria',
  'للتطوير العقاري': 'Development',
  'القطرية للتطوير العقاري': 'Al Qataria Development',
  'نظام إدارة المبيعات': 'Sales & leads',
  'والليدز': 'system',
  'الرئيسية': 'Home',
  'الليدز': 'Leads',
  'القطع': 'Plots',
  'الفريق': 'Team',
  'التقارير': 'Reports',
  'التسويق': 'Marketing',
  'المشاريع': 'Projects',
  'سجل العمليات': 'Activity log',
  'الأمان': 'Security',
  'المال': 'Revenue',
  'المزيد': 'More',
  'تسجيل الخروج': 'Sign out',

  // login
  'تسجيل الدخول': 'Sign in',
  'ادخل بإيميل الشركة والباسورد.': 'Use your company email and password.',
  'البريد الإلكتروني': 'Email',
  'كلمة المرور': 'Password',
  'دخول': 'Sign in',
  'بيدخل…': 'Signing in…',
  'نسيت كلمة المرور؟': 'Forgot your password?',
  'إيميلك عشان نبعتلك رابط الاستعادة': 'Your email for the reset link',
  'ابعت رابط الاستعادة': 'Send reset link',
  'بيبعت…': 'Sending…',
  'دخول سريع للعرض:': 'Quick demo sign-in:',
  'مندوب مبيعات': 'Sales rep',
  'مدير مبيعات': 'Sales manager',
  'المالك': 'Owner',
  'أدمن': 'Admin',
  'مالك': 'Owner',
  'نسخة تجريبية — بيانات وهمية للعرض فقط': 'Demo build — sample data only',
  'نسخة تجريبية ببيانات وهمية — مبنية على قاعدة بيانات حقيقية بصلاحيات على مستوى الصفوف.':
    'Demo build with sample data, running on a real database with row-level security.',
  'الليدز، مراحل البيع، القطع، والمتابعات — كلها في مكان واحد، وكل مندوب بيشوف شغله هو بس.':
    'Leads, pipeline, plots and follow-ups in one place — each rep only sees their own work.',
  'قطع — مطروح': 'Plots — Matrouh',
  'مساحة القطعة': 'Plot area',
  'مندوبين': 'Reps',
  'لو الإيميل ده مسجّل عندنا، الرابط في السكة': 'If that email is registered, the link is on its way',
  'مقدرتش أبعت الرابط: ': 'Could not send the link: ',

  // password / invite landing
  'كلمة مرور جديدة': 'New password',
  'أهلاً بيك في الفريق': 'Welcome to the team',
  'اكتب كلمة مرور جديدة لحسابك.': 'Choose a new password for your account.',
  'اختار كلمة المرور بتاعتك وابدأ شغل.': 'Pick your password and get started.',
  'تعيين كلمة المرور': 'Set your password',
  'اختار باسورد جديد وقوي.': 'Choose a strong new password.',
  'دي أول مرة تدخل، فاختار باسورد.': 'First sign-in — choose your password.',
  'كلمة المرور الجديدة': 'New password',
  'تأكيد كلمة المرور': 'Confirm password',
  'حفظ كلمة المرور': 'Save password',
  'بيحفظ…': 'Saving…',
  'كلمتين المرور مش متطابقين': 'Passwords do not match',
  'لازم ٨ حروف على الأقل': 'At least 8 characters',
  'تم حفظ كلمة المرور': 'Password saved',
  'مقدرتش أحفظ كلمة المرور': 'Could not save the password',

  // home
  'شغلك إنت بس': 'Your work only',
  'كل الفريق': 'Whole team',
  '+ ليد جديد': '+ New lead',
  'إجمالي الليدز': 'Total leads',
  'لسه شغالين': 'still open',
  'جديد': 'New',
  'محتاج تواصل أول': 'needs first contact',
  'متابعة اليوم': 'Due today',
  'متأخرة': 'Overdue',
  'تم البيع': 'Won',
  'تحويل': 'conversion',
  'التعاقدات': 'Deals',
  'إجمالي قيمة التعاقدات': 'Contracted value',
  'إجمالي العمولات': 'Total commission',
  'تعاقد': 'deals',
  '0.7% لكل تعاقد': '0.7% per deal',
  'المتابعات المستحقة': 'Due follow-ups',
  'مفيش متابعات مستحقة': 'Nothing due',
  'كل حاجة متظبطة النهاردة': 'Everything is on track today',
  'خط البيع': 'Pipeline',
  'أداء الفريق': 'Team performance',
  'كل المندوبين': 'All reps',
  'المندوب': 'Rep',
  'شغال عليها': 'Open',
  'متابعة اليوم ': 'Due today ',

  // leads list
  'ابحث بالاسم أو الرقم': 'Search by name or phone',
  'الكل': 'All',
  'مفيش نتايج': 'No results',
  'جرّب فلتر تاني أو ابحث برقم مختلف': 'Try another filter or a different number',
  '— الخاصين بيك': '— assigned to you',
  '— كل الفريق': '— whole team',
  'غير مسند': 'Unassigned',
  'بدون متابعة': 'No follow-up',
  'متابعة اليوم': 'Due today',

  // lead detail
  'رجوع': 'Back',
  'اتصال': 'Call',
  'واتساب': 'WhatsApp',
  '+ ملاحظة': '+ Note',
  'مرحلة البيع': 'Pipeline stage',
  'البيانات': 'Details',
  'المصدر': 'Source',
  'القطعة': 'Plot',
  'تاريخ الإضافة': 'Created',
  'ميعاد المتابعة': 'Next follow-up',
  'ملاحظات': 'Notes',
  'مسند إلى': 'Assigned to',
  '— غير مسند —': '— Unassigned —',
  '— أنا —': '— Me —',
  'حفظ الملاحظات': 'Save notes',
  'المرفقات': 'Attachments',
  'حد أقصى ١٠ ميجا للملف': 'max 10 MB per file',
  '+ ارفع ملف': '+ Upload file',
  'صور أو PDF أو Word/Excel — الملفات خاصة': 'Images, PDF, Word or Excel — private files',
  'مفيش مرفقات': 'No attachments yet',
  'ارفع عقد أو صورة بطاقة أو أي ورقة على الليد': 'Upload a contract, ID or any document for this lead',
  'تحميل': 'Download',
  'حذف': 'Delete',
  'النشاط': 'Activity',
  '📞 مكالمة': '📞 Call',
  '💬 واتساب': '💬 WhatsApp',
  '🤝 مقابلة': '🤝 Meeting',
  'إضافة ملاحظة سريعة': 'Add a quick note',
  'اكتب اللي حصل…': 'What happened?',
  'إضافة': 'Add',
  'مفيش نشاط مسجّل': 'No activity yet',
  'أول ما تكلم العميل سجّل مكالمة أو ملاحظة': 'Log a call or a note after you talk to the lead',
  'تم التواصل': 'Contacted',
  'مؤهل': 'Qualified',
  'زيارة موقع': 'Site visit',
  'تفاوض': 'Negotiation',
  'محجوز': 'Reserved',
  'خسرناه': 'Lost',

  // sources
  'فيسبوك': 'Facebook',
  'إحالة': 'Referral',
  'اتصال مباشر': 'Direct call',
  'أخرى': 'Other',

  // plots
  'مشروع مطروح — ': 'Matrouh project — ',
  ' قطعة على النيو كورنيش': ' plots on the New Corniche',
  'متاحة': 'Available',
  'محجوزة': 'Reserved',
  'مبيعة': 'Sold',
  'إجمالي قيمة البلوك': 'Block value',
  'العميل': 'Client',
  'تغيير حالة القطع متاح لمدير المبيعات والمالك فقط.': 'Only managers and the owner can change plot status.',

  // team
  'مستخدم': 'users',
  '+ أضف مستخدم': '+ Add user',
  'الدور': 'Role',
  'نشط': 'Active',
  'موقوف': 'Disabled',
  'ليدز': 'Leads',
  'رابط الدخول': 'Access link',
  'لينك دخول': 'Sign-in link',
  '«أضف مستخدم» بيعمل لينك دعوة جاهز تبعته للمندوب على واتساب، وهو يختار باسورده بنفسه. و«لينك دخول» بيعمل لينك جديد لأي حد نسى باسورده. مفيش إيميلات بتتبعت من النظام.':
    '"Add user" creates an invite link you can send on WhatsApp — the rep picks their own password. "Sign-in link" issues a fresh link for anyone who forgot theirs. No emails are sent.',
  'تعديل الأدوار متاح للأدمن والمالك فقط.': 'Only admins and the owner can change roles.',

  // reports
  '٣٠ يوم': '30 days',
  '٩٠ يوم': '90 days',
  'كل الفترة': 'All time',
  'نسبة التحويل': 'Conversion',
  'من إجمالي الليدز': 'of total leads',
  'متابعات متأخرة': 'Overdue',
  'محتاجة تدخل': 'need attention',
  'خسرناهم': 'Lost',
  'الأداء لكل مندوب': 'Performance by rep',
  'المراحل': 'Stages',
  'مصادر الليدز': 'Lead sources',
  'المتابعات المتأخرة': 'Overdue follow-ups',
  'مفيش متابعات متأخرة': 'No overdue follow-ups',
  'الفريق ملتزم': 'The team is on top of it',
  'التحويل': 'Conv.',

  // money
  'طريقة السداد': 'Payment plan',
  'قيمة التعاقد': 'Deal value',
  'العمولة': 'Commission',
  'التاريخ': 'Date',
  ' تعاقد — أرقام حقيقية من قاعدة البيانات': ' deals — live from the database',
  'الأرقام دي متاحة للمالك بس — المندوب ومدير المبيعات بياخدوا "permission denied" من قاعدة البيانات لو حاولوا يقرأوها.':
    'These numbers are owner-only — reps and managers get "permission denied" from the database itself.',

  // modals
  'ليد جديد': 'New lead',
  'الاسم *': 'Name *',
  'الموبايل *': 'Phone *',
  'المرحلة': 'Stage',
  'حفظ الليد': 'Save lead',
  'إلغاء': 'Cancel',
  'الاسم': 'Name',
  'إضافة مستخدم': 'Add user',
  'الإيميل *': 'Email *',
  'اعمل لينك الدعوة': 'Create invite link',
  'لينك دعوة': 'Invite link',
  'استيراد': 'Import',
  'حساب بباسورد مؤقت': 'Temp password account',
  'باسورد مؤقت': 'Temp password',
  'مش لازم الإيميل ده يشتغل — مفيش أي رسالة بتتبعت عليه. المهم إنه يكون فريد.': "The email doesn't need to work — nothing is sent to it. It only has to be unique.",
  'باسورد مؤقت — بيتعرض مرة واحدة': 'Temporary password — shown once',
  'بيعمل اللينك…': 'Creating link…',
  'اللينك': 'Link',
  'اللينك صالح مرة واحدة، وبيخلص بعد ساعة.': 'The link works once and expires after an hour.',
  'انسخ اللينك': 'Copy link',
  'ابعته واتساب': 'Send on WhatsApp',
  'تمام': 'Done',
  'اللينك اتنسخ': 'Link copied',
  'مقدرتش أطلع اللينك': 'Could not create the link',
  'ابعت اللينك ده للمندوب على واتساب. أول ما يفتحه هيختار باسورده بنفسه.':
    'Send this link to the rep on WhatsApp — they pick their own password when they open it.',
  'ابعت اللينك ده للمستخدم. أول ما يفتحه هيختار باسورد جديد.':
    'Send this link to the user — they set a new password when they open it.',

  // toasts
  'تم تحديث المرحلة': 'Stage updated',
  'تم تحديث المتابعة': 'Follow-up updated',
  'تم إسناد الليد': 'Lead reassigned',
  'تم حفظ الملاحظات': 'Notes saved',
  'تم تسجيل ': 'Logged: ',
  'تمت الإضافة': 'Added',
  'اكتب الملاحظة الأول': 'Write the note first',
  'تم رفع الملف': 'File uploaded',
  'مقدرتش أفتح الملف': 'Could not open the file',
  'تم حذف الملف': 'File deleted',
  'تحذف الملف؟': 'Delete this file?',
  'فشل الرفع: ': 'Upload failed: ',
  'فشل الحفظ: ': 'Save failed: ',
  'فشل الحذف: ': 'Delete failed: ',
  'الحد الأقصى ١٠ ميجا': 'Max 10 MB',
  'بيرفع…': 'Uploading…',
  'تم إضافة الليد': 'Lead created',
  'الاسم والموبايل مطلوبين': 'Name and phone are required',
  'تم تحديث حالة القطعة': 'Plot updated',
  'تم تغيير الدور': 'Role updated',
  'تم تفعيل المستخدم': 'User enabled',
  'تم إيقاف المستخدم': 'User disabled',
  'مكالمة': 'Call',
  'رسالة واتساب': 'WhatsApp message',
  'مقابلة': 'Meeting',
  'حصل خطأ': 'Something went wrong',
  'حصل خطأ: ': 'Error: ',

  // permission walls
  'مش مسموح': 'Not allowed',
  'الصفحة دي للمدير والمالك بس.': 'This page is for managers and the owner.',
  'التقارير للمدير والمالك بس.': 'Reports are for managers and the owner.',
  'شاشة المال للمالك فقط. قاعدة البيانات نفسها بترفض قراءة التعاقدات لأي دور تاني.':
    'Revenue is owner-only — the database itself refuses to read deals for any other role.',
  'مش قادر أحمّل الصفحة': 'Could not load the page',
  'بتحميل…': 'Loading…',
  'بتحميل الليدز…': 'Loading leads…',
  'بتحميل الليد…': 'Loading lead…',
  'بتحميل القطع…': 'Loading plots…',
  'بتحميل الفريق…': 'Loading team…',
  'بتحميل التعاقدات…': 'Loading deals…',
  'بنجهز التقارير…': 'Building reports…'
};

/* dynamic patterns (applied when lang = en) */
const PATTERNS = [
  [/^أهلاً (.+)$/, (m) => `Welcome, ${m[1]}`],
  [/^(\d+) ليد$/, (m) => `${m[1]} leads`],
  [/^(\d+) مستخدم$/, (m) => `${m[1]} users`],
  [/^(\d+) تعاقد$/, (m) => `${m[1]} deals`],
  [/^(\d+) قطعة$/, (m) => `${m[1]} plots`],
  [/^(\d+) مندوب مبيعات$/, (m) => `${m[1]} reps`],
  [/^آخر (\d+) يوم$/, (m) => `Last ${m[1]} days`],
  [/^(\d+) ليد — (.+)$/, (m) => `${m[1]} leads — ${t(m[2])}`],
  [/^متابعة اليوم (\d+)$/, (m) => `Due today ${m[1]}`],
  [/^متأخرة (\d+)$/, (m) => `Overdue ${m[1]}`],
  [/^متأخرة (.+)$/, (m) => `Overdue ${m[1]}`],
  [/^(\d+) لسه شغالين$/, (m) => `${m[1]} still open`],
  [/^(\d+) متأخرة$/, (m) => `${m[1]} overdue`],
  [/^(\d+)% تحويل$/, (m) => `${m[1]}% conversion`],
  [/^شغال عليها (\d+)$/, (m) => `${m[1]} in progress`],
  [/^(.+) · (.+)$/, (m) => `${t(m[1])} · ${t(m[2])}`],
  [/^لينك دعوة (.+)$/, (m) => `Invite link ${m[1]}`],
  [/^لينك دخول (.+)$/, (m) => `Sign-in link ${m[1]}`],
  [/^(.+) ليـد$/, (m) => `${m[1]} leads`]
];

/* translate a single string */
function t(s){
  if (LANG === 'ar' || !s) return s;
  const key = String(s).trim();
  if (DICT[key]) return DICT[key];
  for (const [re, fn] of PATTERNS){
    const m = key.match(re);
    if (m) return fn(m);
  }
  if (/[\u0600-\u06FF]/.test(key)){
    MISSES.set(key, (MISSES.get(key) || 0) + 1);
  }
  return s;
}
/* anything that stayed Arabic in English mode — the audit reads this */
const MISSES = new Map();
function i18nMisses(){ return [...MISSES.entries()].sort((a,b)=>b[1]-a[1]).map(([s,n])=>({s,n})); }

/* translate everything inside a rendered subtree */
const ATTRS = ['placeholder', 'title', 'aria-label', 'data-th', 'alt'];
function translateDom(root){
  if (LANG === 'ar' || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/;
  for (const node of nodes){
    const parent = node.parentElement;
    if (parent && SKIP.test(parent.tagName)) continue;
    const raw = node.nodeValue;
    const key = raw.trim();
    if (!key) continue;
    if (!/[\u0600-\u06FF\u0660-\u0669]/.test(key)) continue;
    const out = t(key);
    if (out !== key){
      node.nodeValue = raw.replace(key, out);
    } else if (!/[\u0600-\u06FF]/.test(key)){
      /* stored text that is only arabic-indic digits (dates) reads as latin here */
      node.nodeValue = raw.replace(/[\u0660-\u0669]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    }
  }
  root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el => {
    ATTRS.forEach(a => {
      const v = el.getAttribute(a);
      if (v && /[\u0600-\u06FF]/.test(v)){
        const tr = t(v.trim());
        if (tr !== v.trim()) el.setAttribute(a, tr);
      }
    });
  });
}

/* ------------------------------------------------------- formatting by lang */
/* aliases used across views */
const money = (n) => fmtMoney(n);
const num   = (n) => fmtNum(n);
function fmtMoney(n){
  const v = new Intl.NumberFormat(LANG === 'ar' ? 'en-US' : 'en-US').format(Math.round(Number(n || 0)));
  return LANG === 'ar' ? `${v} ج.م` : `EGP ${v}`;
}
function fmtNum(n){ return new Intl.NumberFormat('en-US').format(Number(n || 0)); }
function arDigits(str){ return String(str).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); }
function dmy(iso){
  if (!iso) return '—';
  const d = new Date(iso.length <= 10 ? iso + 'T12:00:00' : iso);
  if (isNaN(d)) return '—';
  const p2 = n => String(n).padStart(2,'0');
  return `${p2(d.getDate())}/${p2(d.getMonth()+1)}/${d.getFullYear()}`;
}
function fmtDate(iso){
  const out = dmy(iso);
  return LANG === 'ar' && out !== '—' ? arDigits(out) : out;
}
function fmtDateTime(iso){
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  const p2 = n => String(n).padStart(2,'0');
  const out = `${dmy(iso)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  return LANG === 'ar' ? arDigits(out) : out;
}

/* --------------------------------------------------- extra coverage (v2) */
Object.assign(DICT, {
  'الخاصين بيك':'assigned to you','كل الفريق':'whole team',
  'مستخدم':'users','مندوب مبيعات':'sales rep',
  'فيسبوك':'Facebook','واتساب':'WhatsApp','معرض':'Showroom','إحالة':'Referral','اتصال مباشر':'Direct call','أخرى':'Other',
  'متاحة':'Available','محجوزة':'Reserved','مبيعة':'Sold',
  'العميل:':'Client:','بتحميل القطع…':'Loading plots…','بتحميل الفريق…':'Loading team…','بتحميل…':'Loading…',
  'إجمالي قيمة البلوك':'Block value',
  'تغيير حالة القطع متاح لمدير المبيعات والمالك فقط.':'Changing plot status is for the sales manager and owner only.',
  'مش مسموح':'Not allowed','الصفحة دي للمدير والمالك بس.':'This page is for the manager and owner only.',
  'مندوب مبيعات':'Sales rep','مدير مبيعات':'Sales manager','أدمن':'Admin','مالك':'Owner',
  'جديد':'New','تم التواصل':'Contacted','مؤهل':'Qualified','زيارة موقع':'Site visit','تفاوض':'Negotiation',
  'محجوز':'Reserved','تم البيع':'Won','خسرناه':'Lost',
  'على كل المشاريع':'across all projects','مستنية النهاردة':'scheduled','فات معادها':'past due',
  'اتقفلوا بنجاح':'closed won','اتقفلوا بخسارة':'closed lost','في الفترة المختارة':'in the selected period',
  'عدد التعاقدات':'Deals count','تعاقد مقفول':'closed deals',
  'إجمالي المشروع':'Project total','جاهزة للبيع':'ready to sell','قيد الحجز':'on hold','اتقفلت بالبيع':'closed',
  'إجمالي':'total','المشاريع':'Projects','كل المشاريع':'All projects','مشروع':'Project','الوحدات':'Units','وحدة':'unit',
  'افتح المشروع':'Open project','ليدز المشروع':'Project leads','قيمة الوحدات':'Units value','على المشروع ده':'in this project',
  'كل مشروع ليه وحداته وليداته لوحده':'Every project has its own units and leads',
  'مفيش مشاريع لسه':'No projects yet','الأدمن يضيف أول مشروع':'An admin adds the first project',
  'مفيش وحدات في المشروع ده':'No units in this project','مفيش ليدز على المشروع ده':'No leads in this project',
  'المشروع *':'Project *','الوحدة':'Unit','القطعة':'Unit','القطعة *':'Unit *',
  'الليد اتغيّر من حد تاني — بنحدّث الشاشة':'This lead changed by someone else - refreshing',
  'آخر الليدز':'Recent leads','كل الليدز':'All leads','الكل':'All','بدون متابعة':'No follow-up',
  'أداء الفريق':'Team performance','كل المندوبين':'All reps','التعاقدات':'Deals','للمالك فقط':'Owner only',
  'إجمالي قيمة التعاقدات':'Total deal value','إجمالي العمولات':'Total commission','لكل تعاقد':'per deal',
  'القطرية':'Al Qataria','للتطوير العقاري':'Development','الرئيسية':'Home','الليدز':'Leads','القطع':'Plots',
  'تسجيل الخروج':'Sign out','القطرية للتطوير العقاري':'Al Qataria Development'
});
PATTERNS.unshift(
  [/^(\d+) محجوزة$/, (m) => `${m[1]} reserved`],
  [/^(\d+) متاحة$/, (m) => `${m[1]} available`],
  [/^(\d+) وحدة$/, (m) => `${m[1]} units`],
  [/^(\d+) مشروع · (\d+) وحدة$/, (m) => `${m[1]} projects · ${m[2]} units`],
  [/^(\d+) مبيعة$/, (m) => `${m[1]} sold`],
  [/^(\d+) مستخدم — (\d+) مندوب مبيعات$/, (m) => `${m[1]} users — ${m[2]} sales reps`],
  [/^(\d+) ليد — كل الفريق$/, (m) => `${m[1]} leads — whole team`],
  [/^(\d+) ليد — الخاصين بيك$/, (m) => `${m[1]} leads — assigned to you`],
  [/^· (.+)$/, (m) => `· ${t(m[1])}`],
  [/^(.+) \((\d+)\)$/, (m) => `${t(m[1])} (${m[2]})`],
  [/^(.+) م² · سعر المتر (.+) ج\.م$/, (m) => `${m[1]} m² · ${m[2]} EGP/m²`],
  [/^مشروع مطروح — (\d+) قطعة على النيو كورنيش$/, (m) => `Matrouh project — ${m[1]} plots on the New Corniche`],
  [/^مشروع مطروح — (\d+) قطعة$/, (m) => `Matrouh project — ${m[1]} plots`],
  [/^مشروع مطروح$/, () => 'Matrouh project'],
  [/^النيو كورنيش$/, () => 'New Corniche']
);

/* live translation for async re-renders, modals and toasts */
let _tr = false, _pend = false;
function _scheduleTranslate(){
  if (LANG === 'ar' || _tr || _pend) return;
  _pend = true;
  requestAnimationFrame(()=>{
    _pend = false; _tr = true;
    try { translateDom(document.body); } catch(e){}
    _tr = false;
  });
}
function _watch(){
  new MutationObserver(_scheduleTranslate).observe(document.body, { childList:true, subtree:true, characterData:true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _watch); else _watch();

/* public helper so other modules never shadow the translator */
function translateText(msg){ try{ return t(String(msg)); }catch(e){ return String(msg); } }

/* ---------------------------------------------------------------- v57 sweep
   Full English coverage: nav, security, team, audit, reports, exports.        */
Object.assign(DICT, {
  /* shell + nav */
  'الأمان':'Security',
  'سجل العمليات':'Audit log',
  'القائمة':'Menu',
  'اللغة':'Language',
  'مدير النظام':'Super admin',
  'نسخة تجريبية — بيانات وهمية للعرض فقط':'Demo build — sample data only',

  /* security screen */
  'خطوة أمان أخيرة':'One last security step',
  'حسابك من الإدارة، فلازم تفعّل التحقق بخطوتين قبل ما تبدأ الشغل. دقيقة واحدة وخلاص.':
    'This is an admin account, so two-step verification is required before you start. It takes a minute.',
  'فعّل التحقق بخطوتين':'Turn on two-step verification',
  'حسابك من الإدارة أو المالك، والتفعيل إجباري في نسخة الإنتاج.':
    'This is an admin or owner account — enrollment is mandatory in the production build.',
  'أو اكتب المفتاح في التطبيق يدويًا:':'Or type the key into the app manually:',
  'أو اكتب المفتاح ده في التطبيق يدويًا:':'Or type this key into the app manually:',
  'الكود من التطبيق':'Code from the app',
  'فعّل وادخل':'Enable and continue',
  'ابدأ التفعيل':'Start setup',
  'مش قادر تفعّل دلوقتي؟ السوبر أدمن يقدر يعمل إعفاء مؤقت لحسابك من شاشة الفريق، والإعفاء بيتسجل في سجل العمليات.':
    'Cannot enroll right now? A super admin can grant a temporary exemption from the team screen, and it is written to the audit log.',
  'أكواد الاسترجاع':'Recovery codes',
  'أكواد استرجاع جديدة':'New recovery codes',
  'نزّل الأكواد':'Download codes',
  'حفظتهم':'I saved them',
  'كود استرجاع':'Recovery code',
  'اكتب واحد من أكواد الاسترجاع اللي حفظتها وقت التفعيل. الكود بيستخدم مرة واحدة وبيشيل التحقق بخطوتين من حسابك.':
    'Enter one of the recovery codes you saved when you enrolled. Each code works once and removes two-step verification from your account.',
  'استخدم الكود':'Use the code',
  'اكتب الكود':'Enter the code',
  'الكود غلط أو اتستخدم قبل كده':'That code is wrong or already used',
  'اتشال التحقق بخطوتين — ادخل بالباسورد وفعّله تاني':
    'Two-step verification removed — sign in with your password and set it up again',
  'كود التحقق':'Verification code',
  'حسابك عليه تحقق بخطوتين. افتح تطبيق المصادقة واكتب الكود الست أرقام.':
    'Two-step verification is on for this account. Open your authenticator app and enter the 6-digit code.',
  'تحقق بخطوتين':'Two-step verification',
  'الكود بيتغير كل ٣٠ ثانية.':'The code changes every 30 seconds.',
  'الكود':'Code',
  'عندك كود استرجاع؟':'Have a recovery code?',
  'الكود غلط، جرّب الكود اللي بعده':'Wrong code — try the next one',
  'بنجهز إعدادات الأمان':'Loading security settings…',
  'مش قادر أقرأ إعدادات الحساب':'Could not read the account settings',
  'تطبيق مصادقة':'Authenticator app',
  'مفعّل':'On',
  '١) امسح الكود':'1) Scan the code',
  '٢) اكتب الكود اللي ظهر في التطبيق':'2) Enter the code the app shows',
  'فعّل':'Enable',
  'التحقق بخطوتين بيحمي حسابك لو حد عرف الباسورد. بنستخدم تطبيق مصادقة على تليفونك — أي تطبيق بيدعم أكواد التحقق المؤقتة.':
    'Two-step verification protects the account if someone learns the password. We use an authenticator app on your phone — any app that supports time-based codes.',
  'التحقق بخطوتين وتأمين حسابك.':'Two-step verification and account security.',
  'مش مفعّل على حسابك.':'Not enabled on this account.',
  'كود صالح':'codes left',
  'مفيش أكواد صالحة. اعمل أكواد جديدة واحفظها.':'No valid codes left. Generate new ones and save them.',
  'إلغاء التفعيل':'Turn off',
  'اتلغى':'Turned off',
  'مش قادر ألغي: ':'Could not turn it off: ',
  'متأكد إنك عايز تلغي التحقق بخطوتين؟':'Turn off two-step verification?',
  'هنعمل ١٠ أكواد جديدة، والأكواد القديمة هتبطل. نكمل؟':
    'This creates 10 new codes and invalidates the old ones. Continue?',
  'اكتب ٦ أرقام':'Enter 6 digits',
  'مش قادر أبدأ التفعيل: ':'Could not start setup: ',
  'التحقق بخطوتين اتفعّل':'Two-step verification is on',
  'الكود غلط أو حصلت مشكلة: ':'Wrong code, or something went wrong: ',
  'مش قادر: ':'Could not: ',
  'صفّر 2FA':'Reset 2FA',
  'إعفاء 2FA':'Exempt from 2FA',
  'شيل الإعفاء':'Remove exemption',
  'معفي من 2FA':'2FA exempt',
  'إيميل إعادة تعيين':'Reset email',
  'لينك دخول':'Sign-in link',
  'المستخدم ده مش عليه إيميل':'That user has no email',
  'فشل إنشاء اللينك':'Could not create the link',
  'الإيميل مش متاح (سيرفر الإيميل الافتراضي أو دومين تجريبي)':
    'Email is not available (default mail server or a test domain)',
  'بنعمل لينك إعادة تعيين بدله':'Creating a reset link instead',
  'إيميل إعادة التعيين اتبعت لـ ':'Reset email sent to ',
  'لينك إعادة تعيين ':'Reset link ',
  'مش قادر أبعت الإيميل ولا أعمل لينك: ':'Could not send the email or create a link: ',
  'اكتب الإيميل':'Enter the email',
  'إعفاء مؤقت من التحقق بخطوتين لحساب ':'Temporary two-step exemption for ',
  'اكتب السبب (بيتسجل في سجل العمليات):':'Reason (recorded in the audit log):',
  'هنشيل الإعفاء من حساب ':'Remove the exemption from ',
  '؟ هيتطلب منه تفعيل التحقق بخطوتين.':'? They will have to enroll in two-step verification.',
  'اتعمل إعفاء مؤقت':'Temporary exemption granted',
  'اتشال الإعفاء':'Exemption removed',
  'هنشيل تطبيق التحقق بخطوتين من حساب ':'Remove the authenticator from ',
  'عامل تحقق من الحساب':'an authenticator on the account',
  'الحساب أصلاً مش مفعّل عليه تحقق بخطوتين':'The account has no two-step verification on',
  'الباسورد نفسه مش هيتغير ولا هيتعرض لحد. نكمل؟':
    'The password itself is not changed or shown to anyone. Continue?',
  'مش قادر يفعّل دلوقتي':'Cannot enroll right now',
  'فشل':'failed',

  /* audit log */
  'بنجيب السجل':'Loading the log',
  'مش قادر أقرأ السجل':'Could not read the log',
  'السجل فاضي':'The log is empty',
  'سجل العمليات للأدمن ومدير النظام بس.':'The audit log is for admins and super admins only.',
  'إنشاء':'Created',
  'تعديل':'Edited',
  'قطع':'Plots',
  'مرفقات':'Attachments',
  'متابعة':'Follow-up',

  /* reports + exports */
  'تصدير':'Export',
  'تقرير المبيعات':'Sales report',
  'تاريخ التصدير':'Exported',
  'المؤشر':'Metric',
  'القيمة':'Value',
  'التقرير':'Report',
  'اتنزل':'downloaded',
  'المتصفح منع النافذة':'The browser blocked the window',
  'اسمح بالـ':'Allow ',
  'عدد الليدز':'Leads count',
  'افتح التقارير الأول':'Open the reports first',
  'ج.م':'EGP',

  /* misc */
  'اكتب إيميلك الأول':'Type your email first',
  'قفلنا الجلسة بعد خمول. ادخل تاني وأي شغل محفوظ هتلاقيه زي ما هو.':
    'We locked the session after a period of inactivity. Sign in again — everything you saved is still there.',
  'أنا موجود':'I am here',
  'فيه فورم مفتوح لسه متحفظش — احفظه دلوقتي أو اضغط «أنا موجود».':
    'A form is open and unsaved — save it now, or tap "I am here".',
  'لو مش شغال، سجّل خروج تلقائي.':'If you are away, you will be signed out.',
  'ابدأ بأول ليد':'Start with your first lead',
  'مش قادر أفتح الملف':'Could not open the file',
  'فشل الحذف: ':'Delete failed: ',
  'ك.ب':'KB',
  'م.ب':'MB',
  'الليد اتغيّر من حد تاني — بنحدّث الشاشة':'This lead changed by someone else — refreshing'
});
PATTERNS.push(
  [/^الجلسة هتقفل بعد (.+)$/, (m) => `Session locks in ${m[1]}`],
  [/^فاضل (\d+) كود صالح — (.+)$/, (m) => `${m[1]} codes left — ${t(m[2])}`],
  [/^اتضاف (.+)$/, (m) => `Added ${m[1]}`],
  [/^هنشيل الإعفاء من حساب (.+)\؟ هيتطلب منه تفعيل التحقق بخطوتين\.$/, (m) => `Remove the exemption from ${m[1]}? They will have to enroll in two-step verification.`],
  [/^هنشيل تطبيق التحقق بخطوتين من حساب (.+)\؟$/, (m) => `Remove the authenticator from ${m[1]}?`],
  [/^إعفاء مؤقت من التحقق بخطوتين لحساب (.+)$/, (m) => `Temporary two-step exemption for ${m[1]}`],
  [/^مش قادر ألغي: (.+)$/, (m) => `Could not turn it off: ${m[1]}`],
  [/^مش قادر: (.+)$/, (m) => `Could not: ${m[1]}`],
  [/^آخر (\d+) يوم$/, (m) => `Last ${m[1]} days`]
);

Object.assign(DICT, {
  'التحقق بخطوتين':'Two-step verification',
  '(حد أقصى ١٠ ميجا للملف)':'(max 10 MB per file)',
  'آخر ٢٠٠ عملية على الليدز والتعاقدات والقطع والمستخدمين. مين عمل إيه وامتى.':
    'The last 200 changes to leads, deals, plots and users — who did what, and when.',
  'أول ما حد يعدل ليد أو تعاقد هيظهر هنا':'The first change to a lead or deal shows up here',
  'الأدمن يضيف الوحدات':'An admin adds the units',
  'الأدمن يضيف أول مشروع':'An admin adds the first project',
  'بنجهز إعدادات الأمان…':'Loading security settings…',
  'بنجيب السجل…':'Loading the log…',
  'تأكيد':'Confirm',
  'ليد':'lead',
  'مفيش ليدز لسه':'No leads yet',
  'كل كود بيستخدم مرة واحدة وبيشيل التحقق بخطوتين من حسابك لو التليفون ضاع.':
    'Each code works once and removes two-step verification from your account if you lose your phone.',
  'الأكواد دي هتظهر مرة واحدة بس — نزّلها أو اكتبها في مكان آمن دلوقتي.':
    'These codes are shown only once — download them or write them down somewhere safe now.',
  '· مفعّل':'· On',
  'نشط':'Active'
});
PATTERNS.push([/^(\d+) تعاقد — أرقام حقيقية من قاعدة البيانات$/, (m) => `${m[1]} deals — live from the database`]);

/* stored activity text written in Arabic at the time — readable in English too */
function stageName(k){
  try{ const s = (typeof STAGES !== 'undefined') ? STAGES.find(x => x.k === k) : null; return s ? t(s.ar) : k; }
  catch(e){ return k; }
}
Object.assign(DICT, {
  'اسم المندوب':'Rep name',
  'اسم العميل':'Client name',
  'ابحث بالاسم أو الرقم':'Search by name or phone',
  'تفاصيل عن العميل، احتياجه، اعتراضاته…':'About the client, what they need, their objections…',
  'اكتب اللي حصل…':'What happened?',
  'العميل بيسأل عن…':'Client asked about…',
  'الأرقام دي متاحة للمالك بس — المندوب ومدير المبيعات قاعدة البيانات نفسها بترفض تقرأها ليهم.':
    'These numbers are owner-only — the database itself refuses to read them for reps and managers.'
});
PATTERNS.push(
  [/^تغيير المرحلة: (\S+) ← (\S+) — (.+)$/, (m) => `Stage: ${stageName(m[1])} → ${stageName(m[2])} — ${m[3]}`],
  [/^تغيير المرحلة: (\S+) ← (\S+)$/, (m) => `Stage: ${stageName(m[1])} → ${stageName(m[2])}`],
  [/^تغيير المتابعة: (.+)$/, (m) => `Follow-up: ${m[1]}`]
);
Object.assign(DICT, {
  'إغلاق':'Close',
  'م²':'m²',
  'مش قادر أقرأ البيانات':'Could not read the data',
  'مفيش حاجة هنا':'Nothing here',
  'الليدز اللي وصلوا للبيع':'leads that reached a sale'
});
