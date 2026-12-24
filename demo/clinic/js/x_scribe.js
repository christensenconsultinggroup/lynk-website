/* Visit scribe (Claude drafts the note from the visit conversation), dictation, smart phrases,
   condition templates that pull chart data, and inbox triage with Claude. */

/* ---------- speech: browser speech recognition where the browser offers it ---------- */
const SpeechRec=window.SpeechRecognition||window.webkitSpeechRecognition||null;
const SPK={rec:null,target:null,on:false,onstate:null};
function speechStart(target,onstate){if(!SpeechRec){toast('Dictation is not available in this browser. Use Chrome or Edge, or paste text from your dictation app.');return false}
  speechStop();const r=new SpeechRec();r.continuous=true;r.interimResults=true;r.lang=S.cfg.speechLang||navigator.language||'en-CA';
  let base=target.value;r.onresult=e=>{let fin='',tmp='';for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal)fin+=t;else tmp+=t}
    if(fin){base=(base&&!/\s$/.test(base)?base+' ':base)+fin.trim();target.value=base}else target.value=base+(tmp?' '+tmp:'');target.dispatchEvent(new Event('input',{bubbles:true}))};
  r.onerror=e=>{toast(e.error==='not-allowed'?'The microphone is blocked. Allow it for this page, or paste a transcript instead.':'Dictation stopped: '+e.error);speechStop()};
  r.onend=()=>{if(SPK.on&&SPK.rec===r)try{r.start()}catch(e){speechStop()}};
  try{r.start()}catch(e){toast('Could not start dictation: '+e.message);return false}SPK.rec=r;SPK.target=target;SPK.on=true;SPK.onstate=onstate;onstate&&onstate(true);return true}
function speechStop(){if(SPK.rec){SPK.on=false;try{SPK.rec.stop()}catch(e){}const f=SPK.onstate;SPK.rec=null;SPK.target=null;SPK.onstate=null;f&&f(false)}}
document.addEventListener('close',e=>{if(e.target.id==='dlg-f')speechStop()},true);

/* ---------- smart phrases: type .bp then a space ---------- */
const lastLine=(pid,code)=>{const r=lastResult(pid,code);return r?`${LAB(code)[1]} ${r.value} ${LAB(code)[2]}${r.flag?' ('+r.flag+')':''} on ${r.date}`:`${LAB(code)[1]}: none on file`};
const PHRASES={
  bp:['Latest blood pressures',p=>{const s=vitalsSeries(p.id,'bp').slice(-3);return s.length?'BP '+s.map(x=>`${x.v} (${x.date})`).join(', '):'No BP on file'}],
  vitals:['Latest vitals',p=>{const v=latestVitals(p.id);return v?`BP ${v.bp||'__'}, HR ${v.hr||'__'}, T ${v.temp||'__'} °C, wt ${v.wt||'__'} kg, SpO2 ${v.spo2||'__'}% (${v.date})`:'No vitals on file'}],
  meds:['Active medication list',p=>ptMeds(p.id).map(m=>`${m.drug} ${m.strength||''} ${m.sig}`).join('; ')||'No active medications'],
  allergies:['Allergies',p=>'Allergies: '+allergyText(p)],
  pmh:['Problem list',p=>'PMH: '+(ptProblems(p).map(x=>x.text||icdText(x.code)).join('; ')||'none recorded')],
  labs:['Recent results',p=>ptLabs(p.id).slice(0,2).flatMap(l=>(l.results||[]).filter(r=>r.value!=='').map(r=>`${LAB(r.code)[1]} ${r.value}${r.flag?' '+r.flag:''}`)).join(', ')||'No results on file'],
  a1c:['Last A1c',p=>lastLine(p.id,'HBA1C')],ldl:['Last LDL',p=>lastLine(p.id,'LDL')],egfr:['Last eGFR',p=>lastLine(p.id,'EGFR')],
  imm:['Immunizations',p=>list('imms').filter(i=>i.patientId===p.id).sort((a,b)=>String(b.date).localeCompare(a.date)).slice(0,6).map(i=>`${i.vaccine} ${i.date}`).join('; ')||'None recorded'],
  age:['Age and sex',p=>`${ageOf(p.dob)} year old ${p.sex==='F'?'female':p.sex==='M'?'male':'patient'}`],
  norm:['Normal exam',()=>'Alert, no distress. Heart: normal S1 S2, no murmurs. Lungs: clear bilaterally, no wheeze or crackles. Abdomen: soft, non-tender, no masses.'],
  ros:['Negative review of systems',()=>'No fever, weight loss, chest pain, shortness of breath, abdominal pain, urinary or bowel changes.'],
  fu:['Follow-up line',()=>'Follow up in __ weeks, or sooner if symptoms worsen.'],
  red:['Return precautions',()=>'Return or go to the emergency department for trouble breathing, chest pain, confusion, high fever that does not settle, or if you feel much worse.'],
  cons:['Consent line',()=>'Risks, benefits and alternatives discussed. Patient agrees with the plan.']};
