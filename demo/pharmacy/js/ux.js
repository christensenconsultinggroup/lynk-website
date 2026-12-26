/* Workstation experience: store colours & display settings, sidebar counts, quick search, shortcuts,
   barcode scanning, alarm sounds, undo, sortable/exportable tables, patient snapshot, saved directions */

/* ---------- colours and display ---------- */
const THEMES={blue:['Blue','#0b4f8a'],teal:['Teal','#0f6e75'],green:['Pharmacy green','#13703f'],purple:['Purple','#5b3fa0'],red:['Red','#b0182a'],slate:['Slate','#34465c'],orange:['Orange','#a4500b']};
const PREF_DEF={accent:'store',mode:'auto',text:'100',density:'comfy',sound:'on',flash:'on'};
let PREF={...PREF_DEF};try{PREF={...PREF_DEF,...JSON.parse(lsGet('rx.prefs')||'{}')}}catch(e){}
if(PREF.accent!=='store')PREF.accent='store';
const savePref=o=>{PREF={...PREF,...o};lsSet('rx.prefs',JSON.stringify(PREF));applyPrefs()};
const AUTO_ACC=['blue','teal','green','purple','slate','orange'];
/* every store has its own colour: a saved one, or a distinct default by position (never inherited from another store) */
const storeAccent=sid=>{if(sid==='main'||!sid)return S.cfg.mainAccent||S.cfg.accent||'blue';const s=S.stores[sid]||{};if(s.accent)return s.accent;const ids=storeList().map(x=>x.id);const used=new Set(storeList().map(x=>x.id==='main'?(S.cfg.mainAccent||S.cfg.accent||'blue'):x.accent).filter(Boolean));const free=AUTO_ACC.filter(a=>!used.has(a));const i=Math.max(0,ids.indexOf(sid)-1);return free.length?free[i%free.length]:AUTO_ACC[(i+1)%AUTO_ACC.length]};
const hexOf=a=>THEMES[a]?THEMES[a][1]:/^#[0-9a-f]{6}$/i.test(a||'')?a:THEMES.blue[1];
function mix(hex,to,t){const n=parseInt(hex.slice(1),16),m=parseInt(to.slice(1),16);const c=[16,8,0].map(s=>Math.round(((n>>s)&255)*(1-t)+((m>>s)&255)*t));return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')}
const lum=hex=>{const n=parseInt(hex.slice(1),16);const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4};return 0.2126*f(n>>16&255)+0.7152*f(n>>8&255)+0.0722*f(n&255)};
function safeAccent(hex){let h=hex;let i=0;while(lum(h)>0.16&&i<12){h=mix(h,'#000000',0.12);i++}return h}/* keep white header text readable */
let lastAccent='';
function applyPrefs(){const root=document.documentElement;const a=storeAccent(curStore);const hex=safeAccent(hexOf(a));
  if(hex+PREF.mode!==lastAccent){lastAccent=hex+PREF.mode;let st=$('theme-css');if(!st){st=document.createElement('style');st.id='theme-css';document.head.appendChild(st)}
    st.textContent=`:root{--pr:light-dark(${hex},${mix(hex,'#ffffff',0.55)});--prbg:light-dark(${hex},${mix(hex,'#000000',0.55)});--prsoft:light-dark(${mix(hex,'#ffffff',0.9)},${mix(hex,'#0f1217',0.78)})}`;
    const logo=document.querySelector('.brand svg path');if(logo)logo.setAttribute('stroke',hex)}
  if(PREF.mode==='auto')delete root.dataset.theme;else root.dataset.theme=PREF.mode;
  document.body.style.zoom=PREF.text==='100'?'':String(num(PREF.text)/100);
  document.body.classList.toggle('compact',PREF.density==='compact')}
const swatches=(name,val,withStore)=>`<div class="sw" role="radiogroup" aria-label="Colour">${withStore?`<label class="swi"><input type="radio" name="${name}" value="store" ${val==='store'?'checked':''}><span class="dot" style="background:conic-gradient(${Object.values(THEMES).map(t=>t[1]).join(',')})"></span>Store colour</label>`:''}${Object.entries(THEMES).map(([k,[n,h]])=>`<label class="swi"><input type="radio" name="${name}" value="${k}" ${val===k?'checked':''}><span class="dot" style="background:${h}"></span>${n}</label>`).join('')}<label class="swi"><input type="radio" name="${name}" value="custom" ${/^#/.test(val||'')?'checked':''}><input type="color" id="${name}-hex" value="${/^#/.test(val||'')?val:'#0b4f8a'}" aria-label="Custom colour">Custom</label></div>`;
const swVal=name=>{const r=document.querySelector(`input[name="${name}"]:checked`);if(!r)return '';return r.value==='custom'?$(name+'-hex').value:r.value};
ACT.display=()=>{formDlg({title:'Display settings',top:`<p class="note" style="margin-top:0">These settings are for this device only. Colours belong to each store, so every store keeps its own.</p>`,
  rows:[[{id:'mode',label:'Light or dark',type:'select',options:[['auto','Match this device'],['light','Light'],['dark','Dark (evening shifts)']],value:PREF.mode},{id:'text',label:'Text size',type:'select',options:[['100','Normal'],['112','Large'],['125','Extra large']],value:PREF.text},{id:'density',label:'Layout',type:'select',options:[['comfy','Comfortable'],['compact','Compact: more on screen']],value:PREF.density}],
    [{id:'hands',label:'Touch / hands-free mode',type:'select',options:[['off','Off'],['on','On: bigger buttons, scan to complete fills, next Rx opens by itself']],value:PREF.hands||'off'}],
    [{id:'sound',label:'Sounds on scans and alerts',type:'select',options:[['on','On'],['off','Off']],value:PREF.sound},{id:'flash',label:'Flash the screen on a wrong scan',type:'select',options:[['on','On'],['off','Off']],value:PREF.flash}]],
  html:`<div class="panel" style="margin-top:14px"><h3>Store colours</h3><p class="note" style="margin-top:0">Each store has its own colour so staff always know which store they are working in. Changing one store never changes the others.</p><ul class="lines">${storeList().map(s=>`<li><span class="row"><span class="dot" style="background:${esc(safeAccent(hexOf(storeAccent(s.id))))}"></span><b>${esc(s.name)}</b></span>${can('setup')?`<button type="button" class="btn sm" data-fa="sc:${esc(s.id)}">Change</button>`:''}</li>`).join('')}</ul></div>`,
  buttons:[{act:'test',label:'Test sound'}],saveLabel:'Save',
  after:()=>{for(const e of $('f-b').querySelectorAll('#f-mode,#f-text,#f-density'))e.addEventListener('input',()=>{const v=fv();savePref({mode:v.mode,text:v.text,density:v.density})})},
  onAct:(a)=>{if(a==='test'){beep('ok');setTimeout(()=>beep('bad'),350)}if(a.startsWith('sc:'))ACT.storecolor(a.slice(3))},
  onSave:v=>{savePref({mode:v.mode,text:v.text,density:v.density,hands:v.hands,sound:v.sound,flash:v.flash});toast('Display settings saved on this device')}})};
