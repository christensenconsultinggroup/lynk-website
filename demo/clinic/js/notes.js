/* Visit notes: SOAP editor with templates, vitals, diagnosis and billing codes, sign and lock, addenda, Claude drafting */
const NOTE_TYPES=['Office visit','Virtual visit','Phone call','Nurse intake','Procedure','Physical exam','Admin / letter'];
const VIT=[['bp','BP','120/80'],['hr','HR','bpm'],['temp','Temp','°C'],['rr','RR','/min'],['spo2','SpO₂','%'],['wt','Weight','kg'],['ht','Height','cm']];
const feeOf=c=>{const f=S.fees[c]||list('fees').find(x=>x.code===c);if(f)return num(f.fee);const s=SAMPLE_FEES.find(x=>x[0]===c);return s?s[2]:0};
const feeList=()=>{const fs=list('fees');return fs.length?fs.map(f=>[f.code,f.desc,num(f.fee),f.payer]):SAMPLE_FEES};
const ptContext=p=>{if(!p)return{};return{age:ageOf(p.dob),sex:p.sex,problems:ptProblems(p).map(x=>x.text||icdText(x.code)),medications:ptMeds(p.id).map(m=>`${m.drug} ${m.strength||''} ${m.sig}`),allergies:(p.allergies||[]).map(a=>a.name+(a.reaction?' ('+a.reaction+')':'')),latestVitals:latestVitals(p.id),recentResults:ptLabs(p.id).slice(0,3).flatMap(l=>(l.results||[]).filter(r=>r.value!=='').map(r=>`${LAB(r.code)[1]} ${r.value} ${LAB(r.code)[2]} ${r.flag||''} (${l.resulted||l.ordered})`))}};