const phrasePt=()=>P((FD&&FD.ptId)||curPt);
function phraseList(){return[...Object.entries(PHRASES).map(([k,v])=>[k,v[0],v[1]]),...(S.cfg.phrases||[]).map(x=>[x.k,x.text.slice(0,50),()=>x.text])]}
document.addEventListener('input',e=>{const t=e.target;if(!t.closest||!t.closest('#dlg-f')||!/TEXTAREA|INPUT/.test(t.tagName)||t.type!=='text'&&t.tagName!=='TEXTAREA')return;
  const pos=t.selectionStart;if(pos==null)return;const before=t.value.slice(0,pos);const m=before.match(/(^|\s)\.([a-z0-9]{2,12})\s$/i);if(!m)return;
  const ph=phraseList().find(x=>x[0].toLowerCase()===m[2].toLowerCase());if(!ph)return;const p=phrasePt();if(!p&&ph[2].length)return;
  let txt;try{txt=ph[2](p||{})}catch(err){return}const start=pos-m[2].length-2;t.value=t.value.slice(0,start)+txt+' '+t.value.slice(pos);const c=start+txt.length+1;t.setSelectionRange(c,c)});
const phraseHelp=()=>`<details class="phr"><summary>Smart phrases: type a dot code then a space, for example .bp</summary><div class="codes">${phraseList().map(x=>`<span><b>.${esc(x[0])}</b> ${esc(x[1])}</span>`).join('')}</div></details>`;

/* ---------- condition templates (added to the note template list) ---------- */
Object.assign(NOTE_TPL,{
  'COPD review':{s:'COPD review. Breathlessness (mMRC) __. Exacerbations in past year: __. Inhaler technique checked: __. Smoking: __.',o:'SpO2 __% on room air. Chest: __. ',a:'COPD, __ (stable / exacerbation).',p:'Continue inhalers. Action plan reviewed. Vaccines: influenza, pneumococcal, RSV as due. Pulmonary rehab offered.'},
  'Asthma review':{s:'Asthma review. Daytime symptoms __/week, night waking __, reliever use __/week. Triggers: __.',o:'Chest: __. Peak flow __ (best __).',a:'Asthma, control: well / not well controlled.',p:'Step up / continue controller. Written action plan given. Inhaler technique reviewed.'},
  'Prenatal visit':{s:'G__P__, __ weeks by dates/US. Fetal movement __. Bleeding, fluid, cramping: none. Headache or visual change: none.',o:'BP __/__. Weight __ kg. Fundal height __ cm. FHR __ bpm. Urine dip __.',a:'Intrauterine pregnancy at __ weeks, progressing normally.',p:'Prenatal vitamins. Routine screening per gestation. Next visit in __ weeks. Reasons to come in reviewed.'},
  'Well-baby visit':{s:'Well-baby visit at __ months. Feeding: __. Sleep: __. Stool/urine normal. Parent concerns: none.',o:'Weight __ kg, length __ cm, head __ cm (see growth chart). Fontanelle __. Hips stable. Red reflex present. Development: __.',a:'Healthy infant, growth and development appropriate.',p:'Vaccines due today: __. Safe sleep, car seat and feeding advice. Next visit at __ months.'},
  'Mental health intake':{s:'Presenting concern: __. Duration __. Mood __, sleep __, appetite __, energy __, concentration __. Substance use: __. Safety: no thoughts of self-harm or harm to others. Supports: __.',o:'Appearance and behaviour __. Speech normal. Mood "__", affect __. Thought process logical. No psychotic features. Insight and judgement fair.',a:'__ (consider PHQ-9 / GAD-7 scores).',p:'Psychoeducation. Therapy referral / counselling options. Medication discussed: __. Crisis resources given. Follow up in __ weeks.'},
  'Physiotherapy assessment':{s:'Complaint: __. Onset __, mechanism __. Pain __/10, aggravated by __, eased by __. Goals: __.',o:'Posture __. Range of motion __. Strength __. Special tests __. Neuro screen __.',a:'__ with impairment of __.',p:'Treatment: manual therapy, exercise programme (given). Frequency __ visits over __ weeks. Re-assess at visit __.'},
  'Annual chronic disease review':{s:'Annual review of chronic conditions. Adherence __. Side effects none. Self-management goals: __.',o:'BP __/__. Weight __ kg. Foot exam __.',a:'Chronic conditions reviewed; targets met / not met.',p:'Labs ordered. Medication review done. Vaccines as due. Next review in 12 months.'},
  'Walk-in / episodic':{s:'Walk-in visit for __. Onset __. Regular provider: __.',o:'Vitals reviewed. Exam: __.',a:'__.',p:'Treatment __. Follow up with regular provider if not improving in __ days. Visit summary to be shared with regular provider.'}});
