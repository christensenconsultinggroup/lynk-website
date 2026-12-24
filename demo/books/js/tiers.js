/* Lynk plans: which screens and tabs each price tier includes, paid add-ons, usage limits, a 14-day trial,
   upgrade previews on locked screens, and signed licence keys.
   Shared by Lynk Supply and Lynk Books (TB = Books). Existing records are never locked: a lower plan only stops
   opening locked screens and adding records past a limit.
   Licence keys are signed with the seller's private key (licence-maker.html) and checked here with the public key.
   This check runs in the browser, so it stops casual changes but not someone editing the code: the hosting server must
   also refuse data for features a customer has not paid for. */
const TB=typeof FIRM_COLS!=='undefined';
/* Where "Upgrade" sends people. Fill in your billing page (e.g. a Stripe payment link) or sales email. */
const LYNK_SALES={url:'',email:''};
const LIC_PUB={kty:'EC',crv:'P-256',x:'J-EeIj8bj39CZmfoGDUF6a8EoNSGD6pCnzix1Nu5JWA',y:'X8l_oKfJxaFZe-w4uzkuMxVJM_fXyl5Hxl8IeRFNTbM'};
const TRIAL_DAYS=14;
const T_CAT=TB?{
  product:'books',name:'Lynk Books',
  plans:[{k:'starter',name:'Starter',price:15,blurb:'Invoices, bills, banking and the ledger for one business',lim:{clients:1,users:1}},
    {k:'plus',name:'Plus',price:39,blurb:'Quotes, credits, employees and time clock, budgets and fixed assets',lim:{clients:1,users:5}},
    {k:'pro',name:'Pro',price:69,blurb:'Commission, year-end close and tax forms, for up to 3 companies',lim:{clients:3,users:10}},
    {k:'firm',name:'Accountant firm',price:149,blurb:'Unlimited clients, working papers, financial statements, engagements and time billing',lim:{clients:0,users:25}}],
  addons:[{k:'crm',name:'CRM & Marketing',price:29,per:'+ $9 per user after 3',desc:'Leads, deals, follow-ups, sequences, campaigns and ad results',incl:['firm']},{k:'payroll',name:'Payroll',price:25,per:'+ $4 per employee paid',desc:'Pay runs, deductions, pay stubs, remittances, year-end slips and their e-file files',incl:['firm']},
    {k:'users',name:'5 more users',price:15,qty:1,adds:{users:5},desc:'Each pack adds 5 user accounts'},
    {k:'clients',name:'5 more companies',price:25,qty:1,adds:{clients:5},desc:'For Pro: each pack adds 5 companies'}],
  lims:{clients:'Companies / clients',users:'Users'},
  feats:{crm:['addon:crm','CRM & Marketing',['Leads, a deal pipeline and follow-up reminders with counts for every customer','Email templates, follow-up sequences and lead scoring','Marketing campaigns, a strategy planner, ad copy, and results from Google Ads and Meta']],quotes:['plus','Quotes and estimates',['Send quotes and turn them into invoices','Track accepted, declined and expired quotes']],
    credits:['plus','Customer and vendor credits',['Credit notes and vendor credits','Apply them to invoices and bills, or refund them']],
    staff:['plus','Employees and time clock',['Employee profiles, raises and bonuses','Clock in and out, schedules, time off and balances']],
    'ledger/budget':['plus','Budgets',['Budgets by account and month','Budget against actual reports']],
    'ledger/assets':['plus','Fixed assets',['Asset register','Depreciation entries posted for you']],
    'bank/cf':['plus','Cash flow forecast',['13-week cash forecast from open invoices and bills']],
    'ap/scan':['plus','Receipt scanning',['Read receipts and turn them into expenses']],
    'ap/miles':['plus','Mileage',['Log trips and claim them at the allowed rate']],
    comm:['pro','Sales commission',['Commission by rep and customer, on profit or net sales','Commission statements and payouts']],
    'ledger/close':['pro','Year-end close',['Close checklist, period locks and closing entries']],
    forms:['pro','Tax forms',['Line-numbered tax form templates filled from the books']],
    returns:['pro','Tax returns',['Sales tax and income tax return worksheets with filing records']],
    'firm/time':['firm','Time and billing',['Track staff time by client','Bill work in progress']],
    'firm/consol':['firm','Consolidation',['Combine companies into group statements']],
    'client/wp':['firm','Working papers',['Lead sheets, tick marks and sign-offs for each client']],
    'client/fs':['firm','Financial statements',['Statements with notes, ready to send']],
    'client/cpa':['firm','CPA templates',['Reports, statements, schedules and letters filled from the books, with sign-off']],
    'client/eng':['firm','Engagement letters',['Engagement letters from templates, with e-signature records']],
    'client/pbc':['firm','Client requests',['Ask clients for documents and track what came back']],
    payroll:['addon:payroll','Payroll',['Pay runs with deductions for Canada, the US, the UK and Australia','Pay stubs, remittances and bank deposit files']],
    slips:['addon:payroll','Year-end slips',['T4, W-2 and other slips, with their e-file files']],
    'staff/pay':['addon:payroll','Pay details',['Pay rates, deductions and pay history for each employee']]}
}:{
  product:'supply',name:'Lynk Supply',
  plans:[{k:'starter',name:'Starter',price:39,blurb:'Stock with lots and expiry dates, buying and invoicing',lim:{users:2,whs:1,invmo:200,emps:5}},
    {k:'growth',name:'Growth',price:99,blurb:'Approvals, price lists, shipping, pick waves, forecasts, and employees with commission',lim:{users:10,whs:3,invmo:2000,emps:25}},
    {k:'pro',name:'Healthcare Pro',price:229,blurb:'Quality, recalls, temperature, controlled substances, serial numbers and DSCSA',lim:{users:25,whs:10,invmo:0,emps:100}},
    {k:'ent',name:'Enterprise',price:499,from:1,blurb:'Unlimited use, EDI, validation package, accounting and the Claude assistant included',lim:{}}],
  addons:[{k:'crm',name:'CRM & Marketing',price:29,per:'+ $9 per user after 3',desc:'Leads, deals, follow-ups, sequences, campaigns and ad results',incl:['ent']},{k:'books',name:'Lynk Books accounting',price:29,desc:'Receivables, payables, banking and the ledger inside Lynk Supply',incl:['ent']},
    {k:'ai',name:'Claude assistant',price:19,desc:'Ask questions about your stock, sales and quality records',incl:['ent']},
    {k:'users',name:'5 more users',price:15,qty:1,adds:{users:5},desc:'Each pack adds 5 user accounts'},
    {k:'whs',name:'Another warehouse',price:25,qty:1,adds:{whs:1},desc:'Each adds one warehouse or location'}],
  lims:{users:'Users',whs:'Warehouses',invmo:'Invoices this month',emps:'Employees'},
  feats:{crm:['addon:crm','CRM & Marketing',['Leads, a deal pipeline and follow-up reminders with counts for every customer','Email templates, follow-up sequences and lead scoring','Marketing campaigns, a strategy planner, ad copy, and results from Google Ads and Meta']],approvals:['growth','Approval rules',['Hold purchase orders, invoices and credits over a limit for approval','Approve from the queue, with a record of who approved']],
    prices:['growth','Price lists',['Customer and group price lists','Contract prices with start and end dates']],
    ship:['growth','Shipping',['Inbound and outbound shipments, packing and tracking numbers']],
    'sell/wave':['growth','Pick waves',['Group orders into waves and pick them in one walk']],
    'buy/fc':['growth','Demand forecast',['Forecast demand from sales history and suggest what to order']],
    'buy/landed':['growth','Landed costs',['Spread freight, duty and brokerage over received stock']],
    staff:['growth','Employees and sales reps',['Employee records, pay rates and the customers each rep looks after']],
    comm:['growth','Commissions',['Commission per invoice on profit or net sales','See which customers have paid and which reps you have paid']],
    hours:['growth','Hours',['Daily hours with clock in and clock out']],
    stubs:['growth','Pay stubs',['Wages, commission and deductions, marked paid or not paid']],
    quality:['pro','Quality management',['Deviations, corrective actions, change control and complaints','QA release of lots']],
    sops:['pro','SOPs and logs',['Procedures, training records and daily logs']],
    recalls:['pro','Recalls and traceability',['Find every customer who received a lot','Recall notices and returns tracking']],
    temps:['pro','Temperature monitoring',['Temperature logs and excursions with automatic holds']],
    ctl:['pro','Controlled substances',['Controlled-substance register and counts']],
    'inv/ser':['pro','Serial numbers and scanning',['GS1 barcode scanning and serial-number tracking']],
    'ship/dscsa':['pro','DSCSA and EPCIS',['Transaction records and EPCIS files for US drug traceability']],
    'vendors/asl':['pro','Approved suppliers',['Supplier qualification and the approved supplier list']],
    'quality/mr':['pro','Management review',['Management review records for ISO 9001 and GMP']],
    'quality/risk':['pro','Risk register',['Risk assessments with scores and actions']],
    'setup/val':['pro','Validation package',['URS, IQ, OQ and PQ documents and a trace matrix']],
    'setup/edi':['ent','EDI',['X12 850, 856 and 810 files for large buyers']],
    ar:['addon:books','Sales and receivables',['Customer payments, statements and aging']],ap:['addon:books','Purchases and payables',['Bills, vendor payments and aging']],
    bank:['addon:books','Banking',['Bank imports, matching and reconciliation']],ledger:['addon:books','Accountant tools',['Journal, chart of accounts, tax and period close']],
    'ap/vc':['addon:books','Vendor credits',['Vendor credits applied to bills or refunded']]}
};
const T_ORDER=T_CAT.plans.map(p=>p.k),T_TOP=T_ORDER[T_ORDER.length-1];
const tPlan=k=>T_CAT.plans.find(p=>p.k===k)||T_CAT.plans[0];
const tAddon=k=>T_CAT.addons.find(a=>a.k===k);
const tCfg=()=>(TB?S.firm:S.cfg).tier||{};
const tSave=o=>{const c={...tCfg(),...o};TB?saveFirm({tier:c}):saveCfg({tier:c})};
const tDemo=()=>typeof DEMO!=='undefined'&&DEMO;
let T_LIC=null;/* the verified licence for this session */
/* on Lynk Cloud the server says which plan is paid for, and enforces its limits too */
const tCloud=()=>window.LYNK_CLOUD&&LYNK_CLOUD.me&&LYNK_CLOUD.me.plans?LYNK_CLOUD.me.plans[T_CAT.product]:null;
/* the plan in force: {plan, addons:{k:qty}, src, trialLeft, ended, lic} */
function TS(){const c=tCfg();const cl=tCloud();
  if(cl&&cl.plan){if(cl.status==='trialing')return{plan:cl.plan,addons:cl.addons||{},src:'trial',trialLeft:cl.trialLeft,cloud:cl};return{plan:cl.plan,addons:cl.addons||{},src:cl.writable?'cloud':'cloudoff',cloud:cl}}
  if(T_LIC&&T_LIC.product===T_CAT.product){const left=Math.ceil((parseYmd(T_LIC.exp)-parseYmd(today()))/864e5);if(left>=-14)return{plan:T_LIC.plan,addons:T_LIC.addons||{},src:'licence',lic:T_LIC,expLeft:left};return{plan:T_ORDER[0],addons:{},src:'expired',lic:T_LIC}}
  if(tDemo()){if(c.demo&&c.demo!=='trial')return{plan:c.demo,addons:c.demoAdd||{},src:'demo'};return{plan:T_TOP,addons:Object.fromEntries(T_CAT.addons.map(a=>[a.k,a.qty?0:1])),src:'trial',trialLeft:TRIAL_DAYS-Math.floor((Date.now()-(c.start||Date.now()))/864e5),demo:true}}
  const st=c.start||Date.now(),left=TRIAL_DAYS-Math.floor((Date.now()-st)/864e5);
  if(left>0)return{plan:T_TOP,addons:Object.fromEntries(T_CAT.addons.map(a=>[a.k,a.qty?0:1])),src:'trial',trialLeft:left};return{plan:T_ORDER[0],addons:{},src:'ended'}}
