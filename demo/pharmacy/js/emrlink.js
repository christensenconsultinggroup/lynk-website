/* Clinic EMR link: takes prescriptions, cancellations, renewal answers and messages from a partner clinic's EMR,
   and sends back acceptance, returns, fills, renewal requests and messages.
   Format "RXLINK1." + base64 JSON, the same as the clinic EMR app. Delivery: link code, file, or live
   (this app shown inside the clinic EMR on claude.ai, which hands the bundle in and takes the answer back). */
const lkEnc=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const lkDec=s=>new TextDecoder().decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
const lkPack=o=>'RXLINK1.'+lkEnc(JSON.stringify(o));
function lkUnpack(t){const m=String(t||'').trim().match(/RXLINK1\.([A-Za-z0-9+/=]+)/);if(!m)throw new Error('This is not a clinic link code');const o=JSON.parse(lkDec(m[1]));if(o.fmt!=='rxlink')throw new Error('Unknown link format');return o}
const lkLow=s=>String(s||'').trim().toLowerCase();
const lkPt=s=>s&&list('patients').find(p=>lkLow(p.last)===lkLow(s.last)&&lkLow(p.first)===lkLow(s.first)&&(!s.dob||!p.dob||p.dob===s.dob));
const lkPtSnap=p=>p?{first:p.first,last:p.last,dob:p.dob,phone:p.phone}:{};
function lkDrug(name,strength,form){const n=lkLow(name),st=lkLow(strength).replace(/\s/g,'');if(!n)return null;
  const xs=list('drugs').filter(d=>{const dn=lkLow(d.name),g=lkLow(d.gen);return(dn===n||g===n||dn.startsWith(n+' ')||n.startsWith(dn+' '))&&(!st||lkLow(d.strength).replace(/\s/g,'')===st)});
  return xs.find(d=>!form||lkLow(d.form)===lkLow(form))||xs[0]||null}
const lkStore=()=>store(typeof curStore!=='undefined'?curStore:'main');
const lkFrom=()=>{const s=lkStore();return{kind:'pharmacy',name:s.name||S.cfg.name,addr:s.addr||'',phone:s.phone||'',fax:s.fax||''}};