const TPL_PULL={'Diabetes review':['bp','a1c','egfr','ldl'],'Hypertension follow-up':['bp','egfr'],'Annual chronic disease review':['bp','a1c','ldl','egfr','meds'],'COPD review':['vitals'],'Asthma review':['vitals'],'Mental health intake':['meds'],'Depression / anxiety follow-up':['meds'],'Well-baby visit':['imm']};

/* ---------- note dialog additions ---------- */
const _noteDlg=noteDlg;
noteDlg=function(n){const r=_noteDlg(n);const p=P((n&&n.patientId)||curPt);if(!p||!FD||!$('f-s'))return r;FD.ptId=p.id;
  const panel=document.createElement('div');panel.className='card scribe';
  panel.innerHTML=`<div class="row" style="align-items:center"><h3 style="flex:1;margin:0">Visit scribe</h3><span id="sc-st" class="mute"></span></div>
    <p class="note" style="margin:4px 0 8px">Claude writes the note from the visit conversation. Ask the patient first. Audio is not kept: only the text below. Chrome's speech recognition sends audio to Google to turn it into text, so check your privacy policy allows it, or paste a transcript from your own dictation tool.</p>
    <label class="ck"><input type="checkbox" id="sc-consent"> Patient agreed to the conversation being used for the note</label>
    <div class="row" style="margin:6px 0"><button type="button" class="btn" id="sc-mic">Start listening</button>${ai?'<button type="button" class="btn p" data-fa="scribe">Write note from conversation</button>':''}</div>
    <textarea id="sc-tx" rows="3" placeholder="The conversation appears here as you talk. You can also paste or type it." aria-label="Visit conversation"></textarea>`;
  const fb=$('f-b');const al=fb.querySelector(':scope>.alert');al?al.after(panel):fb.prepend(panel);
  panel.insertAdjacentHTML('afterend',phraseHelp());
  $('sc-mic').onclick=()=>{if(SPK.on&&SPK.target===$('sc-tx')){speechStop();return}if(!$('sc-consent').checked){toast('Tick the consent box first');return}
    speechStart($('sc-tx'),on=>{if($('sc-mic')){$('sc-mic').textContent=on?'Stop listening':'Start listening';$('sc-mic').classList.toggle('d',on);$('sc-st').textContent=on?'Listening…':''}})};
  for(const k of['s','o','a','p']){const ta=$('f-'+k);const lab=fb.querySelector(`label[for="f-${k}"]`);if(!lab)continue;const b=document.createElement('button');b.type='button';b.className='btn sm mic';b.textContent='Dictate';b.setAttribute('aria-label','Dictate into '+lab.textContent);
    b.onclick=()=>{if(SPK.on&&SPK.target===ta){speechStop();return}speechStart(ta,on=>{b.textContent=on?'Stop':'Dictate';b.classList.toggle('d',on)})};lab.append(' ',b)}
  $('f-tpl').addEventListener('change',()=>{const keys=TPL_PULL[$('f-tpl').value];if(!keys)return;const add=keys.map(k=>PHRASES[k][1](p)).join('\n');const o=$('f-o');if(!o.value.includes(add))o.value=(o.value?o.value+'\n':'')+'From chart: '+add});
  const act=FD.onAct;FD.onAct=async(k,v,b)=>{if(k==='scribe')return scribeDraft(p,v);return act(k,v,b)};return r};
