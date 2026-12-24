/* suppliers anywhere: countries, currencies, and exchange rates to our own currency (set by the user) */
window.SP_COUNTRIES = [['CA', 'Canada', 'CAD'], ['US', 'United States', 'USD'], ['GB', 'United Kingdom', 'GBP'], ['EU', 'European Union (other)', 'EUR'], ['IE', 'Ireland', 'EUR'], ['DE', 'Germany', 'EUR'], ['FR', 'France', 'EUR'], ['NL', 'Netherlands', 'EUR'], ['BE', 'Belgium', 'EUR'], ['IT', 'Italy', 'EUR'], ['ES', 'Spain', 'EUR'], ['PT', 'Portugal', 'EUR'], ['AT', 'Austria', 'EUR'], ['FI', 'Finland', 'EUR'], ['GR', 'Greece', 'EUR'], ['CH', 'Switzerland', 'CHF'], ['DK', 'Denmark', 'DKK'], ['SE', 'Sweden', 'SEK'], ['NO', 'Norway', 'NOK'], ['PL', 'Poland', 'PLN'], ['CZ', 'Czechia', 'CZK'], ['HU', 'Hungary', 'HUF'], ['IL', 'Israel', 'ILS'], ['IN', 'India', 'INR'], ['CN', 'China', 'CNY'], ['JP', 'Japan', 'JPY'], ['KR', 'South Korea', 'KRW'], ['SG', 'Singapore', 'SGD'], ['AU', 'Australia', 'AUD'], ['NZ', 'New Zealand', 'NZD'], ['MX', 'Mexico', 'MXN'], ['BR', 'Brazil', 'BRL'], ['AE', 'United Arab Emirates', 'AED'], ['ZA', 'South Africa', 'ZAR'], ['OT', 'Other', '']];
window.SP_CURS = ['CAD', 'USD', 'GBP', 'EUR', 'CHF', 'DKK', 'SEK', 'NOK', 'PLN', 'CZK', 'HUF', 'ILS', 'INR', 'CNY', 'JPY', 'KRW', 'SGD', 'AUD', 'NZD', 'MXN', 'BRL', 'AED', 'ZAR'];
/* starting rates in CAD per unit: only a rough guide; the user should set today's rates */
const SP_FX0 = { CAD: 1, USD: 1.38, GBP: 1.75, EUR: 1.5, CHF: 1.6, DKK: 0.2, SEK: 0.13, NOK: 0.13, PLN: 0.35, CZK: 0.06, HUF: 0.0038, ILS: 0.38, INR: 0.016, CNY: 0.19, JPY: 0.0092, KRW: 0.001, SGD: 1.03, AUD: 0.9, NZD: 0.82, MXN: 0.075, BRL: 0.25, AED: 0.38, ZAR: 0.075 };
const spHomeCur = () => (S.cfg && S.cfg.cur) || 'CAD';
/* how many of our currency one unit of c is worth */
function spRate(c) { c = String(c || '').toUpperCase().trim(); const h = spHomeCur(); if (!c || c === h) return 1; const fx = (S.cfg && S.cfg.fx) || {};
  const inCad = k => num(fx[k]) || SP_FX0[k] || 0; const a = inCad(c), b = inCad(h); return a && b ? a / b : 1; }
const spCurOf = x => String(x.cur || (SUP(x.supplierId) || {}).cur || spHomeCur()).toUpperCase();
const spForeign = x => spCurOf(x) !== spHomeCur();
const spMoney = (v, c) => { c = String(c || spHomeCur()).toUpperCase(); return c === spHomeCur() ? cur(v) : c + ' ' + num(v).toFixed(2); };
window.spRate = spRate; window.spCurOf = spCurOf; window.spMoney = spMoney;
const spCountryName = code => { const c = SP_COUNTRIES.find(k => k[0] === code); return c ? c[1] : code || ''; };
ACT.spfx = () => { const h = spHomeCur(), fx = (S.cfg && S.cfg.fx) || {}, used = [...new Set([...spAll().map(spCurOf), ...list('suppliers').map(x => x.cur).filter(Boolean), 'USD', 'GBP', 'EUR'])].filter(c => c && c !== h).sort();
  formDlg({ title: 'Exchange rates', top: `<p class="note" style="margin-top:0">Prices from suppliers in other countries are compared in ${h} using these rates. The starting numbers are only a rough guide: enter today's rates from your bank. A rate is how many ${h} one unit of that currency costs.</p>`,
    rows: used.map(c => ({ id: 'fx-' + c, label: `1 ${c} = ? ${h}`, type: 'number', value: r2(spRate(c) * 10000) / 10000 })).reduce((a, r, i) => { if (i % 3 === 0) a.push([]); a[a.length - 1].push(r); return a; }, []),
    onSave: v => { const out = { ...fx }, hc = SP_FX0[h] || 1; for (const k of Object.keys(v)) if (k.startsWith('fx-') && num(v[k]) > 0) out[k.slice(3)] = num(v[k]) * (num(fx[h]) || hc); out[h] = num(fx[h]) || hc; saveCfg({ fx: out }); audit('Exchange rates changed', Object.keys(v).length + ' currencies'); toast('Rates saved'); } }); };
/* Supplier price lists (Buy → Supplier prices).
   Every price a supplier has quoted you: item, their product code, unit price, discount, volume prices, minimum order,
   where it ships from, shipping terms, lead time, valid dates, quote reference and notes.
   Compare suppliers item by item, fill purchase orders with the right supplier's price, and update an item's cost. */
if (typeof COLS !== 'undefined' && !COLS.includes('supprices')) COLS.push('supprices');
if (typeof BK_COLS !== 'undefined' && !BK_COLS.includes('supprices')) BK_COLS.push('supprices');
S.supprices = S.supprices || {};
const SP_TERMS = [['', '—'], ['EXW', 'EXW · collect from their door'], ['FCA', 'FCA · handed to our carrier'], ['FOB', 'FOB · loaded on ship'], ['CIF', 'CIF · cost, insurance, freight'], ['CPT', 'CPT · carriage paid'], ['DAP', 'DAP · delivered, duties unpaid'], ['DDP', 'DDP · delivered, duties paid'], ['PPD', 'Prepaid freight'], ['COL', 'Freight collect']];
const spAll = () => list('supprices').filter(x => x && !x.deleted);
/* province prices: x.prov = {ON: 12.5, QC: 11.9, ...}; our own province (Setup) decides what we pay */
/* the province we buy for: the warehouse on the purchase order being edited, else the company's province (Setup) */
const spWhProv = whId => { const w = whId && typeof WH === 'function' ? WH(whId) : null; return (window.LPLT && w && LPLT.provCode(w.prov)) || ''; };
const spMyProv = () => { const d = document.getElementById('dlg-f'), e = document.getElementById('f-whId'); return (d && d.open && e && document.getElementById('f-supplierId') && spWhProv(e.value)) || (window.LPLT && LPLT.provCode((S.cfg || {}).prov)) || ''; };
const spUnitIn = (x, pv) => { const p = pv && x && x.prov ? x.prov[pv] : null; return p != null && p !== '' ? num(p) : num(x && x.price); };
const spUnit = x => spUnitIn(x, spMyProv());
const spHasProv = x => !!(x && x.prov && Object.values(x.prov).some(v => v !== '' && v != null));
const spNet = x => r2(spUnit(x) * (1 - num(x.disc) / 100));
const spLive = x => !x.validTo || x.validTo >= today();
const spSoon = x => x.validTo && x.validTo >= today() && x.validTo <= addDays(today(), 30);
/* "100 @ 9.50, 500 @ 9.00" → [{qty:100,price:9.5},{qty:500,price:9}] */
const spBreaks = s => String(s || '').split(/[,;\n]+/).map(p => p.match(/([\d.,]+)\s*(?:\+|@|=|:|for)\s*\$?\s*([\d.,]+)/i)).filter(Boolean).map(m => ({ qty: num(m[1].replace(/,/g, '')), price: num(m[2].replace(/,/g, '')) })).filter(b => b.qty > 0 && b.price > 0).sort((a, b) => a.qty - b.qty);
/* the unit price for an order quantity: the best volume price reached, less the discount */
/* the best (lowest net) live price for an item in a province, and the lowest in any province */
function spBestIn(itemId, pv) { const xs = spAll().filter(x => x.itemId === itemId && spLive(x) && SUP(x.supplierId)); if (!xs.length) return null;
  const net = (x, k) => r2(spUnitIn(x, k) * (1 - num(x.disc) / 100) * spRate(spCurOf(x))); const here = xs.map(x => ({ x, p: net(x, pv) })).sort((a, b) => a.p - b.p)[0];
  let any = null; for (const x of xs) for (const [k] of (window.LPLT ? LPLT.PROV : [[pv]])) { const p = net(x, k); if (!any || p < any.p) any = { x, p, k }; }
  return { x: here.x, p: here.p, any }; }
