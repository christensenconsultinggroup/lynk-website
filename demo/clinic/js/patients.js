/* Patients: list, chart, demographics, allergies, problems, vitals, immunizations, care gaps */
let curPt=lsGet('emr.pt')||'';
const setPt=id=>{curPt=id;lsSet('emr.pt',id)};
const ptNotes=id=>list('notes').filter(n=>n.patientId===id).sort((a,b)=>String(b.date).localeCompare(a.date)||b.t-a.t);
const ptMeds=(id,all)=>list('meds').filter(m=>m.patientId===id&&(all||m.status==='active')).sort((a,b)=>a.drug.localeCompare(b.drug));
const ptLabs=id=>list('labs').filter(l=>l.patientId===id).sort((a,b)=>String(b.ordered).localeCompare(a.ordered));
const ptAppts=id=>list('appts').filter(a=>a.patientId===id).sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start));
const ptProblems=p=>(p&&p.problems||[]).filter(x=>x.status!=='resolved');
const hasDx=(p,pre)=>ptProblems(p).some(x=>String(x.code).startsWith(pre));
const allergyText=p=>(p.allergies||[]).length?(p.allergies||[]).map(a=>a.name+(a.reaction?` (${a.reaction})`:'')).join(', '):(p.nka?'No known allergies':'Allergies not recorded');
function latestVitals(id){for(const n of ptNotes(id))if(n.vitals&&Object.values(n.vitals).some(Boolean))return{...n.vitals,date:n.date};return null}
function vitalsSeries(id,k){return ptNotes(id).filter(n=>n.vitals&&n.vitals[k]).map(n=>({date:n.date,v:n.vitals[k]})).reverse()}
function lastResult(id,code){const rs=[];for(const l of ptLabs(id))for(const r of l.results||[])if(r.code===code&&r.value!=='')rs.push({...r,date:l.resulted||l.ordered});return rs.sort((a,b)=>String(b.date).localeCompare(a.date))[0]||null}
function labSeries(id,code){const rs=[];for(const l of ptLabs(id))for(const r of l.results||[])if(r.code===code&&r.value!=='')rs.push({v:r.value,date:l.resulted||l.ordered});return rs.sort((a,b)=>String(a.date).localeCompare(b.date))}

/* preventive and chronic care reminders */
function careGaps(p){const g=[],t=today(),age=ageOf(p.dob)||0,old=(d,n)=>!d||daysBetween(d,t)>n;
  if(hasDx(p,'E11')){const a=lastResult(p.id,'HBA1C');if(old(a&&a.date,90))g.push(['A1c due',a?`last ${a.value}% on ${fmtDate(a.date)}`:'never done','HBA1C']);if(a&&num(a.value)>8)g.push(['A1c above target',`${a.value}%`,'']);
    const u=lastResult(p.id,'UACR');if(old(u&&u.date,365))g.push(['Urine ACR due','yearly kidney check','UACR']);}
  if(hasDx(p,'I10')||hasDx(p,'E11')){const v=latestVitals(p.id);if(!v||!v.bp||daysBetween(v.date,t)>180)g.push(['Blood pressure check due',v&&v.bp?`last ${v.bp} on ${fmtDate(v.date)}`:'none recorded','']);else{const[s,d]=String(v.bp).split('/').map(Number);if(s>=140||d>=90)g.push(['Blood pressure above target',v.bp,''])}
    const c=lastResult(p.id,'CR');if(old(c&&c.date,365))g.push(['Kidney function due','yearly creatinine and eGFR','CR'])}
  if(ptMeds(p.id).some(m=>m.drug==='Warfarin')){const i=lastResult(p.id,'INR');if(old(i&&i.date,35))g.push(['INR due',i?`last ${i.value}`:'none on file','INR'])}
  if(ptMeds(p.id).some(m=>(drugByName(m.drug)||{}).cls==='Statin')||hasDx(p,'E78')){const l=lastResult(p.id,'LDL');if(old(l&&l.date,365))g.push(['Lipids due','yearly','LDL'])}
  const imms=list('imms').filter(i=>i.patientId===p.id);const m=new Date().getMonth(),season=m>=8?new Date().getFullYear():new Date().getFullYear()-1;
  if((age>=65||hasDx(p,'E11')||hasDx(p,'J4')||hasDx(p,'I50'))&&(m>=8||m<=2)&&!imms.some(i=>/Influenza/.test(i.vaccine)&&i.date>=`${season}-09-01`))g.push(['Flu vaccine this season','high-risk patient','']);
  if(age>=50&&!imms.some(i=>/Shingles/.test(i.vaccine)))g.push(['Shingles vaccine','not on record','']);
  if(age>=50&&age<=74&&!(p.screen||{}).crc)g.push(['Colorectal screening','not on record','']);
  return g}