async function scribeDraft(p,v){const tx=($('sc-tx').value||'').trim();if(!$('sc-consent').checked){toast('Tick the consent box first');return}if(tx.length<40){toast('Record or paste more of the conversation first');return}
  speechStop();const out=$('ai-out');out.innerHTML='<div class="alert">Claude is writing the note from the conversation…</div>';out.scrollIntoView({block:'nearest'});
  try{const r=await ai.json(`You are a medical scribe for a ${S.cfg.region==='US'?'US':'Canadian'} family practice. Turn this visit conversation into a SOAP note. Use ONLY what was said; write "__" for anything missing (exam findings not spoken aloud, numbers). Do not invent findings. Return JSON {"s":"","o":"","a":"","p":"","dx":["ICD-10 codes from the list only"],"fees":["fee codes from the list only"],"orders":["suggested follow-up actions the clinician may want: labs, prescriptions, referrals, forms"],"instr":"plain-language instructions for the patient"}.
ICD-10: ${ICD.map(x=>x[0]+' '+x[1]).join('; ')}
Fee codes: ${feeList().filter(f=>f[3]!=='patient').map(f=>f[0]+' '+f[1]).join('; ')}
Patient (de-identified): ${JSON.stringify(ptContext(p))}
Visit type: ${v.type}. Reason: ${v.reason||''}
Conversation (de-identified):
${deid(tx).slice(0,24000)}`);
    for(const k of['s','o','a','p'])if(r[k])$('f-'+k).value=$('f-'+k).value.trim()?$('f-'+k).value+'\n'+r[k]:r[k];
    (r.dx||[]).filter(c=>ICD.some(x=>x[0]===c)).slice(0,3).forEach((c,i)=>{if(!$('f-dx'+(i+1)).value)$('f-dx'+(i+1)).value=c});
    for(const c of r.fees||[]){const el=[...document.querySelectorAll('#f-b .fc')].find(x=>x.value===c);if(el)el.checked=true}
    if(r.instr&&!$('f-instr').value)$('f-instr').value=r.instr;
    out.innerHTML=`<div class="alert o">Note written from the conversation. Read every line, fill each __ and correct anything misheard before signing.</div>${(r.orders||[]).length?`<div class="card"><b>Possible follow-up</b><ul class="lines">${r.orders.map(o=>`<li>${esc(o)}</li>`).join('')}</ul><div class="row"><button type="button" class="btn sm" data-fa="go:rx">Prescribe…</button><button type="button" class="btn sm" data-fa="go:lab">Order labs…</button><button type="button" class="btn sm" data-fa="go:ref">Refer…</button></div><p class="note">Save the note first: these open in place of the note.</p></div>`:''}`;
    audit('Visit scribe note drafted','',p.id)}catch(e){out.innerHTML=`<div class="alert a">Claude could not write the note: ${esc(e.message||e.code||e)}</div>`}}
const _fdClick2=e=>{const b=e.target.closest('[data-fa^="go:"]');if(!b)return;const k=b.dataset.fa.slice(3);$('dlg-f').close();({rx:ACT.rxnew,lab:ACT.labnew,ref:ACT.refnew}[k]||(()=>{}))(curPt)};
$('f-b').addEventListener('click',_fdClick2);

