/* Order-to-cash pipeline: one place to see each order's next step.
   Quote → Order → Pick → Check → Ship & send → Invoice → Paid.
   - Check: scan each lot before it leaves; a manager can override with a reason (recorded in the audit trail).
   - Ship & send: carrier and tracking, then the invoice, packing slip, certificates of analysis and tracking go out in one email.
   - Export pack: HS codes, country of origin, commercial invoice, CERS data file, USMCA/CUSMA certificate of origin data, permits checklist.
     Lynk prepares the data; you (or your customs broker) still file the export declaration in CBSA CERS or the US AES. */
const PIPE=[['order','Order'],['pick','Pick'],['check','Check'],['ship','Ship & send'],['inv','Invoice'],['paid','Paid']];
const EXPORT_CO={CA:'Canada',US:'United States',MX:'Mexico',UK:'United Kingdom',EU:'European Union',AU:'Australia',NZ:'New Zealand',OTHER:'Other country'};
function soStage(so){const inv=list('invoices').find(i=>i.shipId&&i.shipId===so.shipId);
  if(inv&&window.invOpen&&invOpen(inv)<=0.005)return 6;if(inv)return 5;if(['shipped','delivered'].includes(so.status))return 4;if(so.status==='picked')return so.checked?3:2;if(so.status==='allocated')return 1;return 0}
function stepBar(so){const k=soStage(so);return `<ol class="pipe" aria-label="Order progress">${PIPE.map(([id,t],i)=>`<li class="${i<k?'done':i===k?'now':''}"${i===k?' aria-current="step"':''}><span>${i<k?'✓':i+1}</span>${t}</li>`).join('')}</ol>`}
const isExport=so=>{const c=CUS(so.customerId)||{};return !!c.country&&c.country!==(S.cfg.region==='US'?'US':S.cfg.region||'CA')};
const NEXT={0:['soalloc','Reserve stock'],1:['sopick','Pick'],2:['socheck','Check before shipping'],3:['soship','Ship & send']};

/* the pipeline board on Invoice → Orders to fill */
function pipeBoard(){const sos=list('sos').filter(s=>!['cancelled','draft'].includes(s.status)&&soStage(s)<6).sort((a,b)=>(a.req||a.date||'').localeCompare(b.req||b.date||''));
  const col=(k,t)=>{const xs=sos.filter(s=>Math.min(soStage(s),5)===k||(k===0&&soStage(s)===0));return `<div class="pcol"><h4>${t} <span class="mute">${xs.length}</span></h4>${xs.slice(0,8).map(s=>{const c=CUS(s.customerId)||{},n=NEXT[soStage(s)];return `<div class="pcard"><b>${esc(s.no)}</b> ${isExport(s)?'<span class="tag w">Export</span>':''}<div class="mute">${esc(c.name||'')}${s.req?' · due '+esc(fmtDate(s.req)):''}</div><div class="row" style="margin-top:6px"><button class="btn sm" data-a="soopen" data-id="${s.id}">Open</button>${n?`<button class="btn sm p" data-a="${n[0]}" data-id="${s.id}">${n[1]}</button>`:''}</div></div>`}).join('')||'<p class="mute">Nothing here</p>'}${xs.length>8?`<p class="mute">+ ${xs.length-8} more${k===5?' (see Invoices)':' (see the list below)'}</p>`:''}</div>`};
  return `<div class="pboard">${col(0,'To reserve')}${col(1,'To pick')}${col(2,'To check')}${col(3,'To ship')}${col(4,'Shipped, not invoiced')}${col(5,'Waiting for payment')}</div>`}