const tIdx=k=>T_ORDER.indexOf(k);
const tHas=(k,st=TS())=>{const a=tAddon(k);return !!(st.addons&&st.addons[k])||!!(a&&a.incl&&a.incl.includes(st.plan))};
/* is a feature (view or view/tab) locked? returns the feature entry or null */
function tLocked(key,st=TS()){const f=T_CAT.feats[key];if(!f)return null;const [min]=f;if(min.startsWith('addon:'))return tHas(min.slice(6),st)?null:f;return tIdx(st.plan)>=tIdx(min)?null:f}
const tNeed=f=>f[0].startsWith('addon:')?{addon:tAddon(f[0].slice(6))}:{plan:tPlan(f[0])};
function tLimit(k,st=TS()){const l=tPlan(st.plan).lim[k];if(!l)return 0;let n=l;for(const a of T_CAT.addons)if(a.adds&&a.adds[k])n+=a.adds[k]*num(st.addons&&st.addons[a.k]);return n}
function tUse(k){const act=x=>x.active!==false&&x.status!=='inactive';if(k==='users')return list('staff').filter(act).length;if(k==='whs')return list('whs').filter(act).length;if(k==='emps')return list('emps').filter(act).length;
  if(k==='clients')return list('clients').filter(act).length;if(k==='invmo'){const m=today().slice(0,7);return list('invoices').filter(i=>i.kind!=='credit'&&String(i.date).startsWith(m)).length}return 0}