ACT.storecolor=sid=>{if(!need('setup'))return;const s=store(sid);formDlg({after:()=>{const h=$('sc-acc-hex');if(h)h.addEventListener('input',()=>{document.querySelector('input[name="sc-acc"][value=custom]').checked=true})},title:'Colour · '+s.name,top:`<p class="note" style="margin-top:0">Used for the header, buttons and highlights whenever someone works in this store. Red is best kept for warnings, so it is not recommended.</p>${swatches('sc-acc',storeAccent(sid),false)}`,saveLabel:'Save colour',
  onSave:()=>{const a=swVal('sc-acc');if(!a){toast('Pick a colour');return false}if(sid==='main')saveCfg({mainAccent:a});else save('stores',{...S.stores[sid],accent:a});audit('Store colour changed',s.name);lastAccent='';toast('Colour saved for '+s.name);setTimeout(applyPrefs,50)}})};

/* ---------- sidebar counts ---------- */
function navCounts(){const m=r=>rxStore(r)===curStore,rs=list('rxs').filter(m),t=today();
  const c={workflow:[rs.filter(r=>['entry','verified','check'].includes(r.status)).length,rs.some(r=>r.waitSince&&['entry','verified','check'].includes(r.status))],
    counter:[rs.filter(r=>r.status==='ready'&&!r.delivery).length],schedule:[apptsOn(t).filter(a=>a.status==='booked').length],
    care:[typeof followUps==='function'?followUps(0).length:0,1],clinics:[list('erx').filter(x=>x.status==='sent').length,1],
    inventory:[lowStock().length,1],ordering:[typeof ordersDue==='function'?ordersDue().length:0,1],ops:[openTasks().length+(fridges().some(f=>tempsOn(t,f).some(badTemp))?1:0)],today:[0]};
  for(const a of document.querySelectorAll('#nav a')){const k=a.getAttribute('href').slice(1);let b=a.querySelector('.nb');const v=c[k];
    if(!v||!v[0]){if(b)b.remove();continue}if(!b){b=document.createElement('span');b.className='nb';a.appendChild(b)}b.textContent=v[0]>99?'99+':v[0];b.classList.toggle('hot',!!v[1]);a.setAttribute('aria-label',`${a.textContent.replace(/\d+\+?$/,'').trim()}, ${v[0]} waiting`)}}

/* ---------- quick search (Ctrl+K) ---------- */
const VIEW_NAMES=[['today','Today (morning huddle)'],['todo','To-do & messages'],['workflow','Workflow'],['new-rx','New prescription'],['counter','Counter & pickup'],['pos','Front store'],['patients','Patients'],['care','Patient care'],['schedule','Schedule'],['programs','Programs'],['services','Pharmacist services'],['inventory','Inventory'],['ordering','Ordering & wholesalers'],['drugdb','Drug database'],['clinics','Clinics'],['claims','Claims'],['reports','Reports & insights'],['ops','Operations'],['employees','Employees & time off'],['setup','Setup'],['owner','Owner dashboard'],['ordering','Ordering & wholesalers']];
let QK=[],QKi=0;
function qkRun(q){q=q.trim().toLowerCase();const out=[];const add=(kind,label,sub,go)=>out.push({kind,label,sub,go});const words=q.split(/\s+/).filter(Boolean);const hit=s=>words.every(w=>s.toLowerCase().includes(w));
  if(!q){VIEW_NAMES.slice(0,8).forEach(([h,n])=>add('Go to',n,'',()=>location.hash=h));return out}
  VIEW_NAMES.filter(([,n])=>hit(n)).forEach(([h,n])=>add('Go to',n,'',()=>location.hash=h));
  if(window.ezFindHits)ezFindHits(q).forEach(x=>{if(!out.some(o=>o.label===x.t))add(x.kind==='Page'?'Go to':x.kind,x.t,'',()=>ACT.ezrun(x.r.id))});
  if(hit('new prescription rx'))add('Action','New prescription','Alt+N',()=>location.hash='new-rx');
  if(hit('add patient new'))add('Action','Add a patient','',()=>ACT.patient());
  if(hit('scan barcode'))add('Action','Scan a barcode','F2',()=>ACT.scan());
  if(hit('display colour color dark theme'))add('Action','Display settings','',()=>ACT.display());
  const code=normCode(q);
  for(const r of list('rxs'))if(String(r.num)===q.replace(/^rx/i,'').split('-')[0]||rxNo(r)===q.replace(/^rx/i,'')){if(out.filter(x=>x.kind==='Prescription').length<6)add('Prescription','Rx '+rxNo(r)+' · '+dname(D(r.drugId)),pname(P(r.patientId))+' · '+STAGE[r.status],()=>ACT.rx(r.id))}
  list('patients').filter(p=>hit(`${p.first} ${p.last} ${p.phone} ${p.hcn} ${p.cert} ${p.cert2} ${p.dob}`)).sort((a,b)=>pname(a).localeCompare(pname(b))).slice(0,8).forEach(p=>add('Patient',pname(p),[fmtDate(p.dob),p.phone].filter(Boolean).join(' · '),()=>ACT.patient(p.id)));
  list('drugs').filter(d=>hit(`${d.name} ${d.strength} ${d.din} ${d.mfr} ${d.gen}`)||(code&&normCode(d.upc)===code)).slice(0,8).forEach(d=>add('Drug',dname(d)+' '+(d.form||''),`DIN ${d.din||'—'} · ${stock(d)} on hand`,()=>ACT.drug(d.id)));
  list('products').filter(x=>hit(`${x.name} ${x.cat}`)||(code&&normCode(x.upc)===code)).slice(0,6).forEach(x=>add('Product',x.name,`${money(x.price)} · ${pstock(x)} on hand`,()=>{location.hash='pos';SEG.ps='sell';posAddProduct(x)}));
  list('prescribers').filter(x=>hit(`${x.name} ${x.clinic} ${x.lic}`)).slice(0,5).forEach(x=>add('Prescriber',x.name,x.clinic||'',()=>ACT.prescriber(x.id)));
  list('clinics').filter(x=>hit(x.name)).slice(0,3).forEach(x=>add('Clinic',x.name,'',()=>location.hash='clinics'));
  return out.slice(0,30)}
function qkDraw(){const q=$('qk-in').value;QK=qkRun(q);QKi=Math.min(QKi,Math.max(0,QK.length-1));
  $('qk-list').innerHTML=QK.map((x,i)=>`<li role="option" id="qk-${i}" aria-selected="${i===QKi}" data-i="${i}"><span class="k">${esc(x.kind)}</span><span><b>${esc(x.label)}</b>${x.sub?`<br><small class="mute">${esc(x.sub)}</small>`:''}</span></li>`).join('')||'<li class="empty">Nothing matches. Try a name, Rx number, DIN, phone or barcode.</li>';
  $('qk-in').setAttribute('aria-activedescendant',QK.length?'qk-'+QKi:'');const s=$('qk-'+QKi);if(s)s.scrollIntoView({block:'nearest'})}
