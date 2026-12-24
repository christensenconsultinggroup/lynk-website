/* Customer and vendor credits, shared by Lynk Supply and Lynk Books.
   Customer credits are credit notes (invoices with kind 'credit'): apply them to open invoices or refund them.
   Vendor credits are supplier credit memos (bills with kind 'debit'): apply them to open bills or record the refund you receive.
   Applying a credit records a zero-cash allocation (pays kind 'apply'); refunds post to the bank. */
const cnOpen=i=>-invOpen(i);/* unused part of a customer credit, as a positive number */
const vcOpen=b=>-billOpen(b);/* unused part of a vendor credit, as a positive number */
const custCredit=cid=>r2(list('invoices').filter(i=>i.kind==='credit'&&i.customerId===cid&&!['void','draft','pending'].includes(i.status)).reduce((s,i)=>s+cnOpen(i),0));
const vendCredit=sid=>r2(list('bills').filter(b=>b.kind==='debit'&&b.supplierId===sid&&b.status!=='void').reduce((s,b)=>s+vcOpen(b),0));
function payJ(p){/* journal for credit refunds */const bank=p.bank||AC.bank,amt=num(p.amount);
  if(p.kind==='crefund')jSave('J-pay-'+p.id,p.date,`Refund to ${(CUS(p.partyId)||{}).name||''} ${p.ref||''}`,[{a:AC.ar,dr:amt,p:p.partyId},{a:bank,cr:amt}],{src:'crefund',srcId:p.id});
  if(p.kind==='vrefund')jSave('J-pay-'+p.id,p.date,`Refund from ${(SUP(p.partyId)||{}).name||''} ${p.ref||''}`,[{a:bank,dr:amt},{a:AC.ap,cr:amt,p:p.partyId}],{src:'vrefund',srcId:p.id})}

/* ---------- customer credits ---------- */
ACT.cnapply=id=>applyCredit(S.invoices[id]);
ACT.cnrefund=id=>{const cn=S.invoices[id];if(!cn)return;const open=cnOpen(cn);if(open<0.01)return toast('Nothing left on this credit');
  formDlg({title:`Refund credit ${cn.no}`,top:`<p class="note" style="margin-top:0">${esc((CUS(cn.customerId)||{}).name||'')} has ${cur(open)} unused on this credit. Record the money you sent back.</p>`,
    rows:[[{id:'date',label:'Date',type:'date',value:today()},{id:'amount',label:'Amount',type:'number',value:r2(open)}],[{id:'method',label:'Method',type:'select',options:['EFT','Cheque','Credit card reversal','Wire','Cash']},{id:'ref',label:'Reference'},{id:'bank',label:'Paid from',type:'select',options:acctOpts(a=>a.sub==='bank')}]],saveLabel:'Record refund',
    onSave:v=>{const amt=r2(num(v.amount));if(amt<=0||amt>open+0.005)return toast('Check the amount'),false;const p=save('pays',{id:uid(),no:nextNo('pays','RF'),kind:'crefund',partyId:cn.customerId,date:v.date,amount:amt,method:v.method,ref:v.ref,bank:v.bank,alloc:[{docId:cn.id,amount:-amt}]});payJ(p);audit('Customer refund',`${cn.no} ${cur(amt)}`,'books');toast('Refund recorded')}})};

/* ---------- vendor credits ---------- */
function renderVC(el){const q=fval('vc-q'),st=lsGet('sup.vc-s')||'open';const vs=list('bills').filter(b=>b.kind==='debit'&&(st==='all'||(st==='open'?vcOpen(b)>0.01&&b.status!=='void':vcOpen(b)<=0.01||b.status==='void'))&&matchQ(q,b.no,b.ref,(SUP(b.supplierId)||{}).name,(b.lines||[]).map(l=>l.desc).join(' ')))
    .sort((a,c)=>String(c.date).localeCompare(a.date));const tot=vs.reduce((s,b)=>s+Math.max(0,vcOpen(b)),0);
  el.innerHTML=`<div class="row" style="margin-bottom:10px;gap:8px;flex-wrap:wrap">${flt('vc-q','Search vendor, credit memo or reason')}<select id="vc-s" style="width:auto" aria-label="Show">${opts([['open','Unused credits'],['used','Used or void'],['all','All vendor credits']],st)}</select><span class="sp"></span><span class="mute">Unused ${cur(tot)}</span><button class="btn p" data-a="vcnew">+ Vendor credit</button></div>
  <p class="note" style="margin-top:0">A vendor credit is a credit memo from a supplier: for returned goods, damaged stock, a price adjustment or a rebate. Apply it to a bill from the same vendor, or record the refund when the vendor pays you back. Returns to a supplier from stock create one automatically.</p>`+
  sortT('vc',['Credit','Vendor','Vendor memo','Date','Reason','Total','Unused','Status',''],vs.map(b=>{const t=billTot(b),s=billStatus(b),u=vcOpen(b);return{k:[b.no,(SUP(b.supplierId)||{}).name||'',b.ref||'',b.date,(b.lines[0]||{}).desc||'',t.total,u,s[0]],
    h:`<tr><td><b>${esc(b.no)}</b></td><td>${esc((SUP(b.supplierId)||{}).name||'')}</td><td>${esc(b.ref||'')}</td><td>${esc(fmtDate(b.date))}</td><td>${esc((b.lines||[]).map(l=>l.desc).filter(Boolean).join('; ').slice(0,60))}</td><td>${cur(t.total)}</td><td><b>${cur(Math.max(0,u))}</b></td><td><span class="tag ${s[1]}">${esc(b.status==='void'?'Void':u>0.01?'Unused':'Used')}</span></td><td>${u>0.01&&b.status!=='void'?`<button class="btn sm p" data-a="vcapply" data-id="${b.id}">Apply to bill</button> <button class="btn sm" data-a="vcrefund" data-id="${b.id}">Refund received</button>`:''}${allocTo(b.id)===0&&b.status!=='void'&&!b.auto?` <button class="btn sm" data-a="vcedit" data-id="${b.id}">Edit</button>`:''}</td></tr>`}}),3);
  bindFlt('vc-q');$('vc-s').onchange=e=>{lsSet('sup.vc-s',e.target.value);soon()}}
