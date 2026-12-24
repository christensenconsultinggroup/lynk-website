/* Compliance foundation shared by Lynk Supply and Lynk Books.
   Staff accounts tied to the platform sign-in, roles taken from the staff list, signature PINs (re-entry at each signature),
   record history (who, when, old value, new value, reason), a hash-chained audit trail that shows any later edit or deletion,
   reasons for change, idle lock and access reviews.
   Limits: the platform enforces access by sharing level (viewer, contributor, editor, owner); app roles are enforced in the app.
   The chain makes tampering detectable; it does not make records impossible to change. Nothing here is a certification. */

/* ---------- SHA-256 (synchronous, so it can run inside save) ---------- */
const sha256=(()=>{const P=[];for(let n=2;P.length<64;n++)if(P.every(p=>n%p))P.push(n);const fr=x=>(x-Math.floor(x))*2**32>>>0;
  const K=P.map(p=>fr(Math.cbrt(p))),H0=P.slice(0,8).map(p=>fr(Math.sqrt(p))),r=(x,n)=>(x>>>n)|(x<<(32-n));
  return s=>{const m=new TextEncoder().encode(String(s)),l=m.length,n=((l+9+63)>>6)<<6,w=new Uint8Array(n);w.set(m);w[l]=0x80;const dv=new DataView(w.buffer);dv.setUint32(n-4,(l*8)>>>0);dv.setUint32(n-8,Math.floor(l*8/2**32));
    let h=H0.slice();const W=new Uint32Array(64);
    for(let i=0;i<n;i+=64){for(let t=0;t<16;t++)W[t]=dv.getUint32(i+t*4);for(let t=16;t<64;t++){const a=W[t-15],b=W[t-2];W[t]=(W[t-16]+(r(a,7)^r(a,18)^(a>>>3))+W[t-7]+(r(b,17)^r(b,19)^(b>>>10)))|0}
      let [A,B,C,D,E,F,G,Hh]=h;for(let t=0;t<64;t++){const t1=(Hh+(r(E,6)^r(E,11)^r(E,25))+((E&F)^(~E&G))+K[t]+W[t])|0,t2=((r(A,2)^r(A,13)^r(A,22))+((A&B)^(A&C)^(B&C)))|0;Hh=G;G=F;F=E;E=(D+t1)|0;D=C;C=B;B=A;A=(t1+t2)|0}
      h=h.map((x,k)=>(x+[A,B,C,D,E,F,G,Hh][k])|0)}
    return h.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('')}})();

/* ---------- collections ---------- */
const IS_BOOKS=typeof FIRM_COLS!=='undefined';
if(IS_BOOKS){if(!FIRM_COLS.includes('staff'))FIRM_COLS.push('staff');if(!BK_COLS.includes('hist'))BK_COLS.push('hist')}
for(const c of ['staff','hist']){if(!COLS.includes(c))COLS.push(c);S[c]=S[c]||{}}
ROLES.view='View only (not set up)';
const NOHIST=['audit','hist','tasks','times','temps','moves','ftasks','tapp','files','staff'];
const SECSRC=()=>IS_BOOKS?(S.firm||{}):S.cfg;const SEC=()=>({idleMin:15,reqReason:false,maxTries:3,...(SECSRC().sec||{})});const saveSec=o=>IS_BOOKS?saveFirm(o):saveCfg(o);

/* ---------- tamper-evident chain ---------- */
const canon=e=>JSON.stringify(Object.keys(e).filter(k=>k!=='h').sort().map(k=>[k,e[k]]));
const LAST={};
function chainAdd(col,e){let last=LAST[col];if(!last||!S[col][last.id]){last=null;for(const x of list(col))if(x.h&&(!last||x.seq>last.seq))last=x}
  e=clean({...e,seq:(last?last.seq:0)+1,prev:last?last.h:'GENESIS'});e.h=sha256(canon(e));LAST[col]=e;return _save(col,e)}
