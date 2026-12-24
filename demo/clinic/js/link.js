/* Pharmacy link: sends prescriptions, cancellations, renewal answers and messages to partner pharmacies,
   and takes back status updates, renewal requests and messages.
   Format "RXLINK1." + base64 JSON. The same format is read and written by the pharmacy dispensing app.
   Delivery: live (the pharmacy app shown inside this page), a link code to paste, or a file. */
const enc64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const dec64=s=>new TextDecoder().decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
const packLink=o=>'RXLINK1.'+enc64(JSON.stringify(o));
function unpackLink(t){const m=String(t||'').trim().match(/RXLINK1\.([A-Za-z0-9+/=]+)/);if(!m)throw new Error('This is not a pharmacy link code');const o=JSON.parse(dec64(m[1]));if(o.fmt!=='rxlink')throw new Error('Unknown link format');return o}
const ptSnap=p=>p?{first:p.first,last:p.last,dob:p.dob,sex:p.sex,hin:p.hin,phone:p.phone,addr:[p.addr,p.city,p.postal].filter(Boolean).join(', '),allergies:(p.allergies||[]).map(a=>a.name)}:{};
const clinicFrom=()=>({kind:'clinic',name:S.cfg.name,addr:S.cfg.addr,phone:S.cfg.phone,fax:S.cfg.fax,id:S.cfg.linkId||''});
function queueLink(phId,type,item){save('links',{id:uid(),t:Date.now(),pharmacyId:phId,type,item,status:'queued'})}
function sendRx(rxs){for(const r of rxs){const p=P(r.patientId),pr=PR(r.providerId)||{},ph=PH(r.pharmacyId);if(!ph)continue;
    queueLink(ph.id,'erx',{ref:r.id,patient:ptSnap(p),prescriber:{name:pr.name,licence:pr.licence,phone:S.cfg.phone,fax:S.cfg.fax},drug:r.drug,strength:r.strength,form:r.form,sig:r.sig,qty:r.qty,days:r.days,refills:r.refills,noSub:r.noSub,note:[r.note,r.indication&&('Reason: '+(icdText(r.indication)||r.indication))].filter(Boolean).join(' · '),written:r.date,controlled:r.controlled,renewalRef:r.renewalRef||'',esig:r.esig?{code:r.esig.code,by:r.esig.by,t:r.esig.t,docHash:r.esig.docHash}:null});
    save('rxs',{...r,status:'sent',sentAt:Date.now(),hist:[...(r.hist||[]),{t:Date.now(),e:'Sent to '+ph.name}]});audit('Sent prescription to pharmacy',`${r.drug} → ${ph.name}`,r.patientId)}
  const ph=PH(rxs[0]&&rxs[0].pharmacyId);if(ph){toast(`Queued for ${ph.name}`);if(ph.auto!==false)setTimeout(()=>deliverDlg(ph.id),200)}}
const queued=phId=>list('links').filter(l=>l.pharmacyId===phId&&l.status==='queued').sort((a,b)=>a.t-b.t);
function bundleFor(phId){const ph=PH(phId),q=queued(phId);return{code:packLink({fmt:'rxlink',v:1,from:clinicFrom(),to:{name:ph.name},sent:new Date().toISOString(),items:q.map(l=>({type:l.type,...l.item}))}),q}}
function markDelivered(q,via){for(const l of q)save('links',{...S.links[l.id]||l,status:'delivered',deliveredAt:Date.now(),via})}

