/* Core: helpers, data store, roles, audit, clinical checks, pricing, dialogs */
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>ymd(new Date());
const parseYmd=s=>{const[a,b,c]=String(s||'').split('-').map(Number);return a?new Date(a,(b||1)-1,c||1):null};
const addDays=(s,n)=>{const d=parseYmd(s)||new Date();d.setDate(d.getDate()+n);return ymd(d)};
const daysBetween=(a,b)=>Math.round((parseYmd(b)-parseYmd(a))/864e5);
const fmtDate=s=>{const d=parseYmd(s);return d?(window.LXL?LXL.date(d):d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})):''};
const fmtTime=t=>t?new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
const money=n=>window.LXL?LXL.money(n):'$'+(Number(n)||0).toFixed(2);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>{const n=parseFloat(v);return isFinite(n)?n:0};
const r2=x=>Math.round(x*100)/100;
const ageOf=dob=>{const d=parseYmd(dob);if(!d)return null;const n=new Date();let a=n.getFullYear()-d.getFullYear();if(n<new Date(n.getFullYear(),d.getMonth(),d.getDate()))a--;return a};
const plur=(u,n)=>n==1||/mL$|^g$/.test(u)?u:u.replace(/(s)?$/,m=>m||'s');
const pop=(el,on)=>{try{if(on){const host=[...document.querySelectorAll('dialog[open]')].pop()||document.body;if(el.parentElement!==host)host.appendChild(el);if(el.matches(':popover-open'))el.hidePopover();el.showPopover()}else if(el.matches(':popover-open'))el.hidePopover()}catch(e){el.hidden=!on}};
document.addEventListener('close',e=>{if(e.target.tagName!=='DIALOG')return;for(const id of['toast','undo','flash']){const el=$(id);if(el&&e.target.contains(el)){const o=el.matches(':popover-open');document.body.appendChild(el);if(o)pop(el,true)}}},true);
let toastT;const toast=m=>{const t=$('toast');t.textContent=m;pop(t,!!m);clearTimeout(toastT);toastT=setTimeout(()=>{t.textContent='';pop(t,false)},3600)};
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const ACT={};/* global click actions: data-a="name" data-id="..." */
const SEG={};/* sub-tab state per view */

/* ---------- store ---------- */
const COLS=['patients','drugs','prescribers','rxs','stores','staff','facilities','ledger','audit','orders','claims','services','msgs','requests','ix','lots','oat','doses','recipes','compounds','appts','clinics','erx','renewals','cmsg','refdb','vitals','plans','vax','assess','products','sales','returns','pricing','tasks','handover','temps','soplogs','shifts','clock','incidents','licences','suppliers','employees','timeoff','todo','inbox','outbox','signatures','selfaudits','regdocs','files','crmLeads','crmAccts','crmCtcs','crmDeals','crmActs','crmSeqs','crmCamps'];
const S={cfg:{...(window.LYNK_DESKTOP?{name:'Your pharmacy',addr:'',phone:'',fax:''}:{name:'Main Street Pharmacy',addr:'123 Main Street',phone:'555-0100',fax:'555-0199'}),rph:'RPh',fee:12.99,mk:8,size:'4x2.5',lblFmt:'pdf',lblLang:'en',svc:null,unpicked:10,cover:21,lead:3,missRule:3,tax:13,ptsPer:10,redeemPer:100,fridges:['Vaccine fridge'],dual:false,witness:false}};
for(const c of COLS)S[c]={};
let db=null,dl=null,usr=null,ai=null,aiImages=false,assets=null;
const ME={id:'local',owner:true,clinicId:''};let myRole='admin',previewClinic=null;
let curStore=lsGet('rx.store')||'main';
const clean=o=>JSON.parse(JSON.stringify(o));
function save(col,o){o=clean(o);S[col][o.id]=o;soon();if(db)db.doc(col+'/'+o.id).set(o).catch(e=>toast('Could not save: '+(e.message||e.code||e)));return o}
function del(col,id){delete S[col][id];soon();if(db)db.doc(col+'/'+id).delete().catch(e=>toast('Could not delete: '+(e.message||e.code||e)))}
function saveCfg(c){S.cfg={...S.cfg,...c};soon();if(db)db.doc('config/settings').set(clean(S.cfg)).catch(e=>toast('Could not save: '+(e.message||e.code||e)))}
const list=col=>Object.values(S[col]);
const P=id=>S.patients[id],D=id=>S.drugs[id],R=id=>S.prescribers[id],F=id=>S.facilities[id];
const pname=p=>p?`${p.last}, ${p.first}`:'Unknown patient';
const dname=d=>d?`${typeof tallName==='function'?tallName(d.name):d.name} ${d.strength||''}`.trim():'Unknown drug';