function chainVerify(col){const es=list(col).sort((a,b)=>(a.seq||0)-(b.seq||0)||a.t-b.t);const hs=new Set(es.filter(e=>e.h).map(e=>e.h));const out={n:es.length,legacy:0,ok:0,altered:[],gaps:[],forks:0};const seen={};
  for(const e of es){if(!e.h){out.legacy++;continue}if(sha256(canon(e))!==e.h)out.altered.push(e);else out.ok++;if(e.prev!=='GENESIS'&&!hs.has(e.prev))out.gaps.push(e);seen[e.seq]=(seen[e.seq]||0)+1}
  const hd=es.filter(e=>e.h).pop();out.head=hd?{seq:hd.seq,h:hd.h,t:hd.t}:null;const mx=hd?hd.seq:0;out.missingSeq=0;for(let i=1;i<=mx;i++)if(!seen[i])out.missingSeq++;out.forks=Object.values(seen).filter(n=>n>1).length;out.good=!out.missingSeq&&!out.altered.length&&!out.gaps.length;return out}

/* ---------- save, delete and audit wrappers ---------- */
const _save=save,_del=del,_formDlg=formDlg;
const diffRec=(a,b)=>{const ks=new Set([...Object.keys(a||{}),...Object.keys(b||{})]);const out=[];for(const k of ks){const nz=v=>v==null||v===''||v===false?'':v;const x=JSON.stringify(nz(a[k])),y=JSON.stringify(nz(b[k]));if(x!==y)out.push({f:k,old:x.slice(0,300),new:y.slice(0,300)})}return out.slice(0,40)};
const histOn=col=>!window._bulk&&!NOHIST.includes(col)&&S.hist;
save=function(col,o){if(myRole==='view'&&!['audit','hist'].includes(col)){if(!window._quiet)toast('View-only access: ask the owner to give you a role');return clean(o)}
  const prev=S[col]&&o&&S[col][o.id];const r=_save(col,o);
  if(prev&&histOn(col)){const d=diffRec(prev,r);if(d.length)chainAdd('hist',{id:uid(),t:Date.now(),u:ME.id,who:userName(),role:myRole,col,doc:r.id,ref:String(r.no||r.name||r.code||r.id).slice(0,80),d,why:window._why||''})}return r};
del=function(col,id){if(myRole==='view')return toast('View-only access');const prev=S[col]&&S[col][id];_del(col,id);
  if(prev&&histOn(col))chainAdd('hist',{id:uid(),t:Date.now(),u:ME.id,who:userName(),role:myRole,col,doc:id,ref:String(prev.no||prev.name||id).slice(0,80),d:[{f:'(record deleted)',old:JSON.stringify(prev).slice(0,600),new:''}],why:window._why||''})};
audit=function(act,ref,kind){chainAdd('audit',{id:uid(),t:Date.now(),u:ME.id,who:userName(),role:myRole,act,ref:ref||'',kind:kind||''})};
for(const fn of ['loadSample','loadBooksSample'])if(typeof window[fn]==='function'){const f=window[fn];window[fn]=function(...a){window._bulk=true;try{return f.apply(this,a)}finally{window._bulk=false}}}
addEventListener('load',()=>{for(const fn of ['loadSample','loadBooksSample'])if(typeof window[fn]==='function'&&!window[fn]._w){const f=window[fn];window[fn]=function(...a){window._bulk=true;try{return f.apply(this,a)}finally{window._bulk=false}};window[fn]._w=true}});

/* reason for change: added to every dialog that edits an existing record */
formDlg=function(o){if(o&&(o.del||/^Edit\b/i.test(o.title||''))&&Array.isArray(o.rows)&&!o.noWhy){const req=SEC().reqReason;o={...o,rows:[...o.rows,{id:'why',label:req?'Reason for change (required)':'Reason for change (kept in the record history)',type:'textarea',rows:1}]};
    const os=o.onSave,oa=o.onAct;
    const run=(fn,args,isSave)=>{const v=args[args.length-1]||{};const why=String(v.why||'').trim();delete v.why;if(isSave&&req&&!why){toast('Enter the reason for the change');return false}window._why=why;try{return fn(...args)}finally{setTimeout(()=>{window._why=''},0)}};
    if(os)o.onSave=(...a)=>run(os,a,true);if(oa)o.onAct=(...a)=>run(oa,a,['save','confirm','post','ok'].includes(a[0]));o.del=o.del;}return _formDlg(o)};

/* ---------- staff, identity and roles ---------- */
const myStaff=()=>S.staff[ME.id]||null;
const signedIn=()=>ME.id&&ME.id!=='local';
function applyRole(){if(!signedIn())return;const st=myStaff();if(ME.owner){if(!lsGet('sup.role'))myRole='admin';return}
  myRole=st&&st.active!==false&&ROLES[st.role]?st.role:'view';if(st&&st.name)lsSet('sup.user',st.name)}
