/* Routing, header, rendering and platform connection */
const VIEWS={today:renderToday,schedule:renderSchedule,inbox:renderInbox,patients:renderPatients,chart:renderChart,rx:renderRx,labs:renderLabs,referrals:renderReferrals,billing:renderBilling,reports:renderReports,pharmacy:renderPharmacy,setup:renderSetup,portal:renderPortal,forms:renderForms};
const NAV_OK={billing:()=>can('bill'),rx:()=>myRole!=='front',labs:()=>myRole!=='front'&&myRole!=='billing',setup:()=>can('setup'),reports:()=>myRole!=='front'};
const route=()=>{const h=location.hash.slice(1);return h in VIEWS&&(!NAV_OK[h]||NAV_OK[h]())?h:'today'};
function rerender(){const v=route();for(const x of Object.keys(VIEWS))$('v-'+x).hidden=x!==v;
  for(const a of document.querySelectorAll('#nav a')){const k=a.getAttribute('href').slice(1);a.hidden=!!(NAV_OK[k]&&!NAV_OK[k]());k===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}
  $('cl-name').textContent=S.cfg.name||'Clinic';$('cl-sub').textContent=[S.cfg.addr,S.cfg.phone].filter(Boolean).join(' · ')||'Clinic EMR';document.title=`${S.cfg.name||'Clinic'} · EMR`;
  const rs=$('role-sel');if(document.activeElement!==rs){rs.innerHTML=opts(Object.entries(ROLES),myRole)}
  const ms=$('me-sel'),me=meProv();ms.hidden=!list('providers').length;if(document.activeElement!==ms){ms.innerHTML=opts(list('providers').sort((a,b)=>a.name.localeCompare(b.name)).map(p=>[p.id,p.name]),me&&me.id)}
  const p=P(curPt);const ca=document.querySelector('#nav a[href="#chart"] span');if(ca)ca.textContent=p?pfull(p):'Open chart';
  const ib=inboxItems().length,nb=$('nb-inbox');nb.hidden=!ib;nb.textContent=ib;nb.classList.toggle('hot',inboxItems().some(x=>x.pri==='urgent'));
  const lr=list('labs').filter(l=>l.status==='resulted').length,nl=$('nb-labs');nl.hidden=!lr;nl.textContent=lr;
  const wait=list('appts').filter(a=>a.date===today()&&a.status==='arrived').length,nt=$('nb-today');nt.hidden=!wait;nt.textContent=wait;
  const q=list('links').filter(l=>l.status==='queued').length,np=$('nb-pharmacy');np.hidden=!q;np.textContent=q;np.classList.toggle('hot',q>0);
  $('drug-list').innerHTML!==''||($('drug-list').innerHTML=DRUGS.map(d=>`<option value="${esc(d.name)}">${esc(d.cls)}</option>`).join(''));
  $('icd-list').innerHTML!==''||($('icd-list').innerHTML=ICD.map(x=>`<option value="${esc(x[0])}">${esc(x[1])}</option>`).join(''));
  try{VIEWS[v]();const x=(XTABS[v]||[]).find(x=>x.k===SEG[v]);const body=$(v+'-body');if(x&&body){const ban=body.querySelector(':scope>.ptban');body.innerHTML='';if(ban)body.append(ban);const d=document.createElement('div');body.append(d);x.fn(d)}}catch(e){console.error(e);toast('Display error: '+e.message)}
  for(const f of AFTER)try{f(v)}catch(e){console.error(e)}}
let rq=0;function soon(){if(!rq)rq=requestAnimationFrame(()=>{rq=0;rerender()})}
addEventListener('hashchange',()=>{setNav(false);rerender();scrollTo(0,0)});
$('role-sel').addEventListener('change',e=>{myRole=e.target.value;lsSet('emr.role',myRole);toast('Screens set for '+ROLES[myRole]);soon()});
$('me-sel').addEventListener('change',e=>{lsSet('emr.me',e.target.value);const p=PR(e.target.value);if(p&&['md','np','rn'].includes(p.type)){myRole=p.type;lsSet('emr.role',myRole)}soon()});
function setNav(o){document.body.classList.toggle('nav-open',o);$('scrim').hidden=!o;$('menu-btn').setAttribute('aria-expanded',String(o))}
$('menu-btn').addEventListener('click',()=>setNav(!document.body.classList.contains('nav-open')));$('scrim').addEventListener('click',()=>setNav(false));
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('nav-open'))setNav(false)});
new ResizeObserver(()=>document.documentElement.style.setProperty('--toph',document.querySelector('.top').offsetHeight+'px')).observe(document.querySelector('.top'));
addEventListener('claude:export',e=>{e.detail.setRows('#patients-body',list('patients').map(p=>({Patient:pname(p),Born:p.dob,Provider:prname(PR(p.providerId))})))});
rerender();

const setSync=t=>$('sync').textContent=t;
(async()=>{
  const offline=msg=>{setSync('Not saving');$('banner').textContent=msg;window.emrReady=true};
  const timer=setTimeout(()=>{if(!db)offline('Storage is not connected, so changes will be lost on reload. Open this app on claude.ai while signed in to save records.')},10000);
  try{const use=n=>window.claude&&claude.use?claude.use(n).catch(()=>null):Promise.resolve(null);
    const [d,x,u,s,a]=await Promise.all(['db','downloads','user','sample','assets'].map(use));dl=x;usr=u;assets=a;if(s)ai=s;
    if(u){try{ME.id=await u.id();ME.owner=!!(await u.isOwner())}catch(e){}}
    if(!d){clearTimeout(timer);offline('Storage is not available in this view, so changes will be lost on reload. Open this app on claude.ai while signed in to save records.');soon();return}
    db=d;let got=0;const want=COLS.length+1;
    const loaded=()=>{if(++got===want){clearTimeout(timer);window.emrReady=true;if(window.claude&&window.claude.__demo){setSync('Demo · this browser');$('banner').innerHTML='Demo version: records are kept only in this browser. Use sample data only, never real patient information. <button class="btn sm" data-a="demoreset">Reset demo</button>';if(!localStorage.getItem('emr.demoSeeded')&&!list('patients').length){localStorage.setItem('emr.demoSeeded','1');loadSample();location.hash='today'}}else{setSync('Saved · live');$('banner').textContent=''}}};
    for(const c of COLS){let first=true;const q=c==='audit'?db.collection(c).orderBy('t','desc').limit(2000):db.collection(c);
      q.onSnapshot(sn=>{const m={};for(const doc of sn.docs)m[doc.id]=doc.data();S[c]=m;if(first&&(!sn.metadata||!sn.metadata.fromCache||sn.docs.length)){first=false;loaded()}soon()},e=>{setSync('Sync error');toast('Could not load '+c+': '+(e.message||e.code||e))})}
    let f2=true;db.doc('config/settings').onSnapshot(sn=>{if(sn.exists)S.cfg={...S.cfg,...sn.data()};if(f2){f2=false;loaded()}soon()},()=>{});soon();
  }catch(e){clearTimeout(timer);offline('Could not connect to storage: '+(e.message||e))}
})();