const T_COL=TB?{clients:'clients',staff:'users'}:{staff:'users',whs:'whs',invoices:'invmo',emps:'emps'};
function tRoom(k){const l=tLimit(k);return !l||tUse(k)<l}
const tLockSvg='<svg class="tlk-s" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const tShort=f=>{const n=tNeed(f);return n.addon?'Add-on':n.plan.name.replace('Healthcare ','').replace('Accountant ','')};

/* ---------- locked screens ---------- */
function tPreview(f,key){const n=tNeed(f),st=TS(),cp=tPlan(st.plan);const what=n.addon?`the <b>${esc(n.addon.name)}</b> add-on`:`the <b>${esc(n.plan.name)}</b> plan and up`;
  const price=n.addon?`${cur(n.addon.price)} a month${n.addon.per?' '+esc(n.addon.per):''}`:`${n.plan.from?'from ':''}${cur(n.plan.price)} a month (you pay ${cur(cp.price)} on ${esc(cp.name)})`;
  return`<div class="card tprev"><div class="tprev-i">${tLockSvg}</div><h2 style="margin:6px 0 4px">${esc(f[1])}</h2><p style="margin:0 0 10px">Included with ${what}: ${price}.</p>
  <ul>${f[2].map(x=>`<li>${esc(x)}</li>`).join('')}</ul><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">
  <button class="btn p" data-a="tbuy" data-id="${n.addon?'addon:'+n.addon.k:n.plan.k}">${n.addon?'Add '+esc(n.addon.name):'Upgrade to '+esc(n.plan.name)}</button><button class="btn" data-a="tgoplan">Compare plans</button>
  ${st.demo||st.src==='demo'?`<button class="btn" data-a="tdemo" data-id="${n.addon?'addon:'+n.addon.k:n.plan.k}">Try it in this demo</button>`:''}</div>
  <p class="note" style="margin-bottom:0">Your records are kept. Nothing is deleted when a plan changes.</p></div>`}