function qkGo(i){const x=QK[i];if(!x)return;$('dlg-qk').close();if($('dlg-f').open&&x.kind!=='Action')$('dlg-f').close();if($('dlg-rx').open)$('dlg-rx').close();x.go()}
ACT.search=()=>{const d=$('dlg-qk');$('qk-in').value='';QKi=0;qkDraw();if(!d.open)d.showModal();$('qk-in').focus()};
$('qk-in').addEventListener('input',()=>{QKi=0;qkDraw()});
$('qk-in').addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();QKi=Math.min(QK.length-1,QKi+1);qkDraw()}else if(e.key==='ArrowUp'){e.preventDefault();QKi=Math.max(0,QKi-1);qkDraw()}else if(e.key==='Enter'){e.preventDefault();qkGo(QKi)}});
$('qk-list').addEventListener('click',e=>{const li=e.target.closest('[data-i]');if(li)qkGo(Number(li.dataset.i))});

/* ---------- keyboard shortcuts ---------- */
const KEYS=[['Ctrl + K  or  /','Quick search: patients, Rx numbers, drugs, barcodes, screens'],['F2','Scan a barcode (or open scanner setup from there)'],['Alt + N','New prescription'],['Alt + T','Today (morning huddle)'],['Alt + W','Workflow'],['Alt + C','Counter & pickup'],['Alt + F','Front store'],['Alt + P','Patients'],['Alt + I','Inventory'],['Alt + S','Schedule'],['Alt + M','My queue on / off'],['Alt + Enter','In a prescription: do the main action (verify, fill, approve)'],['Ctrl + Enter','Save the open form'],['Ctrl + Z','Undo the last change (when offered)'],['Esc','Close a dialog or the menu'],['F1','Help for this screen'],['?','Show this list']];
const GO={KeyN:'new-rx',KeyT:'today',KeyW:'workflow',KeyC:'counter',KeyF:'pos',KeyP:'patients',KeyI:'inventory',KeyS:'schedule'};
const typing=e=>{const t=e.target;return t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))};
ACT.keys=()=>formDlg({title:'Keyboard shortcuts',html:`<table class="keys"><tbody>${KEYS.map(([k,t])=>`<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(t)}</td></tr>`).join('')}</tbody></table><p class="note">Any USB or Bluetooth barcode scanner works anywhere in the app: scan without clicking a box first.</p>`});
addEventListener('keydown',e=>{if(e.defaultPrevented)return;const mod=e.ctrlKey||e.metaKey;
  if(mod&&e.key.toLowerCase()==='k'){e.preventDefault();ACT.search();return}
  if(mod&&e.key==='Enter'&&$('dlg-f').open&&FD&&FD.onSave){e.preventDefault();$('f-form').requestSubmit();return}
  if(mod&&e.key.toLowerCase()==='z'&&UNDO.ready&&!typing(e)){e.preventDefault();doUndo();return}
  if(e.key==='F2'){e.preventDefault();ACT.scan();return}
  if(e.altKey&&!mod){if(e.code==='Enter'&&$('dlg-rx').open){const b=$('rx-f').querySelector('.btn.p:not(:disabled)');if(b){e.preventDefault();b.click()}return}
    if(e.code==='KeyM'){e.preventDefault();lsSet('rx.myq',lsGet('rx.myq')==='1'?'':'1');location.hash='workflow';soon();return}
    if(GO[e.code]&&myRole!=='clinic'){e.preventDefault();for(const d of document.querySelectorAll('dialog[open]'))d.close();location.hash=GO[e.code];return}}
  if(typing(e)||mod||e.altKey||document.querySelector('dialog[open]'))return;
  if(e.key==='/'){e.preventDefault();ACT.search()}else if(e.key==='?'){e.preventDefault();ACT.keys()}});

/* ---------- sounds and flash ---------- */
let AC=null;
function beep(kind){if(PREF.sound==='off')return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const seq=kind==='ok'?[[880,0.08]]:kind==='warn'?[[660,0.12],[520,0.16]]:[[220,0.18],[0,0.06],[220,0.18],[0,0.06],[220,0.25]];let t=AC.currentTime;
  for(const[f,d]of seq){if(f){const o=AC.createOscillator(),g=AC.createGain();o.type=kind==='bad'?'square':'sine';o.frequency.value=f;g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.18,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d+0.02)}t+=d}}catch(e){}}
function flash(kind){if(PREF.flash==='off')return;const f=$('flash');f.className='flash '+(kind||'bad');pop(f,true);clearTimeout(f._t);f._t=setTimeout(()=>pop(f,false),900)}
const alarm=(kind='bad',msg)=>{beep(kind);if(kind==='bad')flash('bad');if(msg){const f=$('flash');f.textContent=msg}else $('flash').textContent=''};
{const _n=autoNearMiss;const seen={};autoNearMiss=(r,code)=>{alarm('bad','WRONG PRODUCT: do not dispense');const k=r.id+'|'+code;if(seen[k]&&Date.now()-seen[k]<6e5)return;seen[k]=Date.now();return _n(r,code)}}
{const _rx=ACT.rx;const warned=new Set();ACT.rx=id=>{_rx(id);const r=S.rxs[id];if(r&&['entry','verified'].includes(r.status)&&!warned.has(id)){const al=dur(r.patientId,r.drugId,r.id);if(al.some(a=>a.lv==='a')){warned.add(id);beep('warn')}}}}

/* ---------- barcode scanner (keyboard-wedge scanners anywhere) ---------- */
const SCN_DEF={gap:60,min:4,term:'enter',prefix:'',suffix:'',fields:'type'};
let SCN={...SCN_DEF};try{SCN={...SCN_DEF,...JSON.parse(lsGet('rx.scanner')||'{}')}}catch(e){}
let SCB='',SCT=0,SCG=0,SCtimer=null,SCTEST=null;
function scanFinish(){let c=SCB;SCB='';SCG=0;clearTimeout(SCtimer);if(SCN.prefix&&c.startsWith(SCN.prefix))c=c.slice(SCN.prefix.length);if(SCN.suffix&&c.endsWith(SCN.suffix))c=c.slice(0,-SCN.suffix.length);c=c.trim();if(c.length>=SCN.min)handleScan(c)}
addEventListener('keydown',e=>{const now=performance.now();
  if(SCTEST&&$('dlg-f').open){if(e.key==='Escape')return;if(e.target.tagName==='BUTTON'&&e.key===' ')return;e.preventDefault();SCTEST.keys.push({k:e.key,t:now});clearTimeout(SCTEST.tm);SCTEST.tm=setTimeout(scanTestShow,e.key==='Enter'||e.key==='Tab'?60:400);return}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const field=e.target&&e.target.dataset&&e.target.dataset.scan;
  if(typing(e)&&field!=='global'&&!(SCN.fields==='lookup'&&e.target.type==='search'))return;
  const term=(e.key==='Enter'&&/enter|any/.test(SCN.term))||(e.key==='Tab'&&/tab|any/.test(SCN.term));
  if(term){if(SCB.length>=SCN.min&&SCG>=SCN.min-1&&now-SCT<SCN.gap*3){e.preventDefault();e.stopPropagation();if(typing(e)&&e.target.type==='search'){e.target.value=e.target.value.slice(0,Math.max(0,e.target.value.length-SCB.length))}scanFinish()}else SCB='';return}
  if(e.key.length!==1)return;
  if(now-SCT>SCN.gap){SCB='';SCG=0}else SCG++;SCB+=e.key;SCT=now;
  if(SCN.term==='auto'){clearTimeout(SCtimer);SCtimer=setTimeout(()=>{if(SCB.length>=SCN.min&&SCG>=SCN.min-1)scanFinish();else SCB=''},Math.max(120,SCN.gap*2))}},true);
