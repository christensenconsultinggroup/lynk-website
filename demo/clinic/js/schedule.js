/* Schedule (day grid by provider, week by provider), booking, check-in, and the Today screen */
let schDate=today();
const PXM=2.6;/* pixels per minute in the day grid */
const dayAppts=(d,pid)=>list('appts').filter(a=>a.date===d&&(!pid||a.providerId===pid)&&a.status!=='cancelled').sort((a,b)=>a.start.localeCompare(b.start));
const works=(pr,d)=>!pr.days||pr.days.includes((parseYmd(d)||new Date()).getDay());
const endOf=a=>hhmm(hm(a.start)+num(a.dur||15));
function clash(a){return list('appts').find(x=>x.id!==a.id&&x.date===a.date&&x.providerId===a.providerId&&!['cancelled','noshow'].includes(x.status)&&hm(x.start)<hm(a.start)+num(a.dur)&&hm(a.start)<hm(x.start)+num(x.dur))}

function renderSchedule(){$('sch-date').value=schDate;
  $('schedule-seg').innerHTML=segHTML('schedule',[['day','Day'],['week','Week'],['list','List']]);
  const provs=list('providers').filter(p=>!p.inactive).sort((a,b)=>a.name.localeCompare(b.name));const b=$('schedule-body');
  $('schedule-sub').textContent=fmtDay(schDate)+(schDate===today()?' · today':'');
  if(!provs.length){b.innerHTML='<div class="card empty">Add providers in Setup to start booking.</div>';return}
  if(SEG.schedule==='day'){const st=hm(S.cfg.dayStart||'08:30'),en=hm(S.cfg.dayEnd||'17:00'),cols=provs.filter(p=>works(p,schDate)||dayAppts(schDate,p.id).length);
    const ticks=[];for(let m=Math.ceil(st/60)*60;m<en;m+=60)ticks.push(m);
    const nowM=new Date().getHours()*60+new Date().getMinutes();
    b.innerHTML=cols.length?`<div class="dayg scroll"><div class="dg" style="grid-template-columns:56px repeat(${cols.length},minmax(170px,1fr))">
      <div></div>${cols.map(p=>`<div class="dgh"><b>${esc(p.name)}</b><small>${esc(PTYPE[p.type]||'')} · ${dayAppts(schDate,p.id).length} booked</small></div>`).join('')}
      <div class="dgt" style="height:${(en-st)*PXM}px">${ticks.map(m=>`<span style="top:${(m-st)*PXM}px">${esc(ampm(hhmm(m)))}</span>`).join('')}</div>
      ${cols.map(p=>`<div class="dgc" data-pid="${esc(p.id)}" style="height:${(en-st)*PXM}px" title="Click an empty time to book">${ticks.map(m=>`<i style="top:${(m-st)*PXM}px"></i>`).join('')}${schDate===today()&&nowM>st&&nowM<en?`<em style="top:${(nowM-st)*PXM}px"></em>`:''}
        ${(p.breaks||[]).map(r=>`<div class="brk" style="top:${(hm(r[0])-st)*PXM}px;height:${(hm(r[1])-hm(r[0]))*PXM}px">${esc(r[2]||'Break')}</div>`).join('')}
        ${dayAppts(schDate,p.id).map(a=>{const pt=P(a.patientId),t=AT(a.type);return `<button type="button" class="ap st-${esc(a.status)}" data-a="appt" data-id="${esc(a.id)}" style="top:${(hm(a.start)-st)*PXM}px;height:${Math.max(18,num(a.dur)*PXM-2)}px;--c:${t[3]}"><b>${esc(ampm(a.start))} ${esc(pt?pname(pt):a.name||'Unknown')}${['arrived','room','done','noshow'].includes(a.status)?' · '+esc(APPT_ST[a.status][0]):''}</b>${num(a.dur)>=15?`<span>${esc(a.reason||t[1])}</span>`:''}${num(a.dur)>=25?`<span class="tag ${APPT_ST[a.status]?.[1]||''}">${esc(APPT_ST[a.status]?.[0]||'')}</span>`:''}</button>`}).join('')}</div>`).join('')}
    </div></div>`:'<div class="card empty">No provider works on this day. <button class="btn" data-a="schnext">Next day</button></div>'}
  if(SEG.schedule==='week'){const mon=addDays(schDate,-(((parseYmd(schDate).getDay())+6)%7));const days=[...Array(7)].map((_,i)=>addDays(mon,i));
    b.innerHTML=`<div class="tw scroll"><table class="wkg"><thead><tr><th>Provider</th>${days.map(d=>`<th class="${d===today()?'now':''}"><button class="linkb" data-a="schday" data-id="${d}">${esc(fmtDay(d))}</button></th>`).join('')}</tr></thead><tbody>${provs.map(p=>`<tr><th scope="row">${esc(p.name)}</th>${days.map(d=>{const as=dayAppts(d,p.id);return `<td class="${works(p,d)?'':'off'}">${works(p,d)||as.length?as.map(a=>`<button class="wa st-${esc(a.status)}" data-a="appt" data-id="${esc(a.id)}" style="--c:${AT(a.type)[3]}">${esc(ampm(a.start))} ${esc(P(a.patientId)?P(a.patientId).last:'?')}</button>`).join('')+`<button class="btn sm add" data-a="book" data-id="" data-date="${d}" data-pid="${esc(p.id)}">+</button>`:'<small class="mute">Off</small>'}</td>`}).join('')}</tr>`).join('')}</tbody></table></div>`}
  if(SEG.schedule==='list'){const as=list('appts').filter(a=>a.date===schDate).sort((a,b)=>a.start.localeCompare(b.start));
    b.innerHTML=tbl(['Time','Patient','Provider','Type','Reason','Status',''],as.map(a=>`<tr><td>${esc(ampm(a.start))}–${esc(ampm(endOf(a)))}</td><td><button class="linkb" data-a="chart" data-id="${esc(a.patientId)}">${esc(pname(P(a.patientId)))}</button></td><td>${esc(prname(PR(a.providerId)))}</td><td>${esc(AT(a.type)[1])}</td><td>${esc(a.reason||'')}</td><td><span class="tag ${APPT_ST[a.status]?.[1]||''}">${esc(APPT_ST[a.status]?.[0])}</span></td><td><button class="btn sm" data-a="appt" data-id="${esc(a.id)}">Open</button></td></tr>`),'No appointments on this day.')}}