function noteDlg(n){n=n||{};const p=P(n.patientId||curPt);if(!p){toast('Open a patient chart first');return}
  if(n.id&&n.status==='signed')return noteView(n);
  if(!can('chart')){toast(`${ROLES[myRole]} can't write visit notes. Switch role in the header.`);return}
  const me=meProv();const vit=n.vitals||{};const dx=n.dx||[];const codes=n.codes||[];
  formDlg({title:`${n.id?'Visit note':'New visit note'} · ${pfull(p)}`,wide:1,
    top:`<div class="alert ${(p.allergies||[]).length?'a':'o'}" style="margin:0 0 6px">${esc(ptLine(p))} · Allergies: ${esc(allergyText(p))}${ptMeds(p.id).length?` · Meds: ${esc(ptMeds(p.id).map(m=>m.drug).join(', '))}`:''}</div>`,
    rows:[[{id:'date',label:'Date',type:'date',value:n.date||today()},{id:'type',label:'Type',type:'select',options:NOTE_TYPES,value:n.type||'Office visit'},{id:'providerId',label:'Provider',type:'select',options:provOpts(),value:n.providerId||p.providerId||(me||{}).id},{id:'tpl',label:'Template',type:'select',options:['',...Object.keys(NOTE_TPL)]}],
      {id:'reason',label:'Reason for visit',value:n.reason},
      {type:'html',html:`<label>Vitals</label><div class="vit">${VIT.map(([k,l,ph])=>`<div><label for="f-v_${k}">${l}</label><input id="f-v_${k}" value="${esc(vit[k]||'')}" placeholder="${esc(ph)}" inputmode="${k==='bp'?'text':'decimal'}"></div>`).join('')}</div><div id="vit-warn"></div>`},
      {id:'brief',label:'Quick notes (optional): type or paste rough notes, then "Draft with Claude" fills the note for you to edit',type:'textarea',rows:2,value:''},
      {id:'s',label:'S · Subjective',type:'textarea',rows:3,value:n.s},{id:'o',label:'O · Objective',type:'textarea',rows:3,value:n.o},{id:'a',label:'A · Assessment',type:'textarea',rows:2,value:n.a},{id:'p',label:'P · Plan',type:'textarea',rows:3,value:n.p},
      [{id:'dx1',label:'Diagnosis 1 (ICD-10)',list:'icd-list',value:dx[0]?dx[0].code:''},{id:'dx2',label:'Diagnosis 2',list:'icd-list',value:dx[1]?dx[1].code:''},{id:'dx3',label:'Diagnosis 3',list:'icd-list',value:dx[2]?dx[2].code:''}],
      {type:'html',html:`<label>Billing codes</label><div class="codes">${feeList().filter(f=>f[3]!=='patient').map(f=>`<label class="ck"><input type="checkbox" class="fc" value="${esc(f[0])}" ${codes.includes(f[0])?'checked':''}> <b>${esc(f[0])}</b> ${esc(f[1])} <span class="mute">${money(f[2])}</span></label>`).join('')}</div>`},
      [{id:'fu',label:'Follow-up',type:'select',options:[['','None'],['1w','1 week'],['2w','2 weeks'],['4w','4 weeks'],['3m','3 months'],['6m','6 months'],['1y','1 year'],['prn','As needed']],value:n.fu},{id:'instr',label:'Patient instructions (printed or sent to patient)',type:'textarea',rows:2,value:n.instr}]],
    html:`<div id="ai-out"></div>`,
    buttons:[...(ai?[{act:'ai',label:'Draft with Claude'},{act:'aicode',label:'Suggest codes'},{act:'aipt',label:'Patient instructions'}]:[]),{act:'draft',label:'Save draft'},...(can('sign')?[{act:'sign',label:'Sign note',cls:'p'}]:[])],
    after:()=>{$('f-tpl').addEventListener('change',()=>{const t=NOTE_TPL[$('f-tpl').value];if(!t)return;for(const k of['s','o','a','p'])if(!$('f-'+k).value.trim())$('f-'+k).value=t[k]});
      for(const k of['dx1','dx2','dx3'])$('f-'+k).addEventListener('change',e=>{e.target.value=e.target.value.split(' ')[0]});
      const vw=()=>{const w=vitWarn(vitalsFrom(fv()));$('vit-warn').innerHTML=w.map(x=>`<div class="alert w">${esc(x)}</div>`).join('')};for(const [k] of VIT)$('f-v_'+k).addEventListener('change',vw);vw()},
    onAct:async(k,v)=>{const rec=collect(n,p,v);
      if(k==='draft'){const x=save('notes',{...rec,status:'draft'});n.id=x.id;audit('Saved draft note',fmtDate(x.date),p.id);toast('Draft saved');$('dlg-f').close()}
      if(k==='sign'){if(!rec.a&&!rec.p&&!rec.s){toast('Write the note before signing');return}if(!await ask('Sign and lock this note?','Signed notes cannot be changed. You can add an addendum later.',{yes:'Sign note',safe:1}))return;signNote({...rec,id:rec.id||uid()});$('dlg-f').close()}
      if(k==='ai')aiDraft(p,v);if(k==='aicode')aiCodes(p,v);if(k==='aipt')aiInstr(p,v)}})}
function vitalsFrom(v){const o={};for(const[k] of VIT)if(v['v_'+k])o[k]=v['v_'+k];return o}
function vitWarn(vt){const w=[];if(vt.bp){const[s,d]=String(vt.bp).split('/').map(Number);if(s>=180||d>=110)w.push(`Blood pressure ${vt.bp} is in the severe range.`);else if(s>=140||d>=90)w.push(`Blood pressure ${vt.bp} is above target.`);else if(s&&s<90)w.push(`Low blood pressure ${vt.bp}.`)}
  if(num(vt.temp)>=38.5)w.push(`Fever ${vt.temp} °C.`);if(vt.spo2&&num(vt.spo2)<92)w.push(`Low oxygen ${vt.spo2}%.`);if(num(vt.hr)>120||vt.hr&&num(vt.hr)<45)w.push(`Heart rate ${vt.hr}.`);return w}