function tMarkNav(st){for(const a of document.querySelectorAll('#nav a')){const h=a.getAttribute('href').slice(1),f=tLocked(h,st)||tLocked(h.split('/')[0],st);a.classList.toggle('tlk',!!f);let p=a.querySelector('.tlk-p');
    if(f){if(!p){p=document.createElement('span');p.className='tlk-p';a.append(p)}p.innerHTML=tLockSvg+esc(tShort(f));a.title=`${f[1]}: ${tNeed(f).addon?'add-on':tNeed(f).plan.name+' plan'}`}else if(p){p.remove();a.removeAttribute('title')}}
  const ai=document.getElementById('hd-ai');if(ai&&!TB)ai.classList.toggle('tlk',!tHas('ai',st))}
/* called by rerender before a view draws: true means the view is locked and the preview was drawn instead */
function tierView(v){const st=TS();tMarkNav(st);tStrip(st);const sec=$('v-'+v),f=tLocked(v,st);if(sec)sec.classList.toggle('tlocked',!!f);if(!f)return false;
  const sg=$(v+'-seg');if(sg)sg.innerHTML='';const b=$(v+'-body');if(b)b.innerHTML=tPreview(f,v);return true}
/* called after a view draws: lock icons on tabs, and the preview if the open tab is locked */
function tierTab(v){const st=TS(),sg=$(v+'-seg');if(!sg)return;for(const b of sg.querySelectorAll('button[data-tab]')){const f=tLocked(v+'/'+b.dataset.tab,st);b.classList.toggle('tlk',!!f);if(f&&!b.querySelector('.tlk-s'))b.insertAdjacentHTML('beforeend',tLockSvg)}
  const f=SEG[v]&&tLocked(v+'/'+SEG[v],st);if(f){const b=$(v+'-body');if(b)b.innerHTML=tPreview(f,v+'/'+SEG[v])}}