AFTER.push(()=>{applyRole();const rs=$('role-sel');if(rs){const locked=signedIn()&&!ME.owner;rs.disabled=locked;rs.title=locked?'Your role is set by the owner under Security':''}
  let b=$('vo-ban');if(myRole==='view'){if(!b){b=document.createElement('div');b.id='vo-ban';b.className='banner';b.style.cssText='background:#fdecea;color:#7a1c12;padding:10px 16px;font-size:14px';(document.querySelector('main')||document.body).prepend(b)}
    b.textContent=`View only. Ask the owner to add you under Security with this sign-in ID: ${ME.id}`}else if(b)b.remove()});

/* ---------- signature PIN (kept privately for each person) ---------- */
const pinKey=()=>'lynk.pin.'+ME.id;let PINH=lsGet(pinKey())||'';
async function pinLoad(){if(!signedIn()||!db||window.claude&&window.claude.__demo)return;try{const s=await db.doc('data/users/'+ME.id+'/pin').get();if(s.exists)PINH=(s.data()||{}).h||''}catch(e){}}
function pinSet(p){PINH=sha256(ME.id+':'+p);lsSet(pinKey(),PINH);if(signedIn()&&db&&!(window.claude&&window.claude.__demo))db.doc('data/users/'+ME.id+'/pin').set({h:PINH,t:Date.now()}).catch(()=>{});audit('Signature PIN set','')}
const pinOk=p=>!!PINH&&sha256(ME.id+':'+p)===PINH;
let pinFails=0;
esign=function(title,meaning){return new Promise(res=>setTimeout(()=>{if(myRole==='view'){toast('View-only access cannot sign');return res(null)}let done=false;const fin=v=>{if(!done){done=true;res(v)}};const st=myStaff();const nm=(st&&st.name)||lsGet('sup.user')||'';
  formDlg({title,noWhy:true,top:`<p class="note" style="margin-top:0">Electronic signature. The record keeps your printed name, sign-in ID, the date and time, the meaning and your reason. Enter your PIN for every signature.</p>`,
    rows:[[{id:'sg-n',label:'Printed name',value:nm,ro:!!(st&&st.name),req:true},{id:'sg-m',label:'Meaning',value:meaning,ro:true}],PINH?[{id:'sg-p',label:'Your signature PIN',type:'password'}]:[{id:'sg-p',label:'Create a signature PIN (6 or more characters)',type:'password'},{id:'sg-p2',label:'Repeat the PIN',type:'password'}],{id:'sg-r',label:'Reason or comment',type:'textarea',rows:2}],saveLabel:'Sign',
    onSave:v=>{if(!v['sg-n'])return toast('Enter your name to sign'),false;
      if(!PINH){if(String(v['sg-p']).length<6)return toast('Use at least 6 characters'),false;if(v['sg-p']!==v['sg-p2'])return toast('The PINs do not match'),false;pinSet(v['sg-p'])}
      else if(!pinOk(v['sg-p'])){pinFails++;audit('Signature PIN failed',title,'sign');if(pinFails>=SEC().maxTries){pinFails=0;$('dlg-f').close();lockNow('Too many wrong PINs.');return false}return toast(`Wrong PIN (${SEC().maxTries-pinFails} tries left)`),false}
      pinFails=0;lsSet('sup.user',v['sg-n']);const t=Date.now();const sig={by:v['sg-n'],uid:ME.id,role:myRole,t,meaning,reason:v['sg-r']||'',h:sha256([v['sg-n'],ME.id,t,meaning,title].join('|'))};audit('E-signature: '+meaning,title+(v['sg-r']?' · '+v['sg-r']:''),'sign');fin(sig)},
    after:()=>{$('dlg-f').onclose=()=>{$('dlg-f').onclose=null;setTimeout(()=>fin(null),20)}}})},40))};

/* ---------- idle lock ---------- */
let idleT=0;
function lockNow(why){if($('lk-ov'))return;const o=document.createElement('div');o.id='lk-ov';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(10,40,45,.96);display:grid;place-items:center;color:#fff';
  o.innerHTML=`<div style="max-width:360px;text-align:center"><h2 style="color:#fff">Screen locked</h2><p>${esc(why||'Locked after a period of inactivity.')}</p>${PINH?'<label for="lk-p" style="color:#fff">Signature PIN</label><input id="lk-p" type="password" style="margin:6px 0 10px">':''}<button class="btn p" id="lk-u">Unlock</button></div>`;document.body.append(o);
  const go=()=>{if(PINH&&!pinOk(($('lk-p')||{}).value||'')){audit('Unlock failed','','sign');return toast('Wrong PIN')}o.remove();audit('Screen unlocked','');bump()};$('lk-u').onclick=go;if($('lk-p')){$('lk-p').focus();$('lk-p').onkeydown=e=>{if(e.key==='Enter')go()}}audit('Screen locked',why||'Idle','')}