/* scanner setup & test pad */
function scanTestShow(){const T=SCTEST;if(!T||!T.keys.length)return;const ks=T.keys;T.keys=[];const chars=ks.filter(x=>x.k.length===1);const last=ks[ks.length-1];const termKey=last.k==='Enter'?'Enter':last.k==='Tab'?'Tab':'none';
  const gaps=chars.slice(1).map((x,i)=>x.t-chars[i].t);const avg=gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:0,mx=gaps.length?Math.max(...gaps):0;const code=chars.map(x=>x.k).join('');
  const ok=chars.length>=SCN.min&&mx<=SCN.gap&&(SCN.term==='auto'||(termKey==='Enter'&&/enter|any/.test(SCN.term))||(termKey==='Tab'&&/tab|any/.test(SCN.term)));
  T.last={avg,mx,termKey,code};const f=scanFind(code);const what=f.drugs[0]?'Drug: '+dname(f.drugs[0]):f.products[0]?'Product: '+f.products[0].name:f.rxs[0]?'Prescription '+rxNo(f.rxs[0]):'Not on file';
  $('st-out').innerHTML=`<div class="alert ${ok?'o':'w'}">${ok?'✓ Recognized as a scan with the current settings.':'Not recognized as a scan with the current settings. Press “Use these readings” to adjust automatically.'}</div><dl class="kv"><dt>Read</dt><dd><b>${esc(code)||'—'}</b> (${chars.length} characters)${gtinOk(code)===false?' <span class="tag a">bad check digit</span>':gtinOk(code)?' <span class="tag o">valid UPC/EAN</span>':''}</dd><dt>Matches</dt><dd>${esc(what)}</dd><dt>Speed</dt><dd>${avg?Math.round(avg)+' ms between characters (slowest '+Math.round(mx)+' ms)':'—'}${avg>SCN.gap?' · slower than the current limit':''}</dd><dt>Ends with</dt><dd>${termKey==='none'?'nothing (no Enter or Tab)':termKey}</dd></dl>`;
  ok?beep('ok'):beep('warn')}
ACT.scansetup=()=>{if($('dlg-scan').open)$('dlg-scan').close();formDlg({title:'Barcode scanner setup',
  top:`<div class="grid g2" style="align-items:start"><div><h3 style="margin-bottom:6px">Connect your scanner</h3><ol class="steps"><li><b>USB:</b> plug it in. It works straight away, no driver needed.</li><li><b>Bluetooth:</b> put the scanner in pairing mode and pair it in the computer's or tablet's Bluetooth settings, like a keyboard. Use the scanner's <b>HID / keyboard mode</b> (the default on almost all scanners), not SPP/serial mode.</li><li>Make sure the scanner adds <b>Enter</b> (carriage return) after each code. Most do out of the box.</li><li>Keep the keyboard layout on the computer the same as the scanner's (e.g. both English US), or digits can come out wrong.</li><li>Bluetooth scanners with a memory (“batch” or “inventory” mode) can upload stored scans: open the screen you want, then press upload on the scanner.</li></ol></div>
  <div><h3 style="margin-bottom:6px">Test it</h3><p class="note" style="margin-top:0">Scan any barcode while this window is open.</p><div id="st-out" class="testpad" aria-live="polite"><p class="mute" style="margin:0">Waiting for a scan…</p></div></div></div><h3 style="margin:14px 0 6px">Settings for this device</h3>`,
  rows:[[{id:'gap',label:'Fastest a person types (ms between keys)',type:'number',value:SCN.gap},{id:'min',label:'Shortest code',type:'number',value:SCN.min},{id:'term',label:'Scanner ends each code with',type:'select',options:[['enter','Enter (most scanners)'],['tab','Tab'],['any','Enter or Tab'],['auto','Nothing: detect the pause']],value:SCN.term}],
    [{id:'prefix',label:'Strip this prefix',value:SCN.prefix,ph:'optional'},{id:'suffix',label:'Strip this suffix',value:SCN.suffix,ph:'optional'},{id:'fields',label:'Scans into search boxes',type:'select',options:[['type','Type into the box'],['lookup','Look up the item']],value:SCN.fields}]],
  buttons:[{act:'auto',label:'Use these readings'},{act:'sheet',label:'Print test barcodes'},{act:'reset',label:'Defaults'}],saveLabel:'Save settings',
  after:()=>{SCTEST={keys:[]};const d=$('dlg-f');const off=()=>{SCTEST=null;d.removeEventListener('close',off)};d.addEventListener('close',off);for(const id of['f-gap','f-min','f-term','f-prefix','f-suffix','f-fields'])$(id).addEventListener('focus',()=>{SCTEST=null});for(const id of['f-gap','f-min','f-term','f-prefix','f-suffix','f-fields'])$(id).addEventListener('blur',()=>{if($('dlg-f').open)SCTEST={keys:[]}})},
  onAct:a=>{if(a==='auto'){const L=SCTEST&&SCTEST.last;if(!L)return toast('Scan a barcode first');$('f-gap').value=Math.max(30,Math.ceil(L.mx*1.6/5)*5);$('f-term').value=L.termKey==='Enter'?'enter':L.termKey==='Tab'?'tab':'auto';toast('Adjusted: press Save settings')}
    if(a==='reset'){for(const[k,v]of Object.entries(SCN_DEF))$('f-'+k).value=v}
    if(a==='sheet')scanSheet()},
  onSave:v=>{SCN={gap:Math.max(15,num(v.gap)||60),min:Math.max(2,num(v.min)||4),term:v.term,prefix:v.prefix,suffix:v.suffix,fields:v.fields};lsSet('rx.scanner',JSON.stringify(SCN));SCTEST=null;toast('Scanner settings saved on this device')}})};
function scanSheet(){if(!jsPDFok())return;const doc=letter();let y=pdfHeader(doc,'Scanner test sheet','Scan each code with the Barcode scanner setup window open, or on the matching screen.');
  const items=[];const ds=list('drugs').filter(d=>d.upc).slice(0,4);for(const d of ds)items.push([`Drug barcode · ${dname(d)}`,String(d.upc)]);const ps=list('products').filter(x=>x.upc).slice(0,3);for(const x of ps)items.push([`Front-store product · ${x.name}`,String(x.upc)]);
  const r=list('rxs').find(r=>r.status==='ready');if(r)items.push([`Prescription bag · Rx ${rxNo(r)}`,rxCode(r)]);if(!items.length)items.push(['Sample code','0123456789012']);
  for(const[t,c]of items){if(y>9.6){doc.addPage();y=0.8}doc.setFont('helvetica','bold');doc.setFontSize(11);doc.text(t,0.6,y);c128PDF(doc,c,0.6,y+0.12,Math.min(3.2,0.012*c128bits(c).length+0.4),0.55);doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text(c,0.6,y+0.85);y+=1.25}
  saveFile('scanner-test-sheet.pdf',doc.output('blob'),'Test sheet saved: print it and scan')}
