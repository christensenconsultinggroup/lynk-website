/* Lynk Supply core: helpers, data store, roles, audit, dialogs, files, PDF */
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>ymd(new Date());
const parseYmd=s=>{const[a,b,c]=String(s||'').split('-').map(Number);return a?new Date(a,(b||1)-1,c||1):null};
const addDays=(s,n)=>{const d=parseYmd(s)||new Date();d.setDate(d.getDate()+n);return ymd(d)};
const daysBetween=(a,b)=>Math.round((parseYmd(b)-parseYmd(a))/864e5);
const fmtDate=s=>{const d=parseYmd(s);return d?(window.LXL?LXL.date(d):d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})):''};
const fmtDay=s=>{const d=parseYmd(s);return d?d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):''};
const fmtTime=t=>t?new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
const hm=s=>{const[h,m]=String(s||'0:0').split(':').map(Number);return h*60+(m||0)};
const hhmm=n=>`${pad(Math.floor(n/60))}:${pad(n%60)}`;
const ampm=s=>{const n=hm(s),h=Math.floor(n/60),m=n%60;return `${(h+11)%12+1}:${pad(m)}${h<12?' am':' pm'}`};
const money=n=>window.LXL?LXL.money(n):'$'+(Number(n)||0).toFixed(2);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>{const n=parseFloat(v);return isFinite(n)?n:0};
const r2=x=>Math.round(x*100)/100;
const ageOf=dob=>{const d=parseYmd(dob);if(!d)return null;const n=new Date();let a=n.getFullYear()-d.getFullYear();if(n<new Date(n.getFullYear(),d.getMonth(),d.getDate()))a--;return a};
const pop=(el,on)=>{try{if(on){const host=[...document.querySelectorAll('dialog[open]')].pop()||document.body;if(el.parentElement!==host)host.appendChild(el);if(el.matches(':popover-open'))el.hidePopover();el.showPopover()}else if(el.matches(':popover-open'))el.hidePopover()}catch(e){}};
let toastT;const toast=m=>{const t=$('toast');t.textContent=m;pop(t,!!m);clearTimeout(toastT);toastT=setTimeout(()=>{t.textContent='';pop(t,false)},3600)};
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const ACT={};/* global click actions: data-a="name" data-id="..." */
const SEG={};/* sub-tab state per view */

/* ---------- store ---------- */
const COLS=['items','whs','bins','lots','moves','suppliers','customers','pos','rcpts','sos','ships','rmas','counts','qe','recalls','temps','sops','training','qaudits','cregister','accounts','journals','invoices','bills','pays','banktx','budgets','audit','tasks','pricelists','docs','files','logs','signatures','selfaudits','regdocs','uxtodo','crmLeads','crmAccts','crmCtcs','crmDeals','crmActs','crmSeqs','crmCamps'];
const S={cfg:{...(window.LYNK_CLOUD||window.LYNK_DESKTOP?{name:'',addr:'',phone:'',email:''}:{name:'Northgate Medical Distribution',addr:'88 Commerce Way, Mississauga ON',phone:'555-0190',email:'orders@northgate.example'}),region:'CA',prov:'ON',cur:'CAD',mode:'dist',modules:{supply:true,books:false},
  licences:'Health Canada Drug Establishment Licence (example)',fyStart:'01-01',lockDate:'',defaultShelf:180,costMethod:'lot',nearExpiry:90}};