/* ---------- stores & stock ---------- */
function store(id){id=id||'main';if(id==='main')return{id:'main',name:S.cfg.name,addr:S.cfg.addr,phone:S.cfg.phone,fax:S.cfg.fax};return S.stores[id]||{id,name:'Removed store',addr:'',phone:''}}
const storeList=()=>[store('main'),...list('stores').sort((a,b)=>String(a.name).localeCompare(b.name))];
const rxStore=r=>r.storeId||'main';
const stock=(d,sid=curStore)=>!d?0:d.stock?num(d.stock[sid]):(sid==='main'?num(d.onHand):0);
const totalStock=d=>d.stock?Object.values(d.stock).reduce((a,b)=>a+num(b),0):num(d.onHand);
function withStock(d,sid,delta){const m={...(d.stock||{main:num(d.onHand)})};m[sid]=Math.round((num(m[sid])+delta)*1000)/1000;return{...d,stock:m,onHand:num(m.main)}}
function moveStock(did,sid,delta,type,ref){const d=D(did);if(!d||!delta)return;const n=save('drugs',withStock(d,sid,delta));
  if(d.ctrl)save('ledger',{id:uid(),t:Date.now(),drugId:did,storeId:sid,type,qty:delta,bal:stock(n,sid),ref:ref||'',u:ME.id})}
const lowStock=(sid=curStore)=>list('drugs').filter(d=>stock(d,sid)<=num(d.reorder));
const CTRL={narcotic:'Narcotic',controlled:'Controlled drug',targeted:'Targeted substance'};
const DOSEU={inhaler:'puff',liquid:'mL',drops:'drop',cream:'application',injection:'dose',spray:'spray',patch:'patch'};
const FORMS=['tablet','capsule','liquid','inhaler','cream','drops','injection','patch','spray','powder'];
const DISPU={liquid:'mL',drops:'mL',cream:'g'};
const doseUnit=d=>d?(DOSEU[d.form]||d.form||'tablet'):'tablet';
const dispUnit=d=>d?(DISPU[d.form]||d.form||'unit'):'unit';

/* ---------- people, roles, audit ---------- */
const ROLES={tech:'Technician',rph:'Pharmacist',cashier:'Cashier',admin:'Manager',clinic:'Clinic staff'};
const PERM={enter:'tech rph admin',fill:'tech rph admin',verify:'rph admin',check:'rph admin',override:'rph admin',service:'rph admin',ctrl:'rph admin',counter:'tech rph cashier admin',inventory:'tech rph admin',setup:'admin',claims:'tech rph cashier admin',oat:'rph admin',compound:'tech rph admin',schedule:'tech rph cashier admin',clinicportal:'clinic admin'};
const can=a=>(PERM[a]||'').split(' ').includes(myRole);
const need=a=>{if(can(a))return true;toast(`Your role (${ROLES[myRole]}) can't do this. Ask a ${a==='setup'?'manager':'pharmacist'}.`);return false};
function computeRole(){if(previewClinic){myRole='clinic';ME.clinicId=previewClinic;return}ME.clinicId='';if(!usr){myRole='admin';return}const st=S.staff[ME.id];if(st&&st.role){myRole=st.role;ME.clinicId=st.clinicId||'';return}myRole=ME.owner||!list('staff').length?'admin':'tech'}
const myInitials=()=>(S.staff[ME.id]&&S.staff[ME.id].initials)||S.cfg.rph||'';
const NAMES={};const nameQ=new Set();let nameT;
function nameOf(id){if(!id||id==='local')return 'You';if(id in NAMES)return NAMES[id]||(S.staff[id]&&S.staff[id].initials)||'Staff member';nameQ.add(id);clearTimeout(nameT);nameT=setTimeout(loadNames,60);return (S.staff[id]&&S.staff[id].initials)||'…'}
async function loadNames(){const ids=[...nameQ];nameQ.clear();if(!usr||!ids.length){for(const i of ids)NAMES[i]='';return}
  try{const ps=await usr.profiles(ids);for(const i of ids)NAMES[i]=(ps&&ps[i]&&ps[i].name)||''}catch(e){for(const i of ids)NAMES[i]=''}soon()}