const VIEW_SCAN={};
function scanFind(code){const n=normCode(code),out={drugs:[],products:[],rxs:[]};if(!n)return out;
  out.drugs=list('drugs').filter(d=>(d.upc&&normCode(d.upc)===n)||(d.din&&normCode(d.din)===n));
  out.products=list('products').filter(x=>x.upc&&normCode(x.upc)===n);
  const m=String(code).trim().toUpperCase().match(/^(?:RX)?(\d{5,8})(?:-(\d+))?$/);
  if(m&&!out.drugs.length&&!out.products.length){const fill=num(m[2]||0);out.rxs=list('rxs').filter(r=>String(r.num)===m[1]&&(m[2]==null||num(r.fill)===fill)&&!r.owingOf).sort((a,b)=>num(b.fill)-num(a.fill)).slice(0,1)}
  return out}
function handleScan(code){code=String(code).trim();const f=scanFind(code),v=route();
  if($('dlg-rx').open&&$('rx-scan')){$('rx-scan').value=code;$('rx-scan').dispatchEvent(new Event('input',{bubbles:true}));const r=S.rxs[openRx],d=r&&D(r.drugId);const ok=d&&[d.upc,d.din].filter(Boolean).map(normCode).includes(normCode(code));
    $('rx-scanmsg').innerHTML=ok?'<b class="ok-t">✓ Correct product scanned. Count and complete the fill.</b>':`<b class="low">Wrong product: ${esc(code)} does not match ${esc(dname(d))}. Do not dispense.</b>`;if(ok)beep('ok');else if(r)autoNearMiss(r,code);return}
  if($('dlg-f').open&&FD&&FD.onScan){FD.onScan(code,f);return}
  if(document.querySelector('dialog[open]:not(#dlg-scan)'))return toast('Close the open window, then scan again');
  if(VIEW_SCAN[v]&&VIEW_SCAN[v](code,f))return;
  if($('dlg-scan').open)$('dlg-scan').close();
  const rx=f.rxs[0];
  if(v==='pos'&&SEG.ps==='sell'){if(f.products.length){beep('ok');posAddProduct(f.products[0]);return}if(rx){beep('ok');POS.pid=rx.patientId;ACT.posrx();toast('Added ready prescriptions for '+pname(P(rx.patientId)));return}if(f.drugs.length){beep('warn');toast('That is a prescription drug: dispense it through the workflow');return}}
  if(rx&&(v==='counter'||v==='pos')){if(rx.status==='ready'){beep('ok');if(v==='counter')ACT.checkout(rx.patientId);return}}
  if(v==='inventory'&&f.drugs.length===1){beep('ok');ACT.drug(f.drugs[0].id);setTimeout(()=>{const e=$('f-recv');if(e)e.focus()},50);return}
  if(f.drugs.length+f.products.length+f.rxs.length===0){const ck=gtinOk(code);beep('bad');return scanUnknown(code,ck)}
  beep('ok');scanResult(code,f)}
function scanResult(code,f){const rows=[];
  for(const d of f.drugs)rows.push(`<li><span><b>${esc(dname(d))} ${esc(d.form||'')}</b><br><small class="mute">Drug · DIN ${esc(d.din||'—')} · ${esc(d.mfr||'')} · ${esc(stock(d))} on hand · pack ${esc(d.pack||'—')}</small></span><span class="row"><button type="button" class="btn sm" data-fa="drug:${esc(d.id)}">Open</button><button type="button" class="btn sm p" data-fa="recv:${esc(d.id)}">Receive stock</button></span></li>`);
  for(const x of f.products)rows.push(`<li><span><b>${esc(x.name)}</b><br><small class="mute">Front store · ${money(x.price)} · ${esc(pstock(x))} on hand</small></span><span class="row"><button type="button" class="btn sm" data-fa="prod:${esc(x.id)}">Open</button><button type="button" class="btn sm p" data-fa="sell:${esc(x.id)}">Sell</button></span></li>`);
  for(const r of f.rxs)rows.push(`<li><span><b>Rx ${esc(rxNo(r))} · ${esc(pname(P(r.patientId)))}</b><br><small class="mute">${esc(dname(D(r.drugId)))} · ${esc(STAGE[r.status])}</small></span><span class="row"><button type="button" class="btn sm" data-fa="rx:${esc(r.id)}">Open</button>${r.status==='ready'?`<button type="button" class="btn sm p" data-fa="pick:${esc(r.patientId)}">Check out</button><button type="button" class="btn sm" data-fa="posrx:${esc(r.patientId)}">Sell at till</button>`:''}</span></li>`);
  formDlg({title:'Scanned '+code,html:`<ul class="lines">${rows.join('')}</ul>`,onAct:a=>{const[k,id]=[a.split(':')[0],a.slice(a.indexOf(':')+1)];$('dlg-f').close();
    if(k==='drug')ACT.drug(id);if(k==='recv'){ACT.drug(id);setTimeout(()=>{const e=$('f-recv');if(e)e.focus()},50)}if(k==='prod')ACT.product(id);if(k==='sell'){location.hash='pos';SEG.ps='sell';posAddProduct(PR(id))}if(k==='rx')ACT.rx(id);if(k==='pick'){location.hash='counter';SEG.ct='pickup';setTimeout(()=>ACT.checkout(id),60)}if(k==='posrx'){location.hash='pos';SEG.ps='sell';POS.pid=id;ACT.posrx()}}})}
function scanUnknown(code,ck){formDlg({title:'Unknown barcode',top:`<p class="note" style="margin-top:0">Nothing on file has barcode, DIN or Rx number <b>${esc(code)}</b>.${ck===false?' <b class="low">The check digit is wrong: this may be a bad scan. Scan again.</b>':''}</p>`,buttons:[{act:'drug',label:'Add as a drug'},{act:'prod',label:'Add as a front-store product',cls:'p'}],
  onAct:a=>{$('dlg-f').close();if(a==='drug'){ACT.drug();setTimeout(()=>{$('f-upc').value=code},30)}if(a==='prod'){ACT.product();setTimeout(()=>{$('f-upc').value=code},30)}}})}
ACT.scan=()=>{const d=$('dlg-scan');$('sc-in').value='';$('sc-msg').textContent='';$('sc-cam').hidden=!('BarcodeDetector' in window)&&!(ai&&aiImages);if(!d.open)d.showModal();$('sc-in').focus()};
$('sc-in').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const c=$('sc-in').value.trim();if(c){$('dlg-scan').close();handleScan(c)}}});
$('sc-go').addEventListener('click',()=>{const c=$('sc-in').value.trim();if(c){$('dlg-scan').close();handleScan(c)}});
$('sc-photo').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;const msg=$('sc-msg');msg.textContent='Reading the barcode…';let code='';
  try{if('BarcodeDetector' in window){const bd=new BarcodeDetector();const bmp=await createImageBitmap(f);const r=await bd.detect(bmp);if(r[0])code=r[0].rawValue}}catch(x){}
  if(!code&&ai&&aiImages){try{const v=await ai.json('Read the barcode number printed under the barcode (UPC, EAN or GTIN digits) in this photo. Return only JSON {"code":"digits or empty"}. Never guess digits you cannot read.',{images:[f],modelTier:'default'});code=String(v.code||'').replace(/\D/g,'')}catch(x){}}
  e.target.value='';if(!code){msg.textContent='No barcode found. Hold the camera closer, keep it flat and try again, or type the number.';beep('bad');return}$('sc-in').value=code;msg.textContent='Found '+code;$('dlg-scan').close();handleScan(code)});