/* ---------- inbox triage with Claude ---------- */
let TRI={at:0,rows:null,busy:false,err:''};
xtab('inbox','triage','Claude triage',el=>{const it=inboxItems();
  el.innerHTML=`<div class="card"><div class="row"><div style="flex:1"><h3 style="margin:0">Claude triage</h3><p class="note" style="margin:4px 0 0">Claude reads the open items (names removed) and sorts them by urgency with a suggested next step. You decide: nothing is changed or sent.</p></div>${ai?`<button class="btn p" data-a="triage"${TRI.busy?' disabled':''}>${TRI.busy?'Sorting…':TRI.rows?'Sort again':'Sort my inbox'}</button>`:''}</div>${!ai?'<p class="alert w">Claude is available when the app runs on claude.ai.</p>':''}${TRI.err?`<div class="alert a">${esc(TRI.err)}</div>`:''}</div>
  ${TRI.rows?tbl(['Urgency','Item','Suggested next step',''],TRI.rows.map(r=>{const x=it.find(i=>i.id===r.id);if(!x)return'';return `<tr><td><span class="tag ${r.level==='now'?'a':r.level==='today'?'w':''}">${esc({now:'Act now',today:'Today',week:'This week',fyi:'FYI'}[r.level]||r.level)}</span></td><td><b>${esc(x.title)}</b><br><small class="mute">${esc(x.sub||'')}</small></td><td>${esc(r.next||'')}${r.draft?`<br><small class="note">Draft reply: ${esc(r.draft)}</small>`:''}</td><td><button class="btn sm" data-a="${esc(x.act)}" data-id="${esc(x.id)}">Open</button></td></tr>`}).filter(Boolean),'Nothing to sort.')+`<p class="note">Sorted ${esc(fmtTime(TRI.at))}.</p>`:''}`});
ACT.triage=async()=>{const it=inboxItems().slice(0,60);if(!it.length){toast('Your inbox is empty');return}TRI.busy=true;TRI.err='';soon();
  try{const r=await ai.json(`You help a family doctor triage their inbox. For each item give level "now" (clinically urgent or safety), "today", "week" or "fyi", a one-line next step, and for messages a short draft reply. Be clinically cautious: critical lab values, returned prescriptions and safety concerns come first. Return JSON {"items":[{"id":"","level":"","next":"","draft":""}]} in priority order.
Items (de-identified): ${deid(JSON.stringify(it.map(x=>({id:x.id,type:x.cat,title:x.title,detail:x.sub,flag:x.pri,age_days:x.t?Math.round((Date.now()-x.t)/864e5):null}))))}`);
    TRI.rows=(r.items||[]).filter(x=>it.some(i=>i.id===x.id));TRI.at=Date.now();audit('Inbox triaged with Claude',`${TRI.rows.length} items`)}catch(e){TRI.err='Claude could not sort the inbox: '+(e.message||e.code||e)}TRI.busy=false;soon()};

/* ---------- setup: own smart phrases ---------- */
xtab('setup','phr','Smart phrases',el=>{const xs=S.cfg.phrases||[];el.innerHTML=`<div class="card"><h3>Your smart phrases</h3><p class="note">Type a dot and the code, then a space, in any note or letter to insert the text. Built-in phrases that pull from the chart are listed below.</p>
  ${tbl(['Code','Text',''],xs.map((x,i)=>`<tr><td><b>.${esc(x.k)}</b></td><td style="white-space:pre-wrap">${esc(x.text)}</td><td><button class="btn sm" data-a="phredit" data-id="${i}">Edit</button></td></tr>`),'No phrases of your own yet.')}<div class="row" style="margin-top:8px"><button class="btn p" data-a="phredit" data-id="">+ Add phrase</button></div></div>
  <div class="card"><h3>Built in</h3><div class="codes">${Object.entries(PHRASES).map(([k,v])=>`<span><b>.${esc(k)}</b> ${esc(v[0])}</span>`).join('')}</div></div>`},()=>can('setup'));
ACT.phredit=i=>{const xs=[...(S.cfg.phrases||[])];const x=i!==''&&xs[+i]||{};formDlg({title:x.k?'.'+x.k:'New smart phrase',canDel:!!x.k,
  rows:[{id:'k',label:'Code (letters and numbers, no dot)',value:x.k,req:1,ph:'e.g. knee'},{id:'text',label:'Text inserted',type:'textarea',rows:5,value:x.text}],
  onSave:v=>{const k=v.k.replace(/[^a-z0-9]/gi,'').toLowerCase();if(k.length<2||!v.text){toast('Give a code of 2+ letters and the text');return false}if(PHRASES[k]){toast('That code is built in: choose another');return false}const o={k,text:v.text};if(x.k)xs[+i]=o;else xs.push(o);saveCfg({phrases:xs});toast('.'+k+' saved')},
  del:()=>{xs.splice(+i,1);saveCfg({phrases:xs})}})};
