/* Al Qataria CRM — «مساعد الماركتنج / Marketing assistant»: admin-only dashboard.
   Sample data only until Meta/Google Ads + the CRM are wired together; every
   number on screen says so. Metric definitions and ranges come from
   marketing-metrics-spec.md (sources listed at the bottom of the screen).
   Charts are hand-drawn SVG — no library, no animation loop, no rAF. */
const ML = (a, e) => (typeof LANG !== 'undefined' && LANG === 'en') ? e : a;

const MKT = {
  plan: { spend: 45000, leads: 200, contracts: 2, cpl: 130 },
  ceil: { cpl: 130, cq: 283, contract: 21600 },
  weeks: { labels: ['أسبوع ١','أسبوع ٢','أسبوع ٣','أسبوع ٤','أسبوع ٥','أسبوع ٦'],
           labelsEn: ['W1','W2','W3','W4','W5','W6'],
           spend: [5600, 6200, 6800, 7400, 7900, 8100],
           leads: [22, 25, 28, 31, 34, 36] },
  ch: [
    { id:'meta',  ar:'ميتا — فيسبوك + إنستجرام', en:'Meta — Facebook + Instagram', spend:28000, imp:190000, clicks:4700, leads:112, q:49, visits:11, deals:1, series:[14,16,18,20,21,23] },
    { id:'google',ar:'جوجل — بحث',                en:'Google — search',              spend:9000,  imp:26000,  clicks:1150, leads:29,  q:21, visits:6,  deals:0, series:[4,4,5,5,5,6] },
    { id:'tiktok',ar:'تيك توك',                    en:'TikTok',                       spend:3500,  imp:140000, clicks:2600, leads:21,  q:4,  visits:1,  deals:0, series:[2,3,4,4,4,4] },
    { id:'wa',    ar:'واتساب — كليك تو شات',        en:'WhatsApp — click to chat',      spend:1500,  imp:9000,   clicks:78,   leads:14,  q:7,  visits:2,  deals:0, series:[2,2,2,3,3,2] }
  ],
  sub: [
    { ch:{ar:'ميتا',en:'Meta'},    nm:{ar:'بروبكتنج — برود',en:'Prospecting — broad'},        spend:18200, leads:74, q:31, visits:7, freq:3.1, v:'ok'   },
    { ch:{ar:'ميتا',en:'Meta'},    nm:{ar:'ريتارجتنج — ١٤ يوم',en:'Retargeting — 14 days'},    spend:5600,  leads:26, q:14, visits:3, freq:5.2, v:'warn' },
    { ch:{ar:'ميتا',en:'Meta'},    nm:{ar:'فيلا الساحل — Broad',en:'North Coast villa — broad'},spend:4200, leads:12, q:4,  visits:1, freq:4.6, v:'bad'  },
    { ch:{ar:'جوجل',en:'Google'},  nm:{ar:'كلمات المشروع',en:'Project keywords'},              spend:5100,  leads:18, q:14, visits:4, freq:null,v:'ok'   },
    { ch:{ar:'جوجل',en:'Google'},  nm:{ar:'كلمات عامة — شقق للبيع',en:'Generic — apartments'}, spend:3900,  leads:11, q:7,  visits:2, freq:null,v:'warn' },
    { ch:{ar:'تيك توك',en:'TikTok'},nm:{ar:'فيديو واكثرو',en:'Walkthrough video'},              spend:3500,  leads:21, q:4,  visits:1, freq:2.4, v:'warn' },
    { ch:{ar:'واتساب',en:'WhatsApp'},nm:{ar:'رسائل من صفحة المشروع',en:'Messages from the project page'}, spend:1500, leads:14, q:7, visits:2, freq:null,v:'ok' }
  ],
  creative: [
    { nm:{ar:'فيديو — البلاتس من الجو',en:'Video — drone over the plots'}, fmt:{ar:'فيديو ١٥ث',en:'Video 15s'}, freq:2.1, ctr:2.9, cpl:212, fat:22, st:'ok',   stt:{ar:'شغال',en:'Healthy'} },
    { nm:{ar:'صورة — واجهة المشروع',en:'Image — project frontage'},        fmt:{ar:'صورة',en:'Image'},         freq:3.2, ctr:1.8, cpl:288, fat:58, st:'warn', stt:{ar:'بدأ يتعب',en:'Wearing'} },
    { nm:{ar:'كاروسيل — التقسيط',en:'Carousel — instalments'},             fmt:{ar:'كاروسيل ٥',en:'Carousel 5'}, freq:4.6, ctr:1.1, cpl:410, fat:88, st:'bad',  stt:{ar:'متعب',en:'Fatigued'} },
    { nm:{ar:'فيديو — رأي عميل',en:'Video — client testimonial'},          fmt:{ar:'فيديو ٣٠ث',en:'Video 30s'}, freq:1.4, ctr:3.4, cpl:198, fat:12, st:'ok',   stt:{ar:'جديد',en:'Fresh'} }
  ],
  tests: [
    { nm:{ar:'فيديو مقابل صورة — ميتا',en:'Video vs image — Meta'}, b:2000, d:4, rule:{ar:'الفايز: CPL أقل ٢٠٪ بعد ٥٠ ليد',en:'Winner: 20% lower CPL after 50 leads'} },
    { nm:{ar:'نموذج فوري مقابل صفحة هبوط',en:'Instant form vs landing page'}, b:1500, d:6, rule:{ar:'الفايز: تكلفة المؤهل أقل، مش CPL',en:'Winner: lower cost per qualified lead, not CPL'} },
    { nm:{ar:'كلمات المشروع مقابل العامة — جوجل',en:'Project vs generic keywords — Google'}, b:1200, d:9, rule:{ar:'الفايز: تكلفة الزيارة أقل ٣٠٪',en:'Winner: 30% lower cost per visit'} }
  ],
  rt: [
    { b:{ar:'أقل من ٥ دقايق',en:'Under 5 min'}, share:22, q:61, st:'ok'   },
    { b:{ar:'٥–٣٠ دقيقة',en:'5–30 min'},        share:18, q:54, st:'ok'   },
    { b:{ar:'٣٠–٦٠ دقيقة',en:'30–60 min'},      share:19, q:44, st:'warn' },
    { b:{ar:'١–٣ ساعات',en:'1–3 hours'},        share:24, q:31, st:'warn' },
    { b:{ar:'أكثر من ٣ ساعات',en:'Over 3 hours'},share:17, q:19, st:'bad'  }
  ],
  quality: [
    { b:{ar:'جوجل — بحث',en:'Google — search'}, share:72, q:72, st:'ok',   extra:{ar:'٦٪ رقم غلط',en:'6% wrong number'}  },
    { b:{ar:'واتساب',en:'WhatsApp'},            share:50, q:50, st:'ok',   extra:{ar:'٩٪ رقم غلط',en:'9% wrong number'}  },
    { b:{ar:'ميتا',en:'Meta'},                  share:44, q:44, st:'warn', extra:{ar:'١٢٪ رقم غلط',en:'12% wrong number'} },
    { b:{ar:'تيك توك',en:'TikTok'},             share:19, q:19, st:'bad',  extra:{ar:'٣٤٪ رقم غلط',en:'34% wrong number'} }
  ],
  decisions: [
    { t:{ar:'أوقف <bdi>«فيلا الساحل — Broad»</bdi> بعد ما البديل يشتغل',en:'Pause <bdi>“North Coast villa — broad”</bdi> once the replacement is live'},
      why:{ar:'تكلفة المؤهل <b>1,633 ج</b> — ٣ أضعاف المتوسط. Frequency <b>4.6</b>، والـ CPL زاد ٦٢٪ في ٧ أيام.',en:'Cost per qualified lead <b>1,633 EGP</b> — 3× the average. Frequency <b>4.6</b>, CPL up 62% in 7 days.'}, st:'bad' },
    { t:{ar:'زوّد جوجل ٣٠٪ — أرخص ليد مؤهل عندك',en:'Raise Google 30% — your cheapest qualified lead'},
      why:{ar:'تكلفة المؤهل <b>431 ج</b> مقابل 519 ج للمتوسط، ونسبة التأهيل <b>72٪</b> مقابل 46٪.',en:'Cost per qualified <b>431 EGP</b> vs 519 average, qualification <b>72%</b> vs 46%.'}, st:'ok' },
    { t:{ar:'المتابعة: ٤١٪ من الليدز أول تواصل بعد ساعة',en:'Follow-up: 41% of leads first contacted after an hour'},
      why:{ar:'قاعدة: أول محاولة في ٥ دقايق، ٣ محاولات في أول ساعة، ورسالة واتساب لو مفيش رد.',en:'Rule: first attempt in 5 minutes, 3 attempts in the first hour, WhatsApp if no answer.'}, st:'warn' },
    { t:{ar:'الفيديو بيجيب ليد أرخص ٣٦٪ من الصورة',en:'Video brings leads 36% cheaper than image'},
      why:{ar:'فيديو <b>212 ج</b> مقابل صورة <b>330 ج</b> لنفس الجمهور والعرض، على ٥٠ ليد لكل واحد.',en:'Video <b>212 EGP</b> vs image <b>330 EGP</b> for the same audience and offer, 50 leads each.'}, st:'ok' }
  ]
};

