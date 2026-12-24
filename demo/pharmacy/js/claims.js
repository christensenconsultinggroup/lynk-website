/* Claims: a local simulator of third-party adjudication (nothing is sent to an insurer) */
function adjudicate(rx){const p=P(rx.patientId),d=D(rx.drugId);const pr=price(rx.drugId,rx.qty,rx.patientId,rx.cash);
  if(pr.planName==='Cash')return{ok:true,claims:[],price:pr};
  const base={rxId:rx.id,num:rx.num,fill:rx.fill||0,patientId:rx.patientId,drugId:rx.drugId,t:Date.now(),store:rxStore(rx),u:ME.id,sim:true};let rej=null;
  if(!p.cert)rej=['C4','Missing certificate / member ID'];
  else if(p.exp&&p.exp<today())rej=['C5',`Card expired ${fmtDate(p.exp)}: get the patient's current card`];
  else if(!d||!d.din)rej=['D1','Drug not covered: no DIN on file'];
  else{const ts=tooSoon(rx.patientId,rx.drugId,rx.id);if(ts&&!rx.ovr)rej=['A3',`Refill too soon (${ts.early} days early)`]}
  const c1={...base,id:uid(),payer:p.plan,seq:1,amount:pr.total,paid:rej?0:pr.plan,status:rej?'rejected':'paid',code:rej?rej[0]:'00',msg:rej?rej[1]:'Approved'};const out=[c1];
  if(!rej&&pr.plan2Name)out.push({...base,id:uid(),payer:pr.plan2Name,seq:2,amount:r2(pr.total-pr.plan),paid:pr.plan2,status:'paid',code:'00',msg:'Approved (coordination of benefits)'});
  if(!rej&&pr.plan3Name)out.push({...base,id:uid(),payer:pr.plan3Name,seq:3,amount:r2(pr.total-pr.plan-pr.plan2),paid:pr.plan3,status:'paid',code:'00',msg:'Approved (third payer)'});
  return{ok:!rej,claims:out,price:pr,rej}}
function submitClaims(rx){const a=adjudicate(rx);for(const c of a.claims)save('claims',c);if(a.claims.length)audit(a.ok?'Claim approved':'Claim rejected',`Rx ${rxNo(rx)} ${a.claims[0].payer}${a.rej?': '+a.rej[1]:''}`);return a}
function reverseClaims(rx,why){let n=0;for(const c of list('claims'))if(c.rxId===rx.id&&c.status==='paid'){save('claims',{...c,status:'reversed',revAt:Date.now(),revWhy:why||''});n++}if(n)audit('Claim reversed',`Rx ${rxNo(rx)}${why?': '+why:''}`);return n}
const rxClaims=rx=>list('claims').filter(c=>c.rxId===rx.id).sort((a,b)=>a.t-b.t);
const claimsHTML=rx=>{const cs=rxClaims(rx);return cs.length?`<ul class="lines">${cs.map(c=>`<li><span>${esc(c.payer)} · <span class="tag ${c.status==='paid'?'o':c.status==='rejected'?'a':''}">${esc(c.status)}</span><br><small class="mute">${esc(c.code)} ${esc(c.msg)} · ${esc(fmtTime(c.t))}</small></span><b>${money(c.paid)}</b></li>`).join('')}</ul>`:'<p class="note">No claims: billed as cash.</p>'};

function renderClaims(){const d=$('cl-date').value||today();const cs=list('claims').filter(c=>(c.store||'main')===curStore&&ymd(new Date(c.t))===d).sort((a,b)=>b.t-a.t);
  const paid=cs.filter(c=>c.status==='paid');const by={};for(const c of paid)by[c.payer]=(by[c.payer]||0)+num(c.paid);
  $('cl-stats').innerHTML=[[cs.length,'Claims sent'],[paid.length,'Paid'],[cs.filter(c=>c.status==='rejected').length,'Rejected',1],[money(paid.reduce((a,c)=>a+num(c.paid),0)),'Receivable from plans']].map(([n,l,h])=>`<div class="stat${h&&n?' hot':''}"><b>${n}</b><span>${l}</span></div>`).join('');
  const mx=Math.max(1,...Object.values(by));$('cl-payers').innerHTML=Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bar"><span>${esc(k)}</span><i style="width:${v/mx*100}%"></i><em>${money(v)}</em></div>`).join('')||'<p class="mute">No paid claims on this day.</p>';
  $('cl-list').innerHTML=cs.map(c=>`<tr data-a="rx" data-id="${esc(c.rxId)}"><td>${esc(fmtTime(c.t))}</td><td>Rx ${esc(c.num)}${c.fill?'-'+esc(c.fill):''}</td><td>${esc(pname(P(c.patientId)))}</td><td>${esc(c.payer)}${c.seq==2?' (2nd)':''}</td><td>${money(c.amount)}</td><td>${money(c.paid)}</td><td><span class="tag ${c.status==='paid'?'o':c.status==='rejected'?'a':''}">${esc(c.status)}</span><br><small class="mute">${esc(c.code)} ${esc(c.msg)}</small></td><td>${c.status==='paid'&&can('claims')?`<button class="btn sm" data-a="reverse" data-id="${esc(c.id)}">Reverse</button>`:''}</td></tr>`).join('')||'<tr><td colspan="8" class="empty">No claims on this day.</td></tr>'}
ACT.reverse=async id=>{const c=S.claims[id];if(!c||!await ask('Reverse this claim?',`${c.payer} paid ${money(c.paid)} on Rx ${c.num}. The reversal is recorded here only.`))return;save('claims',{...c,status:'reversed',revAt:Date.now()});audit('Claim reversed',`Rx ${c.num} ${c.payer}`);toast('Claim reversed')};
$('cl-date').addEventListener('input',()=>soon());
$('cl-csv').addEventListener('click',()=>{const d=$('cl-date').value||today();saveFile(`claims-${d}.csv`,toCSV([['Time','Rx','Patient','Payer','Seq','Amount','Paid','Status','Code','Message'],...list('claims').filter(c=>ymd(new Date(c.t))===d).map(c=>[new Date(c.t).toLocaleString(),c.num+(c.fill?'-'+c.fill:''),pname(P(c.patientId)),c.payer,c.seq,c.amount,c.paid,c.status,c.code,c.msg])]),'Claims report saved')});
