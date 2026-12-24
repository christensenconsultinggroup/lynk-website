/* Labels and printable documents */
const lblLang=rx=>{const p=P(rx.patientId);return (p&&p.lang)||S.cfg.lblLang||'en'};
function labelData(rx){const p=P(rx.patientId),d=D(rx.drugId),pr=R(rx.prescriberId),st=store(rxStore(rx)),lg=lblLang(rx);
  const fr=rx.sigFr||expandSigFr(rx.sig,d);const T=lg==='fr'?{q:'Qté',r:'Renouv.',dr:'Dr'}:lg==='bi'?{q:'Qty/Qté',r:'Refills/Renouv.'}:{q:'Qty',r:'Refills'};
  return{lg,big:!!(p&&p.largePrint),sig2:lg==='bi'&&fr?fr:'',ph:st.name||'',addr:st.addr||'',phone:st.phone||'',num:rx.num?'Rx '+rxNo(rx):'Rx (new)',date:fmtDate(rx.filledOn||rx.written||today()),
    pt:p?`${p.first} ${p.last}`.toUpperCase():'PATIENT NAME',sig:(lg==='fr'&&fr?fr:rx.sigText)||'Directions appear here',
    drug:d?`${dname(d)} ${d.form||''}`.trim():'Drug name',qty:`${T.q}: ${rx.qty||0} ${lg==='fr'?'':plur(dispUnit(d),num(rx.qty))}`.trim(),din:d&&d.din?'DIN '+d.din:'',mfr:d&&d.mfr||'',
    dr:pr?pr.name:'Prescriber',ref:`${T.r}: ${rx.refills??0}`,rph:rx.checkInit||myInitials(),aux:d&&d.aux?d.aux:'',ctrl:d&&d.ctrl==='narcotic'?'N':''}}
function labelHTML(rx){const L=labelData(rx);
  return `<div class="label"><div class="lh"><span><b>${esc(L.ph)}</b><br>${esc(L.addr)}</span><span style="text-align:right">${esc(L.phone)}</span></div>
  <div class="l1"><span><b>${esc(L.num)}${L.ctrl?' Ⓝ':''}</b> &nbsp;${esc(L.date)}</span>${rx.num?c128SVG(rxCode(rx),24,1):''}</div><div class="lp">${esc(L.pt)}</div><div class="ls"${L.big?' style="font-size:clamp(14px,4.6cqi,20px);font-weight:700"':''}>${esc(L.sig)}${L.sig2?`<br><i>${esc(L.sig2)}</i>`:''}</div>
  <div class="ld">${esc(L.drug)}</div><div style="display:flex;justify-content:space-between;font-size:clamp(9px,2.6cqi,12px)"><span>${esc(L.qty)}</span><span>${esc(L.din)} ${esc(L.mfr)}</span></div>
  ${L.aux?`<div class="lx">${esc(L.aux)}</div>`:''}<div class="lf"><span>${esc(L.dr)}</span><span>${esc(L.ref)} · ${esc(L.rph)}</span></div></div>`}