for(const c of COLS)S[c]={};
let db=null,dl=null,usr=null,ai=null,assets=null;
const ME={id:'local',owner:true};
let myRole=lsGet('sup.role')||'admin';
const clean=o=>JSON.parse(JSON.stringify(o));
/* cp: where a collection is stored. Lynk Books keeps each client's records in their own collections. */
const cp=c=>window.colPath?colPath(c):c;
function save(col,o){o=clean(o);S[col][o.id]=o;soon();if(db)db.doc(cp(col)+'/'+o.id).set(o).catch(e=>toast('Could not save: '+(e.message||e.code||e)));return o}
function del(col,id){delete S[col][id];soon();if(db)db.doc(cp(col)+'/'+id).delete().catch(e=>toast('Could not delete: '+(e.message||e.code||e)))}
function saveCfg(c){S.cfg={...S.cfg,...c};soon();if(db)db.doc(window.cfgPath?cfgPath():'config/settings').set(clean(S.cfg)).catch(e=>toast('Could not save: '+(e.message||e.code||e)))}
const list=col=>Object.values(S[col]);
const IT=id=>S.items[id],LOT=id=>S.lots[id],WH=id=>S.whs[id],BIN=id=>S.bins[id],SUP=id=>S.suppliers[id],CUS=id=>S.customers[id],ACC=id=>S.accounts[id];
const iname=i=>i?[i.name,i.strength,i.form].filter(Boolean).join(' '):'Unknown item';
const isPh=()=>S.cfg.mode==='pharmacy';
const modOn=m=>!S.cfg.modules||S.cfg.modules[m]!==false;
const CURSYM={USD:'US$',GBP:'£',EUR:'€',AUD:'A$',BMD:'BD$'};
const cur=n=>window.LXL?LXL.money(n):(n<0?'−':'')+(CURSYM[S.cfg.cur]||'$')+Math.abs(Number(n)||0).toLocaleString('en-CA',{minimumFractionDigits:2,maximumFractionDigits:2});
const qty=n=>(Number(n)||0).toLocaleString('en-CA',{maximumFractionDigits:2});
const nextNo=(col,prefix,field='no')=>{let m=0;for(const o of list(col)){const k=parseInt(String(o[field]||'').replace(/\D/g,''),10);if(k>m)m=k}return prefix+String(m+1).padStart(5,'0')};

/* ---------- roles (screen layout only; real permissions need sign-in on a server) ---------- */
const ROLES={admin:'Owner / manager',wh:'Warehouse',buyer:'Purchasing',sales:'Sales & customer service',qa:'Quality (QA)',acct:'Accountant / bookkeeper'};
const CAN={qa:['qa','admin'],buy:['buyer','admin','qa'],sell:['sales','admin'],wh:['wh','admin','qa','buyer','sales'],books:['acct','admin'],setup:['admin']};
const can=k=>(CAN[k]||[]).includes(myRole);
const userName=()=>lsGet('sup.user')||ROLES[myRole];
function audit(act,ref,kind){save('audit',{id:uid(),t:Date.now(),u:ME.id,who:userName(),role:myRole,act,ref:ref||'',kind:kind||''})}
/* electronic signature: name + meaning + reason, kept in the audit trail. Real 21 CFR Part 11 / Annex 11 signatures need server sign-in. */
function esign(title,meaning){return new Promise(res=>setTimeout(()=>{let done=false;const fin=v=>{if(!done){done=true;res(v)}};formDlg({title,top:`<p class="note" style="margin-top:0">Signing records your name, the date and time, the meaning of the signature and your reason in the audit trail.</p>`,
  rows:[[{id:'sg-n',label:'Your full name',value:lsGet('sup.user')||'',req:true},{id:'sg-m',label:'Meaning',value:meaning,ro:true}],{id:'sg-r',label:'Reason or comment',type:'textarea',rows:2}],saveLabel:'Sign',
  onSave:v=>{if(!v['sg-n'])return toast('Enter your name to sign'),false;lsSet('sup.user',v['sg-n']);const sig={by:v['sg-n'],role:myRole,t:Date.now(),meaning,reason:v['sg-r']};audit('E-signature: '+meaning,title+(v['sg-r']?' · '+v['sg-r']:''),'sign');fin(sig)},after:()=>{$('dlg-f').onclose=()=>{$('dlg-f').onclose=null;setTimeout(()=>fin(null),20)}}})},40))}