const PTYPE={md:'Physician',np:'Nurse practitioner',rn:'Nurse',other:'Other'};
$('sch-date').addEventListener('change',e=>{schDate=e.target.value||today();soon()});
ACT.schprev=()=>{schDate=addDays(schDate,SEG.schedule==='week'?-7:-1);soon()};ACT.schnext=()=>{schDate=addDays(schDate,SEG.schedule==='week'?7:1);soon()};ACT.schtoday=()=>{schDate=today();soon()};
ACT.schday=d=>{schDate=d;SEG.schedule='day';soon()};
document.addEventListener('click',e=>{const c=e.target.closest('.dgc');if(!c||e.target.closest('.ap,.brk'))return;const r=c.getBoundingClientRect();const st=hm(S.cfg.dayStart||'08:30');let m=st+Math.floor((e.clientY-r.top)/PXM);const sl=num(S.cfg.slot)||15;m=Math.floor(m/sl)*sl;bookDlg({date:schDate,start:hhmm(m),providerId:c.dataset.pid})});

/* ---------- booking ---------- */
function nextFree(pid,d){const st=hm(S.cfg.dayStart||'08:30'),en=hm(S.cfg.dayEnd||'17:00'),sl=num(S.cfg.slot)||15;const now=d===today()?new Date().getHours()*60+new Date().getMinutes():0;for(let m=st;m+sl<=en;m+=sl){if(m<now)continue;if(!clash({id:'x',date:d,providerId:pid,start:hhmm(m),dur:sl}))return hhmm(m)}return S.cfg.dayStart||'08:30'}
function bookDlg(a){a=a||{};const me=meProv();const pid=a.providerId||(P(a.patientId)||{}).providerId||(me||{}).id||(list('providers')[0]||{}).id;const d=a.date||today();
  formDlg({title:a.id?'Appointment':'Book appointment',rows:[
    {id:'patientId',label:'Patient',type:'select',options:[['','Choose a patient…'],...ptOpts()],value:a.patientId},
    [{id:'providerId',label:'With',type:'select',options:provOpts(),value:pid},{id:'type',label:'Type',type:'select',options:APPT_TYPES.map(t=>[t[0],`${t[1]} (${t[2]} min)`]),value:a.type||'visit'}],
    [{id:'date',label:'Date',type:'date',value:d},{id:'start',label:'Time',type:'time',value:a.start||nextFree(pid,d)},{id:'dur',label:'Minutes',type:'number',value:a.dur||15}],
    {id:'reason',label:'Reason for visit',value:a.reason,ph:'e.g. BP follow-up, sore throat'},
    {id:'notes',label:'Booking notes',value:a.notes,ph:'e.g. needs interpreter, bring meds'},
    {id:'remind',label:'Send a reminder the day before (shown in Inbox; email or text needs your messaging provider)',type:'check',value:a.remind??true}],
  html:'<div id="bk-warn"></div>',buttons:a.id?[]:[{act:'newpt',label:'+ New patient'}],
  after:()=>{const chk=()=>{const v=fv();const c=clash({...a,...v,dur:num(v.dur)});$('bk-warn').innerHTML=c?`<div class="alert w">Overlaps with ${esc(pname(P(c.patientId)))} at ${esc(ampm(c.start))}. You can still double-book.</div>`:''};
    $('f-type').addEventListener('change',()=>{$('f-dur').value=AT($('f-type').value)[2];chk()});for(const k of['providerId','date','start','dur'])$('f-'+k).addEventListener('change',chk);chk()},
  onAct:k=>{if(k==='newpt')ptForm()},
  onSave:v=>{if(!v.patientId){toast('Choose a patient');return false}const n=save('appts',{...a,...v,dur:num(v.dur)||15,id:a.id||uid(),status:a.status||'booked',t:a.t||Date.now()});audit(a.id?'Changed appointment':'Booked appointment',`${fmtDay(n.date)} ${ampm(n.start)}`,n.patientId);toast(`Booked ${fmtDay(n.date)} at ${ampm(n.start)}`)}})}