function tStrip(st){let el=document.getElementById('tier-strip');if(!el){el=document.createElement('div');el.id='tier-strip';const bn=$('banner');bn.parentNode.insertBefore(el,bn.nextSibling)}
  let msg='',hot=false;if(st.src==='trial'&&!st.demo)msg=`Free trial of every feature: ${st.trialLeft} day${st.trialLeft===1?'':'s'} left.`;
  else if(st.src==='cloudoff'){msg=st.cloud.reason||'Your plan is not active, so records are read only.';hot=true}
  else if(st.src==='cloud'&&st.cloud.warn){msg=st.cloud.warn;hot=true}
  else if(st.src==='ended'){msg='Your free trial has ended, so you are on the Starter plan. Your records are all kept.';hot=true}
  else if(st.src==='expired'){msg='Your licence has expired, so you are on the Starter plan. Your records are all kept.';hot=true}
  else if(st.src==='licence'&&st.expLeft<=14){msg=st.expLeft>=0?`Your licence renews or ends in ${st.expLeft} days.`:`Your licence ended ${-st.expLeft} days ago: renew within ${14+st.expLeft} days to keep your plan.`;hot=true}
  const over=Object.keys(T_CAT.lims).filter(k=>tLimit(k,st)&&tUse(k)>=tLimit(k,st));if(!msg&&over.length){msg=`You have reached your plan's limit for ${over.map(k=>T_CAT.lims[k].toLowerCase()).join(' and ')}.`;hot=true}
  el.hidden=!msg;el.className='tstrip'+(hot?' hot':'');if(msg)el.innerHTML=`<span>${esc(msg)}</span><button class="btn sm" data-a="tgoplan">${st.src==='trial'?'Choose a plan':'See plans'}</button>`}
ACT.tgoplan=()=>{location.hash='plan'};

/* ---------- limits: stop new records past the plan's limit (existing ones are never touched) ---------- */
function tLimitDlg(k){const st=TS(),l=tLimit(k,st),nx=T_CAT.plans.find(p=>tIdx(p.k)>tIdx(st.plan)&&(!p.lim[k]||p.lim[k]>l)),pk=T_CAT.addons.find(a=>a.adds&&a.adds[k]);
  formDlg({title:'Plan limit reached',noWhy:true,saveLabel:'Compare plans',html:`<p style="margin-top:0">Your <b>${esc(tPlan(st.plan).name)}</b> plan includes ${l} ${esc(T_CAT.lims[k].toLowerCase())}, and you are using ${tUse(k)}. This one was <b>not added</b>.</p>
    <p>${nx?`<b>${esc(nx.name)}</b> includes ${nx.lim[k]?nx.lim[k]:'unlimited'} (${cur(nx.price)} a month).`:''}${pk?` Or add <b>${esc(pk.name)}</b> for ${cur(pk.price)} a month.`:''}</p>`,
    buttons:[...(nx?[{act:'up',label:'Upgrade to '+nx.name,cls:'p'}]:[]),...(pk?[{act:'pk',label:'Add '+pk.name}]:[])],onAct:a=>{$('dlg-f').close();setTimeout(()=>ACT.tbuy(a==='up'?nx.k:'addon:'+pk.k),0)},onSave:()=>{location.hash='plan'}})}
const _tSave=save;save=function(col,o){const k=T_COL[col];if(k&&o&&!window._bulk&&!window._tierOff&&!(o.id&&S[col]&&S[col][o.id])&&!(k==='invmo'&&(o.kind==='credit'||!String(o.date||today()).startsWith(today().slice(0,7))))&&!tRoom(k)){setTimeout(()=>tLimitDlg(k),60);return o}return _tSave(col,o)};
const tGuard=(name,k,cond)=>{const f=ACT[name];if(typeof f!=='function')return;ACT[name]=function(id,...r){if((!cond||cond(id))&&!tRoom(k))return tLimitDlg(k);return f.call(this,id,...r)}};
tGuard('staffedit','users',id=>!id);if(TB)tGuard('clnew','clients');else{tGuard('whnew','whs');tGuard('ssnew','emps');tGuard('sonew','invmo')}
for(const n of ['loadSample','loadBooksSample'])if(typeof window[n]==='function'){const f=window[n];window[n]=function(...a){window._tierOff=true;try{return f.apply(this,a)}finally{window._tierOff=false}}}
if(!TB&&typeof ACT.ai==='function'){const f=ACT.ai;ACT.ai=function(...a){if(!tHas('ai'))return tUpsell('ai');return f.apply(this,a)}}
function tUpsell(k){const a=tAddon(k),f=Object.values(T_CAT.feats).find(f=>f[0]==='addon:'+k)||['addon:'+k,a.name,[a.desc]];formDlg({title:a.name,noWhy:true,saveLabel:'Close',html:tPreview(f,k),onSave:()=>{}})}