const labelSize=()=>String(S.cfg.size||'4x2.5').split('x').map(Number);
function jsPDFok(){if(!window.jspdf){toast('The PDF library did not load. Check your connection and reload.');return false}return true}
function labelsPDF(rxs){if(!jsPDFok())return null;const[w,h]=labelSize();
  const doc=new jspdf.jsPDF({orientation:'l',unit:'in',format:[w,h]});const m=0.12,W=w-2*m,k=Math.min(1,w/4);
  rxs.forEach((rx,i)=>{if(i)doc.addPage([w,h],'l');const L=labelData(rx);let y=m;
    const t=(s,x,yy,o)=>doc.text(String(s),x,yy,o);const fs=(n,b)=>{doc.setFontSize(n*k);doc.setFont('helvetica',b?'bold':'normal')};const lh=n=>n*k/72*1.18;
    fs(9,1);y+=lh(9);t(L.ph,m,y);fs(8);t(L.phone,w-m,y,{align:'right'});y+=lh(7);fs(7);t(L.addr,m,y);
    y+=0.05;doc.setLineWidth(0.015);doc.line(m,y,w-m,y);
    fs(10,1);y+=lh(10);const nt=L.num+(L.ctrl?'  (N)':'');t(nt,m,y);const nw=doc.getTextWidth(nt);fs(9);t(L.date,m+nw+0.15,y);if(rx.num){const bw=1.3*k,bh=0.2*k;c128PDF(doc,rxCode(rx),w-m-bw,y-lh(10)*0.9,bw,bh)}
    fs(12,1);y+=lh(12);t(L.pt,m,y);
    const sz=L.big?14:L.sig2?9.5:10.5;fs(sz,L.big);for(const s of doc.splitTextToSize(L.sig,W).slice(0,L.big?4:3)){y+=lh(sz);t(s,m,y)}
    if(L.sig2){doc.setFont('helvetica','italic');for(const s of doc.splitTextToSize(L.sig2,W).slice(0,2)){y+=lh(sz);t(s,m,y)}}
    fs(9.5,1);y+=lh(9.5)+0.03;t(doc.splitTextToSize(L.drug,W)[0],m,y);
    fs(8);y+=lh(8);t(L.qty,m,y);t(`${L.din} ${L.mfr}`.trim(),w-m,y,{align:'right'});
    const fy=h-m;if(L.aux){fs(7.5);doc.setFont('helvetica','italic');const al=doc.splitTextToSize(L.aux,W).slice(0,2);const ay=fy-lh(8)-0.06-lh(7.5)*(al.length-1);if(ay>y+0.02)al.forEach((s,j)=>t(s,m,ay+j*lh(7.5)))}
    doc.setLineWidth(0.01);doc.line(m,fy-lh(8)-0.02,w-m,fy-lh(8)-0.02);fs(8);t(L.dr,m,fy);t(`${L.ref} · ${L.rph}`,w-m,fy,{align:'right'});
  });return doc.output('blob')}
const zf=s=>String(s??'').replace(/[\^~\\]/g,' ');
function labelsZPL(rxs){const[w,h]=labelSize(),dpi=203,W=Math.round(w*dpi),H=Math.round(h*dpi),m=20;
  return rxs.map(rx=>{const L=labelData(rx);const o=[`^XA^PW${W}^LL${H}^CI28`];let y=m;
    const t=(s,sz,lines=1,align='L')=>{o.push(`^FO${m},${y}^A0N,${sz},${sz}^FB${W-2*m},${lines},4,${align},0^FD${zf(s)}^FS`);y+=(sz+4)*lines};
    t(L.ph,24);o.push(`^FO${m},${m}^A0N,20,20^FB${W-2*m},1,0,R,0^FD${zf(L.phone)}^FS`);t(L.addr,18);o.push(`^FO${m},${y}^GB${W-2*m},2,2^FS`);y+=6;
    if(rx.num)o.push(`^FO${W-m-300},${y}^BY1^BCN,34,N,N,N^FD${zf(rxCode(rx))}^FS`);t(L.num+'   '+L.date,26);t(L.pt,32);t(L.sig,L.big?34:26,3);if(L.sig2)t(L.sig2,22,2);t(L.drug,24);t(`${L.qty}   ${L.din} ${L.mfr}`,20);
    if(L.aux)t(L.aux,18,2);o.push(`^FO${m},${H-m-22}^A0N,20,20^FB${W-2*m},1,0,L,0^FD${zf(L.dr)}^FS^FO${m},${H-m-22}^A0N,20,20^FB${W-2*m},1,0,R,0^FD${zf(L.ref+' / '+L.rph)}^FS^XZ`);return o.join('\n')}).join('\n')}