/* ---------- patient list ---------- */
function renderPatients(){const q=($('pt-q').value||'').toLowerCase().trim();const pv=SEG.patients||'all';
  $('patients-seg').innerHTML=segHTML('patients',[['all','All patients'],['mine','My patients'],['gaps','Care due'],['new','New this month']]);
  let ps=list('patients').filter(p=>!p.inactive);const me=meProv();
  if(SEG.patients==='mine'&&me)ps=ps.filter(p=>p.providerId===me.id);
  if(SEG.patients==='new')ps=ps.filter(p=>p.created&&daysBetween(ymd(new Date(p.created)),today())<=31);
  if(q)ps=ps.filter(p=>[pname(p),pfull(p),p.hin,p.phone,p.dob,p.email].join(' ').toLowerCase().includes(q));
  const rows=ps.sort((a,b)=>pname(a).localeCompare(pname(b))).map(p=>{const g=careGaps(p);if(SEG.patients==='gaps'&&!g.length)return'';const nx=ptAppts(p.id).filter(a=>a.date>=today()&&!['cancelled','noshow'].includes(a.status)).pop();
    return `<tr><td><button class="linkb" data-a="chart" data-id="${esc(p.id)}"><b>${esc(pname(p))}</b></button><br><small class="mute">${esc(ptLine(p))}</small></td><td>${esc(p.hin||'')}<br><small class="mute">${esc(p.phone||'')}</small></td><td>${esc(prname(PR(p.providerId)))}</td><td>${(p.allergies||[]).length?`<span class="tag a">${esc(allergyText(p))}</span>`:'<span class="mute">None recorded</span>'}</td><td>${g.length?`<span class="tag w">${g.length} due</span> <small class="mute">${esc(g.slice(0,2).map(x=>x[0]).join(', '))}</small>`:'<span class="mute">Up to date</span>'}</td><td>${nx?esc(fmtDay(nx.date)+' '+ampm(nx.start)):'<span class="mute">None</span>'}</td></tr>`}).filter(Boolean);
  $('patients-sub').textContent=`${ps.length} patient${ps.length===1?'':'s'}`;
  $('patients-body').innerHTML=tbl(['Patient','Health number / phone','Provider','Allergies','Care due','Next visit'],rows,q?'No patient matches that search.':'No patients yet. Add one, or load the sample clinic in Setup.')}

