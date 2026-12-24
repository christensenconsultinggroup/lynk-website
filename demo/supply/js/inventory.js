/* Inventory: one list of everything on hand, with columns you choose (lot, expiry, cost, price, vendor, DIN/NPN, UPC, warehouse, location...).
   Two modes: one row per lot and location, or one row per item. Columns, filters and sort are remembered in this browser. */
const INV_COLS=[
  ['sku','SKU',1],['item','Item',1],['cat','Category',0],['mfr','Manufacturer',1],['vendor','Vendor',1],['din','DIN',1],['npn','NPN',0],['ndc','NDC',0],['upc','UPC / GTIN',0],
  ['lot','Lot',1],['exp','Expiry',1],['days','Days left',0],['lstat','Lot status',1],['wh','Warehouse',0],['loc','Location',1],['zone','Zone',0],['store','Storage',0],['sched','Schedule',0],
  ['qty','On hand',1],['res','Reserved',0],['avail','Available',1],['rop','Reorder point',0],['cost','Unit cost',1],['price','Sell price',1],['margin','Margin %',0],['value','Value at cost',1],['sval','Value at sell',0]];
const invCols=()=>{try{const c=JSON.parse(lsGet('sup.invcols')||'null');if(Array.isArray(c)&&c.length)return c.filter(k=>INV_COLS.some(x=>x[0]===k))}catch(e){}return INV_COLS.filter(c=>c[2]).map(c=>c[0])};
const INV_Q=[['all','All stock'],['low','Below reorder point'],['exp','Expiring soon'],['expd','Expired'],['hold','Quarantine & holds'],['cold','Cold chain'],['ctl','Controlled'],['zero','Out of stock']];
function invRows(mode){const q=fval('in-q'),wh=lsGet('sup.in-wh')||'',bin=lsGet('sup.in-bin')||'',cat=lsGet('sup.in-cat')||'',qf=lsGet('sup.in-f')||'all',near=num(S.cfg.nearExpiry)||180;
  const itemOk=i=>i&&matchQ(q,i.name,i.strength,i.sku,i.gtin,i.upc,i.din,i.npn,i.ndc,i.mfr,(SUP(i.supplierId)||{}).name)&&(!cat||i.cat===cat)&&(qf!=='cold'||['cold','frz'].includes(i.storage))&&(qf!=='ctl'||i.sched)&&(qf!=='low'||(num(i.rop)>0&&itemStock(i.id).avail<num(i.rop)));
  if(mode==='item'){return list('items').filter(i=>!i.inactive||itemStock(i.id).onhand).filter(itemOk).filter(i=>{const s=itemStock(i.id);if(qf==='zero')return s.onhand<=0;if(qf==='exp')return stockRows(r=>r.itemId===i.id&&r.lotId&&daysLeft(LOT(r.lotId))!=null&&daysLeft(LOT(r.lotId))>=0&&daysLeft(LOT(r.lotId))<=near).length;if(qf==='expd')return s.exp>0;if(qf==='hold')return s.quar>0;return true})
    .filter(i=>!wh||stockRows(r=>r.itemId===i.id&&(BIN(r.binId)||{}).whId===wh).length).filter(i=>!bin||stockRows(r=>r.itemId===i.id&&r.binId===bin).length).map(i=>{const s=itemStock(i.id);const lots=stockRows(r=>r.itemId===i.id&&r.lotId).map(r=>LOT(r.lotId)).filter(Boolean).sort((a,b)=>String(a.exp||'9').localeCompare(b.exp||'9'));
      return{i,l:lots[0]||null,nlots:new Set(lots.map(l=>l.id)).size,qty:s.onhand,res:s.res,avail:s.avail,cost:s.onhand?s.value/s.onhand:num(i.cost),value:s.value}})}
  return stockRows(r=>{const i=IT(r.itemId),l=LOT(r.lotId),z=binZone(r.binId);if(!itemOk(i))return false;if(!matchQ(q,(l||{}).no,binName(r.binId),i.name,i.sku,i.din,i.npn,i.upc,i.gtin,i.mfr,(SUP(i.supplierId)||{}).name))return false;if(wh&&(BIN(r.binId)||{}).whId!==wh)return false;if(bin&&r.binId!==bin)return false;
    if(qf==='exp')return l&&l.exp&&daysLeft(l)>=0&&daysLeft(l)<=near;if(qf==='expd')return l&&lotExpired(l);if(qf==='hold')return (l&&!lotOk(l))||['qua','ret','rej'].includes(z);if(qf==='zero')return false;return true})
    .map(r=>{const rv=STK.res.get(skey(r.itemId,r.lotId,r.binId))||0,l=LOT(r.lotId),ok=(!r.lotId||lotOk(l))&&SELLABLE_ZONES.includes(binZone(r.binId));const c=lotCost(r.itemId,r.lotId);return{i:IT(r.itemId),l,r,qty:r.qty,res:rv,avail:ok?r.qty-rv:0,cost:c,value:r.qty*c}})}