async function printLabels(rxs){
  if(!rxs.length){toast('No labels to print');return false}
  const base=rxs.length==1?`label-rx-${rxNo(rxs[0])}`:`labels-${today()}`;
  if(S.cfg.lblFmt==='zpl')return saveFile(base+'.txt',labelsZPL(rxs),'Zebra label file saved: send it to the printer');
  if(!dl)return saveFile('','');const blob=labelsPDF(rxs);if(!blob)return false;
  return saveFile(base+'.pdf',blob,rxs.length==1?'Label saved: open the PDF and print':`${rxs.length} labels saved as one PDF`)}

/* letter-size helpers */
function letter(land){return new jspdf.jsPDF({orientation:land?'l':'p',unit:'in',format:'letter'})}
function pdfHeader(doc,title,sub){const st=store(curStore),W=doc.internal.pageSize.getWidth();doc.setFont('helvetica','bold');doc.setFontSize(15);doc.text(title,0.5,0.7);
  doc.setFontSize(9);doc.setFont('helvetica','normal');doc.text([st.name,st.addr,`Tel ${st.phone||''}${st.fax?'  Fax '+st.fax:''}`].filter(Boolean),W-0.5,0.5,{align:'right'});
  if(sub){doc.setFontSize(10);doc.text(sub,0.5,0.95)}doc.setLineWidth(0.01);doc.line(0.5,1.1,W-0.5,1.1);return 1.35}
function table(doc,y,cols,rows,opt={}){const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),x0=0.5,tw=W-1;const ws=cols.map(c=>c[1]*tw);const fs=opt.fs||9;
  const head=()=>{doc.setFont('helvetica','bold');doc.setFontSize(fs);let x=x0;cols.forEach((c,i)=>{doc.text(c[0],x+0.04,y);x+=ws[i]});y+=0.08;doc.line(x0,y,x0+tw,y);y+=0.16};head();
  doc.setFont('helvetica','normal');for(const r of rows){const cells=r.map((v,i)=>doc.splitTextToSize(String(v??''),ws[i]-0.08));const hh=Math.max(...cells.map(c=>c.length))*fs/72*1.2+(opt.pad||0.06);
    if(y+hh>H-0.5){doc.addPage();y=0.7;head();doc.setFont('helvetica','normal')}let x=x0;cells.forEach((c,i)=>{doc.text(c,x+0.04,y);x+=ws[i]});y+=hh;doc.setDrawColor(200);doc.line(x0,y-0.12,x0+tw,y-0.12);doc.setDrawColor(0)}return y}

function receiptPDF(rxs,pay){if(!jsPDFok())return null;const lines=rxs.length;const h=3.2+lines*0.55;const doc=new jspdf.jsPDF({unit:'in',format:[3.15,h]});const st=store(curStore);const m=0.15,W=3.15;let y=0.35;
  const t=(s,x,o)=>doc.text(String(s),x,y,o);doc.setFont('helvetica','bold');doc.setFontSize(11);t(st.name,W/2,{align:'center'});y+=0.18;doc.setFont('helvetica','normal');doc.setFontSize(8);t(st.addr||'',W/2,{align:'center'});y+=0.15;t('Tel '+(st.phone||''),W/2,{align:'center'});y+=0.22;
  const p=P(rxs[0].patientId);t('Patient: '+pname(p),m);y+=0.15;t(fmtTime(Date.now()),m);y+=0.12;doc.line(m,y,W-m,y);y+=0.18;let tot=0,pl=0;
  for(const r of rxs){const pr=r.price||price(r.drugId,r.qty,r.patientId);tot+=pr.total;pl+=pr.plan+pr.plan2+num(pr.plan3);doc.setFont('helvetica','bold');t('Rx '+rxNo(r),m);t(money(pr.pt),W-m,{align:'right'});y+=0.14;doc.setFont('helvetica','normal');t(doc.splitTextToSize(`${dname(D(r.drugId))} x${r.qty}`,W-2*m)[0],m);y+=0.14;t(`Total ${money(pr.total)}  Plan ${money(pr.plan+pr.plan2)}`,m);y+=0.22}
  doc.line(m,y-0.08,W-m,y-0.08);y+=0.1;doc.setFont('helvetica','bold');doc.setFontSize(10);t('Patient paid',m);t(money(tot-pl),W-m,{align:'right'});y+=0.18;doc.setFont('helvetica','normal');doc.setFontSize(8);t('Paid by: '+pay,m);y+=0.15;t('Billed to plans: '+money(pl),m);y+=0.25;t('Keep for tax and insurance records.',W/2,{align:'center'});
  return doc.output('blob')}