function bump(){clearTimeout(idleT);const m=num(SEC().idleMin);if(m>0)idleT=setTimeout(()=>lockNow(),m*60000)}
for(const ev of ['mousedown','keydown','touchstart','wheel'])addEventListener(ev,()=>{if(!$('lk-ov'))bump()},{passive:true});
ACT.locknow=()=>lockNow('Locked by you.');
const _wait=setInterval(()=>{if(window.supReady){clearInterval(_wait);pinLoad();bump();soon()}},500);

/* ---------- screens ---------- */
const lastAct=uidv=>{let t=0;for(const a of list('audit'))if(a.u===uidv&&a.t>t)t=a.t;return t};
function renderStaff(el){const own=ME.owner||myRole==='admin';const ss=list('staff').sort((a,b)=>String(a.name).localeCompare(b.name));const sec=SEC();
  el.innerHTML=`<div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">Your sign-in</h3><p class="note">Sign-in ID <code>${esc(ME.id)}</code> · ${!signedIn()?'this browser only (demo or local file)':ME.owner?'artifact owner':'signed in'} · role ${esc(ROLES[myRole]||myRole)} · signature PIN ${PINH?'set':'not set yet'}</p>
    <div class="row"><button class="btn" data-a="pinchange">${PINH?'Change my PIN':'Set my signature PIN'}</button><button class="btn" data-a="locknow">Lock screen now</button></div></div>
    <div class="card" style="margin-bottom:12px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Staff and roles</h3>${own?'<button class="btn p" data-a="staffedit">+ Staff member</button>':''}</div>
    <p class="note">Each person opens the app once, copies the sign-in ID shown on their screen and sends it to you. Their role then follows them on every device. People who are not on this list see everything read-only. ${signedIn()?'':'In this browser-only copy the role picker stays open for trying the screens.'}</p>
    ${tbl(['Name','Sign-in ID','Role','Status','Last activity',''],ss.map(s=>`<tr${s.active===false?' class="mute"':''}><td><b>${esc(s.name)}</b>${s.email?`<div class="note">${esc(s.email)}</div>`:''}</td><td><code>${esc(s.id)}</code></td><td>${esc(ROLES[s.role]||s.role)}</td><td>${s.active===false?'Removed':'Active'}</td><td>${lastAct(s.id)?esc(new Date(lastAct(s.id)).toLocaleString()):'—'}</td><td>${own?`<button class="btn sm" data-a="staffedit" data-id="${esc(s.id)}">Edit</button>`:''}</td></tr>`),'No staff yet: until you add people, only you (the owner) can make changes.')}</div>
    <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">Security settings</h3><div class="grid g3"><div><label for="sc-idle">Lock the screen after (minutes idle, 0 = never)</label><input id="sc-idle" type="number" min="0" value="${esc(sec.idleMin)}" ${own?'':'disabled'}></div><div><label for="sc-tries">Wrong PIN tries before locking</label><input id="sc-tries" type="number" min="1" value="${esc(sec.maxTries)}" ${own?'':'disabled'}></div><div><label class="ck" style="margin-top:22px"><input type="checkbox" id="sc-why" ${sec.reqReason?'checked':''} ${own?'':'disabled'}> Require a reason for every change to a saved record</label></div></div>${own?'<button class="btn p" id="sc-save" style="margin-top:10px">Save settings</button>':''}</div>
    <div class="card"><h3 style="margin-top:0">Access review</h3><p class="note">Review who has access and what they did, at least every 6 months. Last review: ${SECSRC().lastReview?esc(fmtDate(SECSRC().lastReview.date)+' by '+SECSRC().lastReview.by):'never'}.</p>
    ${tbl(['Person','Role','Actions (90 days)','Signatures (90 days)','Last activity'],accessRows().map(r=>`<tr><td>${esc(r.who)}</td><td>${esc(r.role)}</td><td>${r.n}</td><td>${r.sig}</td><td>${esc(r.last)}</td></tr>`),'No activity yet')}
    <div class="row" style="margin-top:8px"><button class="btn" data-a="accesscsv">CSV</button>${own?'<button class="btn p" data-a="accessrev">Sign off the review</button>':''}</div></div>`;
  const sv=$('sc-save');if(sv)sv.onclick=()=>{saveSec({sec:{idleMin:num($('sc-idle').value),maxTries:Math.max(1,num($('sc-tries').value)),reqReason:$('sc-why').checked}});audit('Security settings changed');bump();toast('Saved')}}