/* ---------- undo for routine changes ---------- */
const UNDO={rec:null,ready:null,t:0};const UNSAFE=new Set(['ledger','claims','sales','drugs','lots','products','compounds','doses','oat','clock','returns','orders','incidents','temps','vax','licences']);
{const _s=save,_d=del;
  save=function(col,o){if(UNDO.rec&&col!=='audit'){const k=col+'/'+o.id;if(!UNDO.rec.ch.has(k))UNDO.rec.ch.set(k,[col,o.id,S[col][o.id]?clean(S[col][o.id]):undefined])}else if(UNDO.rec&&col==='audit')UNDO.rec.label=o.act+(o.ref?' · '+o.ref:'');const r=_s(col,o);if(UNDO.rec)undoSoon();return r};
  del=function(col,id){if(UNDO.rec&&col!=='audit'){const k=col+'/'+id;if(!UNDO.rec.ch.has(k)&&S[col][id])UNDO.rec.ch.set(k,[col,id,clean(S[col][id])])}const r=_d(col,id);if(UNDO.rec)undoSoon();return r}}
const undoStart=()=>{if(UNDO.applying)return;UNDO.rec={ch:new Map(),label:''}};
addEventListener('pointerdown',undoStart,true);addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')undoStart()},true);
let undoT;function undoSoon(){clearTimeout(undoT);const rec=UNDO.rec;undoT=setTimeout(()=>{if(!rec||!rec.ch.size)return;if([...rec.ch.values()].some(([c])=>UNSAFE.has(c)))return;UNDO.ready=rec;if(!rec.label){const c=[...rec.ch.values()][0];const x=S[c[0]][c[1]]||c[2]||{};rec.label=c[0]==='rxs'?`Rx ${rxNo(x)} updated`+((x.hist||[]).length?': '+x.hist[x.hist.length-1].e:''):(COL_LABEL[c[0]]||c[0])+' updated'}$('undo-t').textContent=rec.label;pop($('undo'),true);clearTimeout(UNDO.t);UNDO.t=setTimeout(()=>{pop($('undo'),false);UNDO.ready=null},9000)},250)}
function doUndo(){const rec=UNDO.ready;if(!rec)return;UNDO.ready=null;pop($('undo'),false);UNDO.applying=true;UNDO.rec=null;
  try{for(const[col,id,prev]of[...rec.ch.values()].reverse()){if(prev===undefined)del(col,id);else save(col,prev)}audit('Undone',rec.label||'last change');toast('Undone: '+(rec.label||'last change'))}finally{UNDO.applying=false}
  if($('dlg-rx').open&&openRx&&!S.rxs[openRx])$('dlg-rx').close();else if($('dlg-rx').open)drawRx(true)}
$('undo-b').addEventListener('click',e=>{e.stopPropagation();doUndo()});