function renewalPDF(rx){if(!jsPDFok())return null;const doc=letter();const p=P(rx.patientId),d=D(rx.drugId),pr=R(rx.prescriberId);let y=pdfHeader(doc,'Prescription renewal request','To: '+(pr?pr.name:'Prescriber')+(pr&&pr.fax?'   Fax '+pr.fax:'')+(pr&&pr.clinic?'   '+pr.clinic:''));
  doc.setFontSize(11);const L=[['Patient',`${pname(p)}   DOB ${p?fmtDate(p.dob):''}   HCN ${p&&p.hcn||''}`],['Medication',`${dname(d)} ${d?d.form:''}   DIN ${d&&d.din||''}`],['Directions',rx.sigText],['Last quantity',`${rx.qty}  (${rx.days||'?'} days)`],['Original Rx',`Rx ${rx.num}, written ${fmtDate(rx.written)}`],['Last filled',fmtDate(rx.filledOn)],['Refills remaining','0']];
  for(const[k,v]of L){doc.setFont('helvetica','bold');doc.text(k,0.5,y);doc.setFont('helvetica','normal');doc.text(doc.splitTextToSize(String(v||''),5.4),2.2,y);y+=0.32}
  y+=0.3;doc.setFont('helvetica','bold');doc.text('Prescriber response',0.5,y);y+=0.35;doc.setFont('helvetica','normal');
  for(const s of['[  ] Renew as above.   Quantity: ________   Refills: ________','[  ] Renew with changes: ______________________________________','[  ] Do not renew. Reason: ____________________________________','[  ] Patient must book an appointment'])
    {doc.text(s,0.6,y);y+=0.38}y+=0.4;doc.text('Prescriber signature: _____________________________    Date: ______________',0.5,y);y+=0.5;
  doc.setFontSize(9);doc.text(`Requested by ${myInitials()} on ${fmtDate(today())}. Please fax back to ${store(curStore).fax||store(curStore).phone||'the pharmacy'}.`,0.5,y);return doc.output('blob')}

const TIMES=[['am','Morning'],['noon','Noon'],['pm','Evening'],['hs','Bedtime']];
function packMeds(pid){return activeMeds(pid).map(r=>({r,d:D(r.drugId),t:rxTimes(r)})).filter(x=>Object.values(x.t).some(v=>v>0))}
function blisterPDF(pids,start){if(!jsPDFok())return null;const doc=letter(true);pids.forEach((pid,pi)=>{if(pi)doc.addPage('letter','l');const p=P(pid),f=F(p.facilityId),meds=packMeds(pid);
  let y=pdfHeader(doc,'Weekly compliance pack',`${pname(p)}   DOB ${fmtDate(p.dob)}${f?'   '+f.name+(p.room?' room '+p.room:''):''}   Week of ${fmtDate(start)}   Allergies: ${p.allergies||'none recorded'}`);
  const x0=0.5,cw=(11-1-1.1)/7,rh=1.05;doc.setFontSize(9);doc.setFont('helvetica','bold');for(let i=0;i<7;i++){const d=parseYmd(addDays(start,i));doc.text(d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}),x0+1.1+i*cw+0.05,y)}y+=0.1;
  TIMES.forEach(([k,lab],ri)=>{const yy=y+ri*rh;doc.setFont('helvetica','bold');doc.text(lab,x0+0.05,yy+0.2);doc.rect(x0,yy,1.1,rh);
    const cell=meds.filter(m=>m.t[k]>0).map(m=>`${m.t[k]} x ${m.d?m.d.name:''} ${m.d?m.d.strength:''}`);doc.setFont('helvetica','normal');doc.setFontSize(7.5);
    for(let i=0;i<7;i++){doc.rect(x0+1.1+i*cw,yy,cw,rh);doc.text(doc.splitTextToSize(cell.join('\n'),cw-0.1).slice(0,7),x0+1.1+i*cw+0.05,yy+0.16)}doc.setFontSize(9)});
  y+=4*rh+0.35;table(doc,y,[['Medication',0.28],['Directions',0.34],['Morn',0.07],['Noon',0.07],['Eve',0.07],['Bed',0.07],['Rx',0.1]],meds.map(m=>[`${dname(m.d)} ${m.d?m.d.form:''}`,m.r.sigText,m.t.am||'',m.t.noon||'',m.t.pm||'',m.t.hs||'',rxNo(m.r)]),{fs:8.5});
  doc.setFontSize(8);doc.text(`Packed by ______   Checked by ______ (RPh)   Printed ${fmtTime(Date.now())}`,0.5,8.2)});return doc.output('blob')}