function accessRows(){const since=Date.now()-90*864e5;const m={};for(const a of list('audit')){if(a.t<since)continue;const k=a.u+'|'+a.who;const o=m[k]=m[k]||{who:a.who,role:ROLES[a.role]||a.role||'',n:0,sig:0,t:0};o.n++;if(a.kind==='sign'&&/^E-signature/.test(a.act))o.sig++;if(a.t>o.t)o.t=a.t}
  return Object.values(m).sort((a,b)=>b.t-a.t).map(o=>({...o,last:new Date(o.t).toLocaleString()}))}
ACT.accesscsv=()=>saveFile(`access-review-${today()}.csv`,toCSV([['Person','Role','Actions (90 days)','Signatures (90 days)','Last activity'],...accessRows().map(r=>[r.who,r.role,r.n,r.sig,r.last])]),'Exported');
ACT.accessrev=async()=>{const s=await esign('Periodic access review','Reviewed and approved');if(!s)return;saveSec({lastReview:{date:today(),by:s.by,sig:s}});toast('Review recorded')};
ACT.pinchange=()=>formDlg({title:PINH?'Change signature PIN':'Set signature PIN',noWhy:true,rows:[...(PINH?[{id:'old',label:'Current PIN',type:'password'}]:[]),[{id:'p1',label:'New PIN (6 or more characters)',type:'password'},{id:'p2',label:'Repeat',type:'password'}]],
  onSave:v=>{if(PINH&&!pinOk(v.old))return toast('The current PIN is wrong'),false;if(String(v.p1).length<6)return toast('Use at least 6 characters'),false;if(v.p1!==v.p2)return toast('The PINs do not match'),false;pinSet(v.p1);toast('PIN saved')}});
ACT.staffedit=id=>{const s=S.staff[id]||{role:'view',active:true};formDlg({title:id?'Edit staff member':'Add staff member',noWhy:true,rows:[[{id:'name',label:'Full name',value:s.name,req:true},{id:'sid',label:'Sign-in ID (they copy it from their screen)',value:s.id||'',ro:!!id},{id:'email',label:'Email',value:s.email}],[{id:'role',label:'Role',type:'select',options:Object.entries(ROLES),value:s.role},{id:'active',label:'Active',type:'check',value:s.active!==false}]],
  html:'<p class="note">Roles decide which screens and approvals each person gets. Removing someone keeps their history and signatures.</p>',
  onSave:v=>{const sid=id||String(v.sid||'').trim();if(!v.name||!sid)return toast('Enter the name and sign-in ID'),false;_save('staff',{...s,id:sid,name:v.name,email:v.email,role:v.role,active:!!v.active,by:userName(),t:Date.now()});audit(id?'Staff member changed':'Staff member added',`${v.name} · ${ROLES[v.role]}${v.active?'':' · removed'}`);toast('Saved')}})};