/* ---------- chart ---------- */
function renderChart(){const p=P(curPt);const b=$('chart-body');
  if(!p){$('chart-h1').textContent='Chart';$('chart-sub').textContent='';$('chart-seg').innerHTML='';b.innerHTML=`<div class="card empty">Pick a patient to open their chart. <button class="btn p" data-a="qk">Find a patient</button></div>`;return}
  $('chart-h1').textContent=pfull(p);$('chart-sub').textContent=ptLine(p)+(p.hin?` · HN ${p.hin}`:'');
  const unsigned=ptNotes(p.id).filter(n=>n.status!=='signed').length;
  $('chart-seg').innerHTML=segHTML('chart',[['sum','Summary'],['visits',`Visits${unsigned?` (${unsigned} draft)`:''}`],['meds','Medications'],['labs','Labs'],['imms','Immunizations'],['refs','Referrals'],['appts','Appointments'],['bill','Billing'],['info','Details'],['log','Access log']]);
  const v=latestVitals(p.id),ph=PH(p.pharmacyId);
  const banner=`<div class="ptban card"><div class="pb-main"><div><b>${esc(pname(p))}</b> <span class="mute">${esc(ptLine(p))}</span></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><span class="tag ${(p.allergies||[]).length?'a':p.nka?'o':'w'}">Allergies: ${esc(allergyText(p))}</span>${p.alert?`<span class="tag a">${esc(p.alert)}</span>`:''}${ph?`<span class="tag">Pharmacy: ${esc(ph.name)}</span>`:''}<span class="tag">${esc(prname(PR(p.providerId)))}</span></div></div>
    <div class="row pb-act"><button class="btn p" data-a="notenew" data-id="${esc(p.id)}">+ Visit note</button><button class="btn" data-a="rxnew" data-id="${esc(p.id)}">Prescribe</button><button class="btn" data-a="labnew" data-id="${esc(p.id)}">Order labs</button><button class="btn" data-a="refnew" data-id="${esc(p.id)}">Refer</button><button class="btn" data-a="book" data-id="${esc(p.id)}">Book</button><button class="btn" data-a="claimnew" data-id="${esc(p.id)}">Bill</button><button class="btn" data-a="chartpdf" data-id="${esc(p.id)}">Summary PDF</button><button class="btn" data-a="aichart" data-id="${esc(p.id)}">Summarize with Claude</button></div></div>`;
  const t=SEG.chart;let h='';
  if(t==='sum'){const g=careGaps(p),meds=ptMeds(p.id),probs=ptProblems(p),nx=ptAppts(p.id).filter(a=>a.date>=today()&&!['cancelled','noshow'].includes(a.status)).reverse();
    const bp=vitalsSeries(p.id,'bp').slice(-6);
    h=`<div class="hgrid">
    <div class="card"><div class="row"><h3>Problems</h3><span class="sp" style="flex:1"></span><button class="btn sm" data-a="problem" data-id="">+ Add</button></div><ul class="lines">${probs.map(x=>`<li><button class="linkb" data-a="problem" data-id="${esc(x.id)}">${esc(x.text||icdText(x.code))}</button> <small class="mute">${esc(x.code)}${x.since?' · since '+esc(fmtDate(x.since)):''}</small></li>`).join('')||'<li class="mute">No active problems.</li>'}</ul></div>
    <div class="card"><div class="row"><h3>Allergies</h3><span class="sp" style="flex:1"></span><button class="btn sm" data-a="allergy">+ Add</button></div><ul class="lines">${(p.allergies||[]).map((a,i)=>`<li><b>${esc(a.name)}</b> <small class="mute">${esc([a.reaction,a.sev].filter(Boolean).join(' · '))}</small> <button class="btn sm" data-a="allergydel" data-id="${i}" aria-label="Remove ${esc(a.name)}">Remove</button></li>`).join('')||`<li class="mute">${p.nka?'No known allergies.':'Not recorded yet.'} ${p.nka?'':'<button class="btn sm" data-a="nka">Mark no known allergies</button>'}</li>`}</ul></div>
    <div class="card"><div class="row"><h3>Active medications</h3><span class="sp" style="flex:1"></span><button class="btn sm" data-a="rxnew" data-id="${esc(p.id)}">+ Prescribe</button></div><ul class="lines">${meds.map(m=>`<li><button class="linkb" data-a="med" data-id="${esc(m.id)}"><b>${esc(m.drug)} ${esc(m.strength||'')}</b></button><br><small class="mute">${esc(m.sig)}${m.end?' · until '+esc(fmtDate(m.end)):''}</small></li>`).join('')||'<li class="mute">No active medications.</li>'}</ul></div>
    <div class="card"><h3>Care due</h3><ul class="lines">${g.map(x=>`<li><span class="tag w">${esc(x[0])}</span> <small class="mute">${esc(x[1])}</small>${x[2]?` <button class="btn sm" data-a="labquick" data-id="${esc(x[2])}">Order</button>`:''}</li>`).join('')||'<li class="mute">Nothing due. Preventive care is up to date.</li>'}</ul></div>
    <div class="card"><h3>Latest vitals</h3>${v?`<dl class="kv">${[['Blood pressure',v.bp],['Heart rate',v.hr&&v.hr+' bpm'],['Temperature',v.temp&&v.temp+' °C'],['Weight',v.wt&&v.wt+' kg'],['Height',v.ht&&v.ht+' cm'],['BMI',bmi(v)],['Oxygen',v.spo2&&v.spo2+'%']].filter(x=>x[1]).map(([k,x])=>`<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl><small class="mute">${esc(fmtDate(v.date))}</small>`:'<p class="mute">No vitals recorded.</p>'}
      ${bp.length>1?`<h4 style="margin:12px 0 4px">Systolic blood pressure</h4><div class="spk">${bp.map(x=>{const s=num(String(x.v).split('/')[0]);return `<div title="${esc(x.v)} on ${esc(fmtDate(x.date))}"><i style="height:${Math.max(8,Math.min(100,(s-80)/1))}%" class="${s>=140?'hi':''}"></i><span>${esc(String(x.v).split('/')[0])}</span></div>`}).join('')}</div>`:''}</div>
    <div class="card"><h3>Recent visits</h3><ul class="lines">${ptNotes(p.id).slice(0,5).map(n=>`<li><button class="linkb" data-a="note" data-id="${esc(n.id)}">${esc(fmtDate(n.date))} · ${esc(n.type||'Visit')}</button> ${n.status!=='signed'?'<span class="tag w">Draft</span>':''}<br><small class="mute">${esc((n.a||n.reason||'').slice(0,90))}</small></li>`).join('')||'<li class="mute">No visits yet.</li>'}</ul>
      ${nx.length?`<h4 style="margin:12px 0 4px">Coming up</h4><ul class="lines">${nx.map(a=>`<li>${esc(fmtDay(a.date))} ${esc(ampm(a.start))} · ${esc(AT(a.type)[1])} with ${esc(prname(PR(a.providerId)))}</li>`).join('')}</ul>`:''}</div>
    </div>`}
  if(t==='visits')h=tbl(['Date','Type','Provider','Assessment','Status',''],ptNotes(p.id).map(n=>`<tr><td>${esc(fmtDate(n.date))}</td><td>${esc(n.type||'Visit')}</td><td>${esc(prname(PR(n.providerId)))}</td><td>${esc((n.a||'').slice(0,120))}${(n.dx||[]).length?`<br><small class="mute">${esc(n.dx.map(d=>d.code).join(', '))}</small>`:''}</td><td>${n.status==='signed'?`<span class="tag o">Signed</span>`:'<span class="tag w">Draft</span>'}${(n.addenda||[]).length?' <span class="tag">Addendum</span>':''}</td><td><button class="btn sm" data-a="note" data-id="${esc(n.id)}">Open</button></td></tr>`),'No visit notes yet.');
  if(t==='meds'){const all=ptMeds(p.id,true);h=`<div class="row" style="margin-bottom:10px"><button class="btn p" data-a="rxnew" data-id="${esc(p.id)}">+ Prescribe</button><button class="btn" data-a="medlist" data-id="${esc(p.id)}">Medication list (PDF)</button></div>`+tbl(['Medication','Directions','Started','Status','Last prescription',''],all.map(m=>{const r=list('rxs').filter(x=>x.medId===m.id).sort((a,b)=>b.t-a.t)[0];return `<tr><td><b>${esc(m.drug)} ${esc(m.strength||'')}</b><br><small class="mute">${esc((drugByName(m.drug)||{}).cls||'')}</small></td><td>${esc(m.sig)}</td><td>${esc(fmtDate(m.start))}</td><td>${m.status==='active'?'<span class="tag o">Active</span>':`<span class="tag a">Stopped</span><br><small class="mute">${esc(m.stopReason||'')}</small>`}</td><td>${r?`${esc(fmtDate(r.date))} · ${esc(RX_ST[r.status]?.[0]||r.status)}${r.pharmacyId?'<br><small class="mute">'+esc((PH(r.pharmacyId)||{}).name||'')+'</small>':''}`:'<span class="mute">Recorded only</span>'}</td><td><div class="row">${m.status==='active'?`<button class="btn sm" data-a="renew" data-id="${esc(m.id)}">Renew</button><button class="btn sm" data-a="medstop" data-id="${esc(m.id)}">Stop</button>`:''}<button class="btn sm" data-a="med" data-id="${esc(m.id)}">Edit</button></div></td></tr>`}),'No medications on file.')}
  if(t==='labs')h=labTable(ptLabs(p.id),true)+labTrends(p.id);
  if(t==='imms')h=`<div class="row" style="margin-bottom:10px"><button class="btn p" data-a="imm">+ Record immunization</button></div>`+tbl(['Date','Vaccine','Dose / lot','Site','Given by'],list('imms').filter(i=>i.patientId===p.id).sort((a,b)=>b.date.localeCompare(a.date)).map(i=>`<tr><td>${esc(fmtDate(i.date))}</td><td><b>${esc(i.vaccine)}</b></td><td>${esc([i.dose,i.lot&&'lot '+i.lot].filter(Boolean).join(' · '))}</td><td>${esc(i.site||'')}</td><td>${esc(i.by||'')}</td></tr>`),'No immunizations recorded.');
  if(t==='refs')h=refTable(list('refs').filter(r=>r.patientId===p.id));
  if(t==='appts')h=tbl(['Date','Time','Type','Provider','Reason','Status'],ptAppts(p.id).map(a=>`<tr><td>${esc(fmtDay(a.date))}</td><td>${esc(ampm(a.start))}</td><td>${esc(AT(a.type)[1])}</td><td>${esc(prname(PR(a.providerId)))}</td><td>${esc(a.reason||'')}</td><td><span class="tag ${APPT_ST[a.status]?.[1]||''}">${esc(APPT_ST[a.status]?.[0]||a.status)}</span> <button class="btn sm" data-a="appt" data-id="${esc(a.id)}">Open</button></td></tr>`),'No appointments.');
  if(t==='bill')h=claimTable(list('claims').filter(c=>c.patientId===p.id));
  if(t==='info')h=`<div class="card"><dl class="kv">${[['Name',pfull(p)],['Date of birth',fmtDate(p.dob)],['Sex',p.sex],['Health number',[p.hin,p.hinProv].filter(Boolean).join(' · ')],['Phone',p.phone],['Email',p.email],['Address',[p.addr,p.city,p.postal].filter(Boolean).join(', ')],['Language',p.lang],['Emergency contact',p.emerg],['Private insurance',[p.insurer,p.insId].filter(Boolean).join(' · ')],['Pharmacy',(PH(p.pharmacyId)||{}).name],['Most responsible provider',prname(PR(p.providerId))],['Chart alert',p.alert],['Notes',p.notes]].filter(x=>x[1]).map(([k,x])=>`<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join('')}</dl><div class="row" style="margin-top:12px"><button class="btn p" data-a="ptedit" data-id="${esc(p.id)}">Edit details</button></div></div>`;
  if(t==='log')h=tbl(['When','Who (role)','What'],list('audit').filter(a=>a.patientId===p.id).sort((a,b)=>b.t-a.t).slice(0,200).map(a=>`<tr><td>${esc(fmtTime(a.t))}</td><td>${esc(ROLES[a.role]||a.role)}</td><td>${esc(a.act)} ${esc(a.ref)}</td></tr>`),'No access recorded yet.');
  b.innerHTML=banner+h}
const bmi=v=>v&&v.wt&&v.ht?(num(v.wt)/((num(v.ht)/100)**2)).toFixed(1):'';
let lastOpened='';
ACT.chart=id=>{setPt(id);SEG.chart='sum';if(lastOpened!==id){lastOpened=id;audit('Opened chart','',id)}location.hash='chart';soon()};

/* ---------- patient form ---------- */
function ptForm(p){p=p||{};formDlg({title:p.id?'Edit patient':'New patient',rows:[
  [{id:'first',label:'First name',value:p.first,req:1},{id:'last',label:'Last name',value:p.last,req:1}],
  [{id:'dob',label:'Date of birth',type:'date',value:p.dob},{id:'sex',label:'Sex',type:'select',options:['','F','M','X'],value:p.sex},{id:'lang',label:'Language',value:p.lang||'English'}],
  [{id:'hin',label:'Health number',value:p.hin},{id:'hinProv',label:'Province / state of coverage',value:p.hinProv||S.cfg.prov}],
  [{id:'phone',label:'Phone',type:'tel',value:p.phone},{id:'email',label:'Email',type:'email',value:p.email}],
  [{id:'addr',label:'Street address',value:p.addr},{id:'city',label:'City',value:p.city},{id:'postal',label:'Postal / ZIP code',value:p.postal}],
  [{id:'providerId',label:'Most responsible provider',type:'select',options:[['','Unassigned'],...provOpts(['md','np'])],value:p.providerId||(meProv()||{}).id},{id:'pharmacyId',label:'Preferred pharmacy',type:'select',options:[['','None'],...list('pharmacies').map(x=>[x.id,x.name])],value:p.pharmacyId}],
  [{id:'insurer',label:'Private insurer',value:p.insurer},{id:'insId',label:'Insurance member ID',value:p.insId}],
  {id:'emerg',label:'Emergency contact',value:p.emerg,ph:'Name, relationship, phone'},
  {id:'alert',label:'Chart alert (shows on every screen)',value:p.alert,ph:'e.g. Hard of hearing, prefers afternoon visits'},
  {id:'notes',label:'Notes',type:'textarea',value:p.notes},
  {id:'inactive',label:'Inactive (moved, deceased or left the practice)',type:'check',value:p.inactive}],
  del:p.id?()=>{del('patients',p.id);audit('Deleted patient',pname(p));setPt('');location.hash='patients'}:null,canDel:myRole==='admin',delMsg:'Visits, prescriptions and bills stay in the records but will show as Unknown patient.',
  onSave:v=>{if(!v.first||!v.last){toast('First and last name are needed');return false}
    const dup=!p.id&&list('patients').find(x=>x.last.toLowerCase()===v.last.toLowerCase()&&x.first.toLowerCase()===v.first.toLowerCase()&&x.dob===v.dob);if(dup){toast('This patient is already on file');ACT.chart(dup.id);return}
    const n=save('patients',{...p,...v,id:p.id||uid(),created:p.created||Date.now()});audit(p.id?'Edited patient details':'Added patient','',n.id);ACT.chart(n.id)}})}
ACT.ptnew=()=>ptForm();ACT.ptedit=id=>ptForm(P(id));
$('pt-q').addEventListener('input',()=>renderPatients());
ACT.ptexport=()=>saveFile(`patients-${today()}.csv`,toCSV([['Last','First','DOB','Sex','Health number','Phone','Email','Provider','Allergies','Problems'],...list('patients').map(p=>[p.last,p.first,p.dob,p.sex,p.hin,p.phone,p.email,prname(PR(p.providerId)),allergyText(p),ptProblems(p).map(x=>x.code).join(' ')])]));

ACT.allergy=()=>{const p=P(curPt);formDlg({title:'Add allergy',rows:[{id:'name',label:'Allergen (drug, drug class or other)',ph:'e.g. penicillin, sulfa, codeine, latex',req:1},[{id:'reaction',label:'Reaction',ph:'e.g. hives, anaphylaxis'},{id:'sev',label:'Severity',type:'select',options:['Mild','Moderate','Severe','Unknown']}]],onSave:v=>{if(!v.name)return false;save('patients',{...p,nka:false,allergies:[...(p.allergies||[]),v]});audit('Added allergy',v.name,p.id)}})};
ACT.allergydel=async i=>{const p=P(curPt),a=(p.allergies||[])[i];if(!a||!await ask('Remove allergy?',`${a.name} will be removed from the allergy list.`,{yes:'Remove'}))return;save('patients',{...p,allergies:p.allergies.filter((_,k)=>k!=i)});audit('Removed allergy',a.name,p.id)};
ACT.nka=()=>{const p=P(curPt);save('patients',{...p,nka:true});audit('Marked no known allergies','',p.id)};
ACT.problem=id=>{const p=P(curPt),x=(p.problems||[]).find(y=>y.id===id)||{};formDlg({title:x.id?'Edit problem':'Add problem',rows:[{id:'code',label:'Diagnosis code (ICD-10)',list:'icd-list',value:x.code,ph:'Type a code or a word, e.g. diabetes'},{id:'text',label:'Description',value:x.text},[{id:'since',label:'Since',type:'date',value:x.since},{id:'status',label:'Status',type:'select',options:[['active','Active'],['resolved','Resolved']],value:x.status||'active'}]],
  after:()=>$('f-code').addEventListener('change',()=>{const c=$('f-code').value.split(' ')[0];$('f-code').value=c;if(!$('f-text').value)$('f-text').value=icdText(c)}),
  del:x.id?()=>save('patients',{...p,problems:p.problems.filter(y=>y.id!==x.id)}):null,
  onSave:v=>{v.code=v.code.split(' ')[0];if(!v.code&&!v.text)return false;const n={...x,...v,text:v.text||icdText(v.code),id:x.id||uid()};save('patients',{...p,problems:[...(p.problems||[]).filter(y=>y.id!==n.id),n]});audit(x.id?'Edited problem':'Added problem',n.text,p.id)}})};
ACT.imm=pre=>{const p=P(curPt),me=meProv();formDlg({title:'Record immunization',rows:[{id:'vaccine',label:'Vaccine',type:'select',options:VACCINES,value:VACCINES.find(v=>pre&&v.split(' (')[0]===String(pre).split(' (')[0])},[{id:'date',label:'Date given',type:'date',value:today()},{id:'dose',label:'Dose',ph:'e.g. 0.5 mL, dose 1 of 2'}],[{id:'lot',label:'Lot number'},{id:'site',label:'Site',type:'select',options:['Left deltoid','Right deltoid','Left thigh','Right thigh','Oral','Intranasal']}],{id:'by',label:'Given by',value:me?me.name:''},{id:'bill',label:'Add an immunization charge to billing',type:'check',value:true}],
  onSave:v=>{save('imms',{...v,id:uid(),patientId:p.id});if(v.bill)save('claims',{id:uid(),patientId:p.id,providerId:p.providerId||(me||{}).id,date:v.date,payer:'plan',items:[{code:'P-IMM',desc:'Immunization, injection',fee:feeOf('P-IMM'),units:1}],dx:['Z23'],status:'draft',t:Date.now()});audit('Recorded immunization',v.vaccine,p.id);toast('Immunization recorded')}})};
ACT.labquick=code=>{const p=P(curPt);orderLabs(p.id,[code])};

/* ---------- quick find ---------- */
let qkSel=0;
function qkDraw(){const q=$('qk-in').value.toLowerCase().trim();const ps=list('patients').filter(p=>!q||[pname(p),pfull(p),p.hin,p.phone,p.dob].join(' ').toLowerCase().includes(q)).sort((a,b)=>pname(a).localeCompare(pname(b))).slice(0,12);qkSel=Math.min(qkSel,Math.max(0,ps.length-1));
  const ez=q&&window.ezFindHits?ezFindHits(q):[];
  $('qk-list').innerHTML=(ps.map((p,i)=>`<li role="option" data-id="${esc(p.id)}" aria-selected="${i===qkSel}"><b>${esc(pname(p))}</b> <span class="k">${esc(ptLine(p))}</span></li>`).join('')||(ez.length?'':'<li class="empty">No match. <button class="btn sm" data-a="ptnew">+ New patient</button></li>'))+ez.map((x,i)=>`<li role="option" data-ezr="${esc(x.r.id)}" aria-selected="${!ps.length&&i===0}"><b>${esc(x.t)}</b> <span class="k">${esc(x.kind)}</span></li>`).join('');return ps}
ACT.qk=()=>{$('qk-in').value='';qkSel=0;qkDraw();$('dlg-qk').showModal();$('qk-in').focus()};
$('qk-in').addEventListener('input',()=>{qkSel=0;qkDraw()});
$('qk-in').addEventListener('keydown',e=>{const ps=qkDraw();if(e.key==='ArrowDown'){qkSel=Math.min(qkSel+1,ps.length-1);qkDraw();e.preventDefault()}if(e.key==='ArrowUp'){qkSel=Math.max(qkSel-1,0);qkDraw();e.preventDefault()}if(e.key==='Enter'&&ps[qkSel]){$('dlg-qk').close();ACT.chart(ps[qkSel].id)}else if(e.key==='Enter'){const z=$('qk-list').querySelector('[data-ezr]');if(z){$('dlg-qk').close();ACT.ezrun(z.dataset.ezr)}}});
$('qk-list').addEventListener('click',e=>{const z=e.target.closest('li[data-ezr]');if(z){$('dlg-qk').close();ACT.ezrun(z.dataset.ezr);return}const li=e.target.closest('li[data-id]');if(li){$('dlg-qk').close();ACT.chart(li.dataset.id)}});
$('hd-search').addEventListener('click',()=>ACT.qk());
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();ACT.qk()}});

/* ---------- chart summary PDF ---------- */
ACT.chartpdf=id=>{const p=P(id);const doc=newDoc();if(!doc)return;let y=pdfHeader(doc,'Patient summary',today());
  y=pdfText(doc,y,`${pfull(p)} · ${ptLine(p)}${p.hin?' · HN '+p.hin:''}`,{bold:1,size:12});y=pdfText(doc,y,'Allergies: '+allergyText(p));
  y=pdfText(doc,y+0.1,'Problems',{bold:1,size:11});for(const x of ptProblems(p))y=pdfText(doc,y,`• ${x.text||icdText(x.code)} (${x.code})${x.since?' since '+fmtDate(x.since):''}`,{indent:0.1});
  y=pdfText(doc,y+0.1,'Medications',{bold:1,size:11});for(const m of ptMeds(p.id))y=pdfText(doc,y,`• ${m.drug} ${m.strength||''}: ${m.sig}`,{indent:0.1});
  const v=latestVitals(p.id);if(v)y=pdfText(doc,y+0.1,`Latest vitals (${fmtDate(v.date)}): `+[v.bp&&'BP '+v.bp,v.hr&&'HR '+v.hr,v.wt&&'Wt '+v.wt+' kg',bmi(v)&&'BMI '+bmi(v)].filter(Boolean).join(', '));
  y=pdfText(doc,y+0.1,'Recent results',{bold:1,size:11});for(const l of ptLabs(p.id).slice(0,4))for(const r of l.results||[])if(r.value!=='')y=pdfText(doc,y,`• ${fmtDate(l.resulted||l.ordered)} ${LAB(r.code)[1]}: ${r.value} ${LAB(r.code)[2]} ${r.flag||''}`,{indent:0.1});
  y=pdfText(doc,y+0.1,'Immunizations',{bold:1,size:11});for(const i of list('imms').filter(i=>i.patientId===p.id))y=pdfText(doc,y,`• ${fmtDate(i.date)} ${i.vaccine}`,{indent:0.1});
  audit('Printed chart summary','',p.id);saveFile(`summary-${p.last}-${today()}.pdf`,doc.output('blob'),'Summary saved')};