ACT.vcnew=()=>ACT.vcedit();
ACT.vcedit=id=>{const b=S.bills[id]||{kind:'debit',date:today(),lines:[{acct:'5000',desc:'',qty:1,price:''}],tax:0};const l0=b.lines[0]||{};
  const accts=acctOpts(a=>['expense','asset'].includes(a.type)&&!['ar','bank'].includes(a.sub));
  formDlg({title:id?`Vendor credit ${b.no}`:'New vendor credit',rows:[[{id:'supplierId',label:'Vendor',type:'select',options:[['','Choose…'],...list('suppliers').map(s=>[s.id,s.name])],value:b.supplierId||''},{id:'ref',label:'Vendor credit memo number',value:b.ref},{id:'date',label:'Date',type:'date',value:b.date}],
    [{id:'reason',label:'Reason',type:'select',options:['Returned goods','Damaged or short shipment','Price adjustment','Rebate or allowance','Overbilled','Other'],value:b.reason||'Returned goods'},{id:'desc',label:'Description',value:l0.desc}],
    [{id:'acct',label:'Reduce this account',type:'select',options:accts,value:l0.acct||'5000'},{id:'amt',label:'Amount before tax',type:'number',value:l0.price},{id:'tax',label:'Sales tax on the credit',type:'number',value:b.tax}]],
    html:'<p class="note">Usually the account the original bill was charged to: inventory or cost of goods for stock, or the expense account for services.</p>',
    del:id&&!allocTo(id)?()=>{del('bills',id);jSave('J-bill-'+id,b.date,'',[])}:null,
    onSave:v=>{if(!v.supplierId)return toast('Choose a vendor'),false;if(num(v.amt)<=0)return toast('Enter the amount'),false;
      const o=save('bills',{...b,id:id||uid(),no:b.no||nextNo('bills','VC'),kind:'debit',supplierId:v.supplierId,ref:v.ref,date:v.date,due:v.date,reason:v.reason,tax:num(v.tax),status:'open',lines:[{acct:v.acct,desc:v.desc||v.reason,qty:1,price:num(v.amt)}]});postBill(o);audit('Vendor credit saved',`${o.no} ${(SUP(o.supplierId)||{}).name||''} ${cur(billTot(o).total)}`,'books');toast('Saved')}})};
ACT.vcapply=id=>{const vc=S.bills[id];if(!vc)return;const open=list('bills').filter(b=>b.supplierId===vc.supplierId&&!['debit','expense'].includes(b.kind)&&billOpen(b)>0.01).sort((a,c)=>String(a.due).localeCompare(c.due));if(!open.length)return toast('No open bills from this vendor');
  formDlg({title:`Apply vendor credit ${vc.no}`,top:`<p class="note" style="margin-top:0">${cur(vcOpen(vc))} unused.</p>`,rows:[{id:'bill',label:'Bill',type:'select',options:open.map(b=>[b.id,`${b.no}${b.ref?' · '+b.ref:''} · due ${fmtDate(b.due)} · open ${cur(billOpen(b))}`])},{id:'amt',label:'Amount',type:'number',value:r2(Math.min(vcOpen(vc),billOpen(open[0])))}],saveLabel:'Apply',
    onSave:v=>{const amt=r2(num(v.amt)),b=S.bills[v.bill];if(amt<=0||amt>vcOpen(vc)+0.005||amt>billOpen(b)+0.005)return toast('Check the amount'),false;save('pays',{id:uid(),kind:'apply',partyId:vc.supplierId,date:today(),amount:0,alloc:[{docId:b.id,amount:amt},{docId:vc.id,amount:-amt}]});audit('Vendor credit applied',`${vc.no} → ${b.no} ${cur(amt)}`,'books');toast('Applied')}})};
ACT.vcrefund=id=>{const vc=S.bills[id];if(!vc)return;const open=vcOpen(vc);
  formDlg({title:`Refund from vendor for ${vc.no}`,rows:[[{id:'date',label:'Date received',type:'date',value:today()},{id:'amount',label:'Amount',type:'number',value:r2(open)}],[{id:'method',label:'Method',type:'select',options:['EFT','Cheque','Card refund','Wire']},{id:'ref',label:'Reference'},{id:'bank',label:'Deposited to',type:'select',options:acctOpts(a=>a.sub==='bank')}]],saveLabel:'Record refund',
    onSave:v=>{const amt=r2(num(v.amount));if(amt<=0||amt>open+0.005)return toast('Check the amount'),false;const p=save('pays',{id:uid(),no:nextNo('pays','VR'),kind:'vrefund',partyId:vc.supplierId,date:v.date,amount:amt,method:v.method,ref:v.ref,bank:v.bank,alloc:[{docId:vc.id,amount:-amt}]});payJ(p);audit('Vendor refund received',`${vc.no} ${cur(amt)}`,'books');toast('Refund recorded')}})};

/* tabs: Books → Bills & expenses, and Supply → Purchase orders */
xtab('ap','vc','Vendor credits',renderVC);
xtab('buy','vc','Vendor credits',renderVC);