/* ---------- dialogs ---------- */
function ask(h,b,o={}){return new Promise(res=>{$('ok-h').textContent=h;$('ok-b').textContent=b;$('ok-yes').textContent=o.yes||'Confirm';$('ok-no').textContent=o.no||'Cancel';$('ok-yes').className='btn '+(o.safe?'p':'d');const d=$('dlg-ok');let done=false;const fin=v=>{if(done)return;done=true;d.close();res(v)};$('ok-yes').onclick=()=>fin(true);$('ok-no').onclick=()=>fin(false);d.onclose=()=>fin(false);d.showModal()})}
let FD=null;
function fieldHTML(f){const id='f-'+f.id,v=f.value??'';
  if(f.type==='html')return `<div class="${f.wide?'wide':''}">${f.html}</div>`;
  if(f.type==='check')return `<label class="ck"><input type="checkbox" id="${id}" ${v?'checked':''}> ${esc(f.label)}</label>`;
  const lab=`<label for="${id}">${esc(f.label)}</label>`;
  if(f.type==='select')return `<div>${lab}<select id="${id}">${f.options.map(op=>{const[val,txt]=Array.isArray(op)?op:[op,op];return `<option value="${esc(val)}" ${String(val)===String(v)?'selected':''}>${esc(txt)}</option>`}).join('')}</select></div>`;
  if(f.type==='textarea')return `<div>${lab}<textarea id="${id}" rows="${f.rows||3}" placeholder="${esc(f.ph||'')}">${esc(v)}</textarea></div>`;
  return `<div>${lab}<input id="${id}" type="${f.type||'text'}" value="${esc(v)}" placeholder="${esc(f.ph||'')}" ${f.req?'required':''} ${f.type==='number'?'step="any"':''} ${f.list?`list="${esc(f.list)}"`:''} ${f.ro?'readonly':''}></div>`}
function formDlg(o){FD=o;const d=$('dlg-f');d.classList.toggle('wide',!!o.wide);$('f-h').textContent=o.title;
  $('f-b').innerHTML=(o.top||'')+(o.rows||[]).map(r=>Array.isArray(r)?`<div class="grid g${Math.min(r.length,4)}">${r.map(fieldHTML).join('')}</div>`:fieldHTML(r)).join('')+(o.html||'');
  $('f-f').innerHTML=(o.del&&o.canDel!==false?'<button type="button" class="btn d" data-fa="delete">Delete</button>':'')+'<span style="flex:1"></span>'+(o.buttons||[]).map(b=>`<button type="button" class="btn ${b.cls||''}" data-fa="${esc(b.act)}">${esc(b.label)}</button>`).join('')+(o.onSave?`<button class="btn p" type="submit">${esc(o.saveLabel||'Save')}</button>`:'');
  if(!d.open)d.showModal();$('f-b').scrollTop=0;o.after&&o.after()}
function fv(){const v={};for(const e of $('f-b').querySelectorAll('[id^="f-"]'))if('value' in e)v[e.id.slice(2)]=e.type==='checkbox'?e.checked:String(e.value).trim();return v}
$('f-form').addEventListener('submit',e=>{e.preventDefault();const fd=FD;if(fd&&fd.onSave&&fd.onSave(fv())!==false&&FD===fd)$('dlg-f').close()});
const fdClick=async e=>{const b=e.target.closest('[data-fa]');if(!b||!FD)return;e.preventDefault();if(b.dataset.fa==='delete'){if(await ask(FD.delTitle||'Delete this record?',FD.delMsg||'This cannot be undone.')){FD.del();$('dlg-f').close()}}else FD.onAct&&FD.onAct(b.dataset.fa,fv(),b)};
$('f-f').addEventListener('click',fdClick);$('f-b').addEventListener('click',fdClick);
document.addEventListener('click',e=>{const c=e.target.closest('[data-close]');if(c){c.closest('dialog').close();return}
  const b=e.target.closest('[data-a]');if(b&&ACT[b.dataset.a]){e.preventDefault();ACT[b.dataset.a](b.dataset.id,b)}});