/* ---------- buying, demo switching and licence keys ---------- */
ACT.tbuy=k=>{const isA=String(k).startsWith('addon:'),it=isA?tAddon(k.slice(6)):tPlan(k),st=TS();
  if(tCloud()){location.href='/account/#plans?product='+T_CAT.product+'&'+(isA?'addon':'plan')+'='+encodeURIComponent(it.k);return}
  if(LYNK_SALES.url){const u=new URL(LYNK_SALES.url,location.href);u.searchParams.set('product',T_CAT.product);u.searchParams.set(isA?'addon':'plan',it.k);open(u.href,'_blank','noopener');return}
  formDlg({title:isA?`Add ${it.name}`:`Upgrade to ${it.name}`,noWhy:true,saveLabel:'Close',html:`<p style="margin-top:0"><b>${esc(it.name)}</b>: ${it.from?'from ':''}${cur(it.price)} a month${it.per?' '+esc(it.per):''}. ${esc(it.blurb||it.desc||'')}</p>
    <p>To upgrade, contact your Lynk provider${LYNK_SALES.email?` at <a href="mailto:${esc(LYNK_SALES.email)}?subject=${encodeURIComponent(`${T_CAT.name}: ${isA?'add '+it.name:'upgrade to '+it.name}`)}">${esc(LYNK_SALES.email)}</a>`:''}. They will send you a licence key: enter it on the <a href="#plan" data-a="tgoplan">Plan & billing</a> screen and the new features turn on straight away.</p>
    ${st.demo||st.src==='demo'?`<p class="note">This is the demo: you can try any plan now with "Try it in this demo".</p><button class="btn" type="button" data-fa="demo">Try ${esc(it.name)} in this demo</button>`:''}`,onAct:a=>{if(a==='demo'){$('dlg-f').close();ACT.tdemo(k)}},onSave:()=>{}})};
ACT.tdemo=k=>{if(!tDemo())return;const st=TS();if(String(k).startsWith('addon:')){const a=k.slice(6);tSave({demo:st.src==='demo'?st.plan:T_ORDER[0],demoAdd:{...(st.src==='demo'?st.addons:{}),[a]:1}});toast(`Demo: ${tAddon(a).name} added`)}else{tSave({demo:k,demoAdd:st.src==='demo'?st.addons:{}});toast(k==='trial'?'Demo: full trial':`Demo: now on ${tPlan(k).name}`)}soon()};
const b64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
async function licCheck(str){const p=String(str||'').trim().split('.');if(p.length!==3||p[0]!=='LYNK1')throw new Error('This is not a Lynk licence key');
  if(!(window.crypto&&crypto.subtle))throw new Error('This browser cannot check licence keys here (it needs a secure https page)');
  const key=await crypto.subtle.importKey('jwk',LIC_PUB,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  const ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,b64u(p[2]),new TextEncoder().encode(p[0]+'.'+p[1]));if(!ok)throw new Error('This licence key is not valid: it may have been changed or mistyped');
  const L=JSON.parse(new TextDecoder().decode(b64u(p[1])));if(L.product!==T_CAT.product)throw new Error(`This key is for ${L.product==='books'?'Lynk Books':'Lynk Supply'}, not ${T_CAT.name}`);if(!T_ORDER.includes(L.plan))throw new Error('This key names a plan this version does not know');if(L.device&&(!window.LYNK_DESKTOP||window.LYNK_DESKTOP.device!==L.device))throw new Error('This is a desktop key for another computer');return L}
async function licLoad(){if(window.LYNK_CLOUD)return;const k=tCfg().key;if(!k){T_LIC=null;return}try{T_LIC=await licCheck(k)}catch(e){T_LIC=null;console.warn('licence',e.message)}soon()}
ACT.tkey=()=>{if(myRole!=='admin')return toast('Only an owner can enter a licence key');formDlg({title:'Enter licence key',noWhy:true,saveLabel:'Check and apply',rows:[{id:'key',label:'Licence key (starts with LYNK1.)',type:'textarea',value:''}],
  onSave:v=>{licCheck(v.key).then(L=>{T_LIC=L;tSave({key:v.key.trim()});audit('Licence key applied',`${tPlan(L.plan).name} until ${L.exp}`);$('dlg-f').close();toast(`${tPlan(L.plan).name} plan applied for ${L.org||'your company'}`);soon()}).catch(e=>toast(e.message));return false}})};
ACT.tkeyoff=()=>ask('Remove the licence key?','The app goes back to the trial, or to Starter if the trial has ended. Records are kept.').then(ok=>{if(!ok)return;T_LIC=null;tSave({key:''});audit('Licence key removed','');soon()});