function marPDF(pids,month){if(!jsPDFok())return null;const doc=letter(true);const[yy,mm]=month.split('-').map(Number);const nd=new Date(yy,mm,0).getDate();
  pids.forEach((pid,pi)=>{if(pi)doc.addPage('letter','l');const p=P(pid),f=F(p.facilityId),meds=packMeds(pid);
    let y=pdfHeader(doc,'Medication administration record',`${pname(p)}   DOB ${fmtDate(p.dob)}${f?'   '+f.name+(p.room?' room '+p.room:''):''}   ${new Date(yy,mm-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})}   Allergies: ${p.allergies||'none recorded'}`);
    const x0=0.5,lw=2.6,tw=0.55,cw=(10-lw-tw)/nd,rh=0.22;doc.setFontSize(6.5);doc.setFont('helvetica','bold');for(let i=1;i<=nd;i++)doc.text(String(i),x0+lw+tw+(i-1)*cw+cw/2,y,{align:'center'});y+=0.06;
    for(const m of meds){const slots=TIMES.filter(([k])=>m.t[k]>0);const srh=Math.max(rh,0.42/slots.length),bh=slots.length*srh;if(y+bh>8){doc.addPage('letter','l');y=0.7}
      doc.setFont('helvetica','bold');doc.setFontSize(7.5);doc.text(doc.splitTextToSize(`${dname(m.d)} ${m.d?m.d.form:''}`,lw-0.1).slice(0,1),x0+0.05,y+0.14);doc.setFont('helvetica','normal');doc.setFontSize(6.5);doc.text(doc.splitTextToSize(m.r.sigText||'',lw-0.1).slice(0,Math.max(1,Math.floor((bh-0.2)/0.1))),x0+0.05,y+0.27);doc.rect(x0,y,lw,bh);
      slots.forEach(([k,lab],si)=>{const sy=y+si*srh;doc.rect(x0+lw,sy,tw,srh);doc.text(lab,x0+lw+0.04,sy+0.15);for(let i=0;i<nd;i++)doc.rect(x0+lw+tw+i*cw,sy,cw,srh)});y+=bh+0.06}
    doc.setFontSize(8);doc.text('Initial each box when given. Codes: R refused, H held, A absent, S sleeping. Report missed doses to the pharmacy.',0.5,8.2)});return doc.output('blob')}
