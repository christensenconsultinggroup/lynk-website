/* Routing, header, rendering and platform connection */
const VIEWS={data:(...a)=>renderImportData(...a),plan:(...a)=>renderPlan(...a),staff:(...a)=>renderSsStaff(...a),comm:(...a)=>renderSsComm(...a),hours:(...a)=>renderSsHours(...a),stubs:(...a)=>renderSsStubs(...a),quotes:renderQuotesView,credits:renderCreditsView,home:renderHome,approvals:renderApprovals,inv:renderInv,moves:renderMoves,prices:renderPrices,whs:renderWhs,counts:renderCounts,buy:renderBuy,vendors:renderVendors,sell:renderSell,customers:renderCustomers,ship:renderShip,quality:renderQuality,recalls:renderRecalls,temps:renderTemps,sops:renderSops,ctl:renderCtl,ar:renderAR,ap:renderAP,bank:renderBank,ledger:renderLedger,reports:renderReports,setup:renderSetup};
const SUPV=['inv','moves','prices','whs','counts','buy','vendors','sell','customers','ship','quality','recalls','temps','sops','ctl'],BKV=['ar','ap','bank','ledger'];
const NAV_OK={setup:()=>can('setup')||!list('items').length,quality:()=>!isPh(),sops:()=>!isPh()};
const navOk=k=>(!SUPV.includes(k)||modOn('supply'))&&(!BKV.includes(k)||modOn('books'))&&(!NAV_OK[k]||NAV_OK[k]());
const ALIAS={items:'inv',stock:'inv'};const route=()=>{let h=location.hash.slice(1);h=ALIAS[h]||h;return h in VIEWS&&navOk(h)?h:'home'};
function badge(id,n,hot){const e=$(id);if(!e)return;e.hidden=!n;e.textContent=n;e.classList.toggle('hot',!!hot)}
function rerender(){if(window.supReady&&modOn("books"))ensureCOA();buildStock();const v=route();for(const x of Object.keys(VIEWS))$('v-'+x).hidden=x!==v;
  for(const a of document.querySelectorAll('#nav a')){const k=a.getAttribute('href').slice(1);a.hidden=!navOk(k);(k===v||(k==="staff"&&["comm","stubs"].includes(v)))?a.setAttribute("aria-current","page"):a.removeAttribute('aria-current')}
  for(const g of document.querySelectorAll('#nav .ng'))g.hidden=![...g.querySelectorAll('a')].some(a=>!a.hidden);
  $('cl-name').textContent=S.cfg.name||'Company';$('cl-sub').textContent=[modOn('supply')&&'Lynk Supply',modOn('books')&&'Lynk Books'].filter(Boolean).join(' + ')+(isPh()?' · pharmacy':'');document.title=`${S.cfg.name||'Company'} · Lynk Supply`;
  const rs=$('role-sel');if(document.activeElement!==rs){rs.innerHTML=opts(Object.entries(ROLES),myRole)}
  if(modOn('supply')&&!S.cfg.noOrders&&list('items').length&&typeof purgeOrders==='function'){purgeOrders();saveCfg({noOrders:1});if(typeof buildStock==='function')buildStock()}
  if(!S.cfg.scSampled&&typeof scSample==='function'&&list('emps').length&&/Demo/.test(document.body.textContent||'')){try{scSample()}catch(e){console.warn(e)}saveCfg({scSampled:1})}
  badge('nb-approvals',apprQueue().length,apprQueue().some(x=>canApprove(x.rule)));if(modOn('supply')){badge('nb-sell',list('invoices').filter(i=>i.status==='draft'||(i.status==='open'&&!i.sentAt)).length);badge('nb-ship',list('ships').filter(s=>!s.delivered&&s.carrier!=='Direct invoice').length);badge('nb-sops',isPh()?0:logsMissed());badge('nb-customers',list('customers').filter(c=>c.licExp&&c.licExp<today()).length+list('docs').filter(d=>d.owner==='customer'&&d.exp&&d.exp<today()).length,true);badge('nb-quality',list('lots').filter(l=>['quarantine','hold'].includes(l.status)&&lotQty(l.id)>0).length+list('qe').filter(e=>e.status!=='closed'&&e.due&&e.due<today()).length,list('qe').some(e=>e.status!=='closed'&&e.due&&e.due<today()));
    badge('nb-buy',list('pos').filter(p=>['draft','confirmed'].includes(p.status)).length);badge('nb-recalls',list('recalls').filter(r=>r.status!=='closed'&&!r.mock).length,true);badge('nb-temps',excursions(7).length,true)}
  if(modOn('books')){badge('nb-ar',list('invoices').filter(i=>i.kind!=='credit'&&invOpen(i)>0.01&&i.due<today()).length);badge('nb-bank',list('banktx').filter(t=>t.status==='new').length)}
  try{if(!(window.tierView&&tierView(v))){VIEWS[v]();const x=(XTABS[v]||[]).find(x=>x.k===SEG[v]);const body=$(v+'-body');if(x&&body){body.innerHTML='';const d=document.createElement('div');body.append(d);x.fn(d)}if(window.tierTab)tierTab(v)}}catch(e){console.error(e);toast('Display error: '+e.message)}
  for(const f of AFTER)try{f(v)}catch(e){console.error(e)}}