/* ---------- Plan & billing screen ---------- */
function renderPlan(){const st=TS(),cp=tPlan(st.plan),b=$('plan-body');$('plan-seg').innerHTML=segHTML('plan',[['plan','Your plan'],['cmp','Compare plans']]);const own=myRole==='admin';
  const total=cp.price+T_CAT.addons.reduce((s,a)=>s+(st.addons&&st.addons[a.k]&&!(a.incl||[]).includes(st.plan)?a.price*(a.qty?num(st.addons[a.k]):1):0),0);
  if(SEG.plan==='cmp')return b.innerHTML=tCompare(st);
  const src={trial:st.demo?'Demo: showing every feature':`Free trial: ${st.trialLeft} days left`,ended:'Trial ended',demo:'Demo preview',licence:st.lic?`Licensed${st.lic.org?' to '+st.lic.org:''} until ${fmtDate(st.lic.exp)}`:'',expired:`Licence ended ${fmtDate(st.lic&&st.lic.exp)}`,cloud:st.cloud&&st.cloud.status==='past_due'?'Payment failed: please update your card':'Paid plan, billed through your Lynk account',cloudoff:st.cloud?st.cloud.reason:''}[st.src];
  b.innerHTML=`<div class="grid g2" style="align-items:start"><div class="card" style="margin:0"><div class="mute">${esc(src)}</div><h2 style="margin:4px 0">${esc(st.src==='trial'?'All features':cp.name)}</h2><p style="margin:0 0 8px">${esc(st.src==='trial'?'Everything in '+cp.name+' with every add-on, so you can try it all.':cp.blurb)}</p>
    ${st.src==='trial'?'':`<p style="margin:0"><b>${cur(total)}</b> a month${T_CAT.addons.some(a=>a.per&&st.addons[a.k])?' + per-employee payroll':''}</p>`}
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">${tCloud()?'<a class="btn p" href="/account/#plans">Change plan or billing</a>':`${own?`<button class="btn p" data-a="tkey">${st.lic?'Change licence key':'Enter licence key'}</button>`:''}${own&&st.lic?'<button class="btn" data-a="tkeyoff">Remove key</button>':''}`}<button class="btn" data-a="tgocmp">Compare plans</button></div>
    ${tDemo()?`<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><label for="t-demo"><b>Demo:</b> preview the app as a customer on</label><select id="t-demo" style="margin-top:4px">${opts([['trial','Free trial (everything)'],...T_CAT.plans.map(p=>[p.k,p.name+' · '+cur(p.price)+'/mo'])],st.src==='demo'?st.plan:'trial')}</select>
    ${st.src==='demo'?`<div style="margin-top:8px">${T_CAT.addons.map(a=>`<label class="ck"><input type="${a.qty?'number':'checkbox'}" ${a.qty?`value="${num(st.addons[a.k])}" min="0" max="20" style="width:60px"`:st.addons[a.k]||(a.incl||[]).includes(st.plan)?'checked':''} ${(a.incl||[]).includes(st.plan)?'disabled':''} data-tadd="${a.k}"> ${esc(a.name)}${(a.incl||[]).includes(st.plan)?' (included)':''}</label>`).join('')}</div>`:''}
    <p class="note" style="margin-bottom:0">Use this to show prospects what each plan includes. Customers on a real account change plans with a licence key.</p></div>`:''}</div>
    <div class="card" style="margin:0"><h3 style="margin:0 0 12px">Usage</h3>${Object.entries(T_CAT.lims).map(([k,l])=>{const u=tUse(k),m=tLimit(k,st),pc=m?Math.min(100,u/m*100):0;return`<div style="margin-bottom:10px"><div class="row"><span>${esc(l)}</span><span class="sp"></span><b>${u}${m?' of '+m:''}</b>${m?'':' <span class="mute">· unlimited</span>'}</div>${m?`<div class="tbar"><i style="width:${pc}%" class="${pc>=100?'hot':pc>=80?'warn':''}"></i></div>`:''}</div>`}).join('')}
    ${TB?`<p class="note">Employees paid through payroll this year: <b>${tPayEmps()}</b> (payroll is billed per employee paid).</p>`:''}<p class="note" style="margin-bottom:0">Going over a limit never removes records. It only stops new ones being added until you upgrade.</p></div></div>
    <h3 style="margin:18px 0 8px">Add-ons</h3><div class="grid g4">${T_CAT.addons.map(a=>{const on=(a.incl||[]).includes(st.plan)?'Included':st.addons[a.k]?(a.qty?st.addons[a.k]+' active':'Active'):'';return`<div class="card" style="margin:0"><b>${esc(a.name)}</b><div class="mute">${cur(a.price)} a month${a.per?' '+esc(a.per):''}${a.qty?' each':''}</div><p style="margin:6px 0">${esc(a.desc)}</p>${on?`<span class="tag o">${on}</span>`:`<button class="btn sm" data-a="tbuy" data-id="addon:${a.k}">Add</button>`}</div>`}).join('')}</div>
    <h3 style="margin:18px 0 8px">What's locked on your plan</h3>${(()=>{const L=Object.entries(T_CAT.feats).filter(([k])=>tLocked(k,st));return L.length?`<div class="grid g3">${L.map(([k,f])=>`<div class="card" style="margin:0;padding:10px 12px"><div class="row">${tLockSvg}<b style="margin-left:6px">${esc(f[1])}</b><span class="sp"></span><span class="tag">${esc(tShort(f))}</span></div><p class="note" style="margin:4px 0 0">${esc(f[2][0])}</p></div>`).join('')}</div>`:'<p class="note">Nothing: every feature is on.</p>'})()}`;
  const ds=$('t-demo');if(ds)ds.onchange=x=>ACT.tdemo(x.target.value);for(const i of b.querySelectorAll('[data-tadd]'))i.onchange=x=>{const a=x.target.dataset.tadd,v=x.target.type==='checkbox'?(x.target.checked?1:0):Math.max(0,Math.min(20,num(x.target.value)));tSave({demo:st.plan,demoAdd:{...st.addons,[a]:v}});soon()}}
