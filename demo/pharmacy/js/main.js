/* Routing, header, rendering and platform connection */
const VIEWS={today:renderToday,owner:renderOwner,kiosk:renderKiosk,workflow:renderWorkflow,'new-rx':()=>nrUpdate(),counter:renderCounter,schedule:renderSchedule,patients:renderPatients,programs:renderPrograms,services:renderServices,inventory:renderInventory,ordering:renderOrdering,drugdb:renderDrugDB,clinics:renderClinics,claims:renderClaims,reports:renderReports,setup:renderSetup,portal:renderPortal,care:renderCare,pos:renderPOS,ops:renderOps,employees:renderEmployees,todo:renderTodo};
const ALIAS={inbox:['todo','td','msgs'],messages:['todo','td','msgs'],staff:['employees','em','now'],timeoff:['employees','em','off'],orders:['ordering','or','now'],suppliers:['ordering','or','sup'],packaging:['programs','pg','pack'],prescribers:['clinics','ck','ps']};
const route=()=>{let h=location.hash.slice(1);if(ALIAS[h]){const[v,k,t]=ALIAS[h];SEG[k]=t;h=v;history.replaceState(null,'','#'+v)}if(myRole==='clinic')return 'portal';return h in VIEWS?h:'workflow'};
function switchStore(id){curStore=id;lsSet('rx.store',id);soon()}
$('store-sel').addEventListener('input',e=>{switchStore(e.target.value);toast('Working in '+store(curStore).name)});
function rerender(){computeRole();const v=route();
  for(const x of Object.keys(VIEWS))$('v-'+x).hidden=x!==v;
  for(const a of document.querySelectorAll('#nav a')){a.hidden=myRole==='clinic'?!a.hasAttribute('data-clinic'):(a.hasAttribute('data-clinic')&&!ME.clinicId&&!previewClinic);a.getAttribute('href')==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}
  $('store-sel').disabled=myRole==='clinic';
  for(const g of document.querySelectorAll('#nav .ng'))g.hidden=![...g.querySelectorAll('a')].some(x=>!x.hidden);
  const st=store(curStore);$('ph-name').textContent=st.name||'Pharmacy';$('ph-sub').textContent=[st.addr,st.phone].filter(Boolean).join(' · ')||'Dispensary workstation';
  const sel=$('store-sel'),stores=storeList();if(!stores.some(s=>s.id===curStore))curStore='main';sel.hidden=stores.length<2;if(document.activeElement!==sel){sel.innerHTML=stores.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');sel.value=curStore}
  $('role').textContent=(usr?`${nameOf(ME.id)} · `:'')+ROLES[myRole]+(myRole==='clinic'&&S.clinics[ME.clinicId]?` · ${S.clinics[ME.clinicId].name}`:'');
  fillPrescriberSelect();applyPrefs();applyHands();navCounts();sigList();
  try{VIEWS[v]()}catch(e){console.error(e);toast('Display error: '+e.message)}
  if($('dlg-rx').open)drawRx();
}
let rq=0;function soon(){if(!rq)rq=requestAnimationFrame(()=>{rq=0;rerender()})}
addEventListener('hashchange',()=>{setNav(false);rerender();scrollTo(0,0)});
function setNav(o){document.body.classList.toggle('nav-open',o);$('scrim').hidden=!o;$('menu-btn').setAttribute('aria-expanded',String(o));$('menu-btn').setAttribute('aria-label',o?'Close menu':'Open menu')}
$('menu-btn').addEventListener('click',()=>setNav(!document.body.classList.contains('nav-open')));$('scrim').addEventListener('click',()=>setNav(false));
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('nav-open'))setNav(false)});
new ResizeObserver(()=>document.documentElement.style.setProperty('--toph',document.querySelector('.top').offsetHeight+'px')).observe(document.querySelector('.top'));
addEventListener('claude:export',e=>{e.detail.setRows('#board',list('rxs').map(r=>({Rx:rxNo(r),Status:STAGE[r.status],Store:store(rxStore(r)).name,Patient:pname(P(r.patientId)),Drug:dname(D(r.drugId)),Qty:r.qty,Directions:r.sigText,Written:r.written,Filled:r.filledOn||''})))});
$('nr-date').value=today();$('nr-dir').dataset.auto='1';$('pk-start').value=today();$('cl-date').value=today();
rerender();

const setSync=t=>$('sync').textContent=t;
(async()=>{
  const offline=msg=>{setSync('Not saving');$('banner').textContent=msg;window.rxReady=true};
  const timer=setTimeout(()=>{if(!db)offline('Storage is not connected, so changes on this screen will be lost on reload. Open this app on claude.ai while signed in to save records.')},10000);
  try{
    const use=n=>window.claude&&claude.use?claude.use(n).catch(()=>null):Promise.resolve(null);
    const [d,x,u,s,a]=await Promise.all(['db','downloads','user','sample','assets'].map(use));
    dl=x;usr=u;assets=a;
    if(s){ai=s;try{const l=await s.limits();aiImages=!!(l&&l.images)}catch(e){aiImages=false}}
    if(u){try{ME.id=await u.id();ME.owner=!!(await u.isOwner())}catch(e){}}
    if(!d){clearTimeout(timer);offline('Storage is not available in this view, so changes will be lost on reload. Open this app on claude.ai while signed in to save records.');soon();return}
    db=d;let got=0;const want=COLS.length+1;
    const loaded=()=>{if(++got===want){clearTimeout(timer);window.rxReady=true;if(window.claude&&window.claude.__demo){setSync('Demo · this browser');$('banner').innerHTML='Demo version: records are kept only in this browser. Use sample data only and never enter real patient information. <button class="btn sm" data-a="demoreset">Reset demo</button>';if(!localStorage.getItem('rx.demoSeeded')&&!list('patients').length){localStorage.setItem('rx.demoSeeded','1');loadSample();location.hash='today'}}else{setSync('Saved · live');$('banner').textContent=''}}};
    for(const c of COLS){let first=true;const q=c==='audit'?db.collection(c).orderBy('t','desc').limit(1000):db.collection(c);
      q.onSnapshot(sn=>{const m={};for(const doc of sn.docs)m[doc.id]=doc.data();S[c]=m;if(first&&(!sn.metadata||!sn.metadata.fromCache||sn.docs.length)){first=false;loaded()}soon()},e=>{setSync('Sync error');toast('Could not load '+c+': '+(e.message||e.code||e))})}
    let f2=true;db.doc('config/settings').onSnapshot(sn=>{if(sn.exists)S.cfg={...S.cfg,...sn.data()};if(f2){f2=false;loaded()}soon()},()=>{});
    soon();
  }catch(e){clearTimeout(timer);offline('Could not connect to storage: '+(e.message||e))}
})();