function audit(act,ref){save('audit',{id:uid(),t:Date.now(),u:ME.id,role:myRole,act,ref:ref||'',store:curStore})}

/* ---------- sig codes ---------- */
const ROUTE={PO:['by mouth'],SL:['under the tongue','Dissolve'],TOP:['to the affected area','Apply'],INH:['by inhalation','Inhale'],SC:['under the skin','Inject'],IM:['into the muscle','Inject'],OU:['into both eyes','Instil'],OS:['into the left eye','Instil'],AU:['into both ears','Instil'],PR:['rectally','Insert'],NAS:['into each nostril','Spray']};
const UNIT={T:'tablet',TAB:'tablet',C:'capsule',CAP:'capsule',P:'puff',PUFF:'puff',PUFFS:'puff',GTT:'drop',GTTS:'drop',ML:'mL',SPR:'spray',APP:'application'};
const FREQ={QD:'once daily',OD:'once daily',DAILY:'once daily',BID:'twice daily',TID:'three times daily',QID:'four times daily',QHS:'at bedtime',HS:'at bedtime',QAM:'every morning',QPM:'every evening',PRN:'as needed',AC:'before meals',PC:'after meals',WF:'with food',UD:'as directed',QW:'once weekly',STAT:'immediately',SOB:'for shortness of breath',PAIN:'for pain',ANX:'for anxiety',SLEEP:'for sleep'};
const FT={QD:['am'],OD:['am'],DAILY:['am'],QAM:['am'],BID:['am','pm'],TID:['am','noon','pm'],QID:['am','noon','pm','hs'],QHS:['hs'],HS:['hs'],QPM:['pm']};
function expandSig(code,d){
  const tk=String(code||'').trim().split(/\s+/).filter(Boolean);if(!tk.length)return '';
  let verb='Take',out=[],n=null,ni=-1,unit=false;
  for(const raw of tk){const t=raw.toUpperCase();let m;
    if(/^\d+(\.\d+)?$|^\d+\/\d+$|^\d+-\d+$/.test(t)){n=t;ni=out.length;out.push(t=='1/2'?'one-half':t);continue}
    if(UNIT[t]){unit=true;out.push(plur(UNIT[t],n==null?1:parseFloat(n)||2));continue}
    if(ROUTE[t]){if(ROUTE[t][1])verb=ROUTE[t][1];out.push(ROUTE[t][0]);continue}
    if(FREQ[t]){out.push(FREQ[t]);continue}
    if(m=t.match(/^Q(\d+)-?(\d+)?H$/)){out.push(m[2]?`every ${m[1]} to ${m[2]} hours`:`every ${m[1]} hours`);continue}
    if(m=t.match(/^X(\d+)D$/)){out.push(`for ${m[1]} days`);continue}
    if(m=t.match(/^X(\d+)W$/)){out.push(`for ${m[1]} weeks`);continue}
    out.push(raw.toLowerCase());
  }
  if(ni>=0&&!unit){const u=doseUnit(d);if(u!=='application')out.splice(ni+1,0,plur(u,parseFloat(n)||2))}
  if(d&&d.form==='inhaler'&&verb==='Take')verb='Inhale';
  if(d&&d.form==='cream'&&verb==='Take')verb='Apply';
  return (verb+' '+out.join(' ')).replace(/\s+/g,' ').trim();
}
function doseTimes(sig){const t=String(sig||'').toUpperCase().split(/\s+/);const z={am:0,noon:0,pm:0,hs:0};if(t.includes('PRN'))return z;
  const n=parseFloat(t.find(x=>/^\d+(\.\d+)?$/.test(x)))||1;const f=t.find(x=>FT[x]);if(!f)return z;for(const k of FT[f])z[k]+=n;return z}