function invCell(k,x,mode){const i=x.i,l=x.l,bn=x.r?BIN(x.r.binId)||{}:{},price=num(i.price),mg=price?(price-x.cost)/price*100:null,d=l?daysLeft(l):null;
  switch(k){case'sku':return[i.sku||'',esc(i.sku||'')];case'item':return[iname(i),`<a href="#" data-a="itemview" data-id="${i.id}"><b>${esc(iname(i))}</b></a> ${storeTag(i)}${i.sched?' <span class="tag a">Ctl</span>':''}`];
    case'cat':return[CATS[i.cat]||'',esc(CATS[i.cat]||'')];case'mfr':return[i.mfr||'',esc(i.mfr||'')];case'vendor':{const s=SUP((l&&l.supplierId)||i.supplierId);return[s?s.name:'',s?`<a href="#" data-a="supview" data-id="${s.id}">${esc(s.name)}</a>`:'']}
    case'din':return[i.din||'',esc(i.din||'')];case'npn':return[i.npn||'',esc(i.npn||'')];case'ndc':return[i.ndc||'',esc(i.ndc||'')];case'upc':return[i.upc||i.gtin||'',esc([i.upc,i.gtin].filter(Boolean).join(' · '))];
    case'lot':return[l?l.no:'',l?`<a href="#" data-a="lotview" data-id="${l.id}">${esc(l.no)}</a>${mode==='item'&&x.nlots>1?` <span class="mute">+${x.nlots-1}</span>`:''}`:'—'];
    case'exp':return[l&&l.exp||'9999',expTag(l)];case'days':return[d??99999,d==null?'':`<span class="${d<0?'neg':''}">${d}</span>`];case'lstat':return[l?l.status:'',lotTag(l)];
    case'wh':return[(WH(bn.whId)||{}).name||'',esc((WH(bn.whId)||{}).name||(mode==='item'?'':'—'))];case'loc':return[bn.code||'',mode==='item'?esc([...new Set(stockRows(r=>r.itemId===i.id).map(r=>binName(r.binId)))].slice(0,3).join(', ')):esc(bn.code||'—')];
    case'zone':return[bn.zone||'',esc(ZONES[bn.zone]||'')];case'store':return[i.storage||'',esc((STORE[i.storage]||[''])[0])];case'sched':return[i.sched||'',esc(i.sched?SCHED[i.sched]:'')];
    case'qty':return[x.qty,qty(x.qty)];case'res':return[x.res,x.res?qty(x.res):''];case'avail':return[x.avail,`<span class="${mode==='item'&&num(i.rop)&&x.avail<num(i.rop)?'neg':''}">${qty(x.avail)}</span>`];case'rop':return[num(i.rop),i.rop?qty(i.rop):''];
    case'cost':return[x.cost,cur(x.cost)];case'price':return[price,price?cur(price):''];case'margin':return[mg??-999,mg==null?'':mg.toFixed(1)+'%'];case'value':return[x.value,cur(x.value)];case'sval':return[x.qty*price,price?cur(x.qty*price):''];}return['','']}