function manifestPDF(rxs){if(!jsPDFok())return null;const doc=letter();let y=pdfHeader(doc,'Delivery manifest',`${fmtDate(today())}   ${rxs.length} prescription${rxs.length==1?'':'s'}`);
  const by={};for(const r of rxs)(by[r.patientId]=by[r.patientId]||[]).push(r);
  table(doc,y,[['Patient',0.2],['Address / phone',0.28],['Rx',0.18],['Collect',0.1],['Driver',0.1],['Signature',0.14]],Object.entries(by).map(([pid,rs])=>{const p=P(pid);return[pname(p),`${p&&p.address||''}\n${p&&p.phone||''}`,rs.map(rxNo).join(', '),money(rs.reduce((a,r)=>a+num(r.price&&r.price.pt),0)),rs[0].delivery&&rs[0].delivery.driver||'',' ']}),{fs:9,pad:0.3});return doc.output('blob')}
function servicePDF(s){if(!jsPDFok())return null;const doc=letter();const p=P(s.patientId);let y=pdfHeader(doc,'Pharmacist service record',`${s.type}   ${fmtDate(s.date)}`);doc.setFontSize(11);
  const L=[['Patient',`${pname(p)}   DOB ${p?fmtDate(p.dob):''}   HCN ${p&&p.hcn||''}`],['Service',`${s.type} (${s.code||'no code'})`],['Fee',money(s.fee)],['Pharmacist',`${nameOf(s.by)} ${s.init?'('+s.init+')':''}`],['Billing status',s.status||'documented']];
  if(s.vprod)L.push(['Vaccine',`${s.vprod}  Lot ${s.vlot||''}  Exp ${s.vexp||''}  Site ${s.vsite||''}  Dose ${s.vdose||''}`]);
  for(const[k,v]of L){doc.setFont('helvetica','bold');doc.text(k,0.5,y);doc.setFont('helvetica','normal');doc.text(doc.splitTextToSize(String(v||''),5.6),2,y);y+=0.32}
  y+=0.2;doc.setFont('helvetica','bold');doc.text('Assessment and notes',0.5,y);y+=0.25;doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text(doc.splitTextToSize(s.notes||'',7.5),0.5,y);return doc.output('blob')}

/* ---------- French directions ---------- */
const ROUTE_FR={PO:['par la bouche'],SL:['sous la langue','Dissoudre'],TOP:['sur la région atteinte','Appliquer'],INH:['par inhalation','Inhaler'],SC:['sous la peau','Injecter'],IM:['dans le muscle','Injecter'],OU:['dans les deux yeux','Instiller'],OS:['dans l\'œil gauche','Instiller'],AU:['dans les deux oreilles','Instiller'],PR:['par voie rectale','Insérer'],NAS:['dans chaque narine','Vaporiser']};
const UNIT_FR={tablet:['comprimé','comprimés'],capsule:['capsule','capsules'],puff:['inhalation','inhalations'],drop:['goutte','gouttes'],mL:['mL','mL'],spray:['vaporisation','vaporisations'],application:['application','applications'],dose:['dose','doses'],patch:['timbre','timbres']};
const FREQ_FR={QD:'une fois par jour',OD:'une fois par jour',DAILY:'une fois par jour',BID:'deux fois par jour',TID:'trois fois par jour',QID:'quatre fois par jour',QHS:'au coucher',HS:'au coucher',QAM:'chaque matin',QPM:'chaque soir',PRN:'au besoin',AC:'avant les repas',PC:'après les repas',WF:'avec de la nourriture',UD:'selon les directives',QW:'une fois par semaine',STAT:'immédiatement',SOB:'en cas d\'essoufflement',PAIN:'contre la douleur',ANX:'contre l\'anxiété',SLEEP:'pour dormir'};
function expandSigFr(code,d){const tk=String(code||'').trim().split(/\s+/).filter(Boolean);if(!tk.length)return '';let verb='Prendre',out=[],n=null,ni=-1,unit=false;
  const uf=(u,k)=>{const x=UNIT_FR[u]||[u,u];return (parseFloat(k)||1)>1?x[1]:x[0]};
  for(const raw of tk){const t=raw.toUpperCase();let m;
    if(/^\d+(\.\d+)?$|^\d+\/\d+$|^\d+-\d+$/.test(t)){n=t;ni=out.length;out.push(t=='1/2'?'une demie':t.replace('-',' à '));continue}
    if(UNIT[t]){unit=true;out.push(uf(UNIT[t],n==null?1:parseFloat(n)||2));continue}
    if(ROUTE_FR[t]){if(ROUTE_FR[t][1])verb=ROUTE_FR[t][1];out.push(ROUTE_FR[t][0]);continue}
    if(FREQ_FR[t]){out.push(FREQ_FR[t]);continue}
    if(m=t.match(/^Q(\d+)-?(\d+)?H$/)){out.push(m[2]?`toutes les ${m[1]} à ${m[2]} heures`:`toutes les ${m[1]} heures`);continue}
    if(m=t.match(/^X(\d+)D$/)){out.push(`pendant ${m[1]} jours`);continue}
    if(m=t.match(/^X(\d+)W$/)){out.push(`pendant ${m[1]} semaines`);continue}
    out.push(raw.toLowerCase())}
  if(ni>=0&&!unit){const u=doseUnit(d);if(u!=='application')out.splice(ni+1,0,uf(u,parseFloat(n)||2))}
  if(d&&d.form==='inhaler'&&verb==='Prendre')verb='Inhaler';if(d&&d.form==='cream'&&verb==='Prendre')verb='Appliquer';
  return (verb+' '+out.join(' ')).replace(/\s+/g,' ').trim()}