window.spBestIn = spBestIn;
const spBestCell = (itemId, pv) => { const b = spBestIn(itemId, pv); if (!b) return '—'; const s = SUP(b.x.supplierId), o = spOrigin(b.x);
  return `<div class="sp-best"><b>${cur(b.p)}</b>${spForeign(b.x) ? ` <span class="mute">(${spMoney(r2(b.p / spRate(spCurOf(b.x))), spCurOf(b.x))})</span>` : ''}<div><a href="#" data-a="supview" data-id="${s.id}">${esc(s.name)}</a>${o ? `<span class="mute"> · ships from ${esc(o)}</span>` : ''}</div>${b.any && b.any.p < b.p - 0.004 ? `<div class="mute" style="font-size:.85em">Lowest anywhere: ${cur(b.any.p)} in ${b.any.k} (${esc((SUP(b.any.x.supplierId) || {}).name || '')})</div>` : ''}</div>`; };
const spTaxTxt = (x, it) => { const t = x.tax || (it.tax === 'std' ? 'Y' : it.tax === 'zero' ? 'N' : ''); return t === 'Y' ? '<span class="tag w">Yes</span>' : t === 'N' ? 'No' : '—'; };
function spPriceIn(x, q, pv) { let p = spUnitIn(x, pv); for (const b of spBreaks(x.breaks)) if (num(q) >= b.qty) p = b.price; return r2(p * (1 - num(x.disc) / 100)); }
function spPriceAt(x, q) { let p = spUnit(x); for (const b of spBreaks(x.breaks)) if (num(q) >= b.qty) p = b.price; return r2(p * (1 - num(x.disc) / 100)); }
/* the price to use for this supplier and item (valid prices first, newest first) */
function spFor(itemId, supplierId) { const r = spAll().filter(x => x.itemId === itemId && x.supplierId === supplierId).sort((a, b) => (spLive(b) - spLive(a)) || String(b.validFrom || b.t).localeCompare(String(a.validFrom || a.t))); return r[0] || null; }
/* the cheapest valid price for an item across suppliers */
function spBest(itemId) { return spAll().filter(x => x.itemId === itemId && spLive(x) && SUP(x.supplierId)).sort((a, b) => spNet(a) * spRate(spCurOf(a)) - spNet(b) * spRate(spCurOf(b)))[0] || null; }
const spOrigin = x => [x.city, x.country].filter(Boolean).join(', ');

