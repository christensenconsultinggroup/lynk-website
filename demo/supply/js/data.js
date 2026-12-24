/* Reference data: storage zones, statuses, categories, chart of accounts, sales tax */
const ZONES={amb:'Ambient 15–25 °C',cool:'Cool 8–15 °C',cold:'Cold chain 2–8 °C',frz:'Frozen ≤ −20 °C',ctl:'Controlled substances cage',qua:'Quarantine',ret:'Returns',rej:'Rejected / for destruction',stage:'Shipping stage'};
const SELLABLE_ZONES=['amb','cool','cold','frz','ctl','stage'];
const STORE={amb:['Room temperature 15–25 °C',15,25],cool:['Cool 8–15 °C',8,15],cold:['Refrigerate 2–8 °C',2,8],frz:['Frozen ≤ −20 °C',-50,-20]};
const CATS={rx:'Prescription drug',otc:'Over-the-counter drug',bio:'Biologic',vax:'Vaccine',ctl:'Controlled substance',dev:'Medical device',sup:'Medical supplies & PPE',nhp:'Natural health product',api:'Active ingredient (API)'};
const SCHED={'':'Not controlled',N:'Narcotic (CA) / C-II (US)',C:'Controlled drug (CA) / C-III–IV (US)',T:'Targeted substance (CA) / C-IV (US)',B:'Benzodiazepine (CA) / C-IV (US)',P:'Precursor'};
const LOT_ST={quarantine:['Quarantine','w'],released:['Released','o'],hold:['On hold','w'],rejected:['Rejected','a'],recalled:['Recalled','a']};
const MOVE_T={receive:'Received',putaway:'Put away',transfer:'Transfer',ship:'Shipped',adjust:'Adjustment',count:'Count variance',return:'Customer return',destroy:'Destroyed',supret:'Returned to supplier',open:'Opening balance'};
const ADJ_REASONS=['Damaged','Expired','Count correction','Theft or loss','Sample','Temperature excursion','Found stock','Other'];
const PO_ST={draft:['Draft',''],pending:['Waiting for approval','w'],confirmed:['Approved · not sent','w'],sent:['Sent','w'],partial:['Partly received','w'],received:['Received','o'],closed:['Closed','o'],cancelled:['Cancelled','a']};
const SO_ST={draft:['Draft',''],confirmed:['Confirmed','w'],allocated:['Allocated','w'],picked:['Picked','w'],shipped:['Shipped','o'],delivered:['Delivered','o'],cancelled:['Cancelled','a'],backorder:['Back-ordered','a']};
const CUS_T={pharmacy:'Pharmacy',hospital:'Hospital',clinic:'Clinic / physician',ltc:'Long-term care',wholesaler:'Wholesaler',gov:'Government / health authority',vet:'Veterinary',other:'Other'};
const SUP_T={mfr:'Manufacturer',importer:'Importer',wholesaler:'Wholesaler / distributor',tpl:'3PL / warehouse',carrier:'Carrier / courier',service:'Service provider'};
const QUAL_ST={approved:['Approved','o'],conditional:['Conditionally approved','w'],pending:['Qualification pending','w'],disqualified:['Disqualified','a']};
const QE_T={dev:'Deviation',capa:'CAPA',change:'Change control',complaint:'Complaint',nc:'Nonconformance'};
const QE_ST={open:['Open','w'],invest:['Investigation','w'],action:['Actions in progress','w'],verify:['Effectiveness check','w'],closed:['Closed','o'],cancelled:['Cancelled','']};
const QE_CLS={minor:'Minor',major:'Major',critical:'Critical'};
const QE_CAT=['Temperature excursion','Receiving','Storage','Picking error','Shipping / transport','Documentation','Equipment','Pest control','Security','Supplier','Customer','Product quality','Training','Other'];
const RECALL_CLS={1:'Type I / Class I: serious risk',2:'Type II / Class II: temporary or reversible',3:'Type III / Class III: unlikely to cause harm'};
const RECALL_DEPTH={wholesale:'Wholesale',retail:'Retail',consumer:'Consumer'};
const REGS={HC:'Health Canada (GDP / GUI-0069, Drug Establishment Licence)',FDA:'US FDA (21 CFR 205/211, DSCSA)',EU:'EU GDP (2013/C 343/01), FMD',ISO:'ISO 9001 / ISO 13485'};