const MK = {
  n: (v,d)=> Number(v||0).toLocaleString('en-US',{minimumFractionDigits:d||0,maximumFractionDigits:d||0}),
  egp:(v,d)=> MK.n(v,d)+' '+ML('ج','EGP'),
  pc: (v,d)=> MK.n(v,d)+'%',
  div:(a,b)=> b ? a/b : 0,
  st:(s)=> s==='ok' ? 'mk-ok' : s==='warn' ? 'mk-warn' : 'mk-bad'
};

/* ---------- charts: hand-drawn SVG, static, no animation, no library ---------- */
function mkSpark(values, color){
  const w = 66, h = 22, max = Math.max(...values), min = Math.min(...values);
  const span = (max - min) || 1;
  const pts = values.map((v,i)=>[Math.round(i/(values.length-1)*w), Math.round(h - (v-min)/span*(h-4) - 2)]);
  const d = pts.map(p=>p.join(',')).join(' ');
  return `<svg class="mk-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${d}" fill="none" stroke="${color||'var(--accent)'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function mkLineChart(){
  const W = 340, H = 132, pad = 22;
  const spend = MKT.weeks.spend, leads = MKT.weeks.leads;
  const labels = ML(MKT.weeks.labels, MKT.weeks.labelsEn);
  const smax = Math.max(...spend), lmax = Math.max(...leads);
  const px = i => pad + i*(W-pad*2)/(spend.length-1);
  const pyS = v => H-pad - (v/smax)*(H-pad*2);
  const pyL = v => H-pad - (v/lmax)*(H-pad*2);
  const line = (arr, py) => arr.map((v,i)=>`${px(i)},${Math.round(py(v))}`).join(' ');
  const area = `M${pad},${H-pad} L` + spend.map((v,i)=>`${px(i)},${Math.round(pyS(v))}`).join(' L') + ` L${px(spend.length-1)},${H-pad} Z`;
  return `<svg class="mk-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ML('الصرف والليدز أسبوع بأسبوع','Spend and leads week by week')}">
    <defs><linearGradient id="mkArea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="var(--accent)" stop-opacity=".26"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/>
    </linearGradient></defs>
    ${[0,1,2,3].map(k=>`<line x1="${pad}" y1="${Math.round(pad + k*(H-pad*2)/3)}" x2="${W-pad}" y2="${Math.round(pad + k*(H-pad*2)/3)}" stroke="var(--line, rgba(0,0,0,.08))" stroke-width="1"/>`).join('')}
    <path d="${area}" fill="url(#mkArea)"/>
    <polyline points="${line(spend, pyS)}" fill="none" stroke="var(--cu-600,#9C5628)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${line(leads, pyL)}" fill="none" stroke="var(--cu-300,#DCA173)" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round" stroke-linecap="round"/>
    ${spend.map((v,i)=>`<circle cx="${px(i)}" cy="${Math.round(pyS(v))}" r="2.6" fill="var(--cu-600,#9C5628)"/>`).join('')}
    ${labels.map((l,i)=>`<text x="${px(i)}" y="${H-6}" text-anchor="middle" font-size="9" fill="var(--muted)">${l}</text>`).join('')}
  </svg>
  <div class="mk-legend">
    <span><i class="mk-dot" style="background:var(--cu-600,#9C5628)"></i>${ML('الصرف','Spend')} ${MK.egp(Math.max(...MKT.weeks.spend))}</span>
    <span><i class="mk-dot" style="background:var(--cu-300,#DCA173)"></i>${ML('ليدز','Leads')} ${MK.n(Math.max(...MKT.weeks.leads))}</span>
  </div>`;
}
function mkDonut(){
  const total = MKT.ch.reduce((s,c)=>s+c.spend,0);
  const cols = ['#9C5628','#C08050','#DCA173','#F2C39B'];
  let acc = 0;
  const R = 34, C = 2*Math.PI*R;
  const segs = MKT.ch.map((c,i)=>{
    const frac = c.spend/total, dash = frac*C, off = acc*C; acc += frac;
    return `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${cols[i%cols.length]}" stroke-width="15"
      stroke-dasharray="${dash.toFixed(2)} ${(C-dash).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"
      transform="rotate(-90 50 50)"/>`;
  }).join('');
  const legend = MKT.ch.map((c,i)=>`<div class="mk-lg"><i class="mk-dot" style="background:${cols[i%cols.length]}"></i>
    <span>${ML(c.ar,c.en)}</span><b>${MK.pc(MK.div(c.spend,total)*100)}</b></div>`).join('');
  return `<div class="mk-donut-wrap">
    <svg class="mk-donut" viewBox="0 0 100 100" role="img" aria-label="${ML('توزيع الصرف','Spend split')}">
      ${segs}
      <text x="50" y="47" text-anchor="middle" font-size="10" fill="var(--muted)">${ML('الصرف','Spend')}</text>
      <text x="50" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">${MK.n(Math.round(total/1000))}k</text>
    </svg>
    <div class="mk-lg-wrap">${legend}</div>
  </div>`;
}
function mkTotals(){
  const t = { spend:0, imp:0, clicks:0, leads:0, q:0, visits:0, deals:0 };
  MKT.ch.forEach(c=>{ t.spend+=c.spend; t.imp+=c.imp; t.clicks+=c.clicks; t.leads+=c.leads; t.q+=c.q; t.visits+=c.visits; t.deals+=c.deals; });
  t.cpl = MK.div(t.spend,t.leads); t.cq = MK.div(t.spend,t.q); t.cpv = MK.div(t.spend,t.visits);
  t.cpde = MK.div(t.spend,t.deals); t.qual = MK.div(t.q,t.leads)*100; t.cvr = MK.div(t.leads,t.clicks)*100;
  t.ctr = MK.div(t.clicks,t.imp)*100; t.cpm = MK.div(t.spend,t.imp)*1000;
  return t;
}
function mkBar(rows, color){
  const max = Math.max(1, ...rows.map(r=>r.v));
  return rows.map(r=>`<div class="bar-row"><div>${r.l}</div>
    <div class="bar-track"><div class="bar-fill" style="width:${Math.round(r.v/max*100)}%;background:${color||'var(--accent)'}"></div></div>
    <div class="bar-num">${r.n}</div></div>`).join('');
}

function viewMarketing(){
  if(!['admin','superadmin'].includes(state.me && state.me.role)){
    app().innerHTML = shell(`<div class="page"><div class="card empty"><b>${ML('مش مسموح','Not allowed')}</b>${ML('شاشة التسويق للأدمن بس.','The marketing screen is admin-only.')}</div></div>`, 'home'); return;
  }
  const t = mkTotals(), p = MKT.plan;
  const spendPct = Math.round(t.spend/p.spend*100), leadPct = Math.round(t.leads/p.leads*100);
  const kpi = (l,v,f,cls,spark)=>`<div class="kpi ${cls||''}"><div class="k-label">${l}</div>
    <div class="k-value">${v}</div>
    <div class="k-foot">${f}</div>${spark?mkSpark(spark):''}</div>`;

  const decisionHtml = MKT.decisions.map(d=>`
    <div class="mk-dec ${MK.st(d.st)}">
      <div class="mk-dec-t">${ML(d.t.ar,d.t.en)}</div>
      <div class="mk-dec-w">${ML(d.why.ar,d.why.en)}</div>
    </div>`).join('');

  const moneyMax = Math.max(...MKT.ch.map(c=>c.spend));
  const moneyRows = MKT.ch.map(c=>`<div class="mk-mrow">
      <div class="mk-mname">${ML(c.ar,c.en)}</div>
      <div class="mk-mval">${MK.pc(MK.div(c.spend,t.spend)*100)} · ${MK.egp(c.spend)}</div>
      <div class="mk-mbar"><i style="width:${Math.round(c.spend/moneyMax*100)}%"></i></div>
    </div>`).join('');
  const funnel = [
    { l:ML('ليد','Leads'),        v:t.leads,  cost:t.cpl,  note:ML('الصرف ÷ الليدز','spend ÷ leads') },
    { l:ML('مؤهل','Qualified'),   v:t.q,      cost:t.cq,   note:ML('التأهيل ','qual. ')+MK.pc(t.qual) },
    { l:ML('زيارة','Visit'),      v:t.visits, cost:t.cpv,  note:ML('من الليد ','of leads ')+MK.pc(MK.div(t.visits,t.leads)*100,1) },
    { l:ML('تعاقد','Contract'),   v:t.deals,  cost:t.cpde, note:ML('من الليد ','of leads ')+MK.pc(MK.div(t.deals,t.leads)*100,1) }
  ];
  const funnelMax = Math.max(...funnel.map(f=>f.v));

  const html = `
  <div class="page mk-page">
    <div class="page-head">
      <div><div class="eyebrow">${ML('أدمن','Admin')}</div><h1>${ML('مساعد الماركتنج','Marketing assistant')}</h1>
        <p>${ML('آخر ٣٠ يوم','Last 30 days')} · ${MK.egp(t.spend)} ${ML('صرف','spend')} · ${MK.n(t.leads)} ${ML('ليد','leads')} · ${MK.n(t.deals)} ${ML('تعاقد','contracts')}</p></div>
      <button class="btn btn-sm" onclick="CRM.mktExport()">${ML('تصدير الأرقام','Export figures')}</button>
    </div>

    <div class="mk-demo">
      <b>${ML('بيانات تجريبية','Sample data')}</b>
      <span>${ML('كل الأرقام دي sample لحد ما نوصّل ميتا/جوجل والـCRM ببعض. النطاقات من مصادر منشورة (تحت).','Every figure here is sample data until Meta/Google Ads and the CRM are connected. Ranges come from published sources (below).')}</span>
    </div>

    <div class="section">
      <h2>${ML('إنت واقف فين دلوقتي','Where you stand')}</h2>
      <div class="kpis k6">
        ${kpi(ML('الصرف','Spend'), MK.egp(t.spend), MK.pc(spendPct)+ML(' من الخطة',' of plan'), 'accent', MKT.weeks.spend)}
        ${kpi(ML('الليدز','Leads'), MK.n(t.leads), MK.pc(leadPct)+ML(' من الخطة',' of plan'), '', MKT.weeks.leads)}
        ${kpi('CPL', MK.egp(t.cpl), ML('السقف ','ceiling ')+MK.egp(MKT.ceil.cpl), '', MKT.ch[0].series)}
        ${kpi(ML('تكلفة المؤهل','Cost / qualified'), MK.egp(t.cq), ML('CPL ÷ نسبة التأهيل','CPL ÷ qualification'), '', [620,590,560,540,530,519])}
        ${kpi(ML('تكلفة الزيارة','Cost / visit'), MK.egp(t.cpv), MK.n(t.visits)+ML(' زيارة',' visits'), '', [2600,2450,2380,2260,2180,2100])}
        ${kpi(ML('تكلفة التعاقد','Cost / contract'), MK.egp(t.cpde), ML('الحد ','limit ')+MK.egp(MKT.ceil.contract), '', [52000,49000,47000,45000,43000,42000])}
      </div>
      <div class="mk-note">${ML('الصرف ماشي أسرع من الليدز: ','Spend is outrunning leads: ')}${MK.pc(spendPct)} ${ML('من الميزانية قابلها ','of budget against ')}${MK.pc(leadPct)} ${ML('من الليدز. الفرق الحقيقي مش في السرعة — في جودة الليد اللي بتدخل.','of leads. The real gap is not speed, it is the quality of the leads coming in.')}</div>
    </div>

    <div class="section">
      <h2>${ML('الصرف والليدز أسبوع بأسبوع','Spend and leads, week by week')}</h2>
      <div class="card card-pad">${mkLineChart()}</div>
    </div>

    <div class="section">
      <h2>${ML('قرارات الأسبوع','This week’s decisions')}</h2>
      <div class="mk-decs">${decisionHtml}</div>
    </div>

    <div class="section">
      <h2>${ML('الفلوس رايحة فين','Where the money goes')}</h2>
      <div class="card card-pad">
        <div class="mk-money">
          ${mkDonut()}
          <div class="mk-mrows">${moneyRows}</div>
        </div>
        <div class="mk-note">${ML('ميتا ','Meta ')}${MK.pc(MK.div(MKT.ch[0].spend,t.spend)*100)} ${ML('من الصرف. القاعدة: مفيش قناة واحدة تعدّي ٧٠٪.','of spend. Rule: no single channel above 70%.')}</div>
      </div>
    </div>

    <div class="section">
      <h2>${ML('الفانل من الصرف للتعاقد','The funnel, spend to contract')}</h2>
      <div class="card card-pad">
        <div class="mk-funnel">
          ${funnel.map(f=>`<div class="mk-fn">
            <div class="mk-fn-bar"><span style="height:${Math.max(8,Math.round(f.v/funnelMax*100))}%"></span></div>
            <div class="mk-fn-v">${MK.n(f.v)}</div>
            <div class="mk-fn-l">${f.l}</div>
            <div class="mk-fn-c">${MK.egp(f.cost)}</div>
            <div class="mk-fn-n">${f.note}</div>
          </div>`).join('')}
        </div>
        <div class="mk-note">${ML('أقرب رقم للفلوس الحقيقية هو تكلفة الزيارة — ليد رخيص وزيارة غالية يعني المشكلة في التأهيل مش في الإعلان.','The closest number to real money is cost per visit — a cheap lead with an expensive visit means the problem is qualification, not the ad.')}</div>
      </div>
    </div>

    <div class="section">
      <h2>${ML('القنوات والحملات','Channels and campaigns')}</h2>
      <div class="card"><div class="tbl-wrap"><table class="tbl">
        <thead><tr><th>${ML('القناة','Channel')}</th><th>${ML('صرف','Spend')}</th><th>CPL</th><th>${ML('تأهيل','Qual.')}</th><th>${ML('تكلفة المؤهل','Cost / qual.')}</th><th>${ML('زيارات','Visits')}</th><th>${ML('تعاقدات','Contracts')}</th><th>${ML('الحكم','Verdict')}</th></tr></thead>
        <tbody>${MKT.ch.map(c=>{
          const cq = MK.div(c.spend,c.q), qp = MK.div(c.q,c.leads)*100;
          const v = cq < 450 ? ['ok',ML('كمّل','Keep')] : cq < 900 ? ['warn',ML('راقب','Watch')] : ['bad',ML('اقفل','Cut')];
          return `<tr>
            <td data-th="${ML('القناة','Channel')}"><b>${ML(c.ar,c.en)}</b></td>
            <td class="num" data-th="${ML('صرف','Spend')}">${MK.egp(c.spend)}</td>
            <td class="num" data-th="CPL">${MK.egp(MK.div(c.spend,c.leads))}</td>
            <td class="num" data-th="${ML('تأهيل','Qual.')}">${MK.pc(qp)}</td>
            <td class="num" data-th="${ML('تكلفة المؤهل','Cost / qual.')}">${MK.egp(cq)}</td>
            <td class="num" data-th="${ML('زيارات','Visits')}">${MK.n(c.visits)}</td>
            <td class="num" data-th="${ML('تعاقدات','Contracts')}">${MK.n(c.deals)}</td>
            <td data-th="${ML('الحكم','Verdict')}"><span class="mk-pill ${MK.st(v[0])}">${v[1]}</span></td>
          </tr>`;}).join('')}</tbody>
      </table></div></div>
      <div class="card" style="margin-top:12px"><div class="tbl-wrap"><table class="tbl">
        <thead><tr><th>${ML('الحملة','Campaign')}</th><th>${ML('صرف','Spend')}</th><th>${ML('ليدز','Leads')}</th><th>${ML('مؤهل','Qual.')}</th><th>${ML('زيارات','Visits')}</th><th>Freq</th><th>${ML('الحكم','Verdict')}</th></tr></thead>
        <tbody>${MKT.sub.map(s=>`<tr>
          <td data-th="${ML('الحملة','Campaign')}"><b>${ML(s.nm.ar,s.nm.en)}</b><div class="mk-sub">${ML(s.ch.ar,s.ch.en)}</div></td>
          <td class="num" data-th="${ML('صرف','Spend')}">${MK.egp(s.spend)}</td>
          <td class="num" data-th="${ML('ليدز','Leads')}">${MK.n(s.leads)}</td>
          <td class="num" data-th="${ML('مؤهل','Qual.')}">${MK.n(s.q)}</td>
          <td class="num" data-th="${ML('زيارات','Visits')}">${MK.n(s.visits)}</td>
          <td class="num" data-th="Freq">${s.freq===null?'—':MK.n(s.freq,1)}</td>
          <td data-th="${ML('الحكم','Verdict')}"><span class="mk-pill ${MK.st(s.v)}">${s.v==='ok'?ML('كمّل','Keep'):s.v==='warn'?ML('راقب','Watch'):ML('اقفل','Cut')}</span></td>
        </tr>`).join('')}</tbody>
      </table></div></div>
    </div>

    <div class="section">
      <h2>${ML('الكرييتيف والتستات','Creative and tests')}</h2>
      <div class="card"><div class="tbl-wrap"><table class="tbl">
        <thead><tr><th>${ML('الكرييتيف','Creative')}</th><th>${ML('الشكل','Format')}</th><th>Freq</th><th>CTR</th><th>CPL</th><th>${ML('تعب','Fatigue')}</th><th>${ML('الحالة','State')}</th></tr></thead>
        <tbody>${MKT.creative.map(c=>`<tr>
          <td data-th="${ML('الكرييتيف','Creative')}"><b>${ML(c.nm.ar,c.nm.en)}</b></td>
          <td data-th="${ML('الشكل','Format')}">${ML(c.fmt.ar,c.fmt.en)}</td>
          <td class="num" data-th="Freq">${MK.n(c.freq,1)}</td>
          <td class="num" data-th="CTR">${MK.pc(c.ctr,1)}</td>
          <td class="num" data-th="CPL">${MK.egp(c.cpl)}</td>
          <td data-th="${ML('تعب','Fatigue')}"><div class="mk-fat"><i class="${MK.st(c.st)}" style="width:${c.fat}%"></i></div></td>
          <td data-th="${ML('الحالة','State')}"><span class="mk-pill ${MK.st(c.st)}">${ML(c.stt.ar,c.stt.en)}</span></td>
        </tr>`).join('')}</tbody>
      </table></div></div>
      <div class="mk-tests">${MKT.tests.map(x=>`<div class="mk-test"><div class="mk-test-t">${ML(x.nm.ar,x.nm.en)}</div>
        <div class="mk-test-m">${MK.egp(x.b)} · ${x.d} ${ML('أيام','days')}</div><div class="mk-test-r">${ML(x.rule.ar,x.rule.en)}</div></div>`).join('')}</div>
    </div>

    <div class="section">
      <h2>${ML('جودة الليد والمتابعة','Lead quality and follow-up')}</h2>
      <div class="mk-two">
        <div class="card card-pad"><h3 class="mk-h3">${ML('سرعة أول تواصل','Speed to first contact')}</h3>
          <div class="bars">${MKT.rt.map(r=>
            `<div class="bar-row"><div>${ML(r.b.ar,r.b.en)}</div><div class="bar-track"><div class="bar-fill ${MK.st(r.st)}" style="width:${r.q}%"></div></div><div class="bar-num">${MK.pc(r.q)}</div></div>`).join('')}</div>
          <div class="mk-note">${ML('٤١٪ من ليدز الشهر ده أول تواصل معاهم بعد ساعة. القاعدة: ٥ دقايق، ٣ محاولات في أول ساعة، واتساب لو مفيش رد.','41% of this month’s leads were first contacted after an hour. Rule: 5 minutes, 3 attempts in the first hour, WhatsApp if no answer.')}</div>
        </div>
        <div class="card card-pad"><h3 class="mk-h3">${ML('جودة الليد لكل قناة','Lead quality by channel')}</h3>
          <div class="bars">${MKT.quality.map(r=>
            `<div class="bar-row"><div>${ML(r.b.ar,r.b.en)}<div class="mk-sub">${ML(r.extra.ar,r.extra.en)}</div></div><div class="bar-track"><div class="bar-fill ${MK.st(r.st)}" style="width:${r.q}%"></div></div><div class="bar-num">${MK.pc(r.q)}</div></div>`).join('')}</div>
          <div class="mk-note">${ML('نفس CPL بـ١٩٪ تأهيل و٧٢٪ مش نفس الليد. القرار على تكلفة المؤهل.','The same CPL at 19% and 72% qualification is not the same lead. Decide on cost per qualified.')}</div>
        </div>
      </div>
    </div>

    <div class="section">
      <h2>${ML('سقف التكلفة بتاعك','Your cost ceiling')}</h2>
      <div class="card card-pad">
        <div class="mk-calc">
          <label class="field"><span>${ML('ربح الصفقة (ج)','Profit per deal (EGP)')}</span><input class="input" id="mk-profit" type="number" inputmode="numeric" value="180000" oninput="CRM.mktCalc()"></label>
          <label class="field"><span>${ML('حصة الماركتنج من الربح %','Marketing share of profit %')}</span><input class="input" id="mk-share" type="number" inputmode="numeric" value="12" oninput="CRM.mktCalc()"></label>
          <label class="field"><span>${ML('تعاقد ÷ ليد %','Contract ÷ lead %')}</span><input class="input" id="mk-rate" type="number" inputmode="decimal" step="0.1" value="0.6" oninput="CRM.mktCalc()"></label>
        </div>
        <div class="mk-out">
          <div><div class="mk-out-l">${ML('أقصى CPL','Max CPL')}</div><div class="mk-out-v" id="mk-maxcpl">—</div></div>
          <div><div class="mk-out-l">${ML('أقصى تكلفة للتعاقد','Max cost per contract')}</div><div class="mk-out-v" id="mk-maxdeal">—</div></div>
        </div>
        <div class="mk-note">${ML('فوق السقف؟ المشكلة في الفانل أو السعر، مش في «قلة الميزانية». تحت السقف؟ زوّد ٢٠–٣٠٪ وراقب تكلفة الزيارة.','Above the ceiling? The problem is the funnel or the price, not “not enough budget”. Below it? Raise 20–30% and watch cost per visit.')}</div>
      </div>
    </div>

    <div class="section">
      <h2>${ML('كل رقم معناه إيه وبيقرر إيه','What each number means and decides')}</h2>
      <div class="card card-pad mk-gloss">
        ${[
          ['CPM','الصرف ÷ الظهور × 1000','Spend ÷ impressions × 1000','مصر عقاري ≈ ١٢٠–٢٤٠ ج للألف ظهور','Egypt real estate ≈ 120–240 EGP per 1,000 impressions','زاد ٢٠٪+ من غير موسم؟ وسّع الجمهور أو بدّل الكرييتيف','Up 20%+ outside a seasonal peak? Widen the audience or change the creative'],
          ['CPC','الصرف ÷ النقرات','Spend ÷ clicks','مصر ≈ ٠.٢٥$ عام · ميتا عقاري ٠.٩١$','Egypt ≈ $0.25 avg · Meta real estate $0.91','مش قرار لوحده — اقيسه مع تحويل الصفحة','Not a decision on its own — read it with the page conversion'],
          ['CTR','النقرات ÷ الظهور × 100','Clicks ÷ impressions × 100','ميتا عقاري ١.٦٨٪ · جوجل بحث ٧.٦١٪','Meta real estate 1.68% · Google search 7.61%','نازل ٢٠–٢٥٪ ٣ أيام؟ غيّر أول ٣ ثواني','Down 20–25% for 3 days? Change the first 3 seconds'],
          ['CPL','الصرف ÷ الليدز','Spend ÷ leads','شقة ٣٠٠–٥٠٠ ج · فيلا ٧٠٠–١٥٠٠ ج','Apartment 300–500 · villa 700–1500 EGP','قارنه بسقفك، مش بأرخص رقم في السوق','Compare with your ceiling, not the cheapest in the market'],
          ['CQRL','الصرف ÷ المؤهلين','Spend ÷ qualified','مفيش نطاق منشور','No published range','ده الرقم اللي تقارن بيه القنوات','This is the number you compare channels on'],
          ['CPV','الصرف ÷ الزيارات','Spend ÷ visits','الزيارات ١٠–٢٠٪ من الليدز','Visits run 10–20% of leads','أقرب رقم للفلوس الحقيقية','The closest number to real money'],
          ['CPCᵈ','الصرف ÷ التعاقدات','Spend ÷ contracts','أقل من ١٢–١٥٪ من ربح الصفقة','Under 12–15% of deal profit','فوق السقف؟ زيادة الميزانية بتزوّد الخسارة','Above it? More budget adds loss'],
          ['CVR','الليدز ÷ النقرات × 100','Leads ÷ clicks × 100','صفحة عادية ١–٣٪ · تحويل ٨–١٢٪','Plain page 1–3% · converting 8–12%','أقل من ٢٪؟ صلّح الصفحة قبل أي جنيه','Under 2%? Fix the page before spending'],
          ['Qual %','المؤهلين ÷ الليدز × 100','Qualified ÷ leads × 100','٥٠٪ قوي · أقل من ٢٠٪ مشكلة','50% strong · under 20% is a problem','قارنها بين القنوات','Compare it across channels'],
          ['Freq','الظهور ÷ الوصول','Impressions ÷ reach','خطر من ٢–٢.٥ في ٧ أيام','Risk from 2–2.5 in 7 days','فوق ٢.٥ وCTR نازل؟ جهّز البديل','Above 2.5 with falling CTR? Prepare the replacement'],
          ['Speed','أول محاولة − وقت الليد','First attempt − lead time','٥ دقايق · الرد في ساعة ٧ أضعاف','5 minutes · an hour 7× better','ليد مستني ساعة = فلوس بتتبخر','A lead waiting an hour is money evaporating'],
          ['Max CPL','ربح × حصة الماركتنج × نسبة التعاقد','Profit × marketing share × contract rate','يتحسب لكل شركة','Calculated per company','تحت السقف؟ زوّد ٢٠–٣٠٪ وراقب','Below it? Raise 20–30% and watch']
        ].map(r=>`<details class="mk-g">
          <summary><b>${r[0]}</b><span>${ML(r[3],r[4])}</span></summary>
          <div class="mk-g-b"><div><b>${ML('المعادلة','Formula')}:</b> ${ML(r[1],r[2])}</div><div><b>${ML('القرار','Decision')}:</b> ${ML(r[5],r[6])}</div></div>
        </details>`).join('')}
      </div>
    </div>

    <div class="section">
      <h2>${ML('النطاقات دي جاية منين','Where these ranges come from')}</h2>
      <div class="card card-pad">
        <div class="mk-note" style="margin-top:0">${ML('النطاقات مراجع مش وعود. بعد ٦٠ يوم صرف، تاريخ حسابك نفسه يغلب أي نطاق. الأرقام «العالمية» من تقارير أمريكية (تتقرا كاتجاه مش كسعر مصري)، والمصرية من حسابات وكالات — مش جهة رسمية.','Ranges are references, not promises. After 60 days of spend your own account history beats any range. “Global” figures come from US reports (read as direction, not an Egyptian price); Egyptian ones come from agency accounts, not an official body.')}</div>
        <ul class="mk-srcs">
          <li>WordStream — Google Ads Benchmarks 2026</li>
          <li>LocaliQ / WordStream — Facebook Ads Benchmarks 2025 (real estate)</li>
          <li>Plan Axis — Real estate marketing cost in Egypt 2025</li>
          <li>Leads Estate — Egypt real-estate CPL 2026</li>
          <li>M.R.A — Summer case study (Al Ahly Sabbour 2025): 2,068 leads at 229.56 EGP avg</li>
          <li>EKO Innovations — MENA benchmarks 2025 · CoreX — Egypt &amp; GCC 2026</li>
          <li>Mo'men Hajaj — Meta ads cost in Egypt 2026</li>
          <li>Ampa / HBR 2011 (7×) · Lead Response Management Study 2007 (21×)</li>
          <li>Property Leads — key metrics · KDS Development — conversion benchmarks · AdSights — creative fatigue 2026</li>
        </ul>
      </div>
    </div>
  </div>`;
  app().innerHTML = shell(html, 'marketing');
  translateDom(app());
  mktCalc();
}
function mktCalc(){
  const g = id => { const el = document.getElementById(id); return el ? parseFloat(el.value) || 0 : 0; };
  const profit = g('mk-profit'), share = g('mk-share'), rate = g('mk-rate');
  const a = document.getElementById('mk-maxcpl'), b = document.getElementById('mk-maxdeal');
  if(a) a.textContent = MK.egp(Math.round(profit * (share/100) * (rate/100)));
  if(b) b.textContent = MK.egp(Math.round(profit * (share/100)));
}
Object.assign(window.CRM, {
  mktCalc,
  mktExport(){
    const t = mkTotals();
    const rows = [['channel','spend','leads','qualified','visits','deals','cpl','cost_per_qualified']]
      .concat(MKT.ch.map(c=>[c.id, c.spend, c.leads, c.q, c.visits, c.deals, Math.round(c.spend/c.leads), Math.round(c.spend/c.q)]));
    rows.push(['TOTAL', t.spend, t.leads, t.q, t.visits, t.deals, Math.round(t.cpl), Math.round(t.cq)]);
    const csv = rows.map(r=>r.join(',')).join('\n');
    const blob = new Blob(['\ufeff'+csv], { type:'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'marketing-sample.csv';
    document.body.appendChild(a); a.click(); a.remove();
    toast(ML('اتصدّر — بيانات تجريبية','Exported — sample data'));
  }
});
