/* Record types Lynk Pharmacy can import with the smart importer (lynk-import.js). Saving goes through the pharmacy's own
   import rules (importData in io.js), so drugs are matched by DIN or UPC and patients by name and date of birth as before. */
(function(){
const TYPEK={dob:'date',date:'date',exp:'date',exp2:'date',exp3:'date',hcnExp:'date',cost:'money',price:'money',cov:'pct',cov2:'pct',cov3:'pct',reorder:'num',pack:'int',qty:'num',__stock:'num',__pstock:'num',dur:'int',balance:'money',points:'int',weight:'num',
  email:'email',phone:'phone',fax:'phone',cell:'phone',sex:'sex',hcnProv:'prov',time:'time',taxable:'bool',brand:'bool'};
const LABEL={patients:'Patients',drugs:'Drugs and inventory',products:'Front-store products',prescribers:'Prescribers',clinics:'Partner clinics',facilities:'Care facilities',appts:'Appointments',vax:'Vaccination records',vitals:'Vitals and lab results',stockcount:'Stock counts (sets on-hand)',lotsin:'Received stock with lots',costs:'Cost / price list update'};
const DESC={patients:'demographics, health cards and drug plans',drugs:'drug file with DIN, UPC, costs and on-hand',products:'front-store items with UPC and prices',stockcount:'on-hand counts by DIN or UPC',lotsin:'lot numbers and expiry dates'};
const WORDS={patients:'patient|demographic|client|people',drugs:'drug|inventory|formulary|din|medication list|stock',products:'front store|otc|product|retail|pos',prescribers:'prescriber|doctor|physician|md',clinics:'clinic',facilities:'facility|home|ltc|nursing',appts:'appointment|booking|schedule',vax:'vaccin|immuniz|flu shot',vitals:'vital|lab|bp|glucose|a1c',stockcount:'count|on hand|stock take',lotsin:'lot|receiv|invoice|delivery',costs:'cost|price list|pricing'};
const ORDER={prescribers:3,clinics:4,facilities:5,drugs:10,products:11,patients:12,stockcount:20,lotsin:21,costs:22,appts:30,vax:31,vitals:32};
const REQ={patients:['first','last'],drugs:['name'],products:['name'],prescribers:['name'],clinics:['name'],facilities:['name'],appts:['date','__patient'],vax:['__patient','vaccine'],vitals:['__patient','type'],stockcount:['qty'],lotsin:['qty'],costs:['cost']};
const SPECIAL={__patient:{label:'Patient ("Last, First" or "First Last")',alias:'patient|patient name|client|client name|name|full name'},__stock:{label:'On hand',alias:'on hand|qty on hand|quantity on hand|stock|inventory|qoh|balance'},__pstock:{label:'On hand',alias:'on hand|qty on hand|stock|qoh'}};
const kinds=Object.keys(LABEL).filter(k=>{try{return fieldsFor(k).length}catch(e){return false}});
const lc=s=>String(s||'').trim().toLowerCase();
const T=kinds.map(kind=>{const fs=fieldsFor(kind).map(([label,k])=>{const sp=SPECIAL[k]||{};const base=k.replace(/\d$/,'');
  return{k,label:sp.label||label,req:(REQ[kind]||[]).includes(k)?1:0,type:TYPEK[k]||(['din'].includes(k)?'code':['upc'].includes(k)?'code':''),detect:k==='din'?'din':k==='upc'?'gtin':undefined,pad:k==='din'?8:undefined,c:{first:'first',last:'last',email:'email',phone:'phone',address:'addr',dob:'dob',sex:'sex',hcn:'hin',name:kind==='patients'?'x':'name',cost:'cost',price:'price',qty:'qty',lot:'lot',exp:'exp',date:'date',upc:'gtin',din:'din',mfr:'mfr',cat:'cat'}[k]||k,
    alias:[sp.alias,(typeof FALIAS!=='undefined'&&!/\d$/.test(k)&&FALIAS[base])||''].filter(Boolean).join('|')}});
  const t={k:kind,label:LABEL[kind],desc:DESC[kind]||'',words:WORDS[kind]||kind,order:ORDER[kind]||40,fields:fs,modes:['upsert'],cols:COLS.filter(c=>c!=='audit'),
    start:ctx=>{ctx.rows=[]},save:(r,ex,ctx)=>{const o={};for(const [k,v] of Object.entries(r))o[k]=typeof v==='boolean'?(v?'yes':'no'):v;ctx.rows.push(o)},
    finish:ctx=>{if(ctx.rows.length){const res=importData(kind,ctx.rows);if(res.skip)toast(`${res.skip} rows were skipped by the pharmacy's checks (for example, a drug or patient that could not be found)`)}}};
  if(kind==='patients'){t.key=r=>lc(r.hcn)||[lc(r.first),lc(r.last),r.dob].join('|');t.index=()=>list('patients');t.find=(r,all)=>all.find(p=>(r.hcn&&lc(p.hcn)===lc(r.hcn))||(lc(p.first)===lc(r.first)&&lc(p.last)===lc(r.last)&&(!r.dob||p.dob===r.dob)))||null;t.show=p=>pname(p)+(p.dob?' · '+p.dob:'');t.example={first:'Avery',last:'Lam',dob:'1984-02-17',sex:'F',phone:'416-555-0142',hcn:'1234567890'}}
  if(kind==='drugs'){t.key=r=>String(r.din||r.upc||'')||lc(r.name)+'|'+lc(r.strength);t.index=()=>null;t.find=r=>findDrug(r);t.show=d=>dname(d);t.example={name:'Atorvastatin',strength:'20 mg',form:'tablet',din:'02295288',pack:90,cost:'0.12',__stock:450}}
  if(kind==='products'){t.key=r=>String(r.upc||'')||lc(r.name);t.index=()=>list('products');t.find=(r,all)=>all.find(x=>(r.upc&&String(x.upc||'').replace(/\D/g,'')===String(r.upc).replace(/\D/g,''))||lc(x.name)===lc(r.name))||null;t.show=x=>x.name}
  if(kind==='prescribers'){t.key=r=>lc(r.lic)||lc(r.name);t.index=()=>list('prescribers');t.find=(r,all)=>all.find(x=>(r.lic&&lc(x.lic)===lc(r.lic))||lc(x.name)===lc(r.name))||null;t.show=x=>x.name}
  if(['appts','vax','vitals'].includes(kind))t.check=r=>findPt(r.__patient)?null:{__patient:'No patient with this name'};
  if(['stockcount','lotsin','costs'].includes(kind))t.check=r=>findDrug(r)?null:{qty:'No drug with this DIN, UPC or name'};
  return t});
T.sort((a,b)=>a.order-b.order);
LI.setup({app:'pharmacy',targets:T,srcFor:['pharm','emr'],dateOrder:'mdy'});
/* the old CSV/PDF import stays available as "Simple import" */
const basic=ACT.import;ACT.importBasic=basic;ACT.import=kind=>LI.open(kind&&T.some(t=>t.k===kind)?{target:kind}:{});
const _rs=renderSetup;renderSetup=function(...a){const r=_rs.apply(this,a);if(SEG.st==='data'){const b=$('st-body');if(b&&!b.querySelector('#li-host')){const h=document.createElement('div');h.id='li-host';h.style.marginBottom='14px';b.prepend(h);LI.page(h);
  h.querySelector('.card').insertAdjacentHTML('beforeend','<p class="note" style="margin:10px 0 0">For a PDF table read with AI, use <a href="#" data-a="importBasic">simple import</a>.</p>')}}return r};
})();