/* Chart of accounts. type: asset, liability, equity, income, expense. sub drives statements and cash flow. */
const COA=[
 ['1000','Bank: operating account','asset','bank'],['1010','Bank: US dollar account','asset','bank'],['1050','Petty cash','asset','bank'],
 ['1100','Accounts receivable','asset','ar'],['1150','Sales tax recoverable (input tax credits)','asset','current'],['1200','Inventory','asset','inv'],
 ['1250','Inventory in quarantine (memo)','asset','inv'],['1300','Prepaid expenses','asset','current'],['1500','Warehouse equipment','asset','fixed'],['1510','Cold-chain equipment','asset','fixed'],['1590','Accumulated depreciation','asset','fixed'],
 ['2000','Accounts payable','liability','ap'],['2050','Goods received, not yet invoiced','liability','current'],['2100','Sales tax payable','liability','current'],['2200','Payroll liabilities','liability','current'],
 ['2300','Credit card','liability','current'],['2400','Customer deposits','liability','current'],['2600','Bank loan','liability','long'],
 ['3000','Owner\'s capital','equity','equity'],['3100','Retained earnings','equity','re'],
 ['4000','Sales: pharmaceuticals','income','sales'],['4010','Sales: medical supplies and devices','income','sales'],['4020','Sales: biologics and vaccines','income','sales'],['4050','Freight and handling charged','income','sales'],
 ['4100','Sales returns and allowances','income','sales'],['4200','Customer discounts','income','sales'],['4900','Other income','income','other'],
 ['5000','Cost of goods sold','expense','cogs'],['5010','Purchase price variance','expense','cogs'],['5020','Inventory write-offs (expired, damaged, recalled)','expense','cogs'],['5030','Inventory count adjustments','expense','cogs'],['5040','Freight in','expense','cogs'],
 ['6000','Wages and salaries','expense','opex'],['6050','Employee benefits','expense','opex'],['6100','Rent','expense','opex'],['6150','Utilities','expense','opex'],['6200','Insurance','expense','opex'],
 ['6300','Shipping and cold-chain packaging','expense','opex'],['6350','Vehicle and fuel','expense','opex'],['6400','Quality, licensing and audits','expense','opex'],['6450','Temperature monitoring and calibration','expense','opex'],
 ['6500','Professional fees','expense','opex'],['6550','Software and subscriptions','expense','opex'],['6600','Office and supplies','expense','opex'],['6650','Repairs and maintenance','expense','opex'],
 ['6700','Bank and card fees','expense','opex'],['6750','Marketing','expense','opex'],['6800','Depreciation','expense','opex'],['6900','Interest','expense','other'],['6950','Foreign exchange loss (gain)','expense','other']];
const AC={bank:'1000',ar:'1100',taxin:'1150',inv:'1200',ap:'2000',grni:'2050',taxout:'2100',re:'3100',sales:'4000',salesDev:'4010',salesBio:'4020',freight:'4050',returns:'4100',disc:'4200',cogs:'5000',ppv:'5010',writeoff:'5020',adjust:'5030',freightIn:'5040'};
const salesAcct=i=>!i?AC.sales:i.acct?i.acct:['dev','sup'].includes(i.cat)?AC.salesDev:['bio','vax'].includes(i.cat)?AC.salesBio:AC.sales;

/* Sales tax. Prescription drugs are zero-rated for GST/HST in Canada and exempt in most US states; set each item's tax class. */
const CA_TAX={ON:[13,'HST'],NS:[14,'HST'],NB:[15,'HST'],NL:[15,'HST'],PE:[15,'HST'],QC:[14.975,'GST + QST'],BC:[12,'GST + PST'],MB:[12,'GST + PST'],SK:[11,'GST + PST'],AB:[5,'GST'],NT:[5,'GST'],NU:[5,'GST'],YT:[5,'GST']};
const TAX_CLS={zero:'Zero-rated / exempt (e.g. prescription drugs)',std:'Taxable'};
function taxRate(item,cus){if(!item||item.tax!=='std')return 0;if(cus&&cus.exempt)return 0;
  if(S.cfg.region==='US')return num(cus&&cus.taxRate!=null&&cus.taxRate!==''?cus.taxRate:S.cfg.usRate||0);
  const p=(cus&&cus.prov)||S.cfg.prov;return (CA_TAX[p]||[13])[0]}
const PROVS=Object.keys(CA_TAX);