ACT.book=(id,el)=>{const pt=id&&P(id)?id:'';bookDlg({patientId:pt||(location.hash==='#chart'?curPt:''),date:el&&el.dataset.date||(location.hash==='#schedule'?schDate:today()),providerId:el&&el.dataset.pid})};
ACT.appt=id=>{const a=S.appts[id];if(!a)return;const pt=P(a.patientId);
  const nexts={booked:['confirmed','arrived'],confirmed:['arrived'],arrived:['room'],room:['done'],done:[],noshow:['booked'],cancelled:['booked']}[a.status]||[];
  formDlg({title:`${pt?pfull(pt):'Appointment'} · ${ampm(a.start)}`,top:`<div class="card" style="margin-bottom:8px"><b>${esc(fmtDay(a.date))} ${esc(ampm(a.start))}–${esc(ampm(endOf(a)))}</b> · ${esc(AT(a.type)[1])} with ${esc(prname(PR(a.providerId)))}<br>${esc(a.reason||'')} ${a.notes?`<br><small class="mute">${esc(a.notes)}</small>`:''}<br><span class="tag ${APPT_ST[a.status]?.[1]||''}">${esc(APPT_ST[a.status]?.[0])}</span>${pt?` <small class="mute">${esc(ptLine(pt))} · ${esc(pt.phone||'')}</small>`:''}</div>`,
    buttons:[...nexts.map(s=>({act:'st:'+s,label:{confirmed:'Confirmed',arrived:'Check in',room:'Room patient',done:'Mark seen',booked:'Restore booking'}[s],cls:s==='arrived'||s==='room'?'p':''})),{act:'chart',label:'Open chart'},{act:'note',label:'Start visit note'},{act:'edit',label:'Change'},...(['booked','confirmed'].includes(a.status)?[{act:'st:noshow',label:'No-show'},{act:'st:cancelled',label:'Cancel visit',cls:'d'}]:[])],
    onAct:async k=>{if(k.startsWith('st:')){const s=k.slice(3);const n=save('appts',{...a,status:s,[s+'At']:Date.now()});audit('Appointment '+(APPT_ST[s]?.[0]||s).toLowerCase(),fmtDay(a.date)+' '+ampm(a.start),a.patientId);$('dlg-f').close();
        if(s==='noshow'&&await ask('Charge a missed appointment fee?','Adds a patient invoice using the missed appointment fee from your fee schedule.',{yes:'Add fee',no:'No fee',safe:1}))save('claims',{id:uid(),patientId:a.patientId,providerId:a.providerId,date:a.date,payer:'patient',items:[{code:'U-MISS',desc:'Missed appointment fee',fee:feeOf('U-MISS'),units:1}],status:'billed',t:Date.now()});
        if(s==='room')toast('Roomed. Start the note from the appointment when you go in.');return}
      if(k==='chart'){$('dlg-f').close();ACT.chart(a.patientId)}if(k==='note'){$('dlg-f').close();if(['booked','confirmed','arrived'].includes(a.status))save('appts',{...a,status:'room',roomAt:Date.now()});noteDlg({patientId:a.patientId,apptId:a.id,providerId:a.providerId,reason:a.reason,type:a.type==='virtual'?'Virtual visit':'Office visit'})}
      if(k==='edit')bookDlg(a)}})};