/* ---------- patient snapshot (beside every prescription) ---------- */
function ptSnapHTML(pid,exceptRx){const p=P(pid);if(!p)return '';const meds=activeMeds(pid,exceptRx).filter(r=>r.status!=='cancelled').slice(0,10);const ci=cardIssues(p);
  const lv=k=>{const v=latestV(pid,k);return v?`${v.value}${v.value2?'/'+v.value2:''}`:''};const bp=lv('Blood pressure'),a1c=lv('A1C'),inr=lv('INR'),cr=crclOf(p),w=weightOf(p);
  const vit=[w?`${w} kg`:'',bp?`BP ${bp}`:'',a1c?`A1C ${a1c}%`:'',inr?`INR ${inr}`:'',cr?`CrCl ${Math.round(cr.v)} mL/min`:'',p.preg?{pregnant:'Pregnant',breastfeeding:'Breastfeeding',planning:'Planning pregnancy'}[p.preg]:''].filter(Boolean);
  return `<div class="snap"><h3>Patient snapshot</h3>${ci.map(x=>`<div class="alert ${x.lv}">${esc(x.t)}</div>`).join('')}
  <dl class="kv"><dt>Age</dt><dd>${esc(ageOf(p.dob)??'—')}${p.sex?' · '+esc(p.sex):''}</dd>${vit.length?`<dt>Vitals</dt><dd>${esc(vit.join(' · '))}</dd>`:''}<dt>Conditions</dt><dd>${esc(p.conditions||'None recorded')}</dd>
  <dt>Coverage</dt><dd>${esc([p.plan||'Cash',p.plan2,p.plan3].filter(Boolean).join(' + '))}${p.cert?` <small class="mute">#${esc(p.cert)}</small>`:''}</dd>${num(p.balance)>0?`<dt>Owes</dt><dd class="low">${money(p.balance)}</dd>`:''}</dl>
  <h4>Current medications (${meds.length})</h4>${meds.length?`<ul class="mini">${meds.map(r=>{const d=D(r.drugId);return `<li><b>${esc(dname(d))}</b> · ${esc(r.sigText||r.sig||'')}<br><small class="mute">Last filled ${esc(fmtDate(r.filledOn)||'not yet')}${r.days?' · '+esc(r.days)+' days':''}</small></li>`}).join('')}</ul>`:'<p class="note" style="margin:0">No other active medications.</p>'}</div>`}

/* ---------- saved directions (custom sig shortcuts) ---------- */
const savedSigs=()=>S.cfg.sigs||[];
{const _e=expandSig;expandSig=function(code,d){const c=String(code||'').trim();const hit=savedSigs().find(x=>x.code&&x.code.toUpperCase()===c.toUpperCase());if(hit)return hit.text;
  const tk=c.split(/\s+/).map(t=>{const h=savedSigs().find(x=>x.code&&x.code.toUpperCase()===t.toUpperCase());return h?h.text.replace(/\s+/g,'\u00a0'):t});return _e(tk.join(' '),d).replace(/\u00a0/g,' ')}}
function sigList(){let dl=$('sigcodes');if(!dl){dl=document.createElement('datalist');dl.id='sigcodes';document.body.appendChild(dl);$('nr-sig').setAttribute('list','sigcodes')}dl.innerHTML=savedSigs().map(x=>`<option value="${esc(x.code)}">${esc(x.text)}</option>`).join('')}
ACT.sig=i=>{if(!need('setup'))return;const ss=savedSigs().slice(),x=ss[i]||{};formDlg({title:x.code?'Saved direction · '+x.code:'New saved direction',canDel:i!=null&&!!ss[i],
  rows:[[{id:'code',label:'Shortcut',value:x.code,req:1,ph:'e.g. MET1'},{type:'html',html:''}],{id:'text',label:'Expands to',value:x.text,req:1,ph:'Take 1 tablet by mouth twice daily with breakfast and supper'}],
  onSave:v=>{if(!v.code||!v.text){toast('Enter a shortcut and its directions');return false}const n={code:v.code.toUpperCase().replace(/\s+/g,''),text:v.text};if(ss[i])ss[i]=n;else ss.push(n);saveCfg({sigs:ss});audit('Saved direction',n.code)},del:()=>{ss.splice(i,1);saveCfg({sigs:ss})}})};
const sigsHTML=()=>`<div class="card" style="max-width:860px;margin-top:14px"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h3>Saved directions</h3><button class="btn sm p" data-a="sig">+ Add shortcut</button></div><p class="note" style="margin-top:0">Type a shortcut in the sig box and it expands to your full wording. Standard codes (1 PO BID, QHS, PRN…) keep working.</p>${savedSigs().length?`<ul class="lines">${savedSigs().map((x,i)=>`<li><span><b>${esc(x.code)}</b><br><small class="mute">${esc(x.text)}</small></span><button class="btn sm" data-a="sig" data-id="${i}">Edit</button></li>`).join('')}</ul>`:'<p class="mute">No saved directions yet.</p>'}</div>`;

/* ---------- sortable, exportable tables ---------- */
const TSORT=JSON.parse(lsGet('rx.tsort')||'{}');
const cellText=td=>{if(!td)return '';const c=td.cloneNode(true);for(const x of c.querySelectorAll('button,.btn,svg,script'))x.remove();for(const i of td.querySelectorAll('input,select,textarea')){}let t='';const ins=td.querySelectorAll('input:not([type=checkbox]),select,textarea');if(ins.length)t=[...ins].map(i=>i.tagName==='SELECT'?(i.selectedOptions[0]||{}).textContent||'':i.value).join(' ');
  for(const br of c.querySelectorAll('br'))br.replaceWith(' · ');return (c.textContent.replace(/\s+/g,' ').trim()+(t?' '+t:'')).replace(/^ · | · $/g,'').trim()};
const sortVal=s=>{const t=String(s).trim();if(!t||t==='—')return[2,''];const m=t.match(/^[−-]?\$?\s?[−-]?[\d,]*\.?\d+/);if(m&&!/^\d{4}-\d{2}-\d{2}/.test(t)&&!/^[A-Za-z]/.test(t))return[0,parseFloat(m[0].replace(/[$,\s]/g,'').replace('−','-'))];
  if(/^(\d{4}-\d{2}-\d{2})|^[A-Z][a-z]{2} \d{1,2}, \d{4}|^[A-Z][a-z]{2} \d{1,2},? \d{1,2}:\d{2}/.test(t)){const d=Date.parse(t.split(' · ')[0]);if(!isNaN(d))return[0,d]}return[1,t.toLowerCase()]};
function tableKey(tb){const sec=tb.closest('section,dialog');const tabs=sec&&sec.querySelector('.seg [aria-selected=true]');const all=sec?[...sec.querySelectorAll('table')]:[];return (sec?sec.id:'x')+'|'+(tabs?tabs.dataset.tab:'')+'|'+all.indexOf(tb)}
function heads(tb){const h=tb.tHead&&tb.tHead.rows[0];return h?[...h.cells]:[]}
function sortable(tb){const b=tb.tBodies[0];if(!b||!tb.tHead||tb.classList.contains('nosort'))return false;const rows=[...b.rows];if(rows.length<2)return false;return !rows.some(r=>r.cells.length!==heads(tb).length||[...r.cells].some(c=>c.colSpan>1))}
function sortTable(tb,ci,dir){const b=tb.tBodies[0];const rows=[...b.rows];const val=r=>sortVal(cellText(r.cells[ci]));rows.sort((x,y)=>{const a=val(x),c=val(y);if(a[0]!==c[0])return a[0]-c[0];return (a[1]<c[1]?-1:a[1]>c[1]?1:0)*dir});for(const r of rows)b.appendChild(r);
  heads(tb).forEach((h,i)=>{h.setAttribute('aria-sort',i===ci?(dir>0?'ascending':'descending'):'none')});const s=tb._tt&&tb._tt.querySelector('.ss');if(s)s.value=ci+':'+dir}
function tableData(tb,vis){const hs=heads(tb).map(cellText);const idx=hs.map((h,i)=>h?i:-1).filter(i=>i>=0);const rows=[...tb.tBodies].flatMap(b=>[...b.rows]).filter(r=>!r.querySelector('td.empty')&&!(vis&&r.style.display==='none')).map(r=>[...r.cells]).map(cs=>cs.length===hs.length?idx.map(i=>cellText(cs[i])):[cs.map(cellText).join(' ')]);return{cols:idx.map(i=>hs[i]),rows}}
function tableTitle(tb){const sec=tb.closest('section,dialog');const h=sec&&(sec.querySelector('h1')||sec.querySelector('h2'));const tab=sec&&sec.querySelector('.seg [aria-selected=true]');const near=tb.closest('.card,.panel');const h3=near&&near.querySelector('h3');return [h&&h.textContent.trim(),tab&&tab.textContent.trim(),h3&&h3.textContent.trim()].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join(' · ')||'Report'}
const fileSafe=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'export';
function exportRows(title,cols,rows,kind){if(kind==='csv')return saveFile(`${fileSafe(title)}-${today()}.csv`,toCSV([cols,...rows]),'CSV saved');return savePDFTable(title,cols,rows)}
function savePDFTable(title,cols,rows,sub){if(!jsPDFok())return;const land=cols.length>5;const doc=letter(land);let y=pdfHeader(doc,title,sub||`${store(curStore).name} · ${new Date().toLocaleString()} · ${rows.length} row${rows.length==1?'':'s'}`);
  const fs=cols.length>9?7:8;doc.setFontSize(fs);const TW=doc.internal.pageSize.getWidth()-1;const sample=rows.slice(0,300);
  const minW=cols.map((c,i)=>Math.min(1.6,Math.max(doc.getTextWidth(String(c).split(' ').sort((a,b)=>b.length-a.length)[0]||''),...sample.map(r=>Math.max(0,...String(r[i]??'').split(/\s+/).map(w=>doc.getTextWidth(w)))))+0.12));
  const len=cols.map((c,i)=>Math.min(40,Math.max(String(c).length,...sample.map(r=>String(r[i]??'').length),4)));const tot=len.reduce((a,b)=>a+b,0);
  let w=cols.map((c,i)=>Math.max(minW[i],TW*len[i]/tot));const sum=w.reduce((a,b)=>a+b,0);if(sum>TW){const extra=w.map((x,i)=>x-minW[i]),ex=extra.reduce((a,b)=>a+b,0),over=sum-TW;w=w.map((x,i)=>ex>0?x-over*extra[i]/ex:x*TW/sum)}
  table(doc,y,cols.map((c,i)=>[String(c),w[i]/TW]),rows,{fs});return saveFile(`${fileSafe(title)}-${today()}.pdf`,doc.output('blob'),'PDF saved')}
const FILT={};let filtFocus=null;
const catWords=/manufacturer|maker|supplier|wholesaler|category|type|status|form|store|payer|plan|schedule|class|role|channel|result|kind|stage|severity|harm|fridge|vaccine|service/i;
const cellKey=t=>String(t).split(' · ')[0].trim();
function catCols(tb){const hs=heads(tb).map(cellText);const rows=[...tb.tBodies[0].rows].filter(r=>r.cells.length===hs.length);if(rows.length<4)return[];const out=[];
  hs.forEach((h,i)=>{if(!h)return;const vals=rows.map(r=>cellKey(cellText(r.cells[i]))).filter(Boolean);const u=[...new Set(vals)];const cw=catWords.test(h);if(u.length<2||u.length>40||u.length>vals.length*(cw?0.9:0.7)||u.some(x=>x.length>40)||vals.filter(v=>/^[-+$\d.,%\s]+$/.test(v)).length>vals.length*0.5)return;out.push({i,h,u:u.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),score:catWords.test(h)?2:1})});
  return out.sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,4).sort((a,b)=>a.i-b.i)}
function applyFilter(tb,key){const F=FILT[key];const rows=[...tb.tBodies[0].rows];let shown=0,total=0;
  for(const r of rows){if(r.querySelector('td.empty')){continue}total++;let ok=true;if(F){if(F.q){const t=r.textContent.toLowerCase()+' '+[...r.querySelectorAll('input,select')].map(i=>i.tagName==='SELECT'?(i.selectedOptions[0]||{}).textContent:i.value).join(' ').toLowerCase();ok=F.q.toLowerCase().split(/\s+/).every(w=>t.includes(w))}
    if(ok&&F.sel)for(const[ci,v]of Object.entries(F.sel))if(v&&r.cells[ci]&&cellKey(cellText(r.cells[ci]))!==v){ok=false;break}}r.style.display=ok?'':'none';if(ok)shown++}
  const c=tb._tt&&tb._tt.querySelector('.fcount');if(c)c.textContent=F&&(F.q||Object.values(F.sel||{}).some(Boolean))?`${shown} of ${total}`:''}
function enhanceTables(){for(const tb of document.querySelectorAll('section:not([hidden]) table, dialog[open] table')){if(tb.classList.contains('keys')||tb.classList.contains('notools')||tb.closest('.label,.lblbox'))continue;
  const key=tableKey(tb);const can=sortable(tb);const nrows=tb.tBodies[0]?tb.tBodies[0].rows.length:0;
  if(!tb._tt){const wrap=tb.closest('.tw')||tb;const bar=document.createElement('div');bar.className='tt';tb._tt=bar;const F=FILT[key]||{q:'',sel:{}};const cats=can?catCols(tb):[];
    bar.innerHTML=`${nrows>=4?`<input type="search" class="fq" placeholder="Filter…" aria-label="Filter this table" value="${esc(F.q||'')}">`:''}${cats.map(c=>`<select class="fs" data-ci="${c.i}" aria-label="Filter by ${esc(c.h)}"><option value="">All ${esc(c.h.toLowerCase())}</option>${c.u.map(v=>`<option ${F.sel&&F.sel[c.i]===v?'selected':''}>${esc(v)}</option>`).join('')}</select>`).join('')}<span class="fcount mute"></span><span class="sp"></span>${can?`<select class="ss" aria-label="Sort this table"><option value="">Sort…</option>${heads(tb).map((h,i)=>{const t=cellText(h);return t?`<option value="${i}:1">${esc(t)} (A–Z, low–high)</option><option value="${i}:-1">${esc(t)} (Z–A, high–low)</option>`:''}).join('')}</select>`:''}`;
    wrap.parentNode.insertBefore(bar,wrap);
    bar.addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(!b)return;const d=tableData(tb,true);if(!d.rows.length)return toast('Nothing to export');exportRows(tableTitle(tb),d.cols,d.rows,b.dataset.x)});
    const s=bar.querySelector('.ss');if(s)s.addEventListener('input',()=>{if(!s.value)return;const[ci,dir]=s.value.split(':').map(Number);TSORT[key]=[ci,dir];lsSet('rx.tsort',JSON.stringify(TSORT));sortTable(tb,ci,dir)});
    const q=bar.querySelector('.fq');if(q){q.addEventListener('input',()=>{FILT[key]={...(FILT[key]||{sel:{}}),q:q.value};applyFilter(tb,key)});q.addEventListener('focus',()=>filtFocus=key);q.addEventListener('blur',()=>{setTimeout(()=>{if(filtFocus===key&&document.activeElement!==q&&document.activeElement===document.body)return;if(document.activeElement!==q)filtFocus=null},0)});if(filtFocus===key&&(document.activeElement===document.body||!document.activeElement)){q.focus();q.setSelectionRange(q.value.length,q.value.length)}}
    for(const f of bar.querySelectorAll('.fs'))f.addEventListener('input',()=>{const F2=FILT[key]||{q:'',sel:{}};F2.sel={...(F2.sel||{}),[f.dataset.ci]:f.value};FILT[key]=F2;applyFilter(tb,key)});
    if(can)heads(tb).forEach((h,i)=>{if(!cellText(h))return;h.classList.add('sorth');h.tabIndex=0;h.setAttribute('aria-sort','none');const go=()=>{const cur=TSORT[key];const dir=cur&&cur[0]===i?-cur[1]:1;TSORT[key]=[i,dir];lsSet('rx.tsort',JSON.stringify(TSORT));sortTable(tb,i,dir)};h.addEventListener('click',go);h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})})}
  if(can&&TSORT[key]&&[...tb.tBodies[0].rows].some(r=>!r._s)){const[ci,dir]=TSORT[key];if(ci<heads(tb).length)sortTable(tb,ci,dir);for(const r of tb.tBodies[0].rows)r._s=1}
  if(tb.tBodies[0])applyFilter(tb,key)}}
let enhT;new MutationObserver(()=>{clearTimeout(enhT);enhT=setTimeout(enhanceTables,30)}).observe(document.body,{childList:true,subtree:true});

/* ---------- header buttons & ticking timers ---------- */
$('hd-search').addEventListener('click',()=>ACT.search());$('hd-help').addEventListener('click',()=>ACT.help());$('hd-scan').addEventListener('click',()=>ACT.scan());$('hd-display').addEventListener('click',()=>ACT.display());$('hd-keys').addEventListener('click',()=>ACT.keys());
setInterval(()=>{if(!document.querySelector('dialog[open]')&&['workflow','today','counter'].includes(route()))soon()},60000);
const waitMin=r=>r.waitSince?Math.max(0,Math.floor((Date.now()-r.waitSince)/60000)):null;

{const _pf=ACT.posfind;ACT.posfind=()=>{const q=$('pos-scan').value.trim();const f=scanFind(q);
  if(!f.products.length&&f.rxs[0]){const r=f.rxs[0];$('pos-scan').value='';if(r.status!=='ready'){beep('warn');toast(`Rx ${rxNo(r)} is not ready (${STAGE[r.status]})`);return}beep('ok');POS.pid=r.patientId;ACT.posrx();toast('Added ready prescriptions for '+pname(P(r.patientId)));return}
  if(!f.products.length&&f.drugs.length){beep('warn');toast('That barcode is a prescription drug: dispense it through the workflow');$('pos-scan').value='';return}
  if(f.products.length)beep('ok');else if(/^\d{8,14}$/.test(q)){beep('bad');$('pos-scan').value='';return scanUnknown(q,gtinOk(q))}return _pf()}}