function collect(n,p,v){const codes=[...document.querySelectorAll('#f-b .fc:checked')].map(c=>c.value);const dx=['dx1','dx2','dx3'].map(k=>v[k]).filter(Boolean).map(c=>({code:c.split(' ')[0],text:icdText(c.split(' ')[0])}));
  return{...n,id:n.id||uid(),patientId:p.id,date:v.date,type:v.type,providerId:v.providerId,reason:v.reason,s:v.s,o:v.o,a:v.a,p:v.p,vitals:vitalsFrom(v),dx,codes,fu:v.fu,instr:v.instr,private:!!v.private,author:n.author||ME.id,t:n.t||Date.now(),edited:Date.now()}}
function signNote(n){const me=meProv();const pr=PR(n.providerId)||me;n={...n,status:'signed',signedAt:Date.now(),signedBy:pr?pr.name:'Provider'};
  if(n.codes&&n.codes.length&&!n.claimId){const c=save('claims',{id:uid(),patientId:n.patientId,providerId:n.providerId,noteId:n.id,date:n.date,payer:'plan',items:n.codes.map(code=>({code,desc:(feeList().find(f=>f[0]===code)||[])[1]||code,fee:feeOf(code),units:1})),dx:n.dx.map(d=>d.code),status:'ready',t:Date.now()});n.claimId=c.id}
  save('notes',n);
  const p=P(n.patientId);for(const d of n.dx||[])if(!/^Z/.test(d.code)&&p&&!(p.problems||[]).some(x=>x.code===d.code)&&/^(I10|E11|E78|I48|I50|I25|J45|J44|F32|F41|E03|M81|M17|K21|N40|G43|E66)/.test(d.code))save('patients',{...P(n.patientId),problems:[...(P(n.patientId).problems||[]),{id:uid(),code:d.code,text:d.text,since:n.date,status:'active'}]});
  if(n.apptId&&S.appts[n.apptId])save('appts',{...S.appts[n.apptId],status:'done',doneAt:Date.now()});
  if(n.fu&&n.fu!=='prn'){const add={'1w':7,'2w':14,'4w':28,'3m':91,'6m':182,'1y':365}[n.fu];save('tasks',{id:uid(),t:Date.now(),text:`Book follow-up for ${pfull(p)} around ${fmtDate(addDays(n.date,add))}`,role:'front',patientId:n.patientId,due:addDays(today(),2),kind:'followup',date:addDays(n.date,add)})}
  audit('Signed note',fmtDate(n.date),n.patientId);toast(n.claimId?'Signed. A claim is ready in Billing.':'Note signed')}