const rxTimes=r=>r.times||doseTimes(r.sig);

/* ---------- clinical checks ---------- */
const IX=[['anticoagulant','nsaid','Bleeding risk: anticoagulant with an NSAID','a'],['anticoagulant','antiplatelet','Bleeding risk: anticoagulant with an antiplatelet','a'],['pde5','nitrate','Severe low blood pressure: PDE5 inhibitor with a nitrate','a'],['lithium','ace inhibitor','Raised lithium levels with an ACE inhibitor','a'],['lithium','thiazide','Raised lithium levels with a thiazide','a'],['lithium','nsaid','Raised lithium levels with an NSAID','a'],['clopidogrel','omeprazole','Reduced clopidogrel effect with omeprazole','w'],['tetracycline','calcium','Reduced antibiotic absorption: separate by 2 to 3 hours','w'],['fluoroquinolone','calcium','Reduced antibiotic absorption: separate doses','w'],['warfarin','metronidazole','Raised INR: warfarin with metronidazole','a'],['warfarin','trimethoprim','Raised INR: warfarin with trimethoprim','a'],['opioid','sedative','CNS and respiratory depression: opioid with a sedative','a'],['ssri','triptan','Serotonin syndrome risk (uncommon): SSRI with a triptan','w'],['fluoroquinolone','corticosteroid','Tendon rupture risk: fluoroquinolone with a corticosteroid','w'],['ace inhibitor','angiotensin receptor','Dual RAS blockade: kidney and potassium risk','a'],['warfarin','macrolide','Raised INR: warfarin with a macrolide antibiotic','a'],['ace inhibitor','potassium-sparing','Hyperkalemia risk: ACE inhibitor with a potassium-sparing diuretic','a'],['ssri','tramadol','Serotonin syndrome risk: SSRI with tramadol','a'],['ssri','nsaid','Bleeding risk: SSRI with an NSAID','w'],['statin','macrolide','Myopathy risk: statin with a macrolide antibiotic','a'],['methotrexate','trimethoprim','Bone marrow suppression: methotrexate with trimethoprim','a'],['opioid','benzodiazepine','Respiratory depression: opioid with a benzodiazepine','a'],['levothyroxine','calcium','Reduced absorption: separate levothyroxine and calcium by 4 hours','w']];
const has=(d,k)=>d&&k&&((d.name||'').toLowerCase().includes(k)||(d.cls||'').toLowerCase().includes(k));
const allIX=()=>[...IX,...list('ix').map(x=>[String(x.a||'').toLowerCase(),String(x.b||'').toLowerCase(),x.msg,x.sev||'a'])];
function activeMeds(pid,exceptRx){const since=Date.now()-180*864e5,seen={};
  for(const r of list('rxs'))if(r.patientId===pid&&r.id!==exceptRx&&r.status!=='cancelled'&&(r.created||0)>since){const k=r.drugId;if(!seen[k]||num(r.fill)>num(seen[k].fill)||(r.created||0)>(seen[k].created||0))seen[k]=r}return Object.values(seen)}
