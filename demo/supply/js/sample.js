/* Sample company: a fictional pharmaceutical distributor with about four months of history.
   Every name here is invented. Records are written with back-dated dates and posted to the books the same way the screens post them. */
function ensureCOA(){if(list('accounts').length)return;for(const [id,name,type,sub] of COA)save('accounts',{id,name,type,sub})}
function loadSample(){
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[Math.floor(rnd()*a.length)];
  const T0=today(),D=n=>addDays(T0,n),ts=(d,h=10)=>{const x=parseYmd(d);x.setHours(h,ri(0,59));return x.getTime()};
  ensureCOA();if(!S.cfg.name||S.cfg.name==='Northgate Medical Distribution')saveCfg({name:'Northgate Medical Distribution',addr:'4400 Tomken Rd, Mississauga ON',phone:'905-555-0140',email:'orders@northgate.example',del:'DEL-0001234 (sample)'});
  saveCfg({staff:[{name:'R. Okafor',role:'qa'},{name:'D. Lavoie',role:'wh'},{name:'S. Patel',role:'wh'},{name:'M. Chen',role:'buyer'},{name:'J. Moreau',role:'sales'},{name:'Aidan M.',role:'sales'},{name:'A. Haddad',role:'acct'}]});
  /* warehouses and locations */
  const W1=save('whs',{id:uid(),name:'Mississauga DC',addr:'4400 Tomken Rd, Mississauga ON',licence:'DEL-0001234 (sample)',region:'CA'}),W2=save('whs',{id:uid(),name:'Calgary cross-dock',addr:'88 Barlow Tr NE, Calgary AB',licence:'DEL-0001234-02 (sample)',region:'CA'});
  const bin=(code,zone,w,o={})=>save('bins',{id:uid(),code,zone,whId:w.id,desc:ZONES[zone],cap:o.cap||'',sensor:o.sensor||''});
  const B={};for(const c of ['A-01','A-02','A-03','A-04','A-05','A-06'])B[c]=bin(c,'amb',W1,{sensor:c==='A-01'?'TL-AMB-1':''});B['K-01']=bin('K-01','cool',W1,{sensor:'TL-COOL-1'});
  B['C-01']=bin('C-01','cold',W1,{sensor:'TL-FR-1'});B['C-02']=bin('C-02','cold',W1,{sensor:'TL-FR-2'});B['F-01']=bin('F-01','frz',W1,{sensor:'TL-FZ-1'});B['V-01']=bin('V-01','ctl',W1);
  B['Q-01']=bin('Q-01','qua',W1);B['R-01']=bin('R-01','ret',W1);B['X-01']=bin('X-01','rej',W1);B['S-01']=bin('S-01','stage',W1);B['YA-01']=bin('YA-01','amb',W2);B['YC-01']=bin('YC-01','cold',W2,{sensor:'TL-YYC-1'});
  /* suppliers */
  const sup=(name,type,o)=>save('suppliers',{id:uid(),name,type,country:'CA',qual:'approved',terms:30,lead:7,...o});
  const S1=sup('Maplecrest Pharma','mfr',{contact:'Order desk',email:'orders@maplecrest.example',lic:'DEL-55120 (sample)',licExp:D(400),gdpExp:D(300),qaNo:'QA-014',qaSigned:D(-500),qaReview:D(230),buyer:'M. Chen',carrier:'Supplier truck',remarks:'Order cut-off 2 pm for next-day delivery. Send CoA with every lot.',lastAudit:D(-200),nextAudit:D(165),terms:45,lead:10});
  const S2=sup('Borealis Generics','mfr',{email:'supply@borealis.example',lic:'DEL-61877 (sample)',licExp:D(250),gdpExp:D(250),qaNo:'QA-019',qaSigned:D(-420),qaReview:D(310),minOrder:1500,remarks:'Minimum order CA$1,500. Short-dated stock credited on return within 90 days.',lastAudit:D(-320),nextAudit:D(45),lead:7});
  const S3=sup('Kestrel Biologics','mfr',{email:'cs@kestrelbio.example',lic:'DEL-70011 (sample)',licExp:D(500),gdpExp:D(420),qaNo:'QA-022',qaSigned:D(-300),qaReview:D(60),carrier:'ColdLink Logistics',remarks:'Cold chain only. Logger download must accompany each delivery.',lastAudit:D(-90),nextAudit:D(275),terms:60,lead:14});
  const S4=sup('Harbourline Medical','mfr',{email:'orders@harbourline.example',licExp:D(38),gdpExp:D(38),qaNo:'QA-008',qaSigned:D(-760),qaReview:D(-30),remarks:'Quality agreement review overdue: audit scheduled.',lastAudit:D(-400),nextAudit:D(-35),lead:5});
  const S5=sup('Summit Vaccines','importer',{email:'trade@summitvax.example',lic:'DEL-80931 (sample)',licExp:D(600),gdpExp:D(600),qaNo:'QA-025',qaSigned:D(-200),qaReview:D(530),carrier:'ColdLink Logistics',lastAudit:D(-60),nextAudit:D(300),terms:30,lead:21});
  const S6=sup('ColdLink Logistics','carrier',{email:'dispatch@coldlink.example',qual:'conditional',qaNo:'TA-003',qaSigned:D(-150),qaReview:D(215),lastAudit:D(-150),nextAudit:D(30)});
  /* items */
  const it=(name,strength,form,mfr,s,cat,storage,cost,price,o={})=>save('items',{id:uid(),name,strength,form,mfr:mfr,supplierId:s.id,cat,storage,cost,price,tax:['dev','sup','otc','nhp'].includes(cat)?'std':'zero',uom:'each',lotCtl:true,expCtl:true,
    sku:nextNo('items','SKU','sku'),gtin:(b=>b+gs1Check(b))('0'+String(ri(6000000,6999999))+String(ri(10000,99999))),din:['rx','bio','vax','ctl','otc'].includes(cat)?'02'+ri(100000,499999):'',npn:cat==='nhp'?'80'+ri(100000,999999):'',upc:'0'+ri(60000,69999)+ri(100000,999999),ndc:'',pack:o.pack||'',case:o.case||24,shelf:o.shelf||24,rop:o.rop||60,roq:o.roq||200,lead:s.lead,sched:o.sched||'',atc:o.atc||'',serial:!!o.serial,...o});
  const I=[
    it('Amoxicillin','500 mg','capsule, bottle of 100','Borealis Generics',S2,'rx','amb',8.4,12.9,{atc:'J01CA04',rop:80,roq:240}),
    it('Atorvastatin','20 mg','tablet, bottle of 90','Borealis Generics',S2,'rx','amb',6.2,10.5,{atc:'C10AA05',rop:100,roq:300}),
    it('Metformin','500 mg','tablet, bottle of 500','Borealis Generics',S2,'rx','amb',9.8,15.2,{atc:'A10BA02',rop:80,roq:240}),
    it('Ramipril','10 mg','capsule, bottle of 100','Maplecrest Pharma',S1,'rx','amb',7.1,11.8,{atc:'C09AA05'}),
    it('Levothyroxine','100 mcg','tablet, bottle of 90','Maplecrest Pharma',S1,'rx','amb',5.6,9.4,{atc:'H03AA01'}),
    it('Salbutamol inhaler','100 mcg/dose','200-dose inhaler','Maplecrest Pharma',S1,'rx','amb',6.9,11.2,{atc:'R03AC02',rop:120,roq:360}),
    it('Insulin glargine pen','100 U/mL','3 mL pen, box of 5','Kestrel Biologics',S3,'bio','cold',62,84,{atc:'A10AE04',rop:40,roq:120,shelf:30,serial:true}),
    it('Adalimumab biosimilar','40 mg/0.4 mL','prefilled syringe, 2-pack','Kestrel Biologics',S3,'bio','cold',610,745,{atc:'L04AB04',rop:8,roq:24,shelf:24,serial:true}),
    it('Influenza vaccine, quadrivalent','15 mcg HA/strain','0.5 mL prefilled syringe, box of 10','Summit Vaccines',S5,'vax','cold',118,149,{atc:'J07BB02',rop:30,roq:100,shelf:12}),
    it('Hepatitis B vaccine','20 mcg/mL','1 mL vial','Summit Vaccines',S5,'vax','cold',21,28.5,{atc:'J07BC01',rop:40,roq:120,shelf:36}),
    it('Varicella vaccine, live','≥1350 PFU','vial with diluent','Summit Vaccines',S5,'vax','frz',95,121,{atc:'J07BK01',rop:10,roq:40,shelf:18}),
    it('Hydromorphone','2 mg','tablet, bottle of 100','Maplecrest Pharma',S1,'ctl','amb',14.5,22,{atc:'N02AA03',sched:'N',rop:20,roq:60}),
    it('Lorazepam','1 mg','tablet, bottle of 100','Borealis Generics',S2,'ctl','amb',4.9,8.2,{atc:'N05BA06',sched:'B',rop:20,roq:60}),
    it('Nitrile exam gloves','Medium','box of 100','Harbourline Medical',S4,'sup','amb',6.5,11.5,{rop:200,roq:600,shelf:60,case:10}),
    it('Safety syringe','3 mL 25G','box of 100','Harbourline Medical',S4,'dev','amb',18,29,{rop:60,roq:200,shelf:60,case:10}),
    it('Ibuprofen','200 mg','tablet, bottle of 100','Borealis Generics',S2,'otc','amb',3.1,5.9,{atc:'M01AE01',rop:100,roq:300,shelf:36})];
  const home=i=>i.sched?B['V-01']:i.storage==='cold'?(rnd()<0.5?B['C-01']:B['C-02']):i.storage==='frz'?B['F-01']:B['A-0'+ri(1,6)];
  I.forEach((i,k)=>{I[k]=save('items',{...i,home:home(i).id})});
  const [AMX,ATV,MET,RAM,LEV,SAL,INS,ADA,FLU,HBV,VAR,HYD,LOR,GLV,SYR,IBU]=I;
  /* customers and a price list */
  const PL=save('pricelists',{id:uid(),name:'Hospital contract 2026',pct:-6,prices:{[INS.id]:79,[ADA.id]:705,[FLU.id]:139}});
  const cus=(name,type,o)=>save('customers',{id:uid(),name,type,acct:nextNo('customers','C','acct'),prov:'ON',country:'CA',terms:30,credit:50000,minShelf:180,lic:'',licVer:D(-ri(10,60)),...o});
  const C1=cus('Main Street Pharmacy','pharmacy',{contact:'Pharmacy manager',email:'rx@mainstreet.example',phone:'905-555-0101',addr:'12 Main St, Brampton ON',lic:'OCP-30412 (sample)',licExp:D(210),ctlAuth:true,ctlNo:'OCP-30412',ctlExp:D(210),credit:40000,minShelf:120,rep:'Aidan M.',shipCarrier:'Purolator',shipService:'Next day',shipPack:'Standard carton',shipHours:'Mon–Fri 9:00–17:00',shipDays:'Mon, Wed, Fri',remarks:'Prefers delivery before 11 am. Controlled drugs signed for by the pharmacist on duty only.',qaNo:'CQA-101',qaSigned:D(-180)});
  const C2=cus('Riverside Family Health','clinic',{email:'office@riverside.example',addr:'300 River Rd, Hamilton ON',lic:'CPSO-88120 (sample)',licExp:D(300),credit:15000,minShelf:90,terms:30,rep:'J. Moreau',shipCarrier:'Canpar',shipService:'Standard ground',shipHours:'Mon–Thu 8:30–16:30',remarks:'Small clinic: no pallet deliveries. Vaccines by insulated shipper only.'});
  const C3=cus('St. Clair General Hospital','hospital',{email:'pharmacy.purchasing@stclair.example',addr:'1 Hospital Dr, Toronto ON',lic:'PHA-1022 (sample)',licExp:D(500),ctlAuth:true,ctlNo:'HOSP-1022',ctlExp:D(500),credit:250000,terms:45,plId:PL.id,minShelf:240,rep:'J. Moreau',apEmail:'ap@stclair.example',shipCarrier:'ColdLink Logistics',shipService:'Next day',shipPack:'Insulated shipper (2–8 °C)',shipHours:'Receiving dock 6:00–14:00',shipDays:'Tue, Thu',shipAcct:'CL-55102',remarks:'Hospital PO number required on every invoice. Deliver to the pharmacy receiving dock, door 4.',qaNo:'CQA-088',qaSigned:D(-400),qaReview:D(330)});
  const C4=cus('Lakeshore Pharmacy','pharmacy',{email:'orders@lakeshorerx.example',addr:'55 Lakeshore Blvd, Oakville ON',lic:'OCP-29881 (sample)',licExp:D(-9),credit:25000,rep:'Aidan M.',remarks:'Licence renewal requested: hold shipments until the new licence is on file.'});
  const C5=cus('Northern Health Authority','gov',{email:'supply@nha.example',addr:'1200 Bay St, Thunder Bay ON',lic:'GOV (sample)',licExp:D(700),credit:400000,terms:60,exempt:false,minShelf:270,rep:'Aidan M.',shipCarrier:'ColdLink Logistics',shipService:'Our own truck route',shipPack:'Refrigerated vehicle',remarks:'Tendered contract 2025-118. Quarterly price review.',qaNo:'CQA-120',qaSigned:D(-90),qaReview:D(640)});
  const C6=cus('Bow Valley Pharmacy','pharmacy',{prov:'AB',email:'rx@bowvalley.example',addr:'21 Banff Ave, Canmore AB',lic:'ACP-7710 (sample)',licExp:D(150),credit:20000,minShelf:120,rep:'J. Moreau',shipCarrier:'Purolator',shipService:'Standard ground',remarks:'Slow payer: check balance before releasing large orders.'});
  const CUSTS=[C1,C1,C2,C3,C3,C5,C6,C4];
  /* opening capital */
  jSave('J-open-cap',D(-125),'Owner investment',[{a:'1000',dr:650000},{a:'3000',cr:650000}],{src:'manual'});
  jSave('J-open-eq',D(-125),'Warehouse and cold-chain equipment',[{a:'1500',dr:48000},{a:'1510',dr:36000},{a:'1000',cr:84000}],{src:'manual'});
  /* running stock for the simulation */
  const ST=[];const mv=[];const addMv=(m,d)=>{const o=save('moves',{id:uid(),t:ts(d,ri(8,17)),date:d,who:pick(['D. Lavoie','S. Patel']),...m});mv.push(o);return o};
  const postAll=()=>{postMoves(mv.splice(0))};
  let lotSeq=1000;
  function receivePO(s,lines,d,o={}){const po=save('pos',{id:uid(),no:nextNo('pos','PO'),supplierId:s.id,date:addDays(d,-s.lead),expected:d,status:'sent',sent:ts(addDays(d,-s.lead)),whId:W1.id,lines:lines.map(l=>({itemId:l.i.id,qty:l.q,price:l.p??l.i.cost,recv:0}))});
    if(o.noReceive)return po;
    const r=save('rcpts',{id:uid(),no:nextNo('rcpts','GR'),t:ts(d),date:d,poId:po.id,supplierId:s.id,slip:'PS-'+ri(10000,99999),carrier:s===S5||s===S3?'ColdLink Logistics':'Supplier truck',temp:lines.some(l=>l.i.storage==='cold')?String((3+rnd()*3).toFixed(1)):'',tempOk:true,seal:true,coa:true,who:'D. Lavoie',lines:[]});
    for(const [k,l] of lines.entries()){const q=o.partial&&k===0?Math.round(l.q/2):l.q;const exp=l.exp||addDays(d,ri(Math.round(l.i.shelf*30*0.55),Math.round(l.i.shelf*30*0.9)));
      const st=l.st||'released';const lot=save('lots',{id:uid(),itemId:l.i.id,no:(l.i.name.slice(0,3).toUpperCase())+(++lotSeq)+String.fromCharCode(65+ri(0,5)),exp,mfg:addDays(exp,-l.i.shelf*30),cost:l.p??l.i.cost,status:st,supplierId:s.id,rcptId:r.id,coa:true,created:ts(d),serials:'',
        released:st==='released'?ts(addDays(d,1)):null,relBy:st==='released'?'R. Okafor':'',checklist:st==='released'?{coa:true,spec:true,recv:true,sup:true}:null,holdWhy:l.why||''});
      const bn=st==='released'?BIN(l.i.home):B['Q-01'];addMv({type:'receive',itemId:l.i.id,lotId:lot.id,binId:bn.id,qty:q,ref:`${r.no} · ${po.no}`,cost:lot.cost,docId:r.id},d);
      r.lines.push({itemId:l.i.id,lotId:lot.id,qty:q,damaged:0,cost:lot.cost,binId:bn.id});po.lines[k].recv=q;if(st==='released')ST.push({itemId:l.i.id,lotId:lot.id,binId:bn.id,qty:q,exp,from:d})}
    save('rcpts',r);save('pos',{...po,status:po.lines.every(l=>l.recv>=l.qty)?'received':'partial'});postAll();return {po,r}}
  function billFor(x,d,o={}){const {po,r}=x;const lines=r.lines.map(l=>{const pl=po.lines.find(p=>p.itemId===l.itemId);const price=o.bump&&l===r.lines[0]?r2(pl.price*1.06):pl.price;return{itemId:l.itemId,desc:iname(IT(l.itemId)),qty:l.qty,price,rcv:l.qty,rcvCost:l.cost,poPrice:pl.price,poQty:pl.qty}});
    const s=SUP(po.supplierId);const tax=r2(lines.reduce((t,l)=>t+(IT(l.itemId).tax==='std'?l.qty*l.price*0.13:0),0));
    const b=save('bills',{id:uid(),no:nextNo('bills','BL'),kind:'bill',supplierId:s.id,date:d,due:addDays(d,s.terms||30),ref:'INV-'+ri(100000,999999),poId:po.id,rcptIds:[r.id],lines,tax,status:'open',hold:!!o.bump});postBill(b);return b}
  function pay(kind,doc,d,amt){const party=kind==='in'?doc.customerId:doc.supplierId;amt=r2(amt);
    const p=save('pays',{id:uid(),no:nextNo('pays',kind==='in'?'RC':'PM'),kind,partyId:party,date:d,amount:amt,method:kind==='in'?pick(['EFT / direct deposit','Cheque','EFT / direct deposit']):'EFT',ref:kind==='in'?'Remit '+ri(1000,9999):'EFT '+ri(1000,9999),bank:'1000',alloc:[{docId:doc.id,amount:amt}]});
    jSave('J-pay-'+p.id,d,kind==='in'?`Payment from ${CUS(party).name}`:`Payment to ${SUP(party).name}`,kind==='in'?[{a:'1000',dr:amt},{a:AC.ar,cr:amt,p:party}]:[{a:AC.ap,dr:amt,p:party},{a:'1000',cr:amt}],{src:kind==='in'?'payin':'payout',srcId:p.id});
    if(d>=D(-35))save('banktx',{id:uid(),acct:'1000',date:d,desc:(kind==='in'?'DEPOSIT ':'EFT PAYMENT ')+(kind==='in'?CUS(party).name:SUP(party).name).toUpperCase(),amount:kind==='in'?amt:-amt,status:'matched',match:p.no,matchId:p.id});return p}
  /* initial stock, 120 days ago */
  const BILLS=[];const d0=D(-120);
  BILLS.push([receivePO(S2,[{i:AMX,q:600},{i:ATV,q:800},{i:MET,q:500},{i:IBU,q:700},{i:LOR,q:150}],d0),d0]);
  BILLS.push([receivePO(S1,[{i:RAM,q:400},{i:LEV,q:450},{i:SAL,q:700},{i:HYD,q:120},{i:SAL,q:200,exp:D(48)}],D(-119)),D(-119)]);
  BILLS.push([receivePO(S3,[{i:INS,q:260},{i:ADA,q:40}],D(-118)),D(-118)]);
  BILLS.push([receivePO(S5,[{i:FLU,q:260,exp:D(150)},{i:HBV,q:300},{i:VAR,q:60}],D(-117)),D(-117)]);
  BILLS.push([receivePO(S4,[{i:GLV,q:1200},{i:SYR,q:400}],D(-116)),D(-116)]);
  BILLS.push([receivePO(S2,[{i:AMX,q:80,exp:D(-6)}],D(-45)),D(-45)]);BILLS.push([receivePO(S1,[{i:RAM,q:90,exp:D(55)}],D(-20)),D(-20)]);
  /* sales simulation */
  const INV=[];
  function sell(c,lines,d,o={}){const so=save('sos',{id:uid(),no:nextNo('sos','SO'),customerId:c.id,cpo:'PO-'+ri(1000,9999),date:d,status:'confirmed',confirmed:ts(d,9),src:c.type==='pharmacy'&&rnd()<0.4?'Pharmacy file':'',lines:[]});
    const min=num(c.minShelf);for(const l of lines){const it=l.i;if(it.sched&&!c.ctlAuth)continue;let need=l.q;const alloc=[];
      const lots=ST.filter(x=>x.itemId===it.id&&x.qty>0&&x.from<=d&&daysBetween(d,x.exp)>=Math.min(min,120)).sort((a,b)=>a.exp.localeCompare(b.exp));
      for(const x of lots){if(need<=0)break;const q=Math.min(need,x.qty);alloc.push({lotId:x.lotId,binId:x.binId,qty:q,x});need-=q}
      const price=c.plId&&PL.prices[it.id]?PL.prices[it.id]:r2(it.price*(c.plId?0.94:1));so.lines.push({itemId:it.id,qty:l.q,price,alloc:alloc.map(({lotId,binId,qty})=>({lotId,binId,qty})),short:need>0?need:0,_a:alloc})}
    if(!so.lines.length){del('sos',so.id);return null}
    if(o.status==='confirmed'||o.status==='draft'){save('sos',{...so,status:o.status,lines:so.lines.map(({_a,...l})=>({...l,alloc:[],short:0}))});return so}
    if(o.status==='allocated'||o.status==='picked'){save('sos',{...so,status:o.status,picked:o.status==='picked'?ts(d,14):null,picker:o.status==='picked'?'S. Patel':'',lines:so.lines.map(({_a,...l})=>l)});return so}
    const sh=save('ships',{id:uid(),no:nextNo('ships','SH'),t:ts(d,15),date:d,soId:so.id,carrier:so.lines.some(l=>IT(l.itemId).storage!=='amb')?'ColdLink Logistics':pick(['Purolator','Canpar','Own truck']),track:'TRK'+ri(1e6,9e6),pack:so.lines.some(l=>IT(l.itemId).storage==='cold')?'Qualified shipper 48 h (2–8 °C)':'Standard carton',boxes:ri(1,4),logger:so.lines.some(l=>IT(l.itemId).storage!=='amb')?'LG-'+ri(1000,9999):'',who:'S. Patel',
      lines:so.lines.flatMap(l=>l._a.map(a=>({itemId:l.itemId,lotId:a.lotId,binId:a.binId,qty:a.qty,price:l.price}))),delivered:o.delivered===false?null:addDays(d,1),podBy:o.delivered===false?'':'Receiver',podTempOk:o.delivered===false?null:true});
    for(const l of so.lines)for(const a of l._a){a.x.qty-=a.qty;addMv({type:'ship',itemId:l.itemId,lotId:a.lotId,binId:a.binId,qty:-a.qty,ref:`${sh.no} · ${so.no} · ${c.name}`,docId:sh.id,customerId:c.id,cost:lotCost(l.itemId,a.lotId)},d)}
    postAll();save('sos',{...so,status:o.delivered===false?'shipped':'delivered',shipped:ts(d,15),shipId:sh.id,picked:ts(d,12),picker:'S. Patel',lines:so.lines.map(({_a,...l})=>l)});
    const inv0=invoiceFromShipment(sh.id,c.type==='hospital'?0:ri(0,1)?25:0);const inv=d>=D(-3)?inv0:save('invoices',{...inv0,status:'open',confirmed:ts(d,16),...(d<D(-4)?{sentAt:ts(d,16),sentTo:c.apEmail||c.email,mails:[{t:ts(d,16),to:c.apEmail||c.email,by:'A. Haddad',how:'marked as sent'}]}:{})});postInvoice(inv);INV.push(inv);return so}
  const basket=c=>{const pool=c.type==='hospital'||c.type==='gov'?[INS,ADA,FLU,HBV,SAL,AMX,ATV,GLV,SYR,HYD,LOR,VAR]:c.type==='clinic'?[FLU,HBV,GLV,SYR,IBU,VAR]:[AMX,ATV,MET,RAM,LEV,SAL,INS,IBU,GLV,HYD,LOR,FLU];
    const n=ri(2,5),out=[],seen=new Set();while(out.length<n){const i=pick(pool);if(seen.has(i))continue;seen.add(i);const big=c.type==='gov'||c.type==='hospital'?3:1;out.push({i,q:Math.max(1,Math.round(ri(4,30)*big*(i.cost>100?0.25:1)))})}return out};
  const SUPS=[S1,S2,S3,S4,S5];
  for(let d=-112;d<=-3;d++){const day=D(d),wd=parseYmd(day).getDay();if(wd===0||wd===6)continue;
    if(wd===1&&d>-110){const by={};for(const i of I){const have=ST.filter(x=>x.itemId===i.id&&x.from<=day&&x.exp>addDays(day,90)).reduce((s,x)=>s+x.qty,0);if(have<i.rop*2.2)(by[i.supplierId]=by[i.supplierId]||[]).push({i,q:Math.round(i.roq*3)})}
      for(const [sid,ls] of Object.entries(by)){const s=SUP(sid),rd=addDays(day,Math.min(s.lead,5));if(rd>D(-3))continue;const o=d>-30&&d<=-23&&sid===S1.id?{bump:true}:d>-16&&sid===S2.id?{partial:true}:{};BILLS.push([receivePO(s,ls,rd,o),rd,o])}}
    for(let n=ri(1,3);n>0;n--){const c=pick(CUSTS.slice(0,7));sell(c,basket(c),day,{delivered:d<-4})}}
  /* bills and supplier payments */
  for(const [x,d,o] of BILLS){const b=billFor(x,addDays(d,ri(0,3)),o||{});const due=b.due;if(!b.hold&&due<=D(-2)&&rnd()<0.92)pay('out',b,addDays(due,ri(-3,1)),billTot(b).total)}
  /* customer payments: most on time, a few slow, one account well overdue */
  for(const inv of INV){const c=CUS(inv.customerId);const late=c===C6?ri(25,60):c===C5?ri(5,25):ri(-5,8);const pd=addDays(inv.due,late);if(pd<=D(-1)&&!(c===C6&&inv.date>D(-80)))pay('in',inv,pd,invTot(inv).total)}
  /* current situation: quarantine awaiting release, recent receipt on hold, late PO, open orders */
  receivePO(S3,[{i:INS,q:100,st:'quarantine'}],D(-2));
  const hx=receivePO(S5,[{i:HBV,q:80,st:'hold',why:'Logger showed 9.1 °C for 50 minutes in transit: stability data requested from supplier'}],D(-4));
  save('pos',{...receivePO(S4,[{i:GLV,q:600},{i:SYR,q:150}],D(-3),{noReceive:true}),status:'sent',expected:D(-3)});
  save('pos',{...receivePO(S2,[{i:MET,q:300},{i:LEV,q:200}],D(6),{noReceive:true}),status:'sent'});
  save('pos',{id:uid(),no:nextNo('pos','PO'),supplierId:S5.id,date:D(0),expected:D(21),status:'draft',whId:W1.id,lines:[{itemId:FLU.id,qty:150,price:FLU.cost,recv:0}]});
  {const p=save('pos',{id:uid(),no:nextNo('pos','PO'),supplierId:S3.id,date:D(0),expected:D(14),status:'draft',whId:W1.id,lines:[{itemId:ADA.id,qty:40,price:ADA.cost,recv:0},{itemId:INS.id,qty:120,price:INS.cost,recv:0}]});const r=needAppr('po',p);save('pos',{...p,status:r?'pending':'confirmed',apprRule:r&&r[0],apprWhy:r&&r[1],apprReq:{by:'M. Chen',t:Date.now()-3600e3}})}
  save('pos',{id:uid(),no:nextNo('pos','PO'),supplierId:S1.id,date:D(0),expected:D(10),status:'confirmed',confirmed:Date.now(),whId:W1.id,lines:[{itemId:AMX.id,qty:200,price:AMX.cost,recv:0}]});
  sell(C3,[{i:INS,q:20},{i:ADA,q:2},{i:GLV,q:40}],D(-1),{status:'allocated'});
  sell(C1,[{i:AMX,q:12},{i:ATV,q:20},{i:HYD,q:3}],D(0),{status:'confirmed'});
  sell(C2,[{i:FLU,q:10},{i:GLV,q:20}],D(0),{status:'picked'});
  const so4=save('sos',{id:uid(),no:nextNo('sos','SO'),customerId:C4.id,cpo:'LK-2231',date:D(0),status:'draft',src:'Pharmacy file',lines:[{itemId:ATV.id,qty:30,price:ATV.price,alloc:[]},{itemId:LOR.id,qty:5,price:LOR.price,alloc:[]}],notes:''});
  /* a manual invoice priced below list: held for approval */
  {const i=save('invoices',{id:uid(),no:nextNo('invoices','INV'),kind:'invoice',customerId:C6.id,date:D(0),due:D(30),rep:'J. Moreau',lines:[{itemId:SAL.id,desc:iname(SAL)+' · promotional price',qty:24,price:r2(SAL.price*0.8),cost:SAL.cost,tax:taxRate(SAL,C6),acct:salesAcct(SAL)}],freight:0,status:'draft'});const r=needAppr('inv',i);save('invoices',{...i,status:r?'pending':'draft',apprRule:r&&r[0],apprWhy:r&&r[1],apprReq:{by:'J. Moreau',t:Date.now()-7200e3}})}
  /* customer and vendor documents */
  const doc=(owner,o,kind,name,no,issued,exp)=>save('docs',{id:uid(),owner,ownerId:o.id,kind,name,no,issued,exp,uploaded:issued,by:'R. Okafor'});
  doc('customer',C1,'lic','Pharmacy licence','OCP-30412',D(-155),D(210));doc('customer',C1,'qa','Quality agreement','CQA-101',D(-180),D(550));doc('customer',C3,'lic','Hospital pharmacy licence','PHA-1022',D(-230),D(500));doc('customer',C3,'qa','Quality agreement','CQA-088',D(-400),D(330));
  doc('customer',C4,'lic','Pharmacy licence (expired)','OCP-29881',D(-374),D(-9));doc('customer',C5,'qa','Quality agreement','CQA-120',D(-90),D(640));
  doc('supplier',S1,'lic','Drug establishment licence','DEL-55120',D(-330),D(400));doc('supplier',S1,'qa','Quality agreement','QA-014',D(-500),D(230));doc('supplier',S2,'gdp','GDP certificate','GDP-2231',D(-480),D(250));doc('supplier',S4,'qa','Quality agreement','QA-008',D(-760),D(-30));doc('supplier',S6,'qa','Transport agreement','TA-003',D(-150),D(215));
  /* SOP logs: two weeks of daily cleaning and temperature checks, monthly pest control, calibration and weekly security */
  for(let d=-13;d<=-1;d++){const day=D(d);if([0,6].includes(parseYmd(day).getDay()))continue;
    for(const a of LOG_K.clean.areas)if(!(a==='Returns & quarantine'&&d===-6))save('logs',{id:uid(),kind:'clean',t:ts(day,17),date:day,time:'17:'+String(ri(0,50)).padStart(2,'0'),area:a,task:parseYmd(day).getDay()===5?'Weekly deep clean':'Daily clean',agent:'Quat sanitiser 1:64',ok:true,by:pick(['D. Lavoie','S. Patel']),rev:d<-5?{by:'R. Okafor',t:ts(addDays(day,2),9),meaning:'Reviewed'}:null});
    for(const b of list('bins').filter(x=>x.sensor||['cold','frz','cool','ctl'].includes(x.zone))){const base=b.zone==='frz'?-24:b.zone==='cold'?5:b.zone==='cool'?11:20;save('logs',{id:uid(),kind:'temp',t:ts(day,8),date:day,time:'08:0'+ri(0,9),area:b.code,cur:r2(base+(rnd()-0.5)*2),min:r2(base-1.2),max:r2(base+1.4),reset:true,ok:true,by:'D. Lavoie'})}}
  for(const a of LOG_K.pest.areas)save('logs',{id:uid(),kind:'pest',t:ts(D(-24),10),date:D(-24),area:a,finding:'No activity',by2:'Northshore Pest Services (sample)',ok:true,by:'D. Lavoie'});
  for(const a of LOG_K.calib.areas)save('logs',{id:uid(),kind:'calib',t:ts(D(-ri(30,300)),10),date:D(-ri(30,300)),area:a,type:/probe|logger|thermo|scale/i.test(a)?'Calibration':'Preventive maintenance',cert:'CAL-'+ri(1000,9999),next:a==='Fridge 2 probe'?D(-5):D(ri(60,330)),ok:true,by:'R. Okafor'});
  for(const a of LOG_K.sec.areas)save('logs',{id:uid(),kind:'sec',t:ts(D(-ri(1,5)),18),date:D(a==='Key and fob audit'?-12:-ri(1,5)),area:a,detail:'Checked: no issues',ok:true,by:'J. Moreau'});
  /* a customer return and a damaged write-off */
  const shp=list('ships').filter(s=>S.sos[s.soId]&&S.sos[s.soId].customerId===C1.id).sort((a,b)=>b.date.localeCompare(a.date))[2];
  if(shp){const l=shp.lines[0];const r=save('rmas',{id:uid(),no:nextNo('rmas','RMA'),t:ts(D(-8)),date:D(-8),customerId:C1.id,shipId:shp.id,itemId:l.itemId,lotId:l.lotId,qty:Math.min(2,l.qty),price:l.price,reason:'Ordered in error',cond:'Sealed, undamaged',tempProof:IT(l.itemId).storage==='amb',binId:B['R-01'].id,who:'D. Lavoie'});
    addMv({type:'return',itemId:r.itemId,lotId:r.lotId,binId:B['R-01'].id,qty:r.qty,ref:`${r.no} from ${C1.name}`,reason:r.reason,docId:r.id,customerId:C1.id,cost:lotCost(r.itemId,r.lotId)},D(-8));postAll();
    const cn=save('invoices',{id:uid(),no:nextNo('invoices','CN'),kind:'credit',customerId:C1.id,date:D(-8),due:D(-8),rmaId:r.id,lines:[{itemId:r.itemId,desc:`Return ${r.no}: ${iname(IT(r.itemId))} · Ordered in error`,qty:r.qty,price:r.price,tax:taxRate(IT(r.itemId),C1)}],status:'open'});postInvoice(cn)}
  const gx=ST.find(x=>x.itemId===GLV.id&&x.qty>20);if(gx){gx.qty-=12;addMv({type:'adjust',itemId:GLV.id,lotId:gx.lotId,binId:gx.binId,qty:-12,reason:'Damaged',ref:'Forklift damage, aisle A'},D(-26));postAll()}
  /* a posted cycle count with one variance */
  {const rows=ST.filter(x=>x.qty>0&&BIN(x.binId).zone==='amb').slice(0,6);if(rows.length){const v=rows[0];v.qty-=1;
    save('counts',{id:uid(),no:nextNo('counts','CC'),scope:'Ambient aisle A (class A items)',status:'posted',created:ts(D(-15)),blind:true,lines:rows.map((r,k)=>({itemId:r.itemId,lotId:r.lotId,binId:r.binId,expected:r.qty+(k?0:1),counted:r.qty})),posted:ts(D(-15),16),sig:{by:'R. Okafor',role:'qa',t:ts(D(-15),16),meaning:'Approved'}});
    addMv({type:'count',itemId:v.itemId,lotId:v.lotId,binId:v.binId,qty:-1,reason:'Count correction',ref:'Cycle count CC00001'},D(-15));postAll()}}
  /* recall of one vaccine lot (supplier-initiated, Type II) */
  const flu=list('lots').filter(l=>l.itemId===FLU.id).sort((a,b)=>a.created-b.created)[0];
  if(flu){save('lots',{...flu,status:'recalled',holdWhy:'Recall: potency below specification at 6-month stability point',hist:[{t:ts(D(-6)),by:'R. Okafor',from:'released',to:'recalled',reason:'Recall'}]});
    const cust={};for(const m of list('moves').filter(m=>m.type==='ship'&&m.lotId===flu.id)){const x=cust[m.customerId]||(cust[m.customerId]={shipped:0,returned:0,notified:'',ack:'',accounted:0,confirmed:false});x.shipped+=-m.qty}
    let k=0;for(const [cid,x] of Object.entries(cust)){k++;x.notified=D(-6);if(k<=2){x.ack=D(-5);x.returned=Math.floor(x.shipped*0.6);x.accounted=x.shipped-x.returned;x.confirmed=true}}
    save('recalls',{id:uid(),no:nextNo('recalls','RC'),date:D(-6),mock:false,itemId:FLU.id,lotIds:[flu.id],cls:'2',depth:'retail',src:'Summit Vaccines notice SV-2026-11',reason:'Potency below specification at 6-month stability point',status:'open',cust,traceMs:41,log:[{t:ts(D(-6)),who:'R. Okafor',txt:`Recall started: ${Object.keys(cust).length} customers`}]});
    save('recalls',{id:uid(),no:nextNo('recalls','RC'),date:D(-70),mock:true,itemId:INS.id,lotIds:[list('lots').find(l=>l.itemId===INS.id).id],cls:'2',depth:'retail',src:'Mock recall (annual exercise)',reason:'Annual mock recall exercise',status:'closed',closed:D(-69),cust:{},traceMs:28,log:[{t:ts(D(-70)),who:'R. Okafor',txt:'Mock recall: trace completed in 28 ms; all customers reachable'}],sig:{by:'R. Okafor',role:'qa',t:ts(D(-69)),meaning:'Approved',reason:'Mock recall effective'}})}
  /* expenses, monthly */
  for(let m=0;m<4;m++){const d=D(-115+m*30);const ex=(payee,acct,amt,tax,desc)=>{const b=save('bills',{id:uid(),no:nextNo('bills','BL'),kind:'expense',payee,date:d,due:d,ref:desc,lines:[{desc,qty:1,price:amt,acct}],tax,status:'open',payAcct:'1000'});postBill(b);if(d>=D(-35))save('banktx',{id:uid(),acct:'1000',date:d,desc:payee.toUpperCase(),amount:-r2(amt+tax),status:'matched',match:b.no,matchId:b.id})};
    ex('Tomken Industrial REIT','6100',18500,2405,'Warehouse rent');ex('Payroll','6000',61200,0,'Payroll');ex('Payroll','6050',7400,0,'Benefits and remittances');ex('Hydro One','6150',3900+ri(0,600),520,'Hydro');ex('Lynk Healthcare Solutions','6550',899,116.87,'Software subscription');ex('ColdLink Logistics','6300',4200+ri(0,900),600,'Cold-chain courier');ex('Calibration Services Inc.','6450',650,84.5,'Logger calibration')}
  jSave('J-dep-1',D(-31),'Monthly depreciation',[{a:'6800',dr:1400},{a:'1590',cr:1400}],{src:'manual'});jSave('J-dep-2',D(-1),'Monthly depreciation',[{a:'6800',dr:1400},{a:'1590',cr:1400}],{src:'manual'});
  /* unmatched bank lines to work on */
  const opn=INV.filter(i=>invOpen(i)>0.01&&CUS(i.customerId)!==C6).sort((a,b)=>a.due.localeCompare(b.due))[0];
  if(opn)save('banktx',{id:uid(),acct:'1000',date:D(-1),desc:'DEPOSIT '+CUS(opn.customerId).name.toUpperCase()+' '+opn.no,amount:invTot(opn).total,status:'new'});
  save('banktx',{id:uid(),acct:'1000',date:D(-2),desc:'MONTHLY ACCOUNT FEE',amount:-42.5,status:'new'});save('banktx',{id:uid(),acct:'1000',date:D(-3),desc:'SHELL CANADA FUEL',amount:-186.4,status:'new'});
  /* temperature readings every 4 h for 14 days, with one excursion in C-02 */
  const sens=[[B['C-01'],5,0.8],[B['C-02'],4.6,0.9],[B['F-01'],-24,1.5],[B['A-01'],20.5,1.6],[B['K-01'],11.5,1],[B['YC-01'],5,0.7]];
  for(let h=14*24;h>=0;h-=4){const t=Date.now()-h*3600e3;for(const [b,base,sd] of sens){let v=base+(rnd()-0.5)*2*sd;if(b===B['C-02']&&h>=5*24-8&&h<=5*24)v=9.1+rnd()*0.6;save('temps',{id:uid(),binId:b.id,t,temp:r2(v),src:'Logger '+b.sensor})}}
  /* quality records */
  const qe=(o)=>save('qe',{id:uid(),no:nextNo('qe','QE'),status:'open',cls:'minor',actions:[],log:[{t:ts(o.opened||D(0)),who:'R. Okafor',txt:'Opened'}],owner:'R. Okafor',...o});
  const dv=qe({type:'dev',title:'Fridge C-02 above 8 °C for about 8 hours',cat:'Temperature excursion',cls:'major',status:'invest',opened:D(-5),due:D(25),desc:'Logger TL-FR-2 recorded 9.1–9.7 °C overnight. Door seal found torn. Stock moved to C-01 at 07:40.',impact:'Insulin glargine and adalimumab lots in C-02. Stability data requested from Kestrel Biologics; lots placed on hold until reviewed.',rc:'Door gasket worn; no door-ajar alarm on this unit.',actions:[{what:'Replace door gasket on C-02',who:'Facilities',due:D(-3),done:true},{what:'Get stability assessment from manufacturer',who:'R. Okafor',due:D(5),done:false}]});
  qe({type:'capa',capaOf:dv.id,title:'CAPA: add door-ajar alarms to all cold rooms',cat:'Equipment',cls:'major',status:'action',opened:D(-4),due:D(40),rc:dv.rc,actions:[{what:'Quote and install door alarms (C-01, C-02, YC-01)',who:'D. Lavoie',due:D(20),done:false},{what:'Add gasket check to weekly cold-room checklist SOP-00004',who:'R. Okafor',due:D(14),done:false}]});
  qe({type:'complaint',title:'Customer reports cracked inhaler canister',cat:'Product quality',status:'open',opened:D(-3),due:D(27),customerId:C1.id,itemId:SAL.id,desc:'Main Street Pharmacy found one cracked canister in a case of 24. Photo received.'});
  qe({type:'change',title:'Move to qualified 72-hour shippers for northern routes',cat:'Shipping / transport',status:'verify',opened:D(-40),due:D(10),desc:'Northern Health Authority deliveries exceed 48 h in winter.',impact:'SOP-00006 shipping procedure, packaging qualification report, carrier agreement.',actions:[{what:'Qualification run (winter profile)',who:'R. Okafor',due:D(-15),done:true},{what:'Update SOP-00006 and train shippers',who:'R. Okafor',due:D(-5),done:true}]});
  qe({type:'dev',title:'Picking error: wrong strength shipped',cat:'Picking error',cls:'minor',status:'closed',opened:D(-60),closed:D(-41),due:D(-30),desc:'Atorvastatin 40 mg picked instead of 20 mg; caught by customer.',rc:'Similar packaging; lot scan not enforced at the time.',eff:'No repeat errors in 30 days after scan enforcement.',actions:[{what:'Enforce lot scan at pick',who:'D. Lavoie',due:D(-50),done:true}],closeSig:{by:'R. Okafor',role:'qa',t:ts(D(-41)),meaning:'Approved'}});
  if(hx)qe({type:'dev',title:'Hepatitis B vaccine received above 8 °C in transit',cat:'Temperature excursion',cls:'minor',status:'open',opened:D(-4),due:D(26),desc:hx.r.no+': logger showed 9.1 °C for 50 minutes. Lot on hold.'});
  const au=save('qaudits',{id:uid(),title:'Annual GDP self-inspection',type:'self',date:D(-50),auditor:'R. Okafor',status:'done',scope:'Receiving, storage, temperature control, returns, recalls (GUI-0069)',findings:[{txt:'Two training records missing for SOP-00003',cls:'minor'},{txt:'Pest control log not signed for two weeks',cls:'minor'}]});
  save('qaudits',{id:uid(),title:'Supplier audit: Harbourline Medical',type:'supplier',supplierId:S4.id,date:D(12),auditor:'R. Okafor',status:'planned',scope:'Quality system, complaint handling, change notification',findings:[]});
  save('qaudits',{id:uid(),title:'Health Canada GDP inspection',type:'reg',date:D(-300),auditor:'Health Canada inspector',status:'done',scope:'Drug Establishment Licence renewal',findings:[{txt:'Temperature mapping of new cold room not yet complete',cls:'major'}]});
  /* procedures and training */
  const sops=[['Receiving and quarantine','wh,qa'],['Lot release','qa'],['Storage and stock rotation (FEFO)','wh'],['Cold-chain storage and monitoring','wh,qa'],['Order picking and lot verification','wh'],['Shipping and qualified packaging','wh'],['Returns and disposition','wh,qa'],['Recalls and mock recalls','qa,sales'],['Deviations and CAPA','qa'],['Controlled substances handling','wh,qa'],['Customer and supplier qualification','buyer,sales,qa'],['Self-inspection','qa']].map(([title,roles],k)=>save('sops',{id:uid(),no:'SOP-'+String(k+1).padStart(5,'0'),title,ver:k===5?'3.0':k%3?'2.1':'1.4',eff:D(-400+k*20),review:k===1?D(20):k===8?D(-10):D(300+k*10),status:'effective',roles:roles.split(',')}));
  for(const p of S.cfg.staff)for(const s of sops)if(s.roles.includes(p.role)&&!(p.name==='S. Patel'&&s.no==='SOP-00003')&&!(p.name==='D. Lavoie'&&s.no==='SOP-00006'))save('training',{id:uid(),sopId:s.id,ver:s.ver,person:p.name,date:D(-ri(20,200)),trainer:'R. Okafor',method:pick(['Read and understood','Classroom','On the job'])});
  /* budgets for this year */
  const y=T0.slice(0,4);for(const [a,v] of [['4000',2400000],['4010',420000],['4020',1900000],['5000',3600000],['6000',740000],['6100',222000],['6300',60000],['6550',12000]])save('budgets',{id:y+'-'+a,year:y,acct:a,amt:v});
  /* traceability, risk and management review samples */
  saveCfg({gs1Prefix:'0614141',gs1PrefixLen:7});buildStock();
  const serLots=list('lots').filter(l=>l.status==='released'&&IT(l.itemId)&&IT(l.itemId).gtin&&['rx','bio','vax'].includes(IT(l.itemId).cat)).slice(0,3);let sn=100200;
  for(const l of serLots){const it=IT(l.itemId);for(let k=0;k<12;k++){const n='SN'+(sn++);save('serials',{id:serId(it.gtin,n),gtin:g14(it.gtin),sn:n,itemId:it.id,lotId:l.id,lotNo:l.no,exp:l.exp,status:'active',t:ts(D(-20),10),ev:[{t:ts(D(-20),10),act:'Received',ref:l.no,who:'D. Lavoie'}]})}}
  const sers=list('serials');if(sers.length){const cs='0'+'0614141'+'000000001';const id=cs+gs1Check(cs);save('ssccs',{id,kind:'case',t:ts(D(-3)),serials:sers.slice(0,6).map(x=>x.id),by:'S. Patel'});for(const x of sers.slice(0,6))save('serials',{...x,sscc:id});saveCfg({ssccSeq:1});
    const sh=list('ships').sort((a,b)=>String(b.date).localeCompare(a.date))[0];if(sh){for(const x of sers.slice(0,6))save('serials',{...S.serials[x.id],status:'shipped',shipId:sh.id,customerId:(S.sos[sh.soId]||{}).customerId,ev:[...(x.ev||[]),{t:ts(sh.date,15),act:'Shipped',ref:sh.no,who:'S. Patel'}]});save('ssccs',{...S.ssccs[id],shipId:sh.id,closed:true})}
    const d=sers[sers.length-1];save('serials',{...d,status:'decommissioned',reason:'destroyed',ev:[...(d.ev||[]),{t:ts(D(-2)),act:'Decommissioned: Destroyed',ref:'Damaged in storage',who:'R. Okafor'}]})}
  for(const [process,hazard,effect,sv,o,dd,controls,s2,o2,d2] of [['Temperature control','Cold-chain excursion in transit','Loss of potency of vaccines and biologics',5,3,3,'Qualified shippers, data loggers on every cold shipment, excursion review before release',5,1,2],['Picking and packing','Wrong lot or look-alike product picked','Wrong medicine reaches the patient',5,2,3,'Barcode scan at pick, FEFO allocation, second check for controlled drugs',5,1,1],['Supplier management','Falsified product from an unqualified source','Patient harm; regulatory action',5,1,4,'Approved supplier list, licence checks, serial verification at receipt',5,1,2],['Computer system','Unauthorized change to quality records','Loss of data integrity',4,2,3,'Roles, signature PIN, record history and tamper-evident audit trail',4,1,1]])
    save('risks',{id:uid(),process,hazard,effect,s:sv,o,d:dd,controls,s2,o2,d2,owner:'R. Okafor',review:D(200)});
  for(const [k,s] of list('suppliers').entries())save('suppliers',{...s,risk:['high','medium','low'][k%3],qualDate:s.qualDate||D(-300-k*90),lastAudit:s.lastAudit||D(-200-k*120)});
  save('mreviews',{id:uid(),date:D(-60),from:D(-425),to:D(-60),att:'R. Okafor (Responsible Person), M. Chen (General Manager), D. Lavoie (Warehouse)',inputs:'Self-inspection results, 2 deviations, 1 CAPA, cold-chain excursions, supplier performance, customer complaints, training status.',dec:'Add a second data logger to vaccine shipments over 24 hours. Requalify ColdLink Logistics. Retrain warehouse on SOP-00003.',res:'Second refrigerator for overflow during flu season.'});
  /* sample extras: approval decisions, vendor credits and pick waves */
  {const ds=[...list('pos').filter(p=>p.status!=='draft').slice(-2),...list('invoices').filter(i=>i.kind==='invoice'&&i.status!=='draft').slice(-4)];
   ds.forEach((d,k)=>{const col=d.supplierId?'pos':'invoices';const t=ts(D(-3-k*4),11);const why=d.supplierId?'Purchase over CA$10,000':'Customer over credit limit';
     if(k===4)save(col,{...d,apprWhy:why,apprNote:'Quantity too high for current demand; reduce to 2 cases',appr:null,log:[...(d.log||[]),{t,who:'M. Chen',txt:'Sent back'}]});
     else save(col,{...d,apprWhy:why,appr:{by:k%2?'M. Chen':'A. Haddad',t,why,meaning:'Approved'},log:[...(d.log||[]),{t,who:k%2?'M. Chen':'A. Haddad',txt:'Approved'}]})});
   for(const [s,d,ref,reason,desc,amt] of [[S2,-9,'CM-4471','Short-dated stock returned','Returned atorvastatin 20 mg, 24 bottles (under 6 months dating)',148.8],[S1,-21,'CM-0932','Price adjustment','Price protection: ramipril list price reduced',96],[S3,-35,'CM-7710','Damaged in transit','Insulin pens, 1 case: logger excursion on delivery',310]]){const o=save('bills',{id:uid(),no:nextNo('bills','VC'),kind:'debit',supplierId:s.id,ref,date:D(d),due:D(d),reason,tax:0,status:'open',lines:[{acct:'5000',desc,qty:1,price:amt}]});postBill(o)}
   {const s4=sell(C1,[{i:GLV,q:10},{i:ATV,q:6}],D(0),{status:'picked'});if(s4&&S.sos[s4.id])save('sos',{...S.sos[s4.id],checked:ts(D(0),13),checker:'D. Lavoie'})}
   const al=list('sos').filter(o=>o.status==='allocated');if(al.length)save('waves',{id:uid(),no:nextNo('waves','WV'),t:ts(D(0),8),by:'D. Lavoie',soIds:al.map(o=>o.id),status:'open'});
   const pk=list('sos').filter(o=>['picked','shipped','invoiced'].includes(o.status)).slice(-3);if(pk.length)save('waves',{id:uid(),no:nextNo('waves','WV'),t:ts(D(-1),8),by:'S. Patel',soIds:pk.map(o=>o.id),status:'picked',done:ts(D(-1),10)});}
  saveCfg({sampleLoaded:true,pay:{on:true,title:'Wire payment',bank:'Sample Bank (demo)',holder:'Northgate Medical Distribution',transit:'00000',inst:'000',account:'0000000',swift:'SAMPLEXX',etr:'payments@northgate.example',thanks:'Thank you for your business!'},signName:'Accounts receivable'});audit('Sample data loaded','Northgate Medical Distribution');if(typeof purgeOrders==='function')purgeOrders();saveCfg({noOrders:1});buildStock();toast('Sample company loaded')}
