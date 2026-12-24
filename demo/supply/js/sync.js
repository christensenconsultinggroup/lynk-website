/* Sync with the separate Lynk Books app. Supply writes a package file; Lynk Books imports it into the client's books.
   Ids are kept, so importing the same package twice updates records instead of duplicating them. */
function syncPackage(since){const keep=d=>!since||(d.t||0)>=since||(d.date||'')>=ymd(new Date(since));
  const docJ=new Set(['payin','payout']);
  return{lynk:'sync',v:1,app:'Lynk Supply',made:new Date().toISOString(),since:since?new Date(since).toISOString():null,
    from:{name:S.cfg.name||'',taxNo:S.cfg.taxNo||'',region:S.cfg.region||'CA',prov:S.cfg.prov||'',cur:S.cfg.cur||'CAD'},
    accounts:list('accounts'),
    customers:list('customers').map(c=>({id:c.id,name:c.name,type:c.type||'',rep:c.rep||'',email:c.apEmail||c.email||'',addr:c.addr||'',terms:c.terms||'',taxExempt:c.taxExempt||'',prov:c.prov||''})),
    suppliers:list('suppliers').map(s=>({id:s.id,name:s.name,email:s.email||'',addr:s.addr||'',terms:s.terms||''})),
    invoices:list('invoices').filter(i=>!['draft','pending'].includes(i.status)).filter(keep).map(i=>({...i,lines:(i.lines||[]).map(l=>({...l,cost:l.cost??lotCost(l.itemId,l.lotId),acct:l.acct||salesAcct(IT(l.itemId)),desc:l.desc||iname(IT(l.itemId)),cat:(IT(l.itemId)||{}).cat||''}))})),
    bills:list('bills').filter(keep),pays:list('pays').filter(keep),
    journals:list('journals').filter(j=>!docJ.has(j.src)&&!/^J-(inv|bill|pay)-/.test(j.id)).filter(keep)}}
ACT.syncexport=()=>formDlg({title:'Send to Lynk Books',top:`<p class="note" style="margin-top:0">Makes a file with your customers, vendors, confirmed invoices and credit notes (with cost and sales rep on each line, for commission), bills, payments and stock journals. In Lynk Books, open the client and choose <b>Import from Lynk Supply</b>. Importing again updates records; it does not duplicate them.</p>`,
  rows:[{id:'scope',label:'What to include',type:'select',options:[['all','Everything'],['last','Changes since the last export'+(S.cfg.lastSync?' ('+fmtTime(S.cfg.lastSync)+')':'')]]}],saveLabel:'Download file',
  onSave:v=>{const since=v.scope==='last'?S.cfg.lastSync||0:0;const p=syncPackage(since);saveFile(`lynk-supply-to-books-${today()}.json`,JSON.stringify(p),`Saved: ${p.invoices.length} invoices, ${p.bills.length} bills, ${p.pays.length} payments`);saveCfg({lastSync:Date.now()});audit('Exported to Lynk Books',`${p.invoices.length} invoices · ${p.bills.length} bills`,'books')}});

/* Setup → Email & Books: email templates and how the books are kept */
xtab('setup','mail','Email & Books',el=>{const T=k=>({...MAIL_T[k],...((S.cfg.mailT||{})[k]||{})});const merged=modOn('books');
  el.innerHTML=`<div class="card"><h3>How you keep the books</h3><label class="ck"><input type="radio" name="bkm" value="sep" ${merged?'':'checked'}> <b>Separate Lynk Books app</b> (recommended for accounting firms and for an outside bookkeeper): send invoices, bills and payments with <b>Send to Lynk Books</b>.</label><label class="ck"><input type="radio" name="bkm" value="in" ${merged?'checked':''}> <b>Built in</b>: receivables, payables, bank and ledger appear in this app.</label>
    <div class="row" style="margin-top:8px"><button class="btn" data-a="syncexport">Send to Lynk Books</button></div></div>
  <div class="card" style="margin-top:12px"><h3>Email templates</h3><p class="note">Fill-ins: {no} {total} {date} {due} {contact} {company} {me} {kind}. Emails open in your email app with the message filled in, and you attach the PDF. The hosted version can send directly once a mail server is set up.</p>
    ${['po','inv','stmt'].map(k=>`<h4 style="margin:12px 0 4px">${k==='po'?'Purchase order':k==='inv'?'Invoice and credit note':'Statement'}</h4><label for="mt-${k}-s">Subject</label><input id="mt-${k}-s" value="${esc(T(k).s)}"><label for="mt-${k}-b">Message</label><textarea id="mt-${k}-b" rows="6">${esc(T(k).b)}</textarea>`).join('')}
    <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn" id="mt-def">Reset</button><button class="btn p" id="mt-save">Save templates</button></div></div>`;
  for(const r of el.querySelectorAll('input[name=bkm]'))r.onchange=()=>{saveCfg({modules:{...(S.cfg.modules||{}),supply:true,books:r.value==='in'}});toast(r.value==='in'?'Books shown in this app':'Books kept in the separate app')};
  $('mt-save').onclick=()=>{const o={};for(const k of ['po','inv','stmt'])o[k]={s:$(`mt-${k}-s`).value,b:$(`mt-${k}-b`).value};saveCfg({mailT:o});toast('Saved')};$('mt-def').onclick=()=>{saveCfg({mailT:{}});toast('Templates reset')}});