function lastFill(pid,did,exceptRx){return list('rxs').filter(r=>r.patientId===pid&&r.drugId===did&&r.id!==exceptRx&&r.filledOn&&r.status!=='cancelled').sort((a,b)=>String(b.filledOn).localeCompare(a.filledOn))[0]}
function tooSoon(pid,did,exceptRx){const l=lastFill(pid,did,exceptRx);if(!l||!num(l.days))return null;const due=addDays(l.filledOn,Math.floor(num(l.days)*0.75));const early=daysBetween(today(),due);return early>0?{early,l}:null}
function dur(pid,did,exceptRx,sig){
  const p=P(pid),d=D(did),out=[];if(!p||!d)return out;
  for(const a of String(p.allergies||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean))if(has(d,a))out.push({lv:'a',t:`Allergy: patient is allergic to ${a}`});
  for(const r of activeMeds(pid,exceptRx)){const o=D(r.drugId);if(!o)continue;
    if(o.id===d.id)continue;
    for(const[a,b,t,lv]of allIX())if((has(d,a)&&has(o,b))||(has(d,b)&&has(o,a))){const tx=`${t} (Rx ${r.num} ${dname(o)})`;if(!out.some(x=>x.t===tx))out.push({lv:lv||'a',t:tx})}
    if(d.cls&&o.cls&&d.cls.toLowerCase()===o.cls.toLowerCase())out.push({lv:'w',t:`Duplicate therapy: ${o.cls} (${dname(o)})`});
  }
  const ts=tooSoon(pid,did,exceptRx);if(ts)out.push({lv:d.ctrl?'a':'w',t:`Refill too soon: ${ts.early} day${ts.early>1?'s':''} early (last filled ${fmtDate(ts.l.filledOn)}, ${ts.l.days} days supply)`});
  const age=ageOf(p.dob);if(age!=null&&age>=65&&(has(d,'benzodiazepine')||has(d,'opioid')))out.push({lv:'w',t:`Senior patient (${age}): falls and sedation risk with ${d.cls}`});
  if(typeof clinChecks==='function')out.push(...clinChecks(p,d,sig??(S.rxs[exceptRx]||{}).sig));
  if(d.ctrl)out.push({lv:'w',t:`${CTRL[d.ctrl]}: check prescription validity and record in the controlled drug register`});
  return out;
}
const durHTML=a=>a.length?a.map(x=>`<div class="alert ${x.lv}">${esc(x.t)}</div>`).join(''):'<div class="alert o">No allergy or interaction alerts</div>';

/* ---------- pricing ---------- */
function price(did,qty,pid,cash,noFee){const d=D(did),p=P(pid),c=S.cfg;const rl=typeof ruleFor==='function'&&!cash?ruleFor(p):null;const cost=(d?num(d.cost):0)*num(qty);let mk=cost*num(rl?rl.mk:c.mk)/100;if(rl&&num(rl.mkCap))mk=Math.min(mk,num(rl.mkCap));const fee=noFee?0:num(rl?rl.fee:c.fee),total=cost+mk+fee;
  const isCash=cash||!p||!p.plan||/cash/i.test(p.plan);const c1=isCash?0:Math.min(100,Math.max(0,num(p.cov))),plan=total*c1/100;
  const c2=isCash||!p.plan2?0:Math.min(100,Math.max(0,num(p.cov2))),plan2=(total-plan)*c2/100;
  const c3=isCash||!p.plan3?0:Math.min(100,Math.max(0,num(p.cov3))),plan3=(total-plan-plan2)*c3/100;
  return{cost:r2(cost),mk:r2(mk),fee:r2(fee),total:r2(total),plan:r2(plan),plan2:r2(plan2),plan3:r2(plan3),pt:r2(total-plan-plan2-plan3),planName:isCash?'Cash':p.plan,plan2Name:c2?p.plan2:'',plan3Name:c3?p.plan3:''}}