function renderSupPrices(b) {
  const q = fval('sp-q'), pv = lsGet('sup.sp-pv') ?? spMyProv(), sup = lsGet('sup.sp-sup') || '', org = lsGet('sup.sp-org') || '', view = lsGet('sup.sp-view') || (spAll().some(spHasProv) ? 'prov' : 'all'), exp = lsGet('sup.sp-exp') === '1';
  const all = spAll(), origins = [...new Set(all.map(x => x.country).filter(Boolean))].sort();
  const rows = all.filter(x => (!sup || x.supplierId === sup) && (!org || x.country === org) && (exp || spLive(x)) && matchQ(q, iname(IT(x.itemId)), (IT(x.itemId) || {}).sku, (IT(x.itemId) || {}).din, (IT(x.itemId) || {}).upc, (IT(x.itemId) || {}).gtin, (IT(x.itemId) || {}).generic, x.din, (SUP(x.supplierId) || {}).name, x.vsku, x.quoteRef, x.notes, spOrigin(x)));
  const nItems = new Set(all.filter(spLive).map(x => x.itemId)).size, nExp = all.filter(x => !spLive(x)).length, nSoon = all.filter(spSoon).length;
  const top = `<div class="grid g4" style="margin-bottom:12px">${stat(all.filter(spLive).length, 'Current supplier prices')}${stat(nItems, 'Items with a supplier price')}${stat(nSoon, 'Ending within 30 days', nSoon > 0)}${stat(nExp, 'Expired')}</div>
    <div class="row" style="margin-bottom:10px;gap:8px;flex-wrap:wrap">${flt('sp-q', 'Search DIN, item, supplier, code, UPC or note')}
      <select id="sp-sup" style="width:auto" aria-label="Supplier">${opts([['', 'All suppliers'], ...list('suppliers').sort((a, c) => a.name.localeCompare(c.name)).map(s => [s.id, s.name])], sup)}</select>
      <select id="sp-org" style="width:auto" aria-label="Ships from">${opts([['', 'Shipping from anywhere'], ...origins.map(o => [o, 'Ships from ' + o])], org)}</select>
      <select id="sp-view" style="width:auto" aria-label="View">${opts([['prov', 'Prices by province'], ['all', 'Every price'], ['cmp', 'Compare suppliers by item']], view)}</select>
      ${window.LPLT && view !== 'prov' ? `<select id="sp-pv" style="width:auto" aria-label="Prices for province">${opts([['', 'Prices: base price'], ...LPLT.PROV.map(([k, n]) => [k, 'Prices for ' + n])], pv)}</select>` : ''}
      <label class="ck"><input type="checkbox" id="sp-exp"${exp ? ' checked' : ''}> Show expired</label>${view !== 'cmp' && typeof ACT.sqopen === 'function' ? `<button class="btn p" id="sp-bq" data-a="spbulkq"${(window.SP_SEL||new Set()).size ? '' : ' disabled'}>Quote selected (${(window.SP_SEL||new Set()).size})</button>` : ''}
      <span class="sp"></span><button class="btn" data-a="${window.LPLT ? 'plimport' : 'spimport'}" data-id="sup">Import (CSV, Excel, PDF)</button><button class="btn" data-a="spfx" title="Rates used to compare suppliers in other currencies">Exchange rates</button><button class="btn" data-a="spcsv">Export CSV</button>${window.LPLT ? '<button class="btn" data-a="spexpdf">Export PDF</button>' : ''}<button class="btn" data-a="spnew">+ Price</button><button class="btn p" data-a="spquote">+ Supplier quote</button></div>
    <p class="note" style="margin-top:0">Every price your suppliers quote you. Purchase orders fill in the chosen supplier's price by themselves, and show when another supplier is cheaper. Volume prices are written like <b>100 @ 9.50, 500 @ 9.00</b>.</p>`;
  if (view === 'prov' && window.LPLT) {
    const whs = (typeof list === 'function' ? list('whs') : []).map(w => [w, spWhProv(w.id)]).filter(x => x[1]), whP = new Set(whs.map(x => x[1]));
    const cols = LPLT.PROV.map(p => p[0]).filter(k => whP.has(k) || rows.some(x => spHasProv(x) && x.prov[k] != null && x.prov[k] !== '')); const cs = cols.length ? cols : LPLT.PROV.map(p => p[0]);
    const srt = rows.slice().sort((a, c) => iname(IT(a.itemId)).localeCompare(iname(IT(c.itemId))) || String((SUP(a.supplierId) || {}).name).localeCompare((SUP(c.supplierId) || {}).name));
    const my0 = spMyProv(), bestId = {}; for (const x of rows) if (spLive(x) && !bestId[x.itemId]) { const bb = spBestIn(x.itemId, my0); if (bb) bestId[x.itemId] = bb.x.id; }
    const byItem = {}; for (const x of srt) if (spLive(x)) (byItem[x.itemId] = byItem[x.itemId] || []).push(x);
    const hn = (o, k) => r2(spUnitIn(o, k) * (1 - num(o.disc) / 100) * spRate(spCurOf(o))), low = (x, k) => { const g = byItem[x.itemId] || []; if (g.length < 2 || !spLive(x)) return false; const v = hn(x, k); return g.every(o => hn(o, k) >= v); };
    b.innerHTML = top + `<p class="note">${whs.length ? 'Your warehouses: ' + whs.map(([w, k]) => `<b>${esc(w.name)}</b> (${k})`).join(', ') + '. Their columns are highlighted; a purchase order uses the price for the warehouse it is delivered to.' : 'Tip: set the province on each warehouse (Stock → Locations → Edit warehouse) so purchase orders use that province\'s price.'}</p>
      <div class="tw scroll"><table id="sp-prov-t"><thead><tr><th style="min-width:220px">Item</th><th>DIN</th><th>UPC</th><th>Supplier</th><th>Their code</th><th>Taxable</th><th style="min-width:190px">Best price</th>${cs.map(k => `<th class="r${whP.has(k) ? ' sp-wh' : ''}" title="${esc(LPLT.PROV.find(p => p[0] === k)[1])}">${k}</th>`).join('')}<th>Valid until</th><th></th></tr></thead><tbody>
      ${srt.map((x, n) => { const it = IT(x.itemId) || {}, live = spLive(x), g = byItem[x.itemId] || [], first = !n || srt[n - 1].itemId !== x.itemId; const isBest = g.length > 1 && bestId[x.itemId] === x.id; return `<tr${live ? '' : ' style="opacity:.6"'} class="${first && n ? 'sp-grp' : ''}${isBest ? ' sp-bestrow' : ''}"><td><input type="checkbox" class="sp-ck" data-item="${x.itemId}" aria-label="Select for a quote"${(window.SP_SEL||new Set()).has(x.itemId) ? ' checked' : ''} style="width:16px;height:16px;min-height:0;padding:0;margin:0 6px 0 0;vertical-align:-3px">${first ? `<b>${esc(iname(it))}</b><div class="mute">${esc([it.strength && !iname(it).includes(it.strength) ? it.strength : '', it.pack ? 'pack ' + it.pack : '', it.uom || ''].filter(Boolean).join(' · '))}</div>${g.length > 1 ? `<span class="tag">${g.length} suppliers</span>` : ''}` : `<span class="mute">${esc(iname(it))}</span>`}</td><td class="nw">${esc(it.din || x.din || '—')}</td><td class="nw">${esc(it.upc || it.gtin || '—')}</td><td class="nw">${SUP(x.supplierId) ? `<a href="#" data-a="supview" data-id="${x.supplierId}" title="Open this vendor">${esc(SUP(x.supplierId).name)}</a>${SUP(x.supplierId).country && SUP(x.supplierId).country !== 'CA' ? `<div class="mute" style="font-size:.85em">${esc(spCountryName(SUP(x.supplierId).country))}${spForeign(x) ? ' · ' + spCurOf(x) : ''}</div>` : spForeign(x) ? `<div class="mute" style="font-size:.85em">${spCurOf(x)}</div>` : ''}` : '—'}</td><td>${esc(x.vsku || '—')}</td><td>${spTaxTxt(x, it)}</td><td>${first ? spBestCell(x.itemId, my0) : isBest ? '<span class="tag o">Best price</span>' : ''}</td>
        ${cs.map(k => { const v = spUnitIn(x, k), dif = spHasProv(x) && x.prov[k] != null && x.prov[k] !== '' && num(x.prov[k]) !== num(x.price); return `<td class="r${whP.has(k) ? ' sp-wh' : ''}${low(x, k) ? ' sp-low' : ''}"${low(x, k) ? ' title="Lowest of ' + g.length + ' suppliers"' : ''}>${dif ? `<b>${spMoney(v, spCurOf(x))}</b>` : spMoney(v, spCurOf(x))}</td>`; }).join('')}
        <td>${x.validTo ? esc(fmtDate(x.validTo)) : 'Open'}</td><td><div style="display:flex;gap:4px;justify-content:flex-end"><button class="btn sm" data-a="spedit" data-id="${x.id}">Edit</button>${first ? `<button class="btn sm" data-a="spq1" data-id="${x.itemId}" title="Quote this item to a customer or a CRM lead">Quote</button>` : ''}${document.getElementById('v-buy') ? (first && g.length > 1 ? `<button class="btn sm p" data-a="spsplit" data-id="${x.itemId}" title="Order this item from several suppliers at once">Order from several</button>` : `<button class="btn sm" data-a="sppo" data-id="${x.id}">Order</button>`) : ''}</div></td></tr>`; }).join('') || `<tr><td colspan="${cs.length + 9}" class="mute">No supplier prices match.</td></tr>`}</tbody></table></div>
      <p class="note">Bold prices differ from the supplier's usual price. When an item has more than one supplier, the lowest price in each province is green, the supplier with the best price for your province is shaded green, and the Best price column says who it is and where it ships from. Use <b>+ Price</b> to add an item's price from another supplier, <b>Quote</b> to quote an item to a customer or lead (with markup and discount), and <b>Order from several</b> to split one order across suppliers.</p>`;
    if (window.LCT) setTimeout(() => LCT.enhance('sp-prov-t', 'sp-prov', { lock: ['Item'] }), 0);
    if (!document.getElementById('sp-wh-css')) { const st = document.createElement('style'); st.id = 'sp-wh-css'; st.textContent = '#sp-prov-t th.r,#sp-prov-t td.r{text-align:right;white-space:nowrap}#sp-prov-t .sp-wh{background:color-mix(in srgb,var(--brand,#0f766e) 10%,transparent)}#sp-prov-t td.sp-low{color:#15803d;font-weight:700}#sp-prov-t td.sp-low::before{content:"▼ ";font-size:.7em}#sp-prov-t td.nw{white-space:nowrap;font-variant-numeric:tabular-nums}#sp-prov-t tr.sp-bestrow td{background:color-mix(in srgb,#16a34a 9%,var(--card,#fff))}#sp-prov-t tr.sp-bestrow td:first-child{box-shadow:inset 4px 0 0 #16a34a}#sp-prov-t .sp-best b{color:#15803d}#sp-prov-t tr.sp-grp td{border-top:2px solid var(--line,#d6dde3)}'; document.head.appendChild(st); }
  } else if (view === 'cmp') {
    const by = {}; for (const x of rows) (by[x.itemId] = by[x.itemId] || []).push(x);
    const items = Object.keys(by).sort((a, c) => iname(IT(a)).localeCompare(iname(IT(c))));
    b.innerHTML = top + (items.length ? items.map(id => {
      const i = IT(id) || {}, xs = by[id].sort((a, c) => (spLive(c) - spLive(a)) || spNet(a) - spNet(c)), best = xs.find(spLive);
      return `<div class="card" style="margin-bottom:10px"><h3 style="margin:0 0 6px">${esc(iname(i))} <span class="mute" style="font-weight:500">${esc(i.sku || '')} · our cost ${cur(i.cost)}</span></h3>
        ${tbl(['Supplier', 'Ships from', 'Their code', 'Price', 'Discount', 'Net price', 'Volume prices', 'Min order', 'Lead time', 'Valid until', 'Notes', ''], xs.map(x => spRow(x, x === best, false, pv)))}</div>`;
    }).join('') : '<p class="note">No supplier prices yet. Add a supplier quote to start.</p>');
  } else {
    b.innerHTML = top + tbl(['Item', 'Supplier', 'Ships from', 'Their code', 'Price', 'Discount', 'Net price', 'Volume prices', 'Min order', 'Lead time', 'Valid until', 'Notes', ''],
      rows.sort((a, c) => iname(IT(a.itemId)).localeCompare(iname(IT(c.itemId))) || spNet(a) - spNet(c)).map(x => spRow(x, false, true, pv)), 'No supplier prices yet. Add a supplier quote to start.');
  }
  bindFlt('sp-q');
  const SEL = window.SP_SEL = window.SP_SEL || new Set(), upd = () => { const bq = $('sp-bq'); if (bq) { bq.disabled = !SEL.size; bq.textContent = `Quote selected (${SEL.size})`; } };
  b.querySelectorAll('.sp-ck').forEach(c => c.onchange = () => { c.checked ? SEL.add(c.dataset.item) : SEL.delete(c.dataset.item); b.querySelectorAll(`.sp-ck[data-item="${c.dataset.item}"]`).forEach(o => o.checked = c.checked); upd(); });
  /* "Select all shown" sits in the Item heading, right above the tick boxes */
  b.querySelectorAll('table').forEach(t => { if (!t.querySelector('tbody .sp-ck') || !t.tHead) return; const th = t.tHead.rows[0].cells[0]; if (!th || th.querySelector('.sp-ckall')) return;
    th.insertAdjacentHTML('afterbegin', '<label class="sp-allh" title="Select all shown"><input type="checkbox" class="sp-ckall" aria-label="Select all shown" style="width:16px;height:16px;min-height:0;padding:0;margin:0 6px 0 0;vertical-align:-3px"></label>');
    const box = th.querySelector('.sp-ckall'), vis = () => [...t.querySelectorAll('tbody .sp-ck')].filter(c => c.closest('tr').offsetParent !== null && !c.closest('tr').hidden);
    const sync = () => { const v = vis(); box.checked = v.length > 0 && v.every(c => c.checked); box.indeterminate = !box.checked && v.some(c => c.checked); };
    th.querySelector('label').addEventListener('click', e => e.stopPropagation());
    box.onchange = () => { vis().forEach(c => { c.checked = box.checked; box.checked ? SEL.add(c.dataset.item) : SEL.delete(c.dataset.item); b.querySelectorAll(`.sp-ck[data-item="${c.dataset.item}"]`).forEach(o => o.checked = box.checked); }); upd(); };
    t.addEventListener('change', e => { if (e.target.classList.contains('sp-ck')) sync(); }); sync(); });
  for (const [id, k] of [['sp-sup', 'sup.sp-sup'], ['sp-org', 'sup.sp-org'], ['sp-view', 'sup.sp-view'], ['sp-pv', 'sup.sp-pv']]) if ($(id)) $(id).onchange = e => { lsSet(k, e.target.value); soon(); };
  $('sp-exp').onchange = e => { lsSet('sup.sp-exp', e.target.checked ? '1' : ''); soon(); };
}
function spRow(x, best, withItem, pv) {
  const s = SUP(x.supplierId) || {}, live = spLive(x), br = spBreaks(x.breaks), it = IT(x.itemId) || {}, u = spUnitIn(x, pv), byP = spHasProv(x);
  const pTip = byP ? LPLT.PROV.filter(([k]) => x.prov[k] != null && x.prov[k] !== '').map(([k]) => k + ' ' + cur(x.prov[k])).join(' · ') : '';
  return `<tr${live ? '' : ' style="opacity:.6"'}>${withItem ? `<td><input type="checkbox" class="sp-ck" data-item="${x.itemId}" aria-label="Select for a quote"${(window.SP_SEL||new Set()).has(x.itemId) ? ' checked' : ''} style="width:16px;height:16px;min-height:0;padding:0;margin:0 6px 0 0;vertical-align:-3px"><b>${esc(iname(it))}</b><div class="mute">${esc([it.sku, (it.din || x.din) ? 'DIN ' + (it.din || x.din) : '', it.upc ? 'UPC ' + it.upc : ''].filter(Boolean).join(' · '))}</div>${it.generic ? `<div class="mute">${esc(it.generic)}</div>` : ''}</td>` : ''}<td>${esc(s.name || '(removed supplier)')}${best ? ' <span class="tag o">Best price</span>' : ''}</td><td>${esc(spOrigin(x)) || '—'}${x.terms ? `<div class="mute">${esc(x.terms)}</div>` : ''}</td><td>${esc(x.vsku || '—')}</td>
    <td>${cur(u)}${x.cur && x.cur !== (S.cfg.cur || 'CAD') ? ' ' + esc(x.cur) : ''}${byP ? `<div><span class="tag" title="${esc(pTip)}">${pv && x.prov[pv] != null && x.prov[pv] !== '' ? esc(pv) + ' price' : 'Varies by province'}</span></div>` : ''}${x.tax ? `<div class="mute">${x.tax === 'Y' ? 'Taxable' : 'Not taxable'}</div>` : ''}</td><td>${num(x.disc) ? num(x.disc) + '%' : '—'}</td><td><b>${cur(r2(u * (1 - num(x.disc) / 100)))}</b></td><td>${br.length ? br.map(b => `${qty(b.qty)}+ @ ${cur(b.price)}`).join('<br>') : '—'}</td>
    <td>${num(x.moq) ? qty(x.moq) : '—'}</td><td>${num(x.lead) ? num(x.lead) + ' days' : '—'}</td><td>${x.validTo ? `<span class="${!live ? 'neg' : spSoon(x) ? 'tag w' : ''}">${esc(fmtDate(x.validTo))}${!live ? ' · expired' : ''}</span>` : 'Open'}${x.quoteRef ? `<div class="mute">${esc(x.quoteRef)}</div>` : ''}</td>
    <td style="max-width:220px">${esc(x.notes || '')}</td><td><div style="display:flex;gap:4px;justify-content:flex-end"><button class="btn sm" data-a="spedit" data-id="${x.id}">Edit</button><button class="btn sm" data-a="spcost" data-id="${x.id}" title="Make this the item's cost">Use as cost</button>${document.getElementById('v-buy') ? `<button class="btn sm" data-a="sppo" data-id="${x.id}">Order</button>` : ''}</div></td></tr>`;
}