document.addEventListener('click',e=>{const s=e.target.closest('.seg button');if(!s)return;SEG[s.parentElement.dataset.seg]=s.dataset.tab;soon()});
/* extra tabs that later modules add to a view: xtab(view, key, label, render(el), ok) */
const AFTER=[];/* hooks run after each render: f(view) */
const XTABS={};const xtab=(view,k,label,fn,ok)=>(XTABS[view]=XTABS[view]||[]).push({k,label,fn,ok});
const xtabsFor=key=>(XTABS[key]||[]).filter(x=>!x.ok||x.ok()).map(x=>[x.k,typeof x.label==='function'?x.label():x.label]);
const segHTML=(key,tabs)=>{tabs=[...tabs,...xtabsFor(key)];if(!SEG[key]||!tabs.some(t=>t[0]===SEG[key]))SEG[key]=tabs[0][0];if(tabs.length<2)return '';return tabs.map(([k,l])=>`<button type="button" data-tab="${k}" aria-selected="${SEG[key]===k}">${esc(l)}</button>`).join('')};
const stat=(n,l,h)=>`<div class="stat${h?' hot':''}"><b>${esc(n)}</b><span>${esc(l)}</span></div>`;
const tbl=(head,rows,empty)=>`<div class="tw scroll"><table class="stack"><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.join(''):`<tr><td colspan="${head.length}" class="empty">${esc(empty||'Nothing here yet.')}</td></tr>`}</tbody></table></div>`;
const opts=(arr,v)=>arr.map(o=>{const[val,txt]=Array.isArray(o)?o:[o,o];return `<option value="${esc(val)}" ${String(val)===String(v)?'selected':''}>${esc(txt)}</option>`}).join('');

/* ---------- files ---------- */
async function saveFile(name,data,ok){if(!dl){toast('Downloads are not available in this view. Open the app on claude.ai while signed in.');return false}
  try{await dl.save({filename:name,data});toast(ok||'File saved');return true}catch(e){toast(e&&e.code==='declined'?'Download cancelled':'Could not save: '+(e&&(e.message||e.code)));return false}}
const toCSV=rows=>rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n');
function parseCSV(t){const rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x!==''))rows.push(row);row=[]}else f+=c}
  row.push(f);if(row.some(x=>x!==''))rows.push(row);return rows}
async function copyText(t){try{await navigator.clipboard.writeText(t);toast('Copied');return true}catch(e){toast('Copy was blocked: select the text and copy it');return false}}

/* ---------- PDF ---------- */
function newDoc(){if(!window.jspdf){toast('The PDF library did not load. Check your connection and reload.');return null}return new jspdf.jsPDF({unit:'in',format:'letter'})}
function pdfHeader(doc,title,sub){const W=doc.internal.pageSize.getWidth();doc.setFont('helvetica','bold');doc.setFontSize(15);doc.text(S.cfg.name||'Company',0.6,0.7);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text([S.cfg.addr,[S.cfg.phone&&'Tel '+S.cfg.phone,S.cfg.email].filter(Boolean).join(' · ')].filter(Boolean),0.6,0.92);
  doc.setFont('helvetica','bold');doc.setFontSize(13);doc.text(title,W-0.6,0.7,{align:'right'});doc.setFont('helvetica','normal');doc.setFontSize(9);if(sub)doc.text(sub,W-0.6,0.92,{align:'right'});doc.setDrawColor(180);doc.line(0.6,1.15,W-0.6,1.15);return 1.45}
function pdfText(doc,y,txt,o={}){const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight();doc.setFont('helvetica',o.bold?'bold':'normal');doc.setFontSize(o.size||10);const lines=doc.splitTextToSize(String(txt||''),W-1.2-(o.indent||0));for(const l of lines){if(y>H-0.7){doc.addPage();y=0.7}doc.text(l,0.6+(o.indent||0),y);y+=(o.size||10)/62}return y+(o.gap??0.06)}
function pdfTable(doc,y,cols,rows){const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),tw=W-1.2;let x;const ws=cols.map(c=>c[1]*tw);
  const head=()=>{doc.setFont('helvetica','bold');doc.setFontSize(9);x=0.6;cols.forEach((c,i)=>{doc.text(c[0],x,y);x+=ws[i]});y+=0.08;doc.setDrawColor(200);doc.line(0.6,y,W-0.6,y);y+=0.18};head();
  doc.setFont('helvetica','normal');for(const r of rows){const cells=r.map((v,i)=>doc.splitTextToSize(String(v??''),ws[i]-0.08));const h=Math.max(...cells.map(c=>c.length))*0.16;if(y+h>H-0.6){doc.addPage();y=0.7;head();doc.setFont('helvetica','normal')}x=0.6;cells.forEach((c,i)=>{doc.text(c,x,y);x+=ws[i]});y+=h+0.06}return y+0.1}