function noteView(n){const p=P(n.patientId);const v=n.vitals||{};
  formDlg({title:`${n.type||'Visit'} · ${fmtDate(n.date)}`,wide:1,html:`<div class="notev"><p class="mute">${esc(pfull(p))} · ${esc(ptLine(p))}<br>${esc(prname(PR(n.providerId)))} · ${n.status==='signed'?`Signed by ${esc(n.signedBy)} ${esc(fmtTime(n.signedAt))}`:'Draft'}</p>
    ${n.reason?`<p><b>Reason:</b> ${esc(n.reason)}</p>`:''}${Object.keys(v).length?`<p><b>Vitals:</b> ${esc(VIT.filter(([k])=>v[k]).map(([k,l,u])=>`${l} ${v[k]}${k==='bp'?'':' '+u}`).join(' · '))}</p>`:''}
    ${[['S','Subjective',n.s],['O','Objective',n.o],['A','Assessment',n.a],['P','Plan',n.p]].filter(x=>x[2]).map(x=>`<h4>${x[1]}</h4><p class="pre">${esc(x[2])}</p>`).join('')}
    ${(n.dx||[]).length?`<p><b>Diagnoses:</b> ${esc(n.dx.map(d=>`${d.code} ${d.text}`).join('; '))}</p>`:''}${(n.codes||[]).length?`<p><b>Billed:</b> ${esc(n.codes.join(', '))}</p>`:''}${n.instr?`<h4>Patient instructions</h4><p class="pre">${esc(n.instr)}</p>`:''}
    ${(n.addenda||[]).map(a=>`<div class="alert"><b>Addendum · ${esc(a.by)} · ${esc(fmtTime(a.t))}</b><p class="pre">${esc(a.text)}</p></div>`).join('')}</div>`,
    buttons:[{act:'add',label:'Add addendum'},{act:'pdf',label:'Save PDF'},...(n.instr?[{act:'instr',label:'Patient handout (PDF)'}]:[]),...(!n.claimId&&!n.noBill?[{act:'bill',label:'Bill this visit'}]:[])],
    onAct:k=>{if(k==='add')formDlg({title:'Addendum',rows:[{id:'text',label:'Addendum text (the original note stays unchanged)',type:'textarea',rows:4}],onSave:x=>{if(!x.text)return false;save('notes',{...n,addenda:[...(n.addenda||[]),{t:Date.now(),by:(meProv()||{}).name||ROLES[myRole],text:x.text}]});audit('Added addendum',fmtDate(n.date),n.patientId)}});
      if(k==='pdf')notePdf(n);if(k==='instr')instrPdf(n);if(k==='bill'){$('dlg-f').close();claimDlg({patientId:n.patientId,providerId:n.providerId,noteId:n.id,date:n.date,dx:(n.dx||[]).map(d=>d.code)})}}})}
ACT.note=id=>{const n=S.notes[id];if(n)noteDlg(n)};
ACT.notenew=id=>{if(id)setPt(id);noteDlg({patientId:id||curPt})};
function notePdf(n){const p=P(n.patientId),doc=newDoc();if(!doc)return;let y=pdfHeader(doc,n.type||'Visit note',fmtDate(n.date));
  y=pdfText(doc,y,`${pfull(p)} · ${ptLine(p)}${p.hin?' · HN '+p.hin:''}`,{bold:1,size:11});y=pdfText(doc,y,`Provider: ${prname(PR(n.providerId))}${n.signedAt?' · Signed '+fmtTime(n.signedAt):' · DRAFT'}`);
  if(n.reason)y=pdfText(doc,y,'Reason: '+n.reason);const v=n.vitals||{};if(Object.keys(v).length)y=pdfText(doc,y,'Vitals: '+VIT.filter(([k])=>v[k]).map(([k,l])=>`${l} ${v[k]}`).join(', '));
  for(const[l,t] of[['Subjective',n.s],['Objective',n.o],['Assessment',n.a],['Plan',n.p]])if(t){y=pdfText(doc,y+0.05,l,{bold:1,size:11});y=pdfText(doc,y,t)}
  if((n.dx||[]).length)y=pdfText(doc,y+0.05,'Diagnoses: '+n.dx.map(d=>`${d.code} ${d.text}`).join('; '));for(const a of n.addenda||[]){y=pdfText(doc,y+0.05,`Addendum ${fmtTime(a.t)} · ${a.by}`,{bold:1});y=pdfText(doc,y,a.text)}
  audit('Printed note',fmtDate(n.date),n.patientId);saveFile(`note-${p.last}-${n.date}.pdf`,doc.output('blob'),'Note saved')}
function instrPdf(n){const p=P(n.patientId),doc=newDoc();if(!doc)return;let y=pdfHeader(doc,'Your visit today',fmtDate(n.date));y=pdfText(doc,y,`For ${pfull(p)}`,{bold:1,size:12});y=pdfText(doc,y+0.1,n.instr,{size:12});
  const ms=ptMeds(p.id);if(ms.length){y=pdfText(doc,y+0.15,'Your medications',{bold:1,size:12});for(const m of ms)y=pdfText(doc,y,`• ${m.drug} ${m.strength||''}: ${m.sig}`,{size:11})}
  y=pdfText(doc,y+0.15,`Questions? Call ${S.cfg.phone||'the clinic'}. In an emergency call 911 or go to the nearest emergency department.`,{size:10});saveFile(`visit-${p.last}-${n.date}.pdf`,doc.output('blob'),'Handout saved')}