const spFields = x => [
  [{ id: 'vsku', label: "Supplier's product code", value: x.vsku }, { id: 'price', label: 'Unit price', type: 'number', value: x.price }, { id: 'cur', label: 'Currency', type: 'select', options: SP_CURS, value: x.cur || (SUP(x.supplierId) || {}).cur || S.cfg.cur || 'CAD' }, { id: 'disc', label: 'Discount (%)', type: 'number', value: x.disc }],
  [{ id: 'breaks', label: 'Volume prices (e.g. 100 @ 9.50, 500 @ 9.00)', value: x.breaks }, { id: 'moq', label: 'Minimum order', type: 'number', value: x.moq }, { id: 'lead', label: 'Lead time (days)', type: 'number', value: x.lead }]];
const spWhere = x => [[{ id: 'city', label: 'Ships from (city / site)', value: x.city }, { id: 'country', label: 'Country', value: x.country, list: 'sp-country-list' }, { id: 'terms', label: 'Shipping terms', type: 'select', options: SP_TERMS, value: x.terms || '' }],
  [{ id: 'quoteRef', label: 'Their quote number', value: x.quoteRef }, { id: 'validFrom', label: 'Valid from', type: 'date', value: x.validFrom || today() }, { id: 'validTo', label: 'Valid until', type: 'date', value: x.validTo }]];
const spSupOpts = () => [['', 'Choose…'], ...list('suppliers').sort((a, c) => a.name.localeCompare(c.name)).map(s => [s.id, s.name])];
const spLastWhere = sid => { const p = spAll().filter(x => x.supplierId === sid).sort((a, c) => c.t - a.t)[0]; return p ? { city: p.city, country: p.country, terms: p.terms, lead: p.lead, cur: p.cur } : {}; };