/* ---------- import from a clinic EMR ---------- */
function emrImport(code){const o=lkUnpack(code);if(o.from&&o.from.kind==='pharmacy')throw new Error('This code came from a pharmacy, not a clinic');
  const f=o.from||{};let c=list('clinics').find(x=>lkLow(x.name)===lkLow(f.name));
  if(!c)c=save('clinics',{id:uid(),name:f.name||'Clinic',addr:f.addr||'',phone:f.phone||'',fax:f.fax||'',services:'e-Rx, renewals, messages (clinic EMR link)'});
  const n={erx:0,cancel:0,answer:0,msg:0,skip:0,newPt:0};
  const prFor=s=>{if(!s||!s.name)return null;let p=list('prescribers').find(x=>(s.licence&&lkLow(x.lic)===lkLow(s.licence))||lkLow(x.name)===lkLow(s.name));
    if(!p)p=save('prescribers',{id:uid(),name:s.name,lic:s.licence||'',clinic:c.name,phone:s.phone||c.phone||'',fax:s.fax||c.fax||'',clinicId:c.id});else if(!p.clinicId)p=save('prescribers',{...p,clinicId:c.id});return p};
  for(const it of o.items||[]){const p=lkPt(it.patient);
    if(it.type==='erx'){if(list('erx').some(x=>x.emrRef===it.ref&&x.clinicId===c.id)){n.skip++;continue}
      const pr=prFor(it.prescriber),d=lkDrug(it.drug,it.strength,it.form),s=it.patient||{};if(!p&&it.patient)n.newPt++;
      save('erx',{id:uid(),t:Date.now(),clinicId:c.id,prescriberId:pr?pr.id:'',patientId:p?p.id:'',ptName:`${s.first||''} ${s.last||''}`.trim(),ptDob:s.dob||'',ptPhone:s.phone||'',emrPt:s,
        drugText:[it.drug,it.strength,it.form].filter(Boolean).join(' '),drugId:d?d.id:'',sig:'',sigText:it.sig||'',qty:num(it.qty),days:num(it.days),refills:num(it.refills),noSub:!!it.noSub,
        note:[it.note,it.controlled?'Controlled drug: check the original/authentication rules before filling':'',it.written&&('Written '+it.written)].filter(Boolean).join(' · '),status:'sent',by:'emr',emrRef:it.ref,renewalRef:it.renewalRef||''});
      if(it.renewalRef&&S.renewals[it.renewalRef])save('renewals',{...S.renewals[it.renewalRef],status:'approved',reply:'Approved: new e-prescription sent',doneAt:Date.now(),emrSent:true});
      n.erx++;continue}
    if(it.type==='cancel'){const x=list('erx').find(e=>e.emrRef===it.rxRef&&e.clinicId===c.id);if(!x||x.cancelled){n.skip++;continue}
      save('erx',{...x,status:x.status==='sent'?'cancelled':x.status,cancelled:true,reason:'Cancelled by prescriber'+(it.reason?': '+it.reason:''),emrSentSt:x.status==='sent'?'cancelled':x.emrSentSt});
      if(x.status==='accepted')save('cmsg',{id:uid(),t:Date.now(),clinicId:c.id,from:'clinic',patientId:x.patientId,text:`CANCELLED by prescriber: ${x.drugText}${it.reason?' · '+it.reason:''}. This e-Rx was already entered; stop or inactivate the prescription.`,by:'emr',read:false,emrRef:'c:'+it.ref});
      audit('e-Rx cancelled by clinic',x.drugText);n.cancel++;continue}
    if(it.type==='renewal-answer'){const r=S.renewals[it.ref];if(!r||r.status!=='sent'){n.skip++;continue}save('renewals',{...r,status:it.approved?'approved':'denied',reply:it.reason||'',doneAt:Date.now(),emrSent:true});n.answer++;continue}
    if(it.type==='msg'){if(list('cmsg').some(m=>m.emrRef===it.ref)){n.skip++;continue}save('cmsg',{id:uid(),t:Date.now(),clinicId:c.id,from:'clinic',patientId:p?p.id:'',text:it.text,by:'emr',read:false,emrRef:it.ref});n.msg++;continue}
    n.skip++}
  save('clinics',{...C(c.id),emrLinked:true,emrIn:Date.now()});const r={...n,clinic:C(c.id)};audit('Imported from clinic EMR',emrMsg(r));return r}
const emrMsg=r=>{const pl=(k,w)=>`${k} ${w}${k===1?'':'s'}`;return `${r.clinic.name}: ${pl(r.erx,'e-prescription')}, ${pl(r.cancel,'cancellation')}, ${pl(r.answer,'renewal answer')}, ${pl(r.msg,'message')}${r.skip?` (${r.skip} already imported)`:''}.${r.newPt?` ${r.newPt} patient${r.newPt===1?' is':'s are'} not on file: use "Add patient" on the e-Rx.`:''}`};

/* ---------- send back to a clinic EMR ---------- */
function emrState(x){if(x.status==='rejected')return'rejected';if(x.status==='cancelled')return'cancelled';if(x.status!=='accepted')return'';const r=S.rxs[x.rxId];
  if(r){const all=list('rxs').filter(y=>y.num===r.num);if(all.some(y=>y.status==='picked'))return'picked';if(all.some(y=>y.status==='ready'))return'filled'}return'accepted'}