function deliverDlg(phId){const ph=PH(phId);const{code,q}=bundleFor(phId);if(!q.length){toast('Nothing waiting for '+ph.name);return}
  formDlg({title:`Deliver to ${ph.name}`,html:`<p>${q.length} item${q.length===1?'':'s'} waiting: ${esc(q.map(l=>LINK_T[l.type]+(l.item.drug?' '+l.item.drug:'')).join(', '))}</p>
    <ol class="steps"><li>${ph.artifact?`<b>Live:</b> open the pharmacy app here and the pharmacy imports them with one click. You need access to that pharmacy app.`:`<b>Live</b> needs the pharmacy app's link: add it in Pharmacy link → Edit.`}</li><li><b>Link code:</b> copy it and send it to the pharmacy through your secure channel. They paste it in Clinics → Import from clinic EMR.</li><li><b>File:</b> save it and send it the same way.</li><li><b>Print or fax</b> the prescriptions if the pharmacy is not linked.</li></ol>
    <label for="lk-code">Link code</label><textarea id="lk-code" rows="3" readonly>${esc(code)}</textarea>`,
    buttons:[...(ph.artifact?[{act:'live',label:'Open live',cls:'p'}]:[]),{act:'copy',label:'Copy code'},{act:'file',label:'Save file'},{act:'print',label:'Print instead'},{act:'done',label:'Mark delivered'}],
    onAct:async k=>{if(k==='copy'){if(await copyText(code)){markDelivered(q,'code');$('dlg-f').close()}}if(k==='file'){if(await saveFile(`rxlink-${ph.name.replace(/\W+/g,'-')}-${today()}.txt`,code,'Link file saved')){markDelivered(q,'file');$('dlg-f').close()}}
      if(k==='print'){rxPdf(q.filter(l=>l.type==='erx').map(l=>S.rxs[l.item.ref]).filter(Boolean));markDelivered(q,'print');$('dlg-f').close()}if(k==='done'){markDelivered(q,'manual');$('dlg-f').close()}
      if(k==='live'){$('dlg-f').close();SEG.pharmacy='live';livePh=ph.id;location.hash='pharmacy';soon()}}})}
const LINK_T={erx:'Prescription',cancel:'Cancellation','renewal-answer':'Renewal answer',msg:'Message',status:'Status update',renewal:'Renewal request'};

/* ---------- import from pharmacy ---------- */
function importLink(code){const o=unpackLink(code);let ph=list('pharmacies').find(x=>x.name.toLowerCase()===String(o.from&&o.from.name).toLowerCase());
  if(!ph)ph=save('pharmacies',{id:uid(),name:o.from.name||'Pharmacy',addr:o.from.addr||'',phone:o.from.phone||'',fax:o.from.fax||'',linked:true});
  const seen=new Set(list('inbox').map(x=>x.ref).filter(Boolean));let n={status:0,renewal:0,msg:0,skip:0};
  const match=s=>s&&list('patients').find(p=>(s.hin&&p.hin===s.hin)||(p.last.toLowerCase()===String(s.last).toLowerCase()&&p.first.toLowerCase()===String(s.first).toLowerCase()&&p.dob===s.dob));
  for(const it of o.items||[]){
    if(it.type==='status'){const r=S.rxs[it.ref];if(!r){n.skip++;continue}const st={accepted:'received',rejected:'returned',filled:'filled',picked:'filled',cancelled:'cancelled'}[it.status]||r.status;if(st!==r.status){save('rxs',{...r,status:st,reason:it.reason||r.reason,hist:[...(r.hist||[]),{t:Date.now(),e:`${ph.name}: ${it.status}${it.reason?' · '+it.reason:''}`}]});n.status++}continue}
    const key=`${o.from.name}:${it.type}:${it.ref||it.id}`;if(seen.has(key)){n.skip++;continue}const p=match(it.patient);
    if(it.type==='renewal'){const pr=list('providers').find(x=>it.prescriber&&(x.licence===it.prescriber.licence||x.name===it.prescriber.name));save('inbox',{id:uid(),t:Date.now(),kind:'renewal',ref:key,pharmRef:it.ref,pharmacyId:ph.id,patientId:p?p.id:'',ptName:it.patient?`${it.patient.first} ${it.patient.last}`:'',drug:it.drug,sig:it.sig,qty:it.qty,text:it.note||'Please renew',from:ph.name,providerId:pr?pr.id:(p||{}).providerId,status:'open'});n.renewal++}
    if(it.type==='msg'){save('inbox',{id:uid(),t:Date.now(),kind:'msg',ref:key,pharmRef:it.ref,pharmacyId:ph.id,patientId:p?p.id:'',from:ph.name,text:it.text,pri:it.pri||'normal',to:'all',status:'open'});n.msg++}}
  save('pharmacies',{...PH(ph.id),linked:true,lastIn:Date.now()});audit('Imported from pharmacy',`${ph.name}: ${n.status} updates, ${n.renewal} renewals, ${n.msg} messages`);return{...n,ph}}
const importMsg=r=>`${r.ph.name}: ${r.status} status update${r.status===1?'':'s'}, ${r.renewal} renewal request${r.renewal===1?'':'s'}, ${r.msg} message${r.msg===1?'':'s'}${r.skip?` (${r.skip} already imported)`:''}.`;

/* ---------- view ---------- */
let livePh='',liveHandle=null,liveCode='',inMsg=['',''],lvMsg='';
function renderPharmacy(){const phs=list('pharmacies').sort((a,b)=>a.name.localeCompare(b.name));
  $('pharmacy-sub').textContent='Send prescriptions to partner pharmacies and get renewals, status and messages back';
  $('pharmacy-seg').innerHTML=segHTML('pharmacy',[['list','Pharmacies'],['out','Sent log'],['in','Import from pharmacy'],['live','Live pharmacy view']]);const b=$('pharmacy-body'),t=SEG.pharmacy;
  if(t!=='live'&&liveHandle){try{liveHandle.remove()}catch(e){}liveHandle=null}
  if(t==='list'){b.innerHTML=`<div class="row" style="margin-bottom:10px"><button class="btn p" data-a="phnew">+ Add pharmacy</button></div><div class="hgrid">${phs.map(ph=>{const q=queued(ph.id);const sent=list('rxs').filter(r=>r.pharmacyId===ph.id);return `<div class="card"><div class="row"><h3 style="flex:1">${esc(ph.name)}</h3>${ph.linked?'<span class="tag o">Linked</span>':'<span class="tag">Fax / print</span>'}</div><p class="mute">${esc([ph.addr,ph.phone&&'Tel '+ph.phone,ph.fax&&'Fax '+ph.fax].filter(Boolean).join(' · '))}</p>
      <p>${sent.length} prescriptions sent · ${sent.filter(r=>r.status==='filled').length} filled · ${sent.filter(r=>r.status==='returned').length} returned${ph.lastIn?`<br><small class="mute">Last update from pharmacy ${esc(fmtTime(ph.lastIn))}</small>`:''}</p>
      <div class="row">${q.length?`<button class="btn p" data-a="deliver" data-id="${esc(ph.id)}">Deliver ${q.length} waiting</button>`:'<span class="mute" style="align-self:center">Nothing waiting</span>'}${ph.artifact?`<button class="btn" data-a="phlive" data-id="${esc(ph.id)}">Open live</button>`:''}<button class="btn" data-a="phedit" data-id="${esc(ph.id)}">Edit</button></div></div>`}).join('')||'<div class="card empty">No pharmacies yet.</div>'}</div>
      <div class="card" style="margin-top:14px"><h3>How the link works</h3><ul class="lines"><li>A signed prescription is queued for the patient's pharmacy, with a snapshot of the patient's name, birth date, health number, phone and allergies.</li><li>Deliver it live (the pharmacy app opens inside this page), or as a link code or file sent through your secure channel. In the pharmacy app it appears under Clinics → E-prescriptions.</li><li>The pharmacy sends back acceptance, returns, fills, renewal requests and messages the same way. Import them under "Import from pharmacy", or they arrive automatically in the live view.</li><li>For a hosted product, both apps call one secure link server instead; the format stays the same.</li></ul></div>`;return}
  if(t==='out'){b.innerHTML=tbl(['Queued','Pharmacy','What','Status'],list('links').sort((a,b)=>b.t-a.t).slice(0,200).map(l=>`<tr><td>${esc(fmtTime(l.t))}</td><td>${esc((PH(l.pharmacyId)||{}).name||'')}</td><td>${esc(LINK_T[l.type]||l.type)}${l.item.drug?': '+esc(l.item.drug+' '+(l.item.strength||'')):''}${l.item.patient?` · ${esc(l.item.patient.first+' '+l.item.patient.last)}`:''}${l.item.text?' · '+esc(l.item.text):''}</td><td>${l.status==='queued'?`<span class="tag w">Waiting</span> <button class="btn sm" data-a="deliver" data-id="${esc(l.pharmacyId)}">Deliver</button>`:`<span class="tag o">Delivered</span><br><small class="mute">${esc(fmtTime(l.deliveredAt))} · ${esc(l.via)}</small>`}</td></tr>`),'Nothing sent yet.');return}
  if(t==='in'){b.innerHTML=`<div class="card"><h3>Paste a link code from a pharmacy</h3><p class="note">The pharmacy creates it in their app under Clinics → Send to clinic EMR. It carries prescription status updates, renewal requests and messages for this clinic.</p><textarea id="in-code" rows="4" placeholder="RXLINK1.…" aria-label="Link code"></textarea><div class="row" style="margin-top:8px"><button class="btn p" data-a="linkin">Import</button><label class="btn" style="margin:0;display:inline-flex;align-items:center">Choose a file<input type="file" id="in-file" accept=".txt" hidden></label></div><div id="in-res">${inMsg[0]?`<div class="alert ${inMsg[1]}">${esc(inMsg[0])}</div>`:''}</div></div>`;
    $('in-file').addEventListener('change',async e=>{const f=e.target.files[0];if(f){$('in-code').value=await f.text();ACT.linkin()}});return}
  if(t==='live'){const ph=PH(livePh)||phs.find(x=>x.artifact);if(!ph){b.innerHTML='<div class="card empty">Add the pharmacy app\'s claude.ai link to a pharmacy (Edit) to open it live here.</div>';return}livePh=ph.id;
    if(liveHandle&&$('ph-embed'))return;liveHandle={remove(){}};const{code,q}=bundleFor(ph.id);liveCode=q.length?code:'';
    b.innerHTML=`<div class="card" style="margin-bottom:10px"><div class="row"><b style="flex:1">${esc(ph.name)} · live</b><select id="lv-sel" style="width:auto" aria-label="Pharmacy">${opts(phs.filter(x=>x.artifact).map(x=>[x.id,x.name]),ph.id)}</select><button class="btn" data-a="livere">Reload</button></div><p class="note" id="lv-note">${q.length?`Sending ${q.length} waiting item${q.length===1?'':'s'}: in the pharmacy app, choose Import. `:''}Updates the pharmacy sends back are imported here.</p><div id="lv-in"></div></div>
      <div id="ph-embed" title="${esc(ph.name)} pharmacy app"><a href="${esc(ph.artifact)}">Open ${esc(ph.name)}'s pharmacy app</a> <span class="mute">(the live view needs claude.ai and access to that app)</span></div>`;
    $('lv-sel').addEventListener('change',e=>{livePh=e.target.value;if(liveHandle){try{liveHandle.remove()}catch(x){}liveHandle=null}soon()});startLive(ph,q)}}
async function startLive(ph,q){const el=$('ph-embed');try{const embed=window.claude&&claude.use?await claude.use('embed'):null;if(!embed||!embed.render){$('lv-note').textContent='The live view works only on claude.ai. Use the link code or file to deliver instead.';return}
  const h=await embed.render(el,{server:'Artifacts',tool:'render_artifact',input:{slug:ph.artifact,input:{rxlink:liveCode,clinic:S.cfg.name}}});liveHandle=h;
  if(q.length)markDelivered(q,'live');
  h.onMessage&&h.onMessage(m=>{try{const code=m&&(m.rxlink||m.data&&m.data.rxlink);if(!code)return;const r=importLink(code);if(r.status||r.renewal||r.msg){lvMsg=importMsg(r);if($('lv-in'))$('lv-in').innerHTML=`<div class="alert o">${esc(lvMsg)}</div>`}}catch(e){}})}catch(e){console.warn(e)}}
ACT.livere=()=>{if(liveHandle){try{liveHandle.remove()}catch(e){}liveHandle=null}soon()};
ACT.phlive=id=>{livePh=id;SEG.pharmacy='live';soon()};
ACT.deliver=id=>deliverDlg(id);
ACT.linkin=()=>{try{const r=importLink($('in-code').value);inMsg=[importMsg(r),'o']}catch(e){inMsg=[e.message,'a']}$('in-res').innerHTML=`<div class="alert ${inMsg[1]}">${esc(inMsg[0])}</div>`;$('in-code').value=''};
function phDlg(ph){ph=ph||{};formDlg({title:ph.id?ph.name:'Add pharmacy',rows:[{id:'name',label:'Pharmacy name',value:ph.name,req:1},{id:'addr',label:'Address',value:ph.addr},[{id:'phone',label:'Phone',value:ph.phone},{id:'fax',label:'Fax',value:ph.fax}],
  {id:'linked',label:'Uses the linked pharmacy software (prescriptions go through the link)',type:'check',value:ph.linked},{id:'artifact',label:'Pharmacy app link on claude.ai (for the live view)',value:ph.artifact,ph:'https://claude.ai/artifact/…'},{id:'auto',label:'Open the delivery options right after sending',type:'check',value:ph.auto!==false}],
  del:ph.id?()=>del('pharmacies',ph.id):null,onSave:v=>{if(!v.name)return false;if(v.artifact&&!/^https:\/\/claude\.ai\//.test(v.artifact)){toast('Use the pharmacy app\'s https://claude.ai link');return false}save('pharmacies',{...ph,...v,id:ph.id||uid()})}})}
ACT.phnew=()=>phDlg();ACT.phedit=id=>phDlg(PH(id));