ACT.spnew = (itemId, supplierId) => ACT.spedit(null, null, { itemId: typeof itemId === 'string' ? itemId : '', supplierId: supplierId || '' });
ACT.spedit = (id, el, pre) => {
  const x = (id && S.supprices[id]) || { ...(pre || {}), ...spLastWhere((pre || {}).supplierId) };
  formDlg({ title: id ? 'Supplier price' : 'New supplier price', wide: true,
    rows: [[{ id: 'supplierId', label: 'Supplier', type: 'select', options: spSupOpts(), value: x.supplierId || '' }, { id: 'itemId', label: 'Item', type: 'select', options: [['', 'Choose…'], ...itemOpts()], value: x.itemId || '' }, { id: 'tax', label: 'Taxable', type: 'select', options: [['', '—'], ['Y', 'Yes'], ['N', 'No']], value: x.tax || '' }], ...spFields(x), ...spWhere(x), { id: 'notes', label: 'Notes (freight, packaging, conditions, who you spoke to)', type: 'textarea', rows: 2, value: x.notes }],
    html: window.LPLT ? `<details${spHasProv(x) ? ' open' : ''} style="margin-top:8px"><summary><b>Prices by province</b> <span class="mute">(leave blank to use the unit price)</span></summary><div class="pv-grid">${LPLT.PROV.map(([k, n]) => `<label>${esc(n)}<input id="f-pv-${k}" type="number" step="any" value="${esc((x.prov || {})[k] ?? '')}"></label>`).join('')}</div></details>` : '',
    del: id ? () => { del('supprices', id); audit('Supplier price deleted', `${(SUP(x.supplierId) || {}).name} · ${iname(IT(x.itemId))}`); } : null,
    onSave: v => { if (!v.supplierId || !v.itemId) return toast('Choose the supplier and the item'), false; const prov = {}; for (const k of Object.keys(v)) if (k.startsWith('pv-')) { if (v[k] !== '') prov[k.slice(3)] = num(v[k]); delete v[k]; }
      if (!(num(v.price) > 0)) { const vs = Object.values(prov); if (vs.length) v.price = vs[0]; else return toast('Enter the unit price'), false; }
      const o = save('supprices', { ...x, ...v, prov, id: id || uid(), price: num(v.price), disc: num(v.disc), moq: num(v.moq), lead: num(v.lead), by: userName(), t: Date.now() });
      audit(id ? 'Supplier price changed' : 'Supplier price added', `${(SUP(o.supplierId) || {}).name} · ${iname(IT(o.itemId))} ${cur(spNet(o))}`); toast('Saved'); } });
};

/* a whole supplier quote at once: one supplier, many items */
ACT.spquote = (el, pre) => {
  const its = list('items').filter(i => !i.inactive).sort((a, c) => iname(a).localeCompare(iname(c)));
  let n = 6; const lineRow = k => `<tr><td><select id="f-sq-i${k}" aria-label="Item ${k + 1}"><option value="">—</option>${its.map(i => `<option value="${i.id}">${esc(iname(i))}${i.sku ? ' · ' + esc(i.sku) : ''}</option>`).join('')}</select></td><td><input id="f-sq-c${k}" aria-label="Their code ${k + 1}" style="max-width:110px"></td><td><input id="f-sq-p${k}" type="number" step="any" aria-label="Price ${k + 1}" style="max-width:100px"></td><td><input id="f-sq-d${k}" type="number" step="any" aria-label="Discount ${k + 1}" style="max-width:70px"></td><td><input id="f-sq-b${k}" placeholder="100 @ 9.50" aria-label="Volume prices ${k + 1}" style="max-width:150px"></td><td><input id="f-sq-m${k}" type="number" aria-label="Minimum ${k + 1}" style="max-width:80px"></td><td><input id="f-sq-n${k}" aria-label="Note ${k + 1}"></td></tr>`;
  const x = { validFrom: today(), validTo: addDays(today(), 90), ...(pre || {}) };
  formDlg({ title: 'Enter a supplier quote', wide: true,
    top: '<p class="note" style="margin-top:0">Type in a quote or price list from a supplier: one line per item. Lines left blank are skipped. A price for an item this supplier already has is replaced; the old one is kept as expired history.</p>',
    rows: [[{ id: 'supplierId', label: 'Supplier', type: 'select', options: spSupOpts(), value: x.supplierId || '' }, { id: 'quoteRef', label: 'Their quote number', value: x.quoteRef }, { id: 'cur', label: 'Currency', value: S.cfg.cur || 'CAD' }, { id: 'lead', label: 'Lead time (days)', type: 'number' }],
      [{ id: 'city', label: 'Ships from (city / site)' }, { id: 'country', label: 'Country' }, { id: 'terms', label: 'Shipping terms', type: 'select', options: SP_TERMS }, { id: 'validFrom', label: 'Valid from', type: 'date', value: x.validFrom }, { id: 'validTo', label: 'Valid until', type: 'date', value: x.validTo }],
      { id: 'notes', label: 'Notes for the whole quote (freight, payment terms, conditions)', type: 'textarea', rows: 2 }],
    html: `<div class="tw scroll"><table class="nosort"><thead><tr><th>Item</th><th>Their code</th><th>Unit price</th><th>Disc %</th><th>Volume prices</th><th>Min order</th><th>Note</th></tr></thead><tbody id="sq-rows">${[...Array(n)].map((_, k) => lineRow(k)).join('')}</tbody></table></div><button type="button" class="btn sm" id="sq-more" style="margin-top:6px">+ More lines</button>`,
    after: () => { $('sq-more').onclick = () => { const t = $('sq-rows'); for (let k = n; k < n + 5; k++) t.insertAdjacentHTML('beforeend', lineRow(k)); n += 5; };
      $('f-supplierId').addEventListener('change', e => { const w = spLastWhere(e.target.value); for (const k of ['city', 'country', 'terms', 'lead', 'cur']) if (w[k] && $('f-' + k) && !$('f-' + k).value) $('f-' + k).value = w[k]; }); },
    saveLabel: 'Save prices',
    onSave: v => { if (!v.supplierId) return toast('Choose the supplier'), false; let saved = 0;
      for (let k = 0; k < n; k++) { const g = s => ($('f-sq-' + s + k) || {}).value || '', it = g('i'), p = num(g('p')); if (!it || !(p > 0)) continue;
        for (const old of spAll().filter(o => o.supplierId === v.supplierId && o.itemId === it && spLive(o))) save('supprices', { ...old, validTo: addDays(v.validFrom || today(), -1) < (old.validFrom || '') ? old.validFrom : addDays(v.validFrom || today(), -1), replacedBy: v.quoteRef || 'newer price' });
        save('supprices', { id: uid(), supplierId: v.supplierId, itemId: it, vsku: g('c'), price: p, disc: num(g('d')), breaks: g('b'), moq: num(g('m')), notes: [g('n'), v.notes].filter(Boolean).join(' · '), cur: v.cur, lead: num(v.lead), city: v.city, country: v.country, terms: v.terms, quoteRef: v.quoteRef, validFrom: v.validFrom, validTo: v.validTo, by: userName(), t: Date.now() }); saved++; }
      if (!saved) return toast('Fill in at least one item and price'), false;
      audit('Supplier quote entered', `${(SUP(v.supplierId) || {}).name} · ${v.quoteRef || ''} · ${saved} prices`); toast(`${saved} supplier price${saved > 1 ? 's' : ''} saved`); } });
};

ACT.spcost = async id => { const x = S.supprices[id]; if (!x) return; const i = IT(x.itemId); if (!i) return; const n = spNet(x);
  if (!await ask(`Make ${cur(n)} the cost of ${iname(i)}?`, `Now ${cur(i.cost)}. This is the cost used for new purchase orders and margins; stock already received keeps its own cost.`, { yes: 'Update cost' })) return;
  save('items', { ...i, cost: n }); audit('Item cost updated from supplier price', `${iname(i)} ${cur(i.cost)} → ${cur(n)} (${(SUP(x.supplierId) || {}).name})`); toast('Cost updated'); };