/* Check: scan every lot (and quantity) against the order before it can ship */
ACT.socheck=id=>{const so=S.sos[id];if(!so)return;const c=CUS(so.customerId)||{};const rows=so.lines.flatMap(l=>(l.alloc||[]).map(a=>({l,a,lot:LOT(a.lotId)||{}})));
  const mgr=window.can?can('approve'):true;
  formDlg({title:`Check ${so.no} before shipping`,wide:true,top:`${stepBar(so)}<p class="note" style="margin-top:0">Scan or type each lot as it goes in the box. Everything must match before ${esc(c.name||'the order')} can be shipped.</p>`,
    html:tbl(['Item','Lot','Qty','Scan lot','Count'],rows.map((x,k)=>`<tr><td>${esc(iname(IT(x.l.itemId)))}</td><td>${esc(x.lot.no||'—')}</td><td><b>${qty(x.a.qty)}</b></td><td><input id="f-ck${k}" placeholder="scan" autocomplete="off" style="max-width:150px" aria-label="Scan lot for ${esc(x.lot.no||'')}"></td><td><input id="f-cq${k}" type="number" value="" placeholder="${qty(x.a.qty)}" style="max-width:90px" aria-label="Counted quantity"></td></tr>`))
      +`<details style="margin-top:10px"><summary>Manager override</summary><p class="note">Ship without a full check only when scanning is impossible. ${mgr?'':'Your role cannot override; ask a manager.'}</p><label for="f-ovr">Reason (recorded in the audit trail)</label><input id="f-ovr" ${mgr?'':'disabled'}></details>`,
    buttons:[{act:'ok',label:'Checked: ready to ship',cls:'p'}],onAct:(a,v)=>{
      const bad=rows.filter((x,k)=>{const lot=String(v['ck'+k]||'').trim().toLowerCase(),q=v['cq'+k];const lotOk=lot&&(lot===String(x.lot.no||'').toLowerCase()||(window.gs1Parse&&(gs1Parse(lot)||{})['10']===x.lot.no));return !lotOk||(q!==''&&q!=null&&num(q)!==num(x.a.qty))});
      const ovr=String(v.ovr||'').trim();
      if(bad.length&&!ovr)return toast(`${bad.length} line${bad.length>1?'s':''} not checked or not matching: ${bad.map(x=>x.lot.no).join(', ')}`);
      if(bad.length&&!mgr)return toast('Only a manager can override the check');
      save('sos',{...S.sos[id],checked:Date.now(),checker:userName(),checkOverride:bad.length?ovr:''});
      audit(bad.length?'Shipping check overridden':'Order checked',`${so.no}${bad.length?' · '+ovr+' · unchecked: '+bad.map(x=>x.lot.no).join(', '):''}`);
      $('dlg-f').close();toast(bad.length?'Override recorded: ready to ship':'All lots match: ready to ship');setTimeout(()=>ACT.soship(id),150)}})};

/* Export pack */
function exportPack(so,sh){const c=CUS(so.customerId)||{};const lines=(sh?sh.lines:so.lines.flatMap(l=>(l.alloc||[]).map(a=>({itemId:l.itemId,lotId:a.lotId,qty:a.qty,price:l.price}))));
  const missing=[...new Set(lines.map(l=>IT(l.itemId)).filter(i=>i&&(!i.hs||!i.origin)).map(i=>iname(i)))];return {c,lines,missing}}
function commercialInvoicePdf(so,sh,ex){const {c,lines}=exportPack(so,sh);const doc=newDoc();if(!doc)return;let y=pdfHeader(doc,'Commercial invoice',`${so.no}${sh?' · '+sh.no:''} · ${fmtDate(sh?sh.date:today())}`);
  y=pdfText(doc,y,`Exporter: ${S.cfg.name||''}${S.cfg.addr?'\n'+S.cfg.addr:''}${S.cfg.bn?'\nBusiness number: '+S.cfg.bn:''}\nConsignee: ${c.name||''}\n${c.addr||''}\nCountry of destination: ${EXPORT_CO[c.country]||c.country||''}\nIncoterms: ${ex.incoterm||''} · Currency: ${ex.currency||S.cfg.currency||''}${ex.permit?'\nPermits / licences: '+ex.permit:''}`,{gap:0.15});
  y=pdfTable(doc,y,[['Description',0.34],['HS code',0.13],['Origin',0.1],['Lot',0.13],['Qty',0.08],['Unit',0.1],['Value',0.12]],lines.map(l=>{const i=IT(l.itemId)||{};return[iname(i),i.hs||'',i.origin||'',(LOT(l.lotId)||{}).no||'',qty(l.qty),cur(l.price),cur(num(l.qty)*num(l.price))]}));
  const tot=lines.reduce((s,l)=>s+num(l.qty)*num(l.price),0);y=pdfText(doc,y,`Total value: ${cur(tot)}${ex.usmca?'\nThe exporter certifies that the goods marked with origin CA, US or MX qualify as originating under USMCA/CUSMA (certification of origin data below).':''}`,{size:10});
  pdfText(doc,y+0.25,'I certify that the information on this invoice is true and correct.\n\nSigned: ______________________   Name: ____________________   Date: ____________',{size:9});
  return saveFile(`commercial-invoice-${so.no}.pdf`,doc.output('blob'),'Commercial invoice saved')}