function emrOut(cid){const items=[],marks=[];
  for(const x of list('erx').filter(x=>x.clinicId===cid&&x.emrRef)){const st=emrState(x);if(st&&st!=='cancelled'&&st!==x.emrSentSt){items.push({type:'status',ref:x.emrRef,status:st,reason:st==='rejected'?x.reason||'':''});marks.push(['erx',x.id,{emrSentSt:st}])}}
  for(const r of list('renewals').filter(r=>r.clinicId===cid&&r.status==='sent'&&!r.emrSent)){const rx=S.rxs[r.rxId]||{},pr=R(r.prescriberId)||{},d=D(r.drugId);
    items.push({type:'renewal',ref:r.id,patient:lkPtSnap(P(r.patientId)),drug:d?dname(d):'',sig:rx.dir||rx.sigText||rx.sig||'',qty:rx.qty||'',refills:r.refills,note:[r.note,r.num&&('Rx '+r.num)].filter(Boolean).join(' · '),prescriber:{name:pr.name||'',licence:pr.lic||''}});marks.push(['renewals',r.id,{emrSent:true}])}
  for(const m of list('cmsg').filter(m=>m.clinicId===cid&&m.from==='pharmacy'&&!m.emrSent)){items.push({type:'msg',ref:m.id,text:m.text,patient:lkPtSnap(P(m.patientId))});marks.push(['cmsg',m.id,{emrSent:true}])}
  const c=C(cid)||{};return{items,code:items.length?lkPack({fmt:'rxlink',v:1,from:lkFrom(),to:{name:c.name},sent:new Date().toISOString(),items}):'',
    mark:()=>{for(const[k,id,ch]of marks)if(S[k][id])save(k,{...S[k][id],...ch});save('clinics',{...C(cid),emrOut:Date.now()})}}}
const emrWaiting=cid=>emrOut(cid).items.length;

ACT.emrin=()=>{if(!need('enter'))return;formDlg({title:'Import from clinic EMR',html:`<p class="note">Paste the link code the clinic sent you (their EMR: Pharmacy link → Deliver → Copy code), or choose the file they sent. New e-prescriptions appear here under E-prescriptions; nothing is filled until a pharmacist enters and verifies it.</p>
  <label for="emr-code">Link code</label><textarea id="emr-code" rows="4" placeholder="RXLINK1.…"></textarea><label class="btn" style="margin-top:8px;display:inline-flex">Choose a file<input type="file" id="emr-file" accept=".txt" hidden></label><div id="emr-res"></div>`,
  buttons:[{act:'imp',label:'Import',cls:'p'}],after:()=>$('emr-file').addEventListener('change',async e=>{const f=e.target.files[0];if(f){$('emr-code').value=await f.text();FD.onAct('imp')}}),
  onAct:k=>{if(k!=='imp')return;try{const r=emrImport($('emr-code').value);$('emr-res').innerHTML=`<div class="alert o">${esc(emrMsg(r))}</div>`;SEG.ck='erx';soon()}catch(e){$('emr-res').innerHTML=`<div class="alert a">${esc(e.message)}</div>`}}})};
ACT.emrout=id=>{const cs=list('clinics').sort((a,b)=>a.name.localeCompare(b.name));if(!cs.length){toast('Add a partner clinic first');return}
  const cid=id&&C(id)?id:(cs.find(c=>emrWaiting(c.id))||cs.find(c=>c.emrLinked)||cs[0]).id;const o=emrOut(cid);
  formDlg({title:'Send to clinic EMR',rows:[{id:'cl',label:'Clinic',type:'select',options:cs.map(c=>[c.id,`${c.name}${emrWaiting(c.id)?' ('+emrWaiting(c.id)+' waiting)':''}`]),value:cid}],
    html:o.items.length?`<p>${o.items.length} update${o.items.length===1?'':'s'} for ${esc(C(cid).name)}: ${esc([['status','status update'],['renewal','renewal request'],['msg','message']].map(([t,w])=>{const k=o.items.filter(i=>i.type===t).length;return k?`${k} ${w}${k===1?'':'s'}`:''}).filter(Boolean).join(', '))}.</p>
      <p class="note">Send the code or file to the clinic through your secure channel. They import it in their EMR under Pharmacy link → Import from pharmacy. It holds patient names and birth dates, so never send it by ordinary email.</p><label for="emr-out">Link code</label><textarea id="emr-out" rows="3" readonly>${esc(o.code)}</textarea>`:`<p class="mute">Nothing new for ${esc(C(cid).name)}. Status changes on their e-prescriptions, renewal requests and messages to them collect here.</p>`,
    buttons:o.items.length?[{act:'copy',label:'Copy code',cls:'p'},{act:'file',label:'Save file'}]:[],
    after:()=>$('f-cl').addEventListener('change',e=>ACT.emrout(e.target.value)),
    onAct:async k=>{if(k==='copy'){try{await navigator.clipboard.writeText(o.code);o.mark();toast('Copied: paste it into your secure message to the clinic');$('dlg-f').close()}catch(e){$('emr-out').select();toast('Select the code and copy it')}}
      if(k==='file'&&await saveFile(`rxlink-${fileSafe(C(cid).name)}-${today()}.txt`,o.code,'Link file saved')){o.mark();$('dlg-f').close()}}})};