ACT.sppo = id => { const x = S.supprices[id]; if (!x) return; const q = Math.max(num(x.moq), num((IT(x.itemId) || {}).roq), 1);
  const po = save('pos', { id: uid(), no: nextNo('pos', 'PO'), supplierId: x.supplierId, date: today(), expected: num(x.lead) ? addDays(today(), num(x.lead)) : '', whId: (list('whs')[0] || {}).id, notes: x.quoteRef ? 'As quoted: ' + x.quoteRef : '', lines: [{ itemId: x.itemId, qty: q, price: spPriceAt(x, q), recv: 0 }], status: 'draft' });
  audit('PO drafted from supplier price', po.no); toast(`Draft ${po.no} made: check it and confirm`); setTimeout(() => ACT.poopen(po.id), 0); };
ACT.spcsv = () => saveFile(`supplier-prices-${today()}.csv`, toCSV([['Supplier', 'SKU', 'Item', 'Their code', 'Unit price', 'Currency', 'Discount %', 'Net price', 'Volume prices', 'Min order', 'Lead time days', 'Ships from', 'Country', 'Shipping terms', 'Quote number', 'Valid from', 'Valid until', 'Notes'],
  ...spAll().map(x => { const i = IT(x.itemId) || {}; return [(SUP(x.supplierId) || {}).name || '', i.sku || '', iname(i), x.vsku || '', x.price, x.cur || '', x.disc || '', spNet(x), x.breaks || '', x.moq || '', x.lead || '', x.city || '', x.country || '', x.terms || '', x.quoteRef || '', x.validFrom || '', x.validTo || '', x.notes || '']; })]), 'Exported');
/* import a supplier's price file: columns are matched by name, items by SKU, their code or name */
ACT.spimport = () => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.csv,text/csv'; f.onchange = async () => { const file = f.files[0]; if (!file) return; const rows = parseCSV(await file.text()).filter(r => r.some(c => String(c).trim())); if (rows.length < 2) return toast('That file has no rows');
  const H = rows[0].map(h => String(h).toLowerCase().replace(/[^a-z%]/g, '')), col = (...ns) => H.findIndex(h => ns.some(n => h === n || h.includes(n)));
  const c = { sup: col('supplier', 'vendor'), sku: col('sku', 'ourcode', 'itemcode'), item: col('item', 'description', 'product'), vsku: col('theircode', 'vendorcode', 'suppliercode', 'mfrpart', 'partno'), price: col('unitprice', 'price', 'cost'), cur: col('currency'), disc: col('discount', 'disc'), breaks: col('volume', 'breaks', 'tier'), moq: col('minorder', 'moq', 'minimum'), lead: col('lead'), city: col('shipsfrom', 'city', 'origin', 'site'), country: col('country'), terms: col('terms', 'incoterm'), quote: col('quote', 'reference'), from: col('validfrom', 'from'), to: col('validuntil', 'validto', 'expires', 'until'), notes: col('note') };
  const lc = s => String(s || '').trim().toLowerCase(), its = list('items'), sups = list('suppliers'); let ok = 0, skip = [];
  const defSup = sups.length === 1 ? sups[0] : null;
  for (const r of rows.slice(1)) { const g = k => c[k] >= 0 ? String(r[c[k]] ?? '').trim() : '';
    const s = sups.find(x => lc(x.name) === lc(g('sup'))) || (!g('sup') && defSup); const i = its.find(x => (g('sku') && lc(x.sku) === lc(g('sku'))) || (g('item') && lc(iname(x)) === lc(g('item'))) || (g('item') && lc(x.name) === lc(g('item'))));
    const p = num(String(g('price')).replace(/[$,\s]/g, '')); if (!s || !i || !(p > 0)) { skip.push(g('item') || g('sku') || '?'); continue; }
    save('supprices', { id: uid(), supplierId: s.id, itemId: i.id, vsku: g('vsku'), price: p, cur: g('cur') || S.cfg.cur || 'CAD', disc: num(g('disc').replace('%', '')), breaks: g('breaks'), moq: num(g('moq')), lead: num(g('lead')), city: g('city'), country: g('country'), terms: g('terms').toUpperCase().slice(0, 3), quoteRef: g('quote'), validFrom: g('from') || today(), validTo: g('to'), notes: g('notes'), by: userName(), t: Date.now(), src: file.name }); ok++; }
  audit('Supplier prices imported', `${file.name}: ${ok} prices`); toast(`${ok} prices imported${skip.length ? ` · ${skip.length} skipped (supplier or item not found, or no price)` : ''}`); }; f.click(); };

/* sample supplier prices for the demo (invented suppliers come from the sample data) */
function spSample() { if (spAll().length) return; const sups = list('suppliers'), its = list('items').filter(i => !i.inactive).slice(0, 8); if (!sups.length || !its.length) return;
  const places = [['Mississauga', 'Canada', 'DAP', 5], ['Montréal', 'Canada', 'FCA', 7], ['Buffalo', 'United States', 'DDP', 10], ['Hyderabad', 'India', 'CIF', 35]];
  its.forEach((it, k) => { const base = num(it.cost) || 10; for (let j = 0; j < Math.min(sups.length, 2 + (k % 2)); j++) { const s = sups[(k + j) % sups.length], w = places[(k + j) % places.length], f = [1, 0.96, 1.04, 0.9][(k + j) % 4];
    save('supprices', { id: uid(), supplierId: s.id, itemId: it.id, vsku: (s.name || 'S').replace(/[^A-Z]/g, '').slice(0, 3) + '-' + (1000 + k * 7 + j), price: r2(base * f * 1.05), disc: [0, 5, 0, 3][(k + j) % 4], breaks: k % 3 === 0 ? `100 @ ${r2(base * f)}, 500 @ ${r2(base * f * 0.95)}` : '', moq: [0, 24, 50, 12][(k + j) % 4], lead: w[3], city: w[0], country: w[1], terms: w[2], quoteRef: 'SQ-' + (2400 + k * 3 + j), validFrom: addDays(today(), -40), validTo: addDays(today(), [80, 20, 120, 45][(k + j) % 4]), notes: ['Freight included over $1,500', 'Price held for 90 days', 'Cold chain shipping extra', 'Payment net 45'][(k + j) % 4], by: 'Sample', t: Date.now() - j * 1000 }); } }); }

window.addEventListener('DOMContentLoaded', () => { if (typeof window.loadSample === 'function') { const _ls = window.loadSample; window.loadSample = function (...a) { const r = _ls.apply(this, a); try { spSample(); } catch (e) { console.warn(e); } return r; }; } });
/* the demo company is loaded at start-up, before the hook above: add its sample supplier prices once */
(function spDemoOnce() { let n = 0; const t = setInterval(() => { if (++n > 60) return clearInterval(t); if (!window.supReady) return; clearInterval(t);
  try { if (localStorage.getItem('sup.demoSeeded') && !(S.cfg || {}).spSampled && !spAll().length && list('suppliers').length) { spSample(); saveCfg({ spSampled: 1 }); } } catch (e) { console.warn(e); } }, 500); })();

/* tick several supplier-price items and put them on one customer quote */
/* who can be quoted: customers, plus CRM leads and prospect accounts that are not confirmed customers yet */
function spQuoteTo() { const cs = list('customers').filter(c => c.name).sort((a, c) => a.name.localeCompare(c.name)).map(c => [c.id, c.name + (c.prospect ? ' · lead' : '') + (c.prov ? ' (' + c.prov + ')' : '')]);
  const ln = l => l.company || [l.first, l.last].filter(Boolean).join(' ');
  const leads = Object.values(S.crmLeads || {}).filter(l => l && l.status !== 'Converted' && l.status !== 'Unqualified' && !l.cust && ln(l)).sort((a, c) => ln(a).localeCompare(ln(c))).map(l => ['lead:' + l.id, 'Lead · ' + ln(l) + (l.status ? ' (' + l.status + ')' : '')]);
  const accts = Object.values(S.crmAccts || {}).filter(a => a && a.name && a.type !== 'Customer' && !a.cust).sort((a, c) => a.name.localeCompare(c.name)).map(a => ['acct:' + a.id, 'Prospect · ' + a.name]);
  return [...cs, ...leads, ...accts]; }