/* ---------- patient leaflet ---------- */
function leafletPDF(r,rx){if(!jsPDFok())return null;const doc=letter();const name=r.gen.charAt(0).toUpperCase()+r.gen.slice(1);let y=pdfHeader(doc,name,(r.brand?'Also known as '+r.brand+'. ':'')+'Information for patients');
  const p=rx&&P(rx.patientId);if(rx){doc.setFontSize(11);doc.setFont('helvetica','bold');doc.text(`Prepared for ${p?p.first+' '+p.last:''} · Rx ${rxNo(rx)}`,0.5,y);y+=0.25;doc.setFont('helvetica','normal');doc.text(doc.splitTextToSize('Your directions: '+(rx.sigText||''),7.5),0.5,y);y+=0.45}
  const sec=(h,t)=>{if(!t)return;doc.setFont('helvetica','bold');doc.setFontSize(13);doc.text(h,0.5,y);y+=0.26;doc.setFont('helvetica','normal');doc.setFontSize(11.5);const l=doc.splitTextToSize(t,7.5);doc.text(l,0.5,y);y+=l.length*0.2+0.25};
  const H=r.H||{};sec(H.h_use||'What it is used for',r.use);sec(H.h_cp||'How to take it',r.cp);sec(H.h_se||'Common side effects',H.se?r.se:r.se+' Tell your pharmacist or doctor if they bother you or do not go away.');if(r.aux)sec(H.h_aux||'Remember',H.aux?r.aux:r.aux.split(';').map(x=>x.trim()).join('. ')+'.');
  sec(H.h_help||'Get help right away if',H.help||'You have trouble breathing, swelling of the face, lips or tongue, a severe rash, or any serious reaction. Call 911 in an emergency.');
  doc.setFontSize(9);doc.text(H.foot||'This sheet is a summary and does not list every possible effect. Ask your pharmacist if you have questions. Keep all medicines out of reach of children.',0.5,10.3,{maxWidth:7.5});return doc.output('blob')}