function cersCsv(so,sh,ex){const {c,lines}=exportPack(so,sh);return saveFile(`export-data-${so.no}.csv`,toCSV([['Exporter','Consignee','Destination country','HS code','Description','Country of origin','Quantity','Unit value','Value','Currency','Incoterm','Permit','Mode of transport','Carrier','Tracking'],...lines.map(l=>{const i=IT(l.itemId)||{};return[S.cfg.name,c.name,c.country,i.hs,iname(i),i.origin,l.qty,l.price,num(l.qty)*num(l.price),ex.currency||S.cfg.currency||'',ex.incoterm,ex.permit,ex.mode,sh?sh.carrier:'',sh?sh.track:'']})]),'Saved: enter these values in CBSA CERS (or give them to your customs broker)')}
function usmcaPdf(so,sh,ex){const {c,lines}=exportPack(so,sh);const doc=newDoc();if(!doc)return;let y=pdfHeader(doc,'USMCA / CUSMA certification of origin (data elements)',so.no);
  y=pdfText(doc,y,`1. Certifier: exporter\n2. Exporter: ${S.cfg.name||''} ${S.cfg.addr||''}\n3. Producer: as listed by item (manufacturer)\n4. Importer: ${c.name||''} ${c.addr||''}\n9. Blanket period: ${ex.blanket||'single shipment'}`,{gap:0.15});
  y=pdfTable(doc,y,[['5. Description',0.42],['6. HS code',0.16],['7. Origin criterion',0.2],['Producer',0.22]],lines.map(l=>{const i=IT(l.itemId)||{};return[iname(i),i.hs||'',i.criterion||'',i.mfr||'']}));
  pdfText(doc,y+0.2,'I certify that the goods described qualify as originating and the information is true and accurate. I will keep the supporting documents for at least 5 years.\n\nSignature: ______________________   Name and title: ____________________   Date: ____________',{size:9});
  return saveFile(`usmca-${so.no}.pdf`,doc.output('blob'),'USMCA certification saved')}
ACT.soexport=id=>{const so=S.sos[id];const c=CUS(so.customerId)||{};const sh=so.shipId?S.ships[so.shipId]:null;const ex=so.export||{};const {missing}=exportPack(so,sh);const na=['CA','US','MX'].includes(c.country);
  formDlg({title:`Export papers for ${so.no} → ${EXPORT_CO[c.country]||c.country||''}`,wide:true,top:`<p class="note" style="margin-top:0">Lynk prepares the papers and data. You or your customs broker still file the export declaration (CBSA CERS in Canada, AES in the US) and get the export permits that your products need.</p>${missing.length?`<p class="neg"><b>Add an HS code and country of origin to:</b> ${esc(missing.join(', '))} (Inventory → item)</p>`:''}`,
    rows:[[{id:'incoterm',label:'Incoterms',type:'select',options:['','EXW','FCA','CPT','CIP','DAP','DPU','DDP'],value:ex.incoterm||''},{id:'currency',label:'Currency',value:ex.currency||S.cfg.currency||''},{id:'mode',label:'Mode of transport',type:'select',options:['','Road','Air','Courier','Ocean','Rail'],value:ex.mode||''}],
      {id:'permit',label:'Permits and licences (export permit, Health Canada / FDA import, narcotics export permit for controlled drugs)',value:ex.permit||''},
      [{id:'cers',label:'Export declaration filed (CERS / AES) – proof of report number',value:ex.cers||''},...(na?[{id:'usmca',label:'Claim USMCA/CUSMA preference',type:'check',value:ex.usmca}]:[])],
      {type:'html',html:'<h3 style="margin:10px 0 0">Checklist</h3>'},[{id:'k1',label:'Commercial invoice printed or sent',type:'check',value:ex.k1},{id:'k2',label:'Permits attached',type:'check',value:ex.k2},{id:'k3',label:'Declaration filed (if required)',type:'check',value:ex.k3}]],
    buttons:[{act:'ci',label:'Commercial invoice (PDF)'},{act:'csv',label:'Export data for CERS (CSV)'},...(na?[{act:'us',label:'USMCA certification (PDF)'}]:[]),{act:'save',label:'Save',cls:'p'}],
    onAct:(a,v)=>{const e={...ex,...v};save('sos',{...S.sos[id],export:e});if(a==='ci')commercialInvoicePdf(so,sh,e);if(a==='csv')cersCsv(so,sh,e);if(a==='us')usmcaPdf(so,sh,e);if(a==='save'){$('dlg-f').close();toast('Export details saved')}}})};
