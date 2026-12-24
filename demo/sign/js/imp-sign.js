/* Lynk Sign: import contacts and a register of documents signed in other e-signature services (DocuSign, Adobe Acrobat Sign,
   Dropbox Sign, PandaDoc, signNow, Zoho Sign...), using the shared smart importer (lynk-import.js).
   Imported past documents are a register: who signed what and when, with the other service's ID. They are not signed again
   and carry no Lynk certificate; keep the signed PDFs and audit reports you download from the other service. */
(function(){
if(!COLS.includes('extdocs')){COLS.push('extdocs');S.extdocs=S.extdocs||{}}
const lc=s=>String(s||'').trim().toLowerCase();
function ix(col,keys){const m={};for(const k of Object.keys(keys))m[k]=new Map();const all=list(col);for(const o of all)for(const [k,f] of Object.entries(keys)){const v=f(o);if(v)m[k].set(v,o)}m.all=all;return m}
const T=[];
T.push({k:'contacts',label:'Contacts',order:10,desc:'people who sign: name, email, organization and title',words:'contact|people|recipient|signer|address book',cols:['contacts'],
  fields:[{k:'name',label:'Name',req:1,alias:'name|full name|contact name|recipient name|signer name|display name'},{k:'first',label:'First name'},{k:'last',label:'Last name'},{k:'email',label:'Email',type:'email',req:1},
    {k:'org',label:'Organization',alias:'company|organization|organisation|company name|account|employer'},{k:'title',label:'Title',alias:'title|job title|role|position'},{k:'phone',label:'Phone',type:'phone'}],
  key:r=>lc(r.email)||lc(r.name),index:()=>ix('contacts',{email:o=>lc(o.email),name:o=>lc(o.name)}),find:(r,I)=>(r.email&&I.email.get(lc(r.email)))||I.name.get(lc(r.name))||null,show:o=>o.name+(o.email?' · '+o.email:''),
  check:r=>r.email&&!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(r.email)?{email:'This does not look like an email address'}:null,
  save:(r,ex)=>{const name=r.name||[r.first,r.last].filter(Boolean).join(' ');const o={...(ex||{id:uid(),t:Date.now()}),name,email:r.email||(ex||{}).email||''};for(const k of ['org','title','phone'])if(r[k])o[k]=r[k];return save('contacts',o)},
  example:{name:'Jordan Ellis',email:'jordan@example.com',org:'Maple Ridge Builders',title:'Project manager'}});
T.push({k:'extdocs',label:'Documents signed elsewhere',order:20,desc:'a register of past documents from DocuSign, Adobe Acrobat Sign, Dropbox Sign, PandaDoc and others',words:'envelope|agreement|document|signature request|report',cols:['extdocs','contacts'],
  fields:[{k:'doc',label:'Document',req:1,alias:'subject|envelope subject|agreement name|document name|title|name of document|document'},{k:'ext',label:'ID in the other service',type:'code',alias:'envelope id|agreement id|signature request id|document id|transaction id|request id|id'},
    {k:'status',label:'Status',opts:[['completed','Completed'],['sent','Sent, not finished'],['declined','Declined'],['voided','Voided or cancelled'],['expired','Expired'],['draft','Draft']],def:'completed',
      syn:{completed:'completed|complete|signed|done|finished|executed',sent:'sent|delivered|out for signature|waiting|in progress|pending|viewed',declined:'declined|rejected',voided:'voided|void|cancelled|canceled|recalled',expired:'expired',draft:'draft|created'}},
    {k:'name',label:'Signer name',alias:'recipient name|signer name|recipient|signer|signers'},{k:'email',label:'Signer email',type:'email',alias:'recipient email|signer email|recipient email address|email'},
    {k:'sent',label:'Sent',type:'date',alias:'sent on|date sent|sent|created|created on|date created|sent date'},{k:'done',label:'Completed',type:'date',alias:'completed on|date completed|completed|signed on|date signed|completed date|finished'},
    {k:'sender',label:'Sent by',alias:'sender|sender name|sender email|owner|created by|from'},{k:'svc',label:'Service',alias:'service|platform|source|system'},{k:'notes',label:'Notes'}],
  key:r=>lc(r.ext)||[lc(r.doc),lc(r.email),r.sent].join('|'),index:()=>ix('extdocs',{ext:o=>lc(o.ext),k:o=>[lc(o.doc),lc(o.email),o.sent].join('|')}),
  find:(r,I)=>(r.ext&&I.ext.get(lc(r.ext)))||I.k.get([lc(r.doc),lc(r.email),r.sent].join('|'))||null,show:o=>o.doc+(o.name?' · '+o.name:''),
  start:ctx=>{const k=ctx.it&&ctx.it.src;ctx.svc=(LI.SRC.find(s=>s.k===k&&k!=='sheet')||{}).name||''},
  save:(r,ex,ctx)=>{const o=save('extdocs',{...(ex||{id:uid(),t:Date.now()}),...r,svc:r.svc||(ctx&&ctx.svc)||(ex||{}).svc||''});
    if(r.email&&!list('contacts').some(c=>lc(c.email)===lc(r.email)))save('contacts',{id:uid(),name:r.name||r.email,email:r.email,t:Date.now()});return o},
  example:{doc:'Service agreement',ext:'3F2A-91C0',status:'Completed',name:'Jordan Ellis',email:'jordan@example.com',sent:'2026-03-02',done:'2026-03-04'}});
LI.setup({app:'sign',targets:T,srcFor:['sign','crm'],dateOrder:'mdy'});

/* screens: an Import button on Contacts, "Signed elsewhere" under Documents, and the import page in Setup */
const ST_EXT={completed:['Completed','o'],sent:['Sent','w'],declined:['Declined',''],voided:['Voided',''],expired:['Expired',''],draft:['Draft','']};
if(Array.isArray(DSEG)&&!DSEG.some(t=>t[0]==='ext'))DSEG.push(['ext','Signed elsewhere']);
const _rd=renderDocs;renderDocs=function(){if(SEG.docs!=='ext')return _rd();$('docs-seg').innerHTML=segHTML('docs',DSEG);const q=lc(SEG.extq);
  const rows=list('extdocs').filter(o=>!q||lc([o.doc,o.name,o.email,o.ext,o.svc].join(' ')).includes(q)).sort((a,b)=>String(b.done||b.sent||'').localeCompare(a.done||a.sent||''));
  $('docs-body').innerHTML=`<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px"><input id="ext-q" type="search" placeholder="Search document, person or ID" value="${esc(SEG.extq||'')}" style="max-width:340px"><span style="flex:1"></span><button type="button" class="btn p" data-a="liopen" data-id="extdocs">Import from another service</button></div>
  <p class="note" style="margin-top:0">A register of documents signed in other services. They are not signed again in Lynk and have no Lynk certificate: keep the signed PDFs and audit reports you downloaded from that service.</p>`+
  tbl(['Document','Signer','Status','Sent','Completed','Service','ID there'],rows.map(o=>{const st=ST_EXT[o.status]||[o.status||'',''];return`<tr><td><b>${esc(o.doc)}</b>${o.notes?`<div class="note">${esc(o.notes)}</div>`:''}</td><td>${esc(o.name||'')}${o.email?`<div class="note">${esc(o.email)}</div>`:''}</td><td><span class="tag ${st[1]}">${esc(st[0])}</span></td><td>${esc(o.sent?fmtDate(o.sent):'')}</td><td>${esc(o.done?fmtDate(o.done):'')}</td><td>${esc(o.svc||'')}</td><td style="font-family:monospace;font-size:12px">${esc(o.ext||'')}</td></tr>`}),'Nothing imported yet. Use "Import from another service" with an envelope or agreement report from DocuSign, Adobe Acrobat Sign, Dropbox Sign, PandaDoc or another service.');
  const i=$('ext-q');if(i)i.oninput=()=>{SEG.extq=i.value;clearTimeout(i._t);i._t=setTimeout(()=>{renderDocs();const n=$('ext-q');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length)}},250)}};
const _rc=renderContacts;renderContacts=function(...a){const r=_rc.apply(this,a);const b=$('contacts-body'),add=b&&b.querySelector('[data-a="ctedit"]');if(add&&!b.querySelector('[data-a="liopen"]'))add.insertAdjacentHTML('beforebegin','<button type="button" class="btn" data-a="liopen" data-id="contacts">Import contacts</button>');return r};
})();