function renderTrail(el){const q=fval('ht-q');const v=chainVerify('audit'),h=chainVerify('hist');const hs=list('hist').filter(x=>matchQ(q,x.ref,x.who,x.col,x.why,...(x.d||[]).map(d=>d.f))).sort((a,b)=>b.t-a.t).slice(0,300);
  const line=(n,o)=>`<li><span>${n}</span><b style="color:${o.good?'var(--ok,#1b7a3a)':'#b3261e'}">${o.good?`Intact · ${o.ok} linked entries${o.legacy?` · ${o.legacy} from before the chain started`:''}${o.forks?` · ${o.forks} parallel branches from simultaneous users`:''}`:`${o.altered.length} altered · ${o.gaps.length+o.missingSeq} missing`}</b></li>`;
  el.innerHTML=`<div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">Audit trail integrity</h3><p class="note">Every audit entry and every record change is linked to the one before it by a SHA-256 fingerprint. Editing or deleting an entry afterwards breaks the link and shows here.</p><ul class="lines">${line('Audit trail',v)}${line('Record history',h)}</ul><p class="note">Latest audit fingerprint: <code>${v.head?esc('#'+v.head.seq+' '+v.head.h.slice(0,16)+'…'):'—'}</code>. Export the integrity report regularly (for example monthly) and keep it with your quality records: it anchors the latest fingerprint, so removing the newest entries later also shows.</p>
    ${!v.good||!h.good?`<p style="color:#b3261e">Problem entries: ${[...v.altered,...h.altered].map(e=>esc(e.act||e.ref)+' ('+esc(new Date(e.t).toLocaleString())+')').slice(0,10).join('; ')||'—'}</p>`:''}
    <div class="row"><button class="btn" data-a="trailcsv">Audit trail CSV</button><button class="btn" data-a="histcsv">Record history CSV</button><button class="btn" data-a="trailpdf">Integrity report PDF</button></div></div>
    <div class="card"><h3 style="margin-top:0">Record history</h3><p class="note">Who changed what, when, the old and new value, and the reason given.</p>${flt('ht-q','Search record, person, field or reason')}
    ${tbl(['When','Who','Record','Field','Before','After','Reason'],hs.flatMap(x=>(x.d||[]).slice(0,6).map((d,k)=>`<tr>${k?'<td></td><td></td><td></td>':`<td>${esc(new Date(x.t).toLocaleString())}</td><td>${esc(x.who)}</td><td>${esc(x.col)} · ${esc(x.ref)}</td>`}<td>${esc(d.f)}</td><td class="note">${esc(d.old.slice(0,80))}</td><td class="note">${esc(d.new.slice(0,80))}</td><td>${k?'':esc(x.why||'—')}</td></tr>`)),'No changes to saved records yet')}</div>`;bindFlt('ht-q')}
ACT.trailcsv=()=>saveFile(`audit-trail-${today()}.csv`,toCSV([['Sequence','Time','Person','Sign-in ID','Role','Action','Reference','Previous fingerprint','Fingerprint'],...list('audit').sort((a,b)=>(a.seq||0)-(b.seq||0)).map(a=>[a.seq||'',new Date(a.t).toISOString(),a.who,a.u,a.role,a.act,a.ref,a.prev||'',a.h||''])]),'Exported');
ACT.histcsv=()=>saveFile(`record-history-${today()}.csv`,toCSV([['Sequence','Time','Person','Collection','Record','Field','Before','After','Reason','Fingerprint'],...list('hist').sort((a,b)=>(a.seq||0)-(b.seq||0)).flatMap(x=>(x.d||[]).map(d=>[x.seq,new Date(x.t).toISOString(),x.who,x.col,x.ref,d.f,d.old,d.new,x.why,x.h]))]),'Exported');
ACT.trailpdf=async()=>{const doc=await newDoc();if(!doc)return;const v=chainVerify('audit'),h=chainVerify('hist');let y=pdfHeader(doc,'Audit trail integrity report',`${S.cfg.name||''} · ${new Date().toLocaleString()} · run by ${userName()}`);
  y=pdfTable(doc,y,[['Trail',0.3],['Entries',0.15],['Linked',0.15],['Altered',0.13],['Missing',0.13],['Result',0.14]],[['Audit trail',v.n,v.ok,v.altered.length,v.gaps.length,v.good?'Intact':'Check'],['Record history',h.n,h.ok,h.altered.length,h.gaps.length,h.good?'Intact':'Check']]);
  y=pdfText(doc,y+0.1,`Latest audit fingerprint: #${v.head?v.head.seq+' '+v.head.h:'none'}\nLatest history fingerprint: #${h.head?h.head.seq+' '+h.head.h:'none'}`,{size:9});pdfText(doc,y+0.1,'Method: each entry stores the SHA-256 fingerprint of the entry before it, and its own fingerprint over all of its fields. The check recomputes every fingerprint. A tamper-evident trail shows changes; it does not prevent them. Keep exported copies with your quality records.',{size:9});doc.save(`audit-integrity-${today()}.pdf`);audit('Audit integrity report exported')};

if(IS_BOOKS){xtab('firm','sec','Staff & security',renderStaff);xtab('setup','trail','Audit trail',renderTrail)}
else{xtab('setup','sec','Staff & security',renderStaff);xtab('setup','trail','Audit trail',renderTrail)}