/* ---------- Today ---------- */
function renderToday(){const t=today(),me=meProv();const as=list('appts').filter(a=>a.date===t&&a.status!=='cancelled').sort((a,b)=>a.start.localeCompare(b.start));
  $('today-sub').textContent=`${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})} · ${S.cfg.name}`;
  $('today-seg').innerHTML=segHTML('today',[['clinic','Whole clinic'],['mine',me?`My day (${me.name})`:'My day']]);
  const mine=SEG.today==='mine'&&me?as.filter(a=>a.providerId===me.id):as;
  const wait=mine.filter(a=>a.status==='arrived'),room=mine.filter(a=>a.status==='room'),done=mine.filter(a=>a.status==='done'),ns=mine.filter(a=>a.status==='noshow');
  const drafts=list('notes').filter(n=>n.status!=='signed'&&(!me||SEG.today!=='mine'||n.providerId===me.id));
  const ib=inboxItems().filter(x=>!me||SEG.today!=='mine'||!x.providerId||x.providerId===me.id);
  const unbilled=list('notes').filter(n=>n.status==='signed'&&!n.claimId&&!n.noBill);
  const row=a=>{const pt=P(a.patientId),g=pt?careGaps(pt):[];const mins=a.arrivedAt?Math.round((Date.now()-a.arrivedAt)/60000):0;
    return `<li class="tdrow st-${esc(a.status)}"><span class="tm">${esc(ampm(a.start))}</span><div style="flex:1"><button class="linkb" data-a="chart" data-id="${esc(a.patientId)}"><b>${esc(pname(pt))}</b></button> <small class="mute">${esc(pt?ptLine(pt):'')}</small><br><small>${esc(AT(a.type)[1])}${a.reason?' · '+esc(a.reason):''} · ${esc(prname(PR(a.providerId)))}</small>${pt&&(pt.allergies||[]).length?` <span class="tag a">Allergy</span>`:''}${g.length?` <span class="tag w">${g.length} care due</span>`:''}${a.status==='arrived'&&mins>15?` <span class="tag a">Waiting ${mins} min</span>`:''}</div>
    <span class="tag ${APPT_ST[a.status]?.[1]||''}">${esc(APPT_ST[a.status]?.[0])}</span><button class="btn sm" data-a="appt" data-id="${esc(a.id)}">Open</button></li>`};
  $('today-body').innerHTML=`<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${stat(mine.length,'Booked today')}${stat(wait.length,'In waiting room',wait.length>2)}${stat(room.length,'In a room')}${stat(done.length,'Seen')}${stat(ns.length,'No-shows',ns.length>0)}${stat(drafts.length,'Notes to sign',drafts.length>0)}${stat(ib.length,'Inbox items',ib.some(x=>x.pri==='urgent'))}</div>
  <div class="hgrid">
   <div class="card" style="grid-column:span 2"><div class="row"><h3>Patients today</h3><span style="flex:1"></span><button class="btn sm" data-a="book">+ Book</button></div><ul class="tdl">${mine.map(row).join('')||'<li class="mute" style="padding:10px">No appointments today.</li>'}</ul></div>
   <div class="card"><div class="row"><h3>Inbox</h3><span style="flex:1"></span><a class="btn sm" href="#inbox">Open</a></div><ul class="lines">${ib.slice(0,7).map(x=>`<li class="ibl"><span class="dotp ${x.pri==='urgent'?'on':''}"></span><div><button class="linkb" data-a="${esc(x.act)}" data-id="${esc(x.id)}">${esc(x.title)}</button><br><small class="mute">${esc(x.sub)}</small></div></li>`).join('')||'<li class="mute">Inbox is clear.</li>'}</ul></div>
   <div class="card"><h3>Notes to sign</h3><ul class="lines">${drafts.slice(0,6).map(n=>`<li><button class="linkb" data-a="note" data-id="${esc(n.id)}">${esc(pname(P(n.patientId)))}</button> <small class="mute">${esc(fmtDate(n.date))} · ${esc(prname(PR(n.providerId)))}</small></li>`).join('')||'<li class="mute">All notes are signed.</li>'}</ul>
    ${unbilled.length?`<p class="note"><b>${unbilled.length}</b> signed visit${unbilled.length===1?'':'s'} not billed yet. <a href="#billing">Review in Billing</a></p>`:''}</div>
  </div>`}
ACT.daysheet=()=>{const doc=newDoc();if(!doc)return;let y=pdfHeader(doc,'Day sheet',fmtDay(today()));
  for(const p of list('providers')){const as=dayAppts(today(),p.id);if(!as.length)continue;y=pdfText(doc,y+0.1,p.name,{bold:1,size:12});
    y=pdfTable(doc,y,[['Time',0.12],['Patient',0.28],['Born',0.14],['Type',0.18],['Reason',0.28]],as.map(a=>{const pt=P(a.patientId);return[ampm(a.start),pt?pname(pt):'',pt?pt.dob:'',AT(a.type)[1],a.reason||'']}))}
  saveFile(`day-sheet-${today()}.pdf`,doc.output('blob'),'Day sheet saved')};
