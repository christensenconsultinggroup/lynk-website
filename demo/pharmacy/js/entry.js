/* New prescription entry, with AI reading of scanned prescriptions */
let editing=null,scanFile=null,erxSrc=null;
function picker(inp,ul,hid,source,show,onPick){
  const draw=()=>{const q=$(inp).value.trim().toLowerCase();if(!q){$(ul).innerHTML='';return}
    const m=source().filter(x=>show(x).toLowerCase().includes(q)).slice(0,8);
    $(ul).innerHTML=m.map(x=>`<li><button type="button" data-id="${esc(x.id)}">${esc(show(x))}</button></li>`).join('')||'<li class="mute" style="padding:8px 10px">No match</li>'};
  $(inp).addEventListener('input',draw);$(inp).addEventListener('focus',draw);
  $(inp).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const b=$(ul).querySelector('button');b&&b.click()}if(e.key==='Escape')$(ul).innerHTML=''});
  $(ul).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$(hid).value=b.dataset.id;$(inp).value='';$(ul).innerHTML='';onPick&&onPick();nrUpdate()});
  document.addEventListener('click',e=>{if(!e.target.closest('.pick'))$(ul).innerHTML=''})}
picker('nr-pt','nr-pt-s','nr-pid',()=>list('patients'),p=>`${pname(p)} · ${p.dob||''} · ${p.phone||''} ${p.hcn||''}`);
const sigAuto=()=>{if($('nr-dir').dataset.auto!=='0')$('nr-dir').value=expandSig($('nr-sig').value,D($('nr-did').value))};
picker('nr-dr','nr-dr-s','nr-did',()=>list('drugs'),d=>`${dname(d)} ${d.form||''} · DIN ${d.din||'—'}${d.ctrl?' · '+CTRL[d.ctrl]:''}`,sigAuto);
function fillPrescriberSelect(){const s=$('nr-pr');if(document.activeElement===s)return;const v=s.value;
  s.innerHTML='<option value="">Choose prescriber</option>'+list('prescribers').sort((a,b)=>String(a.name).localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.lic?' · '+esc(p.lic):''}</option>`).join('');s.value=v}
function nrRx(){return{num:editing?editing.num:'',fill:editing?editing.fill:0,storeId:editing?rxStore(editing):curStore,patientId:$('nr-pid').value,drugId:$('nr-did').value,prescriberId:$('nr-pr').value,sig:$('nr-sig').value.trim(),sigText:$('nr-dir').value.trim(),qty:num($('nr-qty').value),days:num($('nr-days').value),refills:num($('nr-ref').value),written:$('nr-date').value||today(),note:$('nr-note').value.trim(),autoRefill:$('nr-auto').checked,noSub:$('nr-nosub').checked,waitSince:$('nr-wait').checked?(editing&&editing.waitSince||Date.now()):null,xferIn:$('nr-xin').checked?{pharmacy:$('nr-xph').value.trim(),origNum:$('nr-xnum').value.trim(),origDate:$('nr-xdate').value}:null}}
function nrUpdate(){const r=nrRx(),p=P(r.patientId),d=D(r.drugId);
  $('nr-pt-c').innerHTML=p?`<b>${esc(pname(p))}</b> · ${esc(fmtDate(p.dob))} · ${esc(p.plan||'Cash')}${p.blister?' · <span class="tag">Blister</span>':''} <button type="button" class="btn sm" data-clear="nr-pid">Change</button><br><span class="${p.allergies?'low':'mute'}">Allergies: ${esc(p.allergies||'none recorded')}</span>${typeof allergyBlock==='function'?allergyBlock(p):''}`:'<span class="mute">No patient selected</span>';
  $('nr-dr-c').innerHTML=d?`<b>${esc(dname(d))} ${esc(d.form||'')}</b> · DIN ${esc(d.din||'—')} · <span class="${stock(d)<=num(d.reorder)?'low':''}">${esc(stock(d))} on hand</span>${d.ctrl?` <span class="tag w">${esc(CTRL[d.ctrl])}</span>`:''} <button type="button" class="btn sm" data-clear="nr-did">Change</button>${!r.noSub?(()=>{const alts=interch(d).filter(x=>stock(x)>0&&num(x.cost)<num(d.cost));return alts.length?`<br><span class="note">Cheaper interchangeable: ${alts.map(x=>`<button type="button" class="btn sm" data-swap="${esc(x.id)}">${esc(x.name)} $${num(x.cost).toFixed(2)}/unit</button>`).join(' ')}</span>`:''})():''}`:'<span class="mute">No drug selected</span>';
  $('nr-label').innerHTML=labelHTML(r);
  $('nr-dur').innerHTML=p&&d?durHTML(dur(r.patientId,r.drugId,editing&&editing.id,r.sig)):'<span class="mute">Pick a patient and drug to run allergy and interaction checks.</span>';
  $('nr-price').className='price';$('nr-price').innerHTML=d?priceHTML(price(r.drugId,r.qty,r.patientId)):'<span class="mute">Pick a drug to see the price.</span>';
  $('nr-save').textContent=editing?'Save changes':'Save to verify queue';$('nr-save').disabled=!can('enter');
  $('nr-aibox').hidden=!ai||!aiImages;}
$('nr-form').addEventListener('click',e=>{const b=e.target.closest('[data-clear]');if(b){$(b.dataset.clear).value='';nrUpdate()}const w=e.target.closest('[data-swap]');if(w){$('nr-did').value=w.dataset.swap;nrUpdate()}});
$('nr-mode').addEventListener('input',()=>{$('nr-fillon-w').hidden=$('nr-mode').value!=='future';nrUpdate()});
$('nr-xin').addEventListener('input',()=>{$('nr-xin-w').hidden=!$('nr-xin').checked;nrUpdate()});
$('nr-sig').addEventListener('input',()=>{sigAuto();const m=$('nr-sig').value.toUpperCase().match(/X(\d+)D/);if(m&&!$('nr-days').dataset.touched)$('nr-days').value=m[1];autoQty();nrUpdate()});
$('nr-dir').addEventListener('input',()=>{$('nr-dir').dataset.auto=$('nr-dir').value?'0':'1';nrUpdate()});
function autoQty(){if($('nr-qty').dataset.touched)return;const s=$('nr-sig').value.toUpperCase().split(/\s+/);if(s.includes('PRN'))return;const n=parseFloat(s.find(t=>/^\d+(\.\d+)?$/.test(t)));const f=s.find(t=>FT[t]);
  const days=num($('nr-days').value);const d=D($('nr-did').value);if(n&&f&&days&&(!d||/tablet|capsule/.test(d.form)))$('nr-qty').value=n*FT[f].length*days}
$('nr-qty').addEventListener('input',()=>{$('nr-qty').dataset.touched=$('nr-qty').value?'1':'';nrUpdate()});
$('nr-days').addEventListener('input',()=>{$('nr-days').dataset.touched=$('nr-days').value?'1':'';autoQty();nrUpdate()});
for(const i of['nr-ref','nr-date','nr-note','nr-pr','nr-auto','nr-nosub'])$(i).addEventListener('input',nrUpdate);
function nrReset(){editing=null;scanFile=null;$('nr-form').reset();for(const i of['nr-pid','nr-did'])$(i).value='';$('nr-dir').dataset.auto='1';$('nr-qty').dataset.touched='';$('nr-days').dataset.touched='';$('nr-date').value=today();$('nr-ref').value=0;$('nr-ai-out').textContent='';$('nr-scanprev').innerHTML='';$('nr-fillon-w').hidden=true;$('nr-xin-w').hidden=true;erxSrc=null;nrUpdate()}
$('nr-clear').addEventListener('click',nrReset);
function editRx(r){location.hash='new-rx';editing=r;$('nr-pid').value=r.patientId;$('nr-did').value=r.drugId;fillPrescriberSelect();$('nr-pr').value=r.prescriberId||'';$('nr-sig').value=r.sig||'';$('nr-dir').value=r.sigText||'';$('nr-dir').dataset.auto='0';$('nr-qty').value=r.qty;$('nr-qty').dataset.touched='1';$('nr-days').value=r.days||'';$('nr-ref').value=r.refills??0;$('nr-date').value=r.written||today();$('nr-note').value=r.note||'';$('nr-auto').checked=!!r.autoRefill;$('nr-wait').checked=!!r.waitSince;$('nr-nosub').checked=!!r.noSub;nrUpdate()}
function newRxFor(pid,prid){nrReset();$('nr-pid').value=pid||'';if(prid){fillPrescriberSelect();$('nr-pr').value=prid}location.hash='new-rx';nrUpdate()}
$('nr-form').addEventListener('submit',async e=>{e.preventDefault();if(!need('enter'))return;const r=nrRx();const d=D(r.drugId);
  if(!r.patientId)return toast('Choose a patient');if(!r.drugId)return toast('Choose a drug');if(!r.prescriberId&&d&&d.ctrl)return toast('Controlled drugs need a prescriber');if(!r.sigText)return toast('Enter directions');if(!(r.qty>0))return toast('Enter a quantity');
  $('nr-save').disabled=true;const scanId=scanFile?await upload(scanFile):null;$('nr-save').disabled=false;
  const p=P(r.patientId);
  if(editing){const o=stamp({...S.rxs[editing.id]||editing,...r,scanId:scanId||editing.scanId||null,price:price(r.drugId,r.qty,r.patientId,editing.cash)},'Edited');save('rxs',o);audit('Rx edited','Rx '+rxNo(o));toast(`Rx ${rxNo(o)} updated`)}
  else{const mode=$('nr-mode').value,fillOn=$('nr-fillon').value;if(mode==='future'&&!fillOn)return toast('Pick the date to fill on');
    const o=stamp({...r,id:uid(),num:nextNum(),fill:0,status:mode==='queue'?'entry':'hold',fillOn:mode==='future'?fillOn:null,holdWhy:mode==='hold'?'Patient will call':mode==='future'?'Future fill (logged)':'',erxId:erxSrc,created:Date.now(),scanId,delivery:p&&p.delivery?{status:'pending'}:null,price:price(r.drugId,r.qty,r.patientId)},r.xferIn?`Transferred in from ${r.xferIn.pharmacy}`:erxSrc?'Entered from clinic e-prescription':'Entered');
    save('rxs',o);if(erxSrc&&S.erx[erxSrc])save('erx',{...S.erx[erxSrc],status:'accepted',rxId:o.id,acceptedAt:Date.now(),acceptedBy:ME.id});audit(r.xferIn?'Transfer in':'Rx entered','Rx '+o.num);toast(mode==='queue'?`Rx ${o.num} saved to the verify queue`:`Rx ${o.num} saved on hold`)}
  nrReset();location.hash='workflow'});
/* AI intake */
$('nr-scan').addEventListener('change',()=>{scanFile=$('nr-scan').files[0]||null;$('nr-scanprev').innerHTML='';if(scanFile&&/^image\//.test(scanFile.type)){const u=URL.createObjectURL(scanFile);$('nr-scanprev').innerHTML=`<img class="thumb" alt="Prescription preview" src="${u}">`}$('nr-ai').disabled=!scanFile||!/^image\//.test(scanFile.type)});
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
function bestMatch(items,text,key){const q=norm(text).split(' ').filter(w=>w.length>1);if(!q.length)return null;let best=null,bs=0;for(const x of items){const k=norm(key(x));const s=q.filter(w=>k.includes(w)).length/q.length;if(s>bs){bs=s;best=x}}return bs>=0.5?best:null}
$('nr-ai').addEventListener('click',async()=>{if(!ai||!scanFile)return;const out=$('nr-ai-out');out.textContent='Reading the prescription…';$('nr-ai').disabled=true;
  try{const v=await ai.json(`Read this handwritten, faxed or printed prescription. Return only JSON with these keys (use "" when not legible or not present, never guess): patient_name, patient_dob (YYYY-MM-DD), drug_name, strength, sig_code (pharmacy shorthand like "1 PO BID"), directions (plain English), quantity (number), days_supply (number), refills (number), prescriber_name, prescriber_licence, date_written (YYYY-MM-DD).`,{images:[scanFile],modelTier:'default'});
    const msg=[];const pt=bestMatch(list('patients'),v.patient_name,p=>`${p.first} ${p.last}`);if(pt){$('nr-pid').value=pt.id;msg.push('Patient matched: '+pname(pt))}else msg.push(`Patient "${v.patient_name||'?'}" not on file: add them in Patients`);
    const dr=bestMatch(list('drugs'),`${v.drug_name} ${v.strength}`,d=>`${d.name} ${d.strength}`);if(dr){$('nr-did').value=dr.id;msg.push('Drug matched: '+dname(dr))}else msg.push(`Drug "${v.drug_name||'?'} ${v.strength||''}" not in inventory`);
    const ps=bestMatch(list('prescribers'),v.prescriber_name,p=>p.name);if(ps){fillPrescriberSelect();$('nr-pr').value=ps.id;msg.push('Prescriber matched: '+ps.name)}else if(v.prescriber_name)msg.push(`Prescriber "${v.prescriber_name}" not on file`);
    if(v.sig_code)$('nr-sig').value=v.sig_code;$('nr-dir').value=v.directions||expandSig(v.sig_code,dr);$('nr-dir').dataset.auto='0';
    if(num(v.quantity)){$('nr-qty').value=num(v.quantity);$('nr-qty').dataset.touched='1'}if(num(v.days_supply))$('nr-days').value=num(v.days_supply);if(v.refills!==''&&v.refills!=null)$('nr-ref').value=num(v.refills);if(/^\d{4}-\d\d-\d\d$/.test(v.date_written||''))$('nr-date').value=v.date_written;
    out.textContent=msg.join(' · ')+'. Check every field against the original before saving.';nrUpdate()}
  catch(e){out.textContent=e&&e.code==='rate_limited'?'Too many requests; try again in a minute.':'Could not read it: '+(e&&(e.message||e.code))}
  $('nr-ai').disabled=false});

function newRxFromErx(x){nrReset();erxSrc=x.id;$('nr-pid').value=x.patientId||'';$('nr-did').value=x.drugId||'';fillPrescriberSelect();$('nr-pr').value=x.prescriberId||'';$('nr-sig').value=x.sig||'';$('nr-dir').value=x.sigText||expandSig(x.sig,D(x.drugId));$('nr-dir').dataset.auto='0';
  if(x.qty){$('nr-qty').value=x.qty;$('nr-qty').dataset.touched='1'}$('nr-days').value=x.days||'';$('nr-ref').value=x.refills||0;$('nr-date').value=ymd(new Date(x.t));$('nr-note').value=`e-Rx from ${(S.clinics[x.clinicId]||{}).name||'clinic'}${x.note?': '+x.note:''}`;$('nr-nosub').checked=!!x.noSub;location.hash='new-rx';nrUpdate();
  if(!x.patientId)toast(`Patient ${x.ptName} is not on file: add them, then pick them here`);if(!x.drugId)toast(`Pick the product for ${x.drugText}`)}