/* ---------- Claude in the note ---------- */
async function aiDraft(p,v){if(!v.brief&&!v.reason&&!v.s){toast('Type a few quick notes first');$('f-brief').focus();return}const out=$('ai-out');out.innerHTML='<div class="alert">Claude is drafting the note…</div>';
  try{const r=await ai.json(`You are drafting a SOAP visit note for a family physician in Canada. Write in concise clinical style. Use ONLY facts given; where information is missing write "__" for the clinician to fill in. Do not invent exam findings or results. Return JSON {"s":"","o":"","a":"","p":"","dx":["ICD-10 codes from this list only"],"instr":"short plain-language instructions for the patient"}.
Allowed ICD-10 codes: ${ICD.map(x=>x[0]+' '+x[1]).join('; ')}
Patient (de-identified): ${JSON.stringify(ptContext(p))}
Visit type: ${v.type}. Reason: ${v.reason||''}
Vitals today: ${JSON.stringify(vitalsFrom(v))}
Clinician's rough notes: ${v.brief||''}
Existing text to keep and improve: S: ${v.s} O: ${v.o} A: ${v.a} P: ${v.p}`);
    for(const k of['s','o','a','p'])if(r[k])$('f-'+k).value=r[k];(r.dx||[]).slice(0,3).forEach((c,i)=>{if(ICD.some(x=>x[0]===c)&&!$('f-dx'+(i+1)).value)$('f-dx'+(i+1)).value=c});if(r.instr&&!$('f-instr').value)$('f-instr').value=r.instr;
    out.innerHTML='<div class="alert o">Draft filled in. Check every line and replace each __ before signing: you are responsible for the note.</div>';audit('Drafted note with Claude','',p.id)}
  catch(e){out.innerHTML=`<div class="alert a">Claude could not draft the note: ${esc(e.message||e.code||e)}</div>`}}
async function aiCodes(p,v){const out=$('ai-out');out.innerHTML='<div class="alert">Asking Claude for codes…</div>';
  try{const r=await ai.json(`Suggest diagnosis codes and billing codes for this visit. Choose ONLY from the lists. Return JSON {"dx":["code"],"fees":["code"],"why":"one sentence"}.
ICD-10: ${ICD.map(x=>x[0]+' '+x[1]).join('; ')}
Fee codes: ${feeList().filter(f=>f[3]!=='patient').map(f=>f[0]+' '+f[1]).join('; ')}
Visit: type ${v.type}; reason ${v.reason}; S ${v.s}; O ${v.o}; A ${v.a}; P ${v.p}`);
    (r.dx||[]).filter(c=>ICD.some(x=>x[0]===c)).slice(0,3).forEach((c,i)=>{$('f-dx'+(i+1)).value=c});for(const c of document.querySelectorAll('#f-b .fc'))if((r.fees||[]).includes(c.value))c.checked=true;
    out.innerHTML=`<div class="alert o">Suggested: ${esc([...(r.dx||[]),...(r.fees||[])].join(', '))}. ${esc(r.why||'')} Check them against your payer's rules.</div>`}catch(e){out.innerHTML=`<div class="alert a">${esc(e.message||e)}</div>`}}
async function aiInstr(p,v){const out=$('ai-out');out.innerHTML='<div class="alert">Writing patient instructions…</div>';let txt='';
  try{await ai(`Write short patient instructions (grade 6 reading level, under 120 words, plain sentences, no jargon) from this visit plan. Include when to seek urgent care. Plan: ${v.p}. Assessment: ${v.a}.`,{onText:({text})=>{txt=text;$('f-instr').value=text},modelTier:'default'});out.innerHTML='<div class="alert o">Instructions written. Review before giving them to the patient.</div>'}catch(e){out.innerHTML=`<div class="alert a">${esc(e.message||e)}</div>`}}