/* One inventory page: show by lot & location, by item or by warehouse location, with scanning and serial numbers on the same screen */
const INV_BY=[['lot','Lot & location'],['item','Item'],['loc','Warehouse location']];
const invMode=()=>{const m=lsGet('sup.in-by')||'lot';return INV_BY.some(x=>x[0]===m)?m:'lot'};
function renderInv(){$('inv-seg').innerHTML='';const by=invMode(),mode=by==='item'?'item':'lot',b=$('inv-body');const cols=invCols(),rows=invRows(mode);
  const wh=lsGet('sup.in-wh')||'',bin=lsGet('sup.in-bin')||'',cat=lsGet('sup.in-cat')||'',qf=lsGet('sup.in-f')||'all';
  const bins=list('bins').filter(x=>!wh||x.whId===wh).sort((a,c)=>String((WH(a.whId)||{}).name).localeCompare((WH(c.whId)||{}).name)||String(a.code).localeCompare(c.code));
  if(bin&&!bins.some(x=>x.id===bin)){lsSet('sup.in-bin','');return renderInv()}
  const tq=rows.reduce((s,x)=>s+x.qty,0),tv=rows.reduce((s,x)=>s+x.value,0),ts=rows.reduce((s,x)=>s+x.qty*num(x.i.price),0);
  const head=cols.map(k=>INV_COLS.find(c=>c[0]===k)[1]),scanOpen=lsGet('sup.in-scan')==='1';
  let table;
  if(by==='loc'){const g={};for(const x of rows){const bn=BIN(x.r.binId)||{};const k=x.r.binId;(g[k]=g[k]||{bn,wh:WH(bn.whId)||{},xs:[]}).xs.push(x)}
    const gs=Object.values(g).sort((a,c)=>String(a.wh.name).localeCompare(c.wh.name)||String(a.bn.code).localeCompare(c.bn.code));
    table=tbl(head,gs.flatMap(G=>{const u=G.xs.reduce((s,x)=>s+x.qty,0),v=G.xs.reduce((s,x)=>s+x.value,0);
      return[`<tr class="grp"><td colspan="${head.length}" style="background:var(--tint,#eef5f4)"><b>${esc(G.wh.name||'')} · ${esc(G.bn.code||'—')}</b>${G.bn.zone?` <span class="tag">${esc(ZONES[G.bn.zone]||G.bn.zone)}</span>`:''} <span class="mute">${new Set(G.xs.map(x=>x.i.id)).size} item${new Set(G.xs.map(x=>x.i.id)).size===1?'':'s'} · ${qty(u)} units · ${cur(v)}</span></td></tr>`,
        ...G.xs.sort((a,c)=>iname(a.i).localeCompare(iname(c.i))).map(x=>`<tr>${cols.map(k=>`<td>${invCell(k,x,'lot')[1]}</td>`).join('')}</tr>`)]}),'Nothing in stock here')}
  else table=sortT('inv-'+mode,head,rows.map(x=>{const cs=cols.map(k=>invCell(k,x,mode));return{k:cs.map(c=>c[0]),h:`<tr>${cs.map(c=>`<td>${c[1]}</td>`).join('')}</tr>`}}),Math.max(0,cols.indexOf('item')));
  b.innerHTML=`<div class="row" style="margin-bottom:8px;flex-wrap:wrap;gap:8px">${flt('in-q','Search item, SKU, lot, DIN, NPN, UPC, vendor, location')}
    <label class="row" style="gap:6px;margin:0">Show by <select id="in-by" style="width:auto">${opts(INV_BY,by)}</select></label>
    <select id="in-wh" style="width:auto" aria-label="Warehouse"><option value="">All warehouses</option>${opts(whOpts(),wh)}</select>
    <select id="in-bin" style="width:auto" aria-label="Location"><option value="">All locations</option>${opts(bins.map(x=>[x.id,(wh?'':((WH(x.whId)||{}).name||'')+' · ')+x.code]),bin)}</select>
    <select id="in-f" style="width:auto" aria-label="Show">${opts(INV_Q,qf)}</select>
    <select id="in-cat" style="width:auto" aria-label="Category"><option value="">All categories</option>${opts(Object.entries(CATS),cat)}</select>
    <span class="sp"></span><button class="btn" data-a="invcols">Columns</button><button class="btn" data-a="invcsv">Export CSV</button></div>
  <div class="stats" style="margin-bottom:10px">${stat(rows.length,by==='item'?'Items':'Rows')}${stat(qty(tq),'Units on hand')}${stat(cur(tv),'Value at cost')}${stat(cur(ts),'Value at sell price')}</div>
  <details id="in-scan" class="card" style="margin-bottom:12px"${scanOpen?' open':''}><summary style="cursor:pointer;font-weight:600">Scan &amp; serial numbers</summary><div id="in-scan-body" style="margin-top:10px"></div></details>`+table;
  if(scanOpen&&typeof renderSerials==='function')renderSerials($('in-scan-body'));
  $('in-scan').addEventListener('toggle',e=>{const o=e.target.open;lsSet('sup.in-scan',o?'1':'0');if(o&&typeof renderSerials==='function'&&!$('in-scan-body').childElementCount)renderSerials($('in-scan-body'))});
  bindFlt('in-q');for(const id of ['in-f','in-wh','in-bin','in-cat','in-by']){const e=$(id);if(e&&!e.dataset.b){e.dataset.b=1;e.addEventListener('change',()=>{lsSet('sup.'+id,e.value);soon()})}}}