ACT.tgocmp=()=>{SEG.plan='cmp';soon()};
const tPayEmps=()=>{const y=today().slice(0,4);const s=new Set();for(const r of (typeof list==='function'&&S.payruns?list('payruns'):[]))if(String(r.date||r.payDate||'').startsWith(y))for(const l of r.lines||[])s.add(l.empId);return s.size};
function tCompare(st){const P=T_CAT.plans,F=Object.entries(T_CAT.feats).filter(([,f])=>!f[0].startsWith('addon:'));const has=(p,f)=>tIdx(p.k)>=tIdx(f[0]);
  return`<div class="tw scroll"><table class="tcmp"><thead><tr><th></th>${P.map(p=>`<th${p.k===st.plan&&st.src!=='trial'?' class="cur"':''}><div style="font-size:15px">${esc(p.name)}</div><div style="font-size:20px;font-weight:700">${p.from?'<span class="mute" style="font-size:12px">from </span>':''}${cur(p.price)}<span class="mute" style="font-size:12px">/mo</span></div><div class="note" style="font-weight:400">${esc(p.blurb)}</div>${p.k===st.plan&&st.src!=='trial'?'<span class="tag o">Your plan</span>':`<button class="btn sm ${tIdx(p.k)>tIdx(st.plan)?'p':''}" data-a="tbuy" data-id="${p.k}">${tIdx(p.k)>tIdx(st.plan)||st.src==='trial'?'Choose':'Switch'}</button>`}</th>`).join('')}</tr></thead><tbody>
    ${Object.entries(T_CAT.lims).map(([k,l])=>`<tr><th scope="row">${esc(l)}</th>${P.map(p=>`<td>${p.lim[k]?p.lim[k]:'Unlimited'}</td>`).join('')}</tr>`).join('')}
    <tr><th scope="row">Everything in the plan before</th>${P.map((p,i)=>`<td>${i?'✓':'—'}</td>`).join('')}</tr>
    ${F.map(([k,f])=>`<tr><th scope="row">${esc(f[1])}<div class="note" style="font-weight:400">${esc(f[2][0])}</div></th>${P.map(p=>`<td>${has(p,f)?'<span class="tok">✓</span>':''}</td>`).join('')}</tr>`).join('')}
    ${T_CAT.addons.filter(a=>!a.qty).map(a=>`<tr><th scope="row">${esc(a.name)} <span class="tag">Add-on</span><div class="note" style="font-weight:400">${esc(a.desc)}</div></th>${P.map(p=>`<td>${(a.incl||[]).includes(p.k)?'<span class="tok">✓</span> Included':cur(a.price)+'/mo'+(a.per?'<div class="note">'+esc(a.per)+'</div>':'')}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div><p class="note">Prices in your currency, per company, billed monthly. ${T_CAT.name} ${TB?'':'includes lot and expiry tracking, purchase orders, invoices, quotes, credits, counts, reports and the audit trail on every plan.'}</p>`}
/* first run: start the trial clock; then check any saved licence key */
(function tInit(){const go=()=>{if(!tCfg().start&&(TB?S.firm:S.cfg))tSave({start:Date.now()});licLoad()};if(window.supReady||window.bkReady)go();else{let n=0;const t=setInterval(()=>{if(window.supReady||window.bkReady||++n>40){clearInterval(t);go()}},250)}})();