function transferPDF(rx,to){if(!jsPDFok())return null;const doc=letter();const p=P(rx.patientId),d=D(rx.drugId),pr=R(rx.prescriberId);let y=pdfHeader(doc,'Prescription transfer',`To ${to.pharmacy} · ${to.phone||''} · ${fmtDate(today())}`);doc.setFontSize(11);
  for(const[k,v]of[['Patient',`${pname(p)}   DOB ${p?fmtDate(p.dob):''}   HCN ${p&&p.hcn||''}`],['Allergies',p&&p.allergies||'None recorded'],['Medication',`${dname(d)} ${d?d.form:''}   DIN ${d&&d.din||''}`],['Directions',rx.sigText],['Quantity per fill',String(rx.qty)],['Original Rx',`Rx ${rx.num}, written ${fmtDate(rx.written)}`],['First filled',fmtDate(list('rxs').filter(x=>x.num===rx.num&&x.filledOn).map(x=>x.filledOn).sort()[0]||'')],['Last filled',fmtDate(rx.filledOn)],['Refills transferred',String(rx.refills??0)],['Prescriber',`${pr?pr.name:''} ${pr&&pr.lic?'('+pr.lic+')':''}`],['Transferred by',`${to.by} to ${to.rph||''}`]])
    {doc.setFont('helvetica','bold');doc.text(k,0.5,y);doc.setFont('helvetica','normal');doc.text(doc.splitTextToSize(String(v||''),5.4),2.4,y);y+=0.32}
  y+=0.3;doc.setFontSize(9);doc.text('This prescription is now inactive at our pharmacy. No further fills will be dispensed here.',0.5,y);return doc.output('blob')}
function compoundPDF(c){if(!jsPDFok())return null;const doc=letter();const rc=S.recipes[c.recipeId]||{};let y=pdfHeader(doc,'Compounding record',`${rc.name||''} · Lot ${c.lot} · ${fmtDate(c.date)}`);doc.setFontSize(11);
  for(const[k,v]of[['Quantity made',`${c.qty} ${rc.unit||''}`],['Beyond-use date',fmtDate(c.bud)],['Storage',rc.storage||''],['For',c.rxId&&S.rxs[c.rxId]?`Rx ${rxNo(S.rxs[c.rxId])} · ${pname(P(S.rxs[c.rxId].patientId))}`:'Stock'],['Prepared by',nameOf(c.by)],['Checked by',c.checkBy?nameOf(c.checkBy):'____________']])
    {doc.setFont('helvetica','bold');doc.text(k,0.5,y);doc.setFont('helvetica','normal');doc.text(String(v||''),2.2,y);y+=0.3}
  y+=0.15;y=table(doc,y,[['Ingredient',0.4],['Amount',0.2],['Lot',0.2],['Expiry',0.2]],(c.ings||[]).map(i=>[i.name,`${i.qty} ${i.unit||''}`,i.lot||'',i.exp||'']));
  y+=0.2;doc.setFont('helvetica','bold');doc.text('Method',0.5,y);y+=0.25;doc.setFont('helvetica','normal');doc.text(doc.splitTextToSize(rc.steps||'',7.5),0.5,y);return doc.output('blob')}
function carryLabelsPDF(prog,dates){if(!jsPDFok())return null;const[w,h]=labelSize();const doc=new jspdf.jsPDF({orientation:'l',unit:'in',format:[w,h]});const p=P(prog.patientId),st=store(prog.store||'main');
  dates.forEach((d,i)=>{if(i)doc.addPage([w,h],'l');doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text(st.name,0.12,0.25);doc.setFont('helvetica','normal');doc.text(st.phone||'',w-0.12,0.25,{align:'right'});
    doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(`${p.first} ${p.last}`.toUpperCase(),0.12,0.55);doc.setFontSize(11);doc.text(`${prog.drug} ${prog.dose} mg`,0.12,0.8);
    doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text(`Take the entire contents on ${parseYmd(d).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}`,0.12,1.05,{maxWidth:w-0.24});
    doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text('Keep locked and out of reach of children. Dangerous if taken by anyone else.',0.12,1.5,{maxWidth:w-0.24});doc.setFont('helvetica','normal');doc.text(`Carry ${i+1} of ${dates.length} · dispensed ${fmtDate(today())} · ${myInitials()}`,0.12,h-0.15)});return doc.output('blob')}