ACT.invcols=()=>{const on=invCols();formDlg({title:'Choose columns',top:'<p class="note" style="margin-top:0">Tick the columns to show. Drag is not needed: use the arrows to change the order. Your choice is kept in this browser.</p>',
  html:`<div id="ic-list" style="display:grid;gap:4px">${[...on,...INV_COLS.map(c=>c[0]).filter(k=>!on.includes(k))].map(k=>{const c=INV_COLS.find(x=>x[0]===k);return `<div class="row" data-k="${k}" style="gap:6px"><label class="ck" style="flex:1"><input type="checkbox" ${on.includes(k)?'checked':''}> ${esc(c[1])}</label><button type="button" class="btn sm" data-fa="up-${k}" aria-label="Move ${esc(c[1])} up">↑</button><button type="button" class="btn sm" data-fa="dn-${k}" aria-label="Move ${esc(c[1])} down">↓</button></div>`}).join('')}</div>`,
  buttons:[{act:'def',label:'Reset to default'}],
  onAct:a=>{if(a==='def'){localStorage.removeItem('sup.invcols');$('dlg-f').close();soon();return}const [d,k]=a.split('-');const el=document.querySelector(`#ic-list [data-k="${k}"]`);if(!el)return;if(d==='up'&&el.previousElementSibling)el.parentNode.insertBefore(el,el.previousElementSibling);if(d==='dn'&&el.nextElementSibling)el.parentNode.insertBefore(el.nextElementSibling,el)},
  onSave:()=>{const ks=[...document.querySelectorAll('#ic-list [data-k]')].filter(e=>e.querySelector('input').checked).map(e=>e.dataset.k);if(!ks.length)return toast('Pick at least one column'),false;lsSet('sup.invcols',JSON.stringify(ks));soon()}})};
ACT.invcsv=()=>{const mode=invMode()==='item'?'item':'lot',cols=invCols(),rows=invRows(mode);saveFile(`inventory-${today()}.csv`,toCSV([cols.map(k=>INV_COLS.find(c=>c[0]===k)[1]),...rows.map(x=>cols.map(k=>{const v=invCell(k,x,mode)[0];return k==='exp'&&v==='9999'?'':k==='days'&&v===99999?'':k==='margin'&&v===-999?'':typeof v==='number'?r2(v):v}))]),'Inventory exported')};

/* Movement ledger and price lists get their own pages */
function renderMoves(){$('moves-seg').innerHTML='';const b=$('moves-body'),q=fval('mv-q'),ty=lsGet('sup.mv-t')||'';const mv=list('moves').filter(m=>(!ty||m.type===ty)&&matchQ(q,iname(IT(m.itemId)),(LOT(m.lotId)||{}).no,binName(m.binId),m.ref,m.reason,m.who)).sort((a,c)=>c.t-a.t);
  b.innerHTML=`<div class="row" style="margin-bottom:10px;gap:8px">${flt('mv-q','Search item, lot, location, reference')}<select id="mv-t" style="width:auto" aria-label="Type"><option value="">All types</option>${opts(Object.entries(MOVE_T),ty)}</select><span class="sp"></span><button class="btn" data-a="movescsv">Export CSV</button></div><p class="note">Every receipt, transfer, shipment, adjustment and return, newest first. Entries cannot be edited or deleted: corrections are new entries.</p>`+moveTable(mv.slice(0,300))+(mv.length>300?`<p class="note">Showing 300 of ${mv.length}. Export CSV for all.</p>`:'');
  bindFlt('mv-q');const e=$('mv-t');if(e&&!e.dataset.b){e.dataset.b=1;e.addEventListener('change',()=>{lsSet('sup.mv-t',e.value);soon()})}}
ACT.movescsv=()=>{const s=SEG.stock;SEG.stock='moves';ACT.stockcsv();SEG.stock=s};
function renderPrices(){$('prices-seg').innerHTML='';renderPriceLists($('prices-body'))}