const priceHTML=pr=>`<span>Drug cost</span><b>${money(pr.cost)}</b><span>Markup</span><b>${money(pr.mk)}</b><span>Dispensing fee</span><b>${money(pr.fee)}</b><span class="tot">Total</span><b class="tot">${money(pr.total)}</b>${pr.planName!=='Cash'?`<span>${esc(pr.planName)} pays</span><b>${money(pr.plan)}</b>`:''}${pr.plan2Name?`<span>${esc(pr.plan2Name)} pays</span><b>${money(pr.plan2)}</b>`:''}${pr.plan3Name?`<span>${esc(pr.plan3Name)} pays</span><b>${money(pr.plan3)}</b>`:''}<span><b>Patient pays</b></span><b>${money(pr.pt)}</b>`;

/* ---------- workflow vocabulary ---------- */
const STAGE={entry:'To verify',verified:'To fill',check:'Final check',ready:'Ready for pickup',picked:'Picked up',cancelled:'Cancelled',hold:'On hold',transferred:'Transferred out'};
const STAGE_TAG={entry:'w',verified:'',check:'w',ready:'o',picked:'o',cancelled:'a',hold:'',transferred:'a'};
const rxNo=r=>`${r.num}${r.fill?'-'+r.fill:''}`;
function nextNum(){let m=100000;for(const r of list('rxs'))m=Math.max(m,num(r.num));return m+1}
const stamp=(r,e)=>{r.hist=[...(r.hist||[]),{t:Date.now(),e,u:ME.id}];r.updated=Date.now();return r};

/* ---------- dialogs ---------- */
function ask(h,b,o={}){return new Promise(res=>{$('ok-h').textContent=h;$('ok-b').textContent=b;$('ok-yes').textContent=o.yes||'Confirm';$('ok-no').textContent=o.no||'Cancel';$('ok-yes').className='btn '+(o.safe?'p':'d');const d=$('dlg-ok');let done=false;const fin=v=>{if(done)return;done=true;d.close();res(v)};$('ok-yes').onclick=()=>fin(true);$('ok-no').onclick=()=>fin(false);d.onclose=()=>fin(false);d.showModal()})}
let FD=null;
function fieldHTML(f){const id='f-'+f.id,v=f.value??'';
  if(f.type==='html')return `<div>${f.html}</div>`;
  if(f.type==='check')return `<label class="ck"><input type="checkbox" id="${id}" ${v?'checked':''}> ${esc(f.label)}</label>`;
  const lab=`<label for="${id}">${esc(f.label)}</label>`;
  if(f.type==='select')return `<div>${lab}<select id="${id}">${f.options.map(op=>{const[val,txt]=Array.isArray(op)?op:[op,op];return `<option value="${esc(val)}" ${String(val)===String(v)?'selected':''}>${esc(txt)}</option>`}).join('')}</select></div>`;
  if(f.type==='textarea')return `<div>${lab}<textarea id="${id}" placeholder="${esc(f.ph||'')}">${esc(v)}</textarea></div>`;
  return `<div>${lab}<input id="${id}" type="${f.type||'text'}" value="${esc(v)}" placeholder="${esc(f.ph||'')}" ${f.req?'required':''} ${f.type==='number'?'step="any"':''} ${f.list?`list="${esc(f.list)}"`:''} ${f.ro?'readonly':''}></div>`}
function formDlg(o){FD=o;const d=$('dlg-f');$('f-h').textContent=o.title;
  $('f-b').innerHTML=(o.top||'')+(o.rows||[]).map(r=>Array.isArray(r)?`<div class="grid g${Math.min(r.length,4)}">${r.map(fieldHTML).join('')}</div>`:fieldHTML(r)).join('')+(o.html||'');
  $('f-f').innerHTML=(o.del&&o.canDel!==false?'<button type="button" class="btn d" data-fa="delete">Delete</button>':'')+'<span style="flex:1"></span>'+(o.buttons||[]).map(b=>`<button type="button" class="btn ${b.cls||''}" data-fa="${esc(b.act)}">${esc(b.label)}</button>`).join('')+(o.onSave?`<button class="btn p" type="submit">${esc(o.saveLabel||'Save')}</button>`:'');
  if(!d.open)d.showModal();$('f-b').scrollTop=0;o.after&&o.after()}