ACT.erxaddpt=id=>{if(!need('enter'))return;const x=S.erx[id],s=x.emrPt||{};const ex=lkPt(s);if(ex){save('erx',{...x,patientId:ex.id});toast('Matched to '+pname(ex));return}
  const p=save('patients',{id:uid(),first:s.first||x.ptName.split(' ')[0]||'',last:s.last||x.ptName.split(' ').slice(1).join(' '),dob:s.dob||x.ptDob,sex:s.sex||'',phone:s.phone||x.ptPhone,address:s.addr||'',allergies:(s.allergies||[]).join(', '),created:Date.now()});
  for(const e of list('erx').filter(e=>!e.patientId&&e.emrPt&&lkPt(e.emrPt)&&lkPt(e.emrPt).id===p.id))save('erx',{...e,patientId:p.id});audit('Patient added from clinic e-Rx',pname(p));toast(`${pname(p)} added. Check their profile, insurance and allergies.`);ACT.patient&&ACT.patient(p.id)};

/* toolbar on the E-prescriptions tab */
const _renderClinics=renderClinics;
renderClinics=function(){_renderClinics();if(SEG.ck!=='erx'||previewClinic)return;const b=$('ck-body');const w=list('clinics').reduce((s,c)=>s+emrWaiting(c.id),0);
  const bar=document.createElement('div');bar.className='row';bar.style.marginBottom='12px';
  bar.innerHTML=`<button class="btn p" data-a="emrin">Import from clinic EMR</button><button class="btn" data-a="emrout">Send to clinic EMR${w?` (${w})`:''}</button><span class="mute" style="align-self:center">Clinics using the clinic EMR send prescriptions as a link code, a file, or live.</span>`;
  b.prepend(bar);if(EMB.code&&!EMB.done)b.prepend(embBanner());
  for(const tr of b.querySelectorAll('tbody tr')){const btn=tr.querySelector('[data-a="erxok"]');const x=btn&&S.erx[btn.dataset.id];if(x&&!x.patientId&&x.emrPt){const a=document.createElement('button');a.className='btn sm';a.dataset.a='erxaddpt';a.dataset.id=x.id;a.textContent='Add patient';btn.parentElement.prepend(a)}}};

/* ---------- live: this app shown inside the clinic EMR ---------- */
const EMB={api:null,code:'',clinic:'',done:false,res:''};
function embBanner(){const d=document.createElement('div');d.className='alert w';d.id='emb-bar';let n=0;try{n=(lkUnpack(EMB.code).items||[]).length}catch(e){}
  d.innerHTML=`<b>${n} item${n===1?'':'s'} from ${esc(EMB.clinic||'a clinic')}'s EMR.</b> <button class="btn sm p" data-a="embin">Import</button> <span class="mute">Importing sends this store's updates for that clinic back to the EMR.</span>`;return d}
ACT.embin=()=>{if(!need('enter'))return;try{const r=emrImport(EMB.code);EMB.done=true;EMB.res=emrMsg(r);toast(EMB.res);embReply(r.clinic.id);SEG.ck='erx';location.hash='clinics';soon()}catch(e){toast(e.message)}};
function embReply(cid){if(!EMB.api||!EMB.api.emit)return;const o=emrOut(cid);try{EMB.api.emit({rxlink:o.code||lkPack({fmt:'rxlink',v:1,from:lkFrom(),to:{name:(C(cid)||{}).name},sent:new Date().toISOString(),items:[]})});if(o.items.length)o.mark()}catch(e){console.warn(e)}}
function embTake(inp){if(!inp||!inp.rxlink)return;if(inp.rxlink===EMB.code)return;EMB.code=inp.rxlink;EMB.clinic=inp.clinic||'';EMB.done=false;SEG.ck='erx';location.hash='clinics';soon()}
(async()=>{try{if(!(window.claude&&claude.use))return;const e=await claude.use('embed');if(!e)return;EMB.api=e;const i=e.input&&await e.input();embTake(i);e.onInput&&e.onInput(embTake)}catch(err){}})();