const exportReady=so=>{const e=so.export||{};return !isExport(so)||(e.k1&&e.k2&&e.k3&&!exportPack(so,null).missing.length)};

/* Ship & send: after shipping, one email with invoice, packing slip, certificates of analysis and tracking */
ACT.shipsend=async shipId=>{const sh=S.ships[shipId];if(!sh)return;const so=S.sos[sh.soId]||{},c=CUS(so.customerId)||{};const inv=list('invoices').find(i=>i.shipId===sh.id);
  const lots=[...new Set(sh.lines.map(l=>(LOT(l.lotId)||{}).no).filter(Boolean))];const track=sh.track?`${sh.carrier||''} tracking ${sh.track}`:'';
  const files=[];const add=async fn=>{const f=await captureFile(fn);if(f)files.push(f)};
  if(inv&&window.invPdf)await add(()=>invPdf(inv));await add(()=>slipPdf(sh));if(isExport(so))await add(()=>commercialInvoicePdf(so,sh,so.export||{}));
  const body=`Hello ${c.contact||c.name||''},\n\nYour order ${so.no}${so.cpo?' (your PO '+so.cpo+')':''} shipped on ${fmtDate(sh.date)}.${track?'\n'+track+'.':''}\n\nAttached: ${files.map(f=>f.name).join(', ')}.${lots.length?'\nLots shipped: '+lots.join(', ')+'. Certificates of analysis are available for each lot on request or are attached.':''}${inv?`\nInvoice ${inv.no} for ${cur(invTot(inv).total)} is due ${fmtDate(inv.due)}.${S.cfg.payLink?'\nPay online: '+S.cfg.payLink:''}${S.cfg.etransfer?'\nInterac e-Transfer: '+S.cfg.etransfer:''}`:''}\n\nThank you,\n${userName()}\n${S.cfg.name||''}`;
  const server=!!window.LYNK_MAIL_URL;
  formDlg({title:`Send shipping papers to ${c.name||''}`,wide:true,rows:[[{id:'to',label:'To',type:'email',value:c.apEmail||c.email||'',req:true},{id:'cc',label:'Cc',value:c.apEmail&&c.email&&c.apEmail!==c.email?c.email:''}],{id:'subj',label:'Subject',value:`Shipped: order ${so.no}${inv?' · invoice '+inv.no:''}`},{id:'body',label:'Message',type:'textarea',rows:9,value:body}],
    html:`<p class="note">Attachments: <b>${esc(files.map(f=>f.name).join(', ')||'none')}</b></p>${server?'':'<p class="note">This copy can\'t send email by itself: download the files, open your email app (the message is filled in) and attach them, then press <b>Mark as sent</b>.</p>'}`,
    buttons:[{act:'dl',label:'Download files'},{act:'open',label:'Open email app'},server?{act:'send',label:'Send now',cls:'p'}:{act:'mark',label:'Mark as sent',cls:'p'}],
    onAct:async(a,v)=>{if(a==='dl'){for(const f of files)await saveFile(f.name,f.data,'Saved '+f.name);return}
      if(!v.to)return toast('Enter an email address');
      if(a==='open'){const x=document.createElement('a');x.href=`mailto:${encodeURIComponent(v.to)}?${v.cc?'cc='+encodeURIComponent(v.cc)+'&':''}subject=${encodeURIComponent(v.subj)}&body=${encodeURIComponent(v.body)}`;x.target='_blank';x.click();return}
      if(a==='send'){try{const att=[];for(const f of files)att.push({name:f.name,data:await b64(f.data)});const r=await fetch(window.LYNK_MAIL_URL,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-Lynk':'1'},body:JSON.stringify({to:v.to,cc:v.cc,subject:v.subj,text:v.body,attachments:att})});if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||'Could not send')}catch(e){return toast(e.message)}}
      save('ships',{...S.ships[shipId],sentAt:Date.now(),sentTo:v.to});if(inv)save('invoices',{...S.invoices[inv.id],sentAt:S.invoices[inv.id].sentAt||Date.now(),sentTo:v.to,mails:[...(S.invoices[inv.id].mails||[]),{t:Date.now(),to:v.to,by:userName(),how:a==='send'?'sent':'marked'}]});
      audit('Shipping papers sent',`${sh.no}${inv?' · '+inv.no:''} to ${v.to}`,'mail');$('dlg-f').close();toast(a==='send'?'Sent':'Marked as sent')}})};