/* a lead or prospect gets a customer record marked as a prospect (not a confirmed customer) so the quote has somewhere to go */
function spQuoteCus(v) { if (!v || !/^(lead|acct):/.test(v)) return v; const [k, id] = v.split(':'), r = k === 'lead' ? (S.crmLeads || {})[id] : (S.crmAccts || {})[id]; if (!r) return '';
  const name = r.company || r.name || [r.first, r.last].filter(Boolean).join(' '), key = k + 'Id';
  const ex = list('customers').find(c => c[key] === id) || list('customers').find(c => c.name && c.name.toLowerCase() === name.toLowerCase()); if (ex) return ex.id;
  const c = save('customers', { id: uid(), name, contact: [r.first, r.last].filter(Boolean).join(' '), email: r.email || '', apEmail: r.email || '', phone: r.phone || '', addr: r.addr || '', prov: r.prov || '', terms: 30, type: 'other', src: 'CRM', prospect: true, [key]: id });
  audit('Prospect added for a quote', name + ' (from the CRM, not yet a confirmed customer)'); return c.id; }
ACT.spq1 = itemId => ACT.spbulkq([itemId]);
ACT.spbulkq = only => { const SEL = Array.isArray(only) ? new Set(only) : (window.SP_SEL || new Set()), ids = [...SEL].filter(id => IT(id)); if (!ids.length) return toast('Tick the items to quote first');
  const drafts = list('quotes').filter(q => ['draft', 'sent'].includes(q.status || 'draft') && !q.soId && !q.invId).sort((a, c) => (c.t || 0) - (a.t || 0)).slice(0, 30);
  const tb = cus => ids.map((id, k) => { const it = IT(id), pr = cus ? priceFor(id, cus) : num(it.price), cost = spBest(id) ? spNet(spBest(id)) : num(it.cost);
    return `<tr data-cost="${cost}"><td><b>${esc(iname(it))}</b><div class="mute">${esc([it.din ? 'DIN ' + it.din : '', it.pack ? 'pack ' + it.pack : ''].filter(Boolean).join(' · '))}</div></td><td class="r">${cur(cost)}</td><td><input type="number" step="0.1" class="bq-mk" data-k="${k}" value="${cost ? Math.round((pr - cost) / cost * 1000) / 10 : ''}" placeholder="—" style="width:70px" aria-label="Markup %"${cost ? '' : ' disabled title="No supplier cost for this item"'}></td><td><input type="number" step="0.01" class="bq-pr" data-k="${k}" value="${r2(pr)}" style="width:96px" aria-label="Price"></td><td><input type="number" step="0.1" min="0" max="100" class="bq-d" data-k="${k}" value="" placeholder="0" style="width:70px" aria-label="Discount %"></td><td class="r bq-net"></td><td class="r bq-m"></td><td><input type="number" min="0" class="bq-q" data-k="${k}" value="1" style="width:76px" aria-label="Quantity"></td></tr>`; }).join('');
  /* net price, margin and markup for each row */
  const bqCalc = () => { let tot = 0, tc = 0; document.querySelectorAll('#bq-rows tr').forEach(r => { const c = num(r.dataset.cost), p = num(r.querySelector('.bq-pr').value), d = Math.min(100, Math.max(0, num(r.querySelector('.bq-d').value))), n = r2(p * (1 - d / 100)), q = num(r.querySelector('.bq-q').value);
      r.querySelector('.bq-net').textContent = cur(n); r.querySelector('.bq-m').innerHTML = c && n ? `${Math.round((n - c) / n * 100)}%<div class="mute">markup ${Math.round((n - c) / c * 100)}%</div>` : '—'; tot += n * q; tc += c * q; });
    const on = document.querySelectorAll('#bq-rows tr[data-own]').length, oe = $('bq-ownn'); if (oe) oe.textContent = on ? `${on} line${on > 1 ? 's' : ''} changed by hand (kept when you change the top boxes)` : ''; const el = $('bq-sum'); if (el) el.innerHTML = `Quote total <b>${cur(tot)}</b>${tc && tot ? ` · cost ${cur(tc)} · margin <b>${Math.round((tot - tc) / tot * 100)}%</b> · markup <b>${Math.round((tot - tc) / tc * 100)}%</b>` : ''}`; };
  const bqApply = () => { const m = $('f-mk') ? $('f-mk').value : '', d = $('f-dc') ? $('f-dc').value : '';
    document.querySelectorAll('#bq-rows tr').forEach(r => { if (r.dataset.own && !bqApply.all) { return; } if (m !== '' && num(r.dataset.cost)) { r.querySelector('.bq-mk').value = num(m); r.querySelector('.bq-pr').value = r2(num(r.dataset.cost) * (1 + num(m) / 100)); } if (d !== '') r.querySelector('.bq-d').value = d; if (bqApply.all) delete r.dataset.own; }); bqApply.all = false; bqCalc(); };
  /* one line: markup sets its price, a typed price updates its markup */
  const bqLine = e => { const r = e.target.closest('tr'); if (!r) return; const c = num(r.dataset.cost);
    if (e.target.classList.contains('bq-mk') && c && e.target.value !== '') r.querySelector('.bq-pr').value = r2(c * (1 + num(e.target.value) / 100));
    if (e.target.classList.contains('bq-pr') && c) r.querySelector('.bq-mk').value = Math.round((num(e.target.value) - c) / c * 1000) / 10;
    if (e.target.classList.contains('bq-mk') || e.target.classList.contains('bq-pr') || e.target.classList.contains('bq-d')) r.dataset.own = 1;
    bqCalc(); };
  formDlg({ title: `Quote ${ids.length} item${ids.length > 1 ? 's' : ''} for a customer or lead`, wide: true,
    rows: [[{ id: 'q', label: 'Quote', type: 'select', options: [['new', 'New quote'], ...drafts.map(q => [q.id, `${q.no} · ${(CUS(q.customerId) || {}).name || ''}`])] }, { id: 'cus', label: 'Customer or lead (new quote)', type: 'select', options: [['', 'Choose…'], ...spQuoteTo()] }],
      [{ id: 'mk', label: 'Markup on cost % (fills every line)', type: 'number', value: '', ph: 'e.g. 25 · then change any line below' }, { id: 'dc', label: 'Discount % (fills every line)', type: 'number', value: '', ph: 'e.g. 5' }]],
    html: `<p class="note" style="margin-top:0">Prices come from the customer's price list for their province (or the item price); change any before adding. Cost is the best current supplier price.</p><div class="tw scroll lx-no"><table class="nosort"><thead><tr><th>Item</th><th class="r">Cost</th><th>Markup %</th><th>Price</th><th>Disc %</th><th class="r">Net</th><th class="r">Margin</th><th>Qty</th></tr></thead><tbody id="bq-rows">${tb('')}</tbody></table></div><div class="row" style="margin:8px 0 0;gap:8px;align-items:center;flex-wrap:wrap"><span id="bq-sum"></span><span class="sp"></span><span class="mute" id="bq-ownn"></span><button type="button" class="btn sm" id="bq-reset" title="Put the markup and discount from the top boxes back on every line, including lines you changed">Reset all lines</button></div>`,
    after: () => { const cusOf = () => { const c = $('f-q').value === 'new' ? $('f-cus').value : (S.quotes[$('f-q').value] || {}).customerId; return /^(lead|acct):/.test(c || '') ? '' : c; }; const re = () => { $('bq-rows').innerHTML = tb(cusOf()); bqApply(); }; $('f-cus').addEventListener('change', re); $('f-q').addEventListener('change', re); $('f-mk').addEventListener('input', bqApply); $('f-dc').addEventListener('input', bqApply); $('bq-rows').addEventListener('input', bqLine); $('bq-reset').onclick = () => { bqApply.all = true; bqApply(); }; bqCalc(); },
    saveLabel: 'Add to quote and open',
    onSave: v => { let q; if (v.q === 'new') { if (!v.cus) return toast('Choose the customer or lead'), false; const cid = spQuoteCus(v.cus); if (!cid) return toast('That lead was not found'), false; q = save('quotes', { id: uid(), no: nextNo('quotes', 'Q'), customerId: cid, ...(/^lead:/.test(v.cus) ? { leadId: v.cus.slice(5) } : {}), date: today(), expires: addDays(today(), 30), disc: 0, status: 'draft', lines: [], by: userName(), t: Date.now() }); } else q = S.quotes[v.q];
      const pr = [...document.querySelectorAll('#bq-rows .bq-pr')].map(e => num(e.value)), mm = [...document.querySelectorAll('#bq-rows .bq-mk')].map(e => e.value), dd = [...document.querySelectorAll('#bq-rows .bq-d')].map(e => Math.min(100, Math.max(0, num(e.value)))), qt = [...document.querySelectorAll('#bq-rows .bq-q')].map(e => num(e.value));
      const add = ids.map((itemId, k) => ({ itemId, qty: qt[k], price: r2(pr[k] * (1 - dd[k] / 100)), ...(dd[k] ? { listPrice: pr[k], disc: dd[k] } : {}), ...(mm[k] !== '' && mm[k] != null ? { markup: num(mm[k]) } : {}) })).filter(l => l.qty > 0); if (!add.length) return toast('Every quantity is 0'), false;
      q = save('quotes', { ...q, lines: [...(q.lines || []).filter(l => l.itemId), ...add] }); audit('Supplier-price items added to quote', q.no + ' · ' + add.length + ' lines');
      if (!Array.isArray(only)) SEL.clear(); toast(`${add.length} item${add.length > 1 ? 's' : ''} added to ${q.no}`); setTimeout(() => ACT.sqopen && ACT.sqopen(q.id), 0); } }); };