function fv(){const v={};for(const e of $('f-b').querySelectorAll('[id^="f-"]'))if('value' in e)v[e.id.slice(2)]=e.type==='checkbox'?e.checked:String(e.value).trim();return v}
$('f-form').addEventListener('submit',e=>{e.preventDefault();if(FD&&FD.onSave&&FD.onSave(fv())!==false)$('dlg-f').close()});
const fdClick=async e=>{const b=e.target.closest('[data-fa]');if(!b||!FD)return;e.preventDefault();if(b.dataset.fa==='delete'){if(await ask(FD.delTitle||'Delete this record?',FD.delMsg||'This cannot be undone.')){FD.del();$('dlg-f').close()}}else FD.onAct&&FD.onAct(b.dataset.fa,fv(),b)};
$('f-f').addEventListener('click',fdClick);$('f-b').addEventListener('click',fdClick);
document.addEventListener('click',e=>{const c=e.target.closest('[data-close]');if(c){c.closest('dialog').close();return}
  const b=e.target.closest('[data-a]');if(b&&ACT[b.dataset.a]){e.preventDefault();ACT[b.dataset.a](b.dataset.id,b)}});
document.addEventListener('click',e=>{const s=e.target.closest('.seg button');if(!s)return;SEG[s.parentElement.dataset.seg]=s.dataset.tab;soon()});
const segHTML=(key,tabs)=>{if(!SEG[key])SEG[key]=tabs[0][0];return tabs.map(([k,l])=>`<button type="button" data-tab="${k}" aria-selected="${SEG[key]===k}">${esc(l)}</button>`).join('')};

/* ---------- files ---------- */
async function saveFile(name,data,ok){if(!dl){toast('Downloads are not available in this view. Open the app on claude.ai while signed in.');return false}
  try{await dl.save({filename:name,data});toast(ok||'File saved');return true}catch(e){toast(e&&e.code==='declined'?'Download cancelled':'Could not save: '+(e&&(e.message||e.code)));return false}}
const toCSV=rows=>rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n');
function parseCSV(t){const rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x!==''))rows.push(row);row=[]}else f+=c}
  row.push(f);if(row.some(x=>x!==''))rows.push(row);return rows}
const blobUrl=id=>id?'/_blob/'+encodeURIComponent(id):'';
async function upload(file){if(!assets||!file)return null;try{const r=await assets.upload(file);return r.id}catch(e){toast('Upload failed: '+(e.message||e.code||e));return null}}

/* ---------- lots & expiry ---------- */
function receiveLot(did,sid,qty,lot,exp,ref){qty=num(qty);if(!qty)return;moveStock(did,sid,qty,'receive',ref+(lot?` · lot ${lot}`:''));if(lot||exp)save('lots',{id:uid(),drugId:did,store:sid,lot:lot||'',exp:exp||'',qty,orig:qty,recvAt:Date.now(),ref:ref||''})}
const lotsOf=(did,sid=curStore)=>list('lots').filter(l=>l.drugId===did&&(l.store||'main')===sid&&num(l.qty)>0&&!l.quarantine).sort((a,b)=>String(a.exp||'9999').localeCompare(b.exp||'9999'));
function takeLots(did,sid,qty){let left=num(qty);const used=[];for(const l of lotsOf(did,sid)){if(left<=0)break;const t=Math.min(left,num(l.qty));save('lots',{...l,qty:r2(num(l.qty)-t)});used.push({lot:l.lot,exp:l.exp,qty:t,lotId:l.id});left-=t}if(left>0)used.push({lot:'',exp:'',qty:r2(left)});return used}
function returnLots(rx){for(const u of rx.lots||[]){const l=u.lotId&&S.lots[u.lotId];if(l)save('lots',{...l,qty:r2(num(l.qty)+num(u.qty))})}}
const lotText=ls=>(ls||[]).filter(u=>u.lot).map(u=>`${u.lot}${u.exp?' (exp '+u.exp+')':''}`).join(', ');