let rq=0;function soon(){if(!rq)rq=requestAnimationFrame(()=>{rq=0;rerender()})}
addEventListener('hashchange',()=>{setNav(false);rerender();scrollTo(0,0)});
$('role-sel').addEventListener('change',e=>{myRole=e.target.value;lsSet('sup.role',myRole);toast('Screens set for '+ROLES[myRole]);soon()});
function setNav(o){document.body.classList.toggle('nav-open',o);$('scrim').hidden=!o;$('menu-btn').setAttribute('aria-expanded',String(o))}
$('menu-btn').addEventListener('click',()=>setNav(!document.body.classList.contains('nav-open')));$('scrim').addEventListener('click',()=>setNav(false));
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('nav-open'))setNav(false)});
new ResizeObserver(()=>document.documentElement.style.setProperty('--toph',document.querySelector('.top').offsetHeight+'px')).observe(document.querySelector('.top'));
addEventListener('claude:export',e=>{e.detail.setRows('#inv-body',list('items').map(i=>({Item:iname(i),SKU:i.sku,OnHand:itemStock(i.id).onhand,Value:r2(itemStock(i.id).value)})))});
rerender();

const setSync=t=>$('sync').textContent=t;
(async()=>{
  const offline=msg=>{setSync('Not saving');$('banner').textContent=msg;window.supReady=true};
  const timer=setTimeout(()=>{if(!db)offline('Storage is not connected, so changes will be lost on reload. Open this app on claude.ai while signed in to save your records.')},10000);
  try{const use=n=>window.claude&&claude.use?claude.use(n).catch(()=>null):Promise.resolve(null);
    const [d,x,u,s,a]=await Promise.all(['db','downloads','user','sample','assets'].map(use));dl=x;usr=u;assets=a;if(s)ai=s;
    if(u){try{ME.id=await u.id();ME.owner=!!(await u.isOwner())}catch(e){}}
    if(!d){clearTimeout(timer);offline('Storage is not available in this view, so changes will be lost on reload. Open this app on claude.ai while signed in to save your records.');soon();return}
    db=d;let got=0;const want=COLS.length+1;
    const loaded=()=>{if(++got===want){clearTimeout(timer);window.supReady=true;if(window.claude&&window.claude.__demo){setSync('Demo · this browser');$('banner').innerHTML='Demo version: records are kept only in this browser. Try it with the sample company; do not enter real business records. <button class="btn sm" data-a="demoreset">Reset demo</button>';if(!localStorage.getItem('sup.demoSeeded')&&!list('items').length){localStorage.setItem('sup.demoSeeded','1');loadSample();location.hash='home'}}else{setSync('Saved · live');$('banner').textContent=''}}};
    for(const c of COLS){let first=true;const q=c==='audit'?db.collection(c).orderBy('t','desc').limit(2000):db.collection(c);
      q.onSnapshot(sn=>{const m={};for(const doc of sn.docs)m[doc.id]=doc.data();S[c]=m;if(first&&(!sn.metadata||!sn.metadata.fromCache||sn.docs.length)){first=false;loaded()}soon()},e=>{setSync('Sync error');toast('Could not load '+c+': '+(e.message||e.code||e))})}
    let f2=true;db.doc('config/settings').onSnapshot(sn=>{if(sn.exists)S.cfg={...S.cfg,...sn.data()};if(f2){f2=false;loaded()}soon()},()=>{});soon();
  }catch(e){clearTimeout(timer);offline('Could not connect to storage: '+(e.message||e))}
})();