/* the same item from another supplier */
ACT.spaddsup = itemId => ACT.spedit(null, null, { itemId, supplierId: '' });

/* order one item from several suppliers at once (to build up stock): one draft PO per supplier */
ACT.spsplit = itemId => { const it = IT(itemId); if (!it) return; const whs = list('whs');
  const xs = spAll().filter(x => x.itemId === itemId && spLive(x) && SUP(x.supplierId));
  const pvOf = wid => spWhProv(wid) || (window.LPLT && LPLT.provCode((S.cfg || {}).prov)) || '';
  const tb = (wid, qs) => { const pv = pvOf(wid); return xs.map((x, k) => { const q = num(qs[k]), pr = spPriceIn(x, Math.max(q, 1), pv);
    return `<tr><td><b>${esc((SUP(x.supplierId) || {}).name)}</b><div class="mute">${esc([x.vsku, spOrigin(x)].filter(Boolean).join(' · '))}</div></td><td class="r">${cur(pr)}${pv ? ` <span class="mute">${pv}</span>` : ''}</td><td class="r">${num(x.moq) ? qty(x.moq) : '—'}</td><td class="r">${num(x.lead) ? num(x.lead) + ' days' : '—'}</td><td><input type="number" min="0" class="ss-q" data-k="${k}" value="${qs[k] ?? ''}" style="width:90px"></td><td class="r ss-t">${q ? cur(r2(pr * q)) : ''}</td></tr>`; }).join(''); };
  const st = itemStock(itemId);
  formDlg({ title: 'Order from several suppliers: ' + iname(it), wide: true,
    top: `<p class="note" style="margin-top:0">In stock ${qty(st.avail)} · on order ${qty(typeof onOrder === 'function' ? onOrder(itemId) : 0)}. Enter how many to buy from each supplier. Each supplier gets its own draft purchase order (added to an open draft for that supplier and warehouse if there is one). Prices are for the province of the warehouse you deliver to.</p>`,
    rows: [[{ id: 'whId', label: 'Deliver to', type: 'select', options: whs.map(w => [w.id, w.name + (w.prov ? ' (' + w.prov + ')' : '')]), value: (whs[0] || {}).id }, { id: 'tot', label: 'Total to buy (splits evenly; change any line)', type: 'number' }]],
    html: `<div class="tw scroll lx-no"><table class="nosort"><thead><tr><th>Supplier</th><th class="r">Unit price</th><th class="r">Min order</th><th class="r">Lead time</th><th>Qty</th><th class="r">Cost</th></tr></thead><tbody id="ss-rows"></tbody><tfoot><tr><td colspan="4"><b>Total</b></td><td id="ss-tq"></td><td class="r" id="ss-tc"></td></tr></tfoot></table></div>`,
    after: () => { let qs = xs.map(() => ''); const draw = () => { $('ss-rows').innerHTML = tb($('f-whId').value, qs); const pv = pvOf($('f-whId').value);
        $('ss-tq').textContent = qty(qs.reduce((a, v) => a + num(v), 0)); $('ss-tc').textContent = cur(r2(xs.reduce((a, x, k) => a + (num(qs[k]) ? spPriceIn(x, num(qs[k]), pv) * num(qs[k]) : 0), 0)));
        $('ss-rows').querySelectorAll('.ss-q').forEach(e => e.onchange = () => { qs[+e.dataset.k] = e.value; draw(); }); };
      $('f-whId').addEventListener('change', draw);
      $('f-tot').addEventListener('change', e => { const tot = Math.max(0, Math.round(num(e.target.value))), pv = pvOf($('f-whId').value), ord = xs.map((x, k) => [k, spPriceIn(x, tot, pv)]).sort((a, c) => a[1] - c[1]).map(o => o[0]);
        const each = Math.floor(tot / xs.length); qs = xs.map(() => each); let rest = tot - each * xs.length; for (const k of ord) { if (rest <= 0) break; qs[k]++; rest--; } qs = qs.map(q => q || ''); draw(); });
      draw(); },
    saveLabel: 'Make the purchase orders',
    onSave: v => { const pv = pvOf(v.whId), qs = [...document.querySelectorAll('#ss-rows .ss-q')].map(e => num(e.value)), made = [];
      xs.forEach((x, k) => { const q = qs[k]; if (!(q > 0)) return; const line = { itemId, qty: q, price: spPriceIn(x, q, pv), recv: 0 };
        let po = list('pos').find(p => p.status === 'draft' && p.supplierId === x.supplierId && p.whId === v.whId);
        po = po ? save('pos', { ...po, lines: [...(po.lines || []).filter(l => l.itemId), line] }) : save('pos', { id: uid(), no: nextNo('pos', 'PO'), supplierId: x.supplierId, date: today(), expected: num(x.lead) ? addDays(today(), num(x.lead)) : '', whId: v.whId, notes: x.quoteRef ? 'As quoted: ' + x.quoteRef : '', lines: [line], status: 'draft' });
        made.push(po.no); });
      if (!made.length) return toast('Enter a quantity for at least one supplier'), false;
      audit('Split order drafted', iname(it) + ' · ' + made.join(', ')); toast(`Draft purchase orders: ${made.join(', ')}. Check and confirm them in Purchase orders.`); } }); };

/* country names for the 'ships from' box */
(function () { if (document.getElementById('sp-country-list')) return; const d = document.createElement('datalist'); d.id = 'sp-country-list'; d.innerHTML = SP_COUNTRIES.filter(c => c[0] !== 'OT' && c[0] !== 'EU').map(c => `<option value="${c[1]}">`).join(''); (document.body || document.documentElement).appendChild(d); })();
/* picking a supplier's country fills in its usual currency */
document.addEventListener('change', e => { const t = e.target; if (!t || t.id !== 'f-country' || t.tagName !== 'SELECT') return; const c = (SP_COUNTRIES.find(k => k[0] === t.value) || [])[2], cs = document.getElementById('f-cur'); if (c && cs && [...cs.options].some(o => o.value === c)) cs.value = c; });
