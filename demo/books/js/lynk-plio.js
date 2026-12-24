/* Price lists in and out (Supply and Books):
   - import supplier and customer price lists from CSV, Excel or PDF (DIN, UPC, code, strength, pack, unit, taxable, generic name,
     and a price for each province or territory)
   - export them as PDF or CSV
   - customer price lists can hold a different price per province; a customer pays the price for their own province
   - find any DIN, UPC or code across every supplier and customer price list */
(function () {
  if (!window.LPLT || typeof renderSupPrices !== 'function') return;
  const L = LPLT, PV = L.PROV.map(p => p[0]), PN = Object.fromEntries(L.PROV);
  const myProv = () => L.provCode((S.cfg || {}).prov) || '';
  const lc = s => String(s || '').trim().toLowerCase();
  const st = document.createElement('style'); st.textContent = `.pv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px 10px;margin-top:8px}.pv-grid label{font-size:12px;color:var(--mute,#667);display:flex;flex-direction:column;gap:2px}.pv-grid input,.pv-grid select{min-height:34px}.pl-find td,.pl-find th{white-space:nowrap}`; document.head.appendChild(st);

  /* ---------- customer prices by province ---------- */
  const plDefault = () => list('pricelists').find(p => p.dflt);
  const plOf = c => (c && S.pricelists[c.plId]) || plDefault();
  const cusProv = c => L.provCode(c && c.prov) || myProv();
  window.plPriceIn = (pl, itemId, pv) => { if (!pl) return null; const pp = pl.pprov && pl.pprov[itemId]; if (pp && pv && pp[pv] != null && pp[pv] !== '') return num(pp[pv]); if (pl.prices && pl.prices[itemId] != null) return num(pl.prices[itemId]); return null; };
  window.priceFor = function (itemId, cusId) { const i = IT(itemId), c = CUS(cusId), pl = plOf(c); if (pl) { const p = plPriceIn(pl, itemId, cusProv(c)); if (p != null) return p; if (num(pl.pct)) return r2(num(i && i.price) * (1 - num(pl.pct) / 100)); } return num(i && i.price); };

  /* ---------- matching file lines to items ---------- */
  function findItem(r, supplierId) { const d = L.digits, ru = d(r.upc), its = list('items').filter(x => !ru || !(d(x.upc) || d(x.gtin)) || d(x.upc) === ru || d(x.gtin) === ru || d(x.gtin).endsWith(ru)); /* never match an item that has a different barcode */
    if (r.upc) { const u = d(r.upc); const i = its.find(x => u && (d(x.upc) === u || d(x.gtin) === u || d(x.gtin).endsWith(u))); if (i) return i; }
    if (r.code && supplierId) { const p = list('supprices').find(x => x.supplierId === supplierId && lc(x.vsku) === lc(r.code) && IT(x.itemId)); if (p) return IT(p.itemId); }
    if (r.code) { const i = its.find(x => x.sku && lc(x.sku) === lc(r.code)); if (i) return i; }
    if (r.din) { const m = its.filter(x => L.din(x.din) === L.din(r.din)); if (m.length === 1 && !r.pack) return m[0]; const mp = m.find(x => String(x.pack || '') === String(r.pack || '')); if (mp) return mp; }
    const nm = lc(r.brand || r.desc); return nm ? its.find(x => lc(x.name) === nm || lc(iname(x)) === nm) : null; }
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const has = (a, b) => lc(a).replace(/\s/g, '').includes(lc(b).replace(/\s/g, ''));
  function newItem(r, supplierId) { const name = clean(r.brand || r.desc || r.generic || r.code), st = clean(r.strength);
    return save('items', { id: uid(), name, strength: st && !has(name, st) ? st : '', generic: clean(r.generic), uom: clean(r.unit), pack: clean(r.pack), din: r.din ? L.din(r.din) : '', upc: L.digits(r.upc), sku: '', mfr: clean(r.mfr) || ((SUP(supplierId) || {}).name || ''), cat: r.cat ? clean(r.cat) : 'rx', tax: r.tax === 'Y' ? 'std' : r.tax === 'N' ? 'zero' : 'zero', cost: num(r.base), price: num(r.base), storage: 'room', lotCtl: true, expCtl: true, supplierId: supplierId || '', src: 'price list', t: Date.now() }); }
  /* fill details the item does not have yet (never overwrites what you typed) */
  function enrich(it, r) { const up = {}; const set = (k, v) => { if (v && !it[k]) up[k] = v; };
    set('din', r.din ? L.din(r.din) : ''); set('upc', L.digits(r.upc)); set('generic', clean(r.generic)); set('uom', clean(r.unit)); set('pack', clean(r.pack)); if (r.tax && !it.tax) up.tax = r.tax === 'Y' ? 'std' : 'zero';
    if (Object.keys(up).length) save('items', { ...it, ...up }); }

  /* ---------- import (kind: 'sup' supplier, 'cus' customer) ---------- */
  ACT.plimport = (kind, el, plId) => { plId = plId || (el && el.dataset && el.dataset.pl) || ''; kind = kind === 'cus' ? 'cus' : 'sup'; const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.pdf,.csv,.txt,.tsv,.xlsx,.xls,.xlsm,.ods';
    inp.onchange = async () => { const file = inp.files[0]; if (!file) return; toast('Reading ' + file.name + '…'); let T;
      try { T = await L.readFile(file); } catch (e) { return toast(e.message || String(e)); }
      if (!T.data.length) return toast('No price lines were found in that file'); plMapDlg(kind, file.name, T, plId); }; inp.click(); };
  function plMapDlg(kind, fname, T, plId) {
    const g = L.guess(T.head), colOpts = [['-1', '(not in this file)'], ...T.head.map((h, i) => [String(i), h])], my = myProv();
    const sups = list('suppliers').sort((a, b) => a.name.localeCompare(b.name)), byName = sups.find(s => lc(fname).includes(lc(s.name).split(/\s+/)[0]));
    const pls = list('pricelists').sort((a, b) => String(a.name).localeCompare(b.name));
    const nProv = Object.keys(g.prov).length, head = kind === 'sup'
      ? [[{ id: 'sup', label: 'Supplier', type: 'select', options: [['', 'Choose…'], ...sups.map(s => [s.id, s.name]), ['new', '+ New supplier…']], value: byName ? byName.id : '' }, { id: 'newsup', label: 'New supplier name (if new)', value: byName ? '' : clean(fname.replace(/\.[a-z]+$/i, '').split(/[_\-]/)[0]) }, { id: 'quoteRef', label: 'Price list name / reference', value: clean(T.title || fname.replace(/\.[a-z]+$/i, '')) }],
         [{ id: 'cur', label: 'Currency', type: 'select', options: window.SP_CURS || ['CAD', 'USD', 'EUR'], value: (byName && byName.cur) || S.cfg.cur || 'CAD' }, { id: 'country', label: 'Supplier country (if new)', type: 'select', options: (window.SP_COUNTRIES || [['CA', 'Canada']]).map(c => [c[0], c[1]]), value: (byName && byName.country) || 'CA' }, { id: 'validFrom', label: 'Valid from', type: 'date', value: today() }, { id: 'validTo', label: 'Valid until', type: 'date' }, { id: 'missing', label: 'Lines not in your inventory', type: 'select', options: [['create', 'Add them as new inventory items'], ['skip', 'Skip them']], value: 'create' }]]
      : [[{ id: 'pl', label: 'Customer price list', type: 'select', options: [['new', '+ New price list'], ...pls.map(p => [p.id, p.name])], value: plId || 'new' }, { id: 'plname', label: 'Name (if new)', value: clean(fname.replace(/\.[a-z]+$/i, '')) }, { id: 'missing', label: 'Lines not in your inventory', type: 'select', options: [['create', 'Add them as new inventory items'], ['skip', 'Skip them']], value: 'create' }],
         { id: 'dflt', label: 'Use this price list for every customer that has no price list of its own', type: 'check', value: !plDefault() }];
    const fieldRows = []; const F = L.FIELDS; for (let i = 0; i < F.length; i += 4) fieldRows.push(F.slice(i, i + 4).map(([k, lab]) => ({ id: 'c_' + k, label: lab, type: 'select', options: colOpts, value: String(g.map[k]) })));
    formDlg({ title: kind === 'sup' ? 'Import a supplier price list' : 'Import a customer price list', wide: true,
      top: `<p class="note" style="margin-top:0"><b>${esc(fname)}</b>: ${T.data.length.toLocaleString()} lines found${nProv ? `, with prices for ${nProv} provinces and territories` : ''}. The columns were matched by their headings: check them, then import.${kind === 'sup' && my ? ` Your company is in ${esc(PN[my])} (Setup), so purchase orders use the ${esc(my)} price.` : ''}</p>`,
      rows: [...head, ...fieldRows],
      html: `<details${nProv ? ' open' : ''} style="margin-top:6px"><summary><b>Price columns by province</b> <span class="mute">${nProv ? nProv + ' found' : 'none found: the single price column is used'}</span></summary><div class="pv-grid">${L.PROV.map(([k, n]) => `<label>${esc(n)}<select id="f-pc-${k}">${opts(colOpts, String(g.prov[k] ?? -1))}</select></label>`).join('')}</div></details>
        <h4 style="margin:12px 0 4px">First lines as read</h4><div class="tw scroll" style="max-height:220px"><table class="nosort lx-no"><thead><tr>${T.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${T.data.slice(0, 6).map(r => `<tr>${T.head.map((_, i) => `<td>${esc(String(r[i] ?? '').slice(0, 40))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
      saveLabel: `Import ${T.data.length.toLocaleString()} lines`,
      onSave: v => { const col = k => +v['c_' + k], pc = {}; for (const k of PV) { const c = +v['pc-' + k]; if (c >= 0) pc[k] = c; }
        if (col('price') < 0 && !Object.keys(pc).length) return toast('Choose the price column, or the province price columns'), false;
        if (col('code') < 0 && col('brand') < 0 && col('desc') < 0 && col('din') < 0 && col('upc') < 0) return toast('Choose at least the code, name, DIN or UPC column'), false;
        let sid = ''; if (kind === 'sup') { sid = v.sup; if (sid === 'new') { if (!v.newsup) return toast("Type the new supplier's name"), false; sid = save('suppliers', { id: uid(), name: v.newsup, type: 'mfr', qual: 'pending', country: v.country || 'CA', cur: v.cur || S.cfg.cur || 'CAD', t: Date.now() }).id; } if (!sid) return toast('Choose the supplier'), false; }
        const lines = T.data.map(r => { const o = {}; for (const [k] of L.FIELDS) o[k] = col(k) >= 0 ? clean(r[col(k)]) : ''; o.tax = o.tax ? (L.yes(o.tax) ? 'Y' : /^(n|no|false|0|exempt|zero)$/i.test(o.tax) ? 'N' : '') : '';
          o.prov = {}; for (const [k, c] of Object.entries(pc)) { const m = L.money(r[c]); if (m != null) o.prov[k] = m; } const flat = L.money(o.price);
          const vals = Object.values(o.prov), mode = vals.length ? vals.slice().sort((a, b) => vals.filter(x => x === b).length - vals.filter(x => x === a).length)[0] : null;
          o.base = flat != null ? flat : my && o.prov[my] != null ? o.prov[my] : mode; if (vals.length && vals.every(x => x === o.base)) o.prov = {}; return o; }).filter(o => o.base != null && (o.code || o.brand || o.desc || o.din || o.upc));
        if (!lines.length) return toast('No line had a price'), false;
        let made = 0, matched = 0, skipped = 0;
        if (kind === 'sup') { const now = Date.now();
          for (const r of lines) { let it = findItem(r, sid); if (it) { matched++; enrich(it, r); } else if (v.missing === 'create') { it = newItem(r, sid); made++; } else { skipped++; continue; }
            for (const old of list('supprices').filter(o => o.supplierId === sid && o.itemId === it.id && spLive(o))) save('supprices', { ...old, validTo: addDays(v.validFrom || today(), -1) < (old.validFrom || '') ? old.validFrom : addDays(v.validFrom || today(), -1), replacedBy: v.quoteRef || fname });
            save('supprices', { id: uid(), supplierId: sid, itemId: it.id, vsku: r.code, price: r.base, prov: r.prov, tax: r.tax, din: r.din ? L.din(r.din) : '', cur: v.cur, quoteRef: v.quoteRef, validFrom: v.validFrom || today(), validTo: v.validTo || '', notes: [r.pack && 'Pack ' + r.pack + (r.unit ? ' ' + r.unit : ''), r.strength && 'Strength ' + r.strength].filter(Boolean).join(' · '), src: fname, by: userName(), t: now }); }
          audit('Supplier price list imported', `${fname}: ${lines.length} lines from ${(SUP(sid) || {}).name} (${matched} matched, ${made} new items, ${skipped} skipped)`);
        } else { let pl = v.pl === 'new' ? { id: uid(), name: v.plname || fname, pct: 0, prices: {}, pprov: {} } : { prices: {}, pprov: {}, ...S.pricelists[v.pl] };
          pl = { ...pl, prices: { ...(pl.prices || {}) }, pprov: { ...(pl.pprov || {}) } };
          for (const r of lines) { let it = findItem(r); if (it) { matched++; enrich(it, r); } else if (v.missing === 'create') { it = newItem(r); made++; } else { skipped++; continue; }
            pl.prices[it.id] = r.base; if (Object.keys(r.prov).length) pl.pprov[it.id] = r.prov; else delete pl.pprov[it.id]; }
          if (v.dflt) for (const o of list('pricelists').filter(p => p.dflt && p.id !== pl.id)) save('pricelists', { ...o, dflt: false });
          save('pricelists', { ...pl, dflt: !!v.dflt || (v.pl !== 'new' && !!pl.dflt), src: fname, t: Date.now() }); audit('Customer price list imported', `${pl.name}: ${lines.length} lines (${matched} matched, ${made} new items, ${skipped} skipped)`); }
        toast(`${lines.length - skipped} prices imported · ${matched} matched to your items${made ? ` · ${made} new items added` : ''}${skipped ? ` · ${skipped} skipped` : ''}`); soon(); } }); }

  /* ---------- PDF export ---------- */
  const pdfOk = () => { if (!window.jspdf) { toast('The PDF library did not load. Check your connection and reload.'); return false; } return true; };
  function pdfTableDoc({ title, sub, head, rows, widths, name, right }) { const keep = head.map((_, j) => rows.some(r => String(r[j] ?? '').trim())); head = head.filter((_, j) => keep[j]); widths = widths.filter((_, j) => keep[j]); right = right.filter((_, j) => keep[j]); rows = rows.map(r => r.filter((_, j) => keep[j])); const doc = new jspdf.jsPDF({ unit: 'pt', format: 'letter', orientation: 'landscape' }); const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), m = 28, tw = W - 2 * m;
    const tot = widths.reduce((a, b) => a + b, 0), ws = widths.map(w => w / tot * tw), fs = head.length > 16 ? 6 : head.length > 11 ? 6.8 : 7.6, lh = fs * 1.25; let y = m, page = 1;
    const top = () => { doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(String(S.cfg.name || ''), m, y + 10); doc.setFontSize(11); doc.text(title, W - m, y + 10, { align: 'right' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90); doc.text(sub, W - m, y + 22, { align: 'right' }); doc.setTextColor(0); y += 34; hdr(); };
    const hdr = () => { doc.setFillColor(15, 75, 80); doc.rect(m, y, tw, lh * 2 + 2, 'F'); doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(fs); let x = m; head.forEach((h, j) => { const t = doc.splitTextToSize(String(h), ws[j] - 4).slice(0, 2); doc.text(t, right[j] ? x + ws[j] - 2 : x + 2, y + lh, { align: right[j] ? 'right' : 'left' }); x += ws[j]; }); doc.setTextColor(0); doc.setFont('helvetica', 'normal'); y += lh * 2 + 4; };
    const foot = () => { doc.setFontSize(7); doc.setTextColor(120); doc.text(`Page ${page}`, W - m, H - 14, { align: 'right' }); doc.text(`Printed ${fmtDate(today())}`, m, H - 14); doc.setTextColor(0); };
    top(); rows.forEach((r, i) => { const cells = r.map((v, j) => doc.splitTextToSize(String(v ?? ''), ws[j] - 4)); const h = Math.max(1, ...cells.map(c => c.length)) * lh + 2;
      if (y + h > H - 26) { foot(); doc.addPage(); page++; y = m; top(); } if (i % 2) { doc.setFillColor(244, 247, 248); doc.rect(m, y - 1, tw, h, 'F'); } doc.setFontSize(fs); let x = m; cells.forEach((c, j) => { doc.text(c, right[j] ? x + ws[j] - 2 : x + 2, y + fs, { align: right[j] ? 'right' : 'left' }); x += ws[j]; }); y += h; });
    foot(); saveFile(name, doc.output('blob'), 'PDF saved'); }
  const money2 = v => v == null || v === '' ? '' : num(v).toFixed(2);
  const provCols = (items, get) => PV.filter(k => items.some(x => { const p = get(x); return p && p[k] != null && p[k] !== ''; }));
  /* group provinces that have the same price for every line, like a printed list: "NT/NU/YT" */
  function groupProv(keys, get, items) { const g = []; for (const k of keys) { const T3 = ['NT', 'NU', 'YT'], same = !T3.includes(k) ? null : g.find(gr => T3.includes(gr[0]) && items.every(x => { const p = get(x) || {}; return (p[gr[0]] ?? '') === (p[k] ?? ''); })); if (same) same.push(k); else g.push([k]); } return g; }
  ACT.spexpdf = () => { if (!pdfOk()) return; const sups = [...new Set(spAll().map(x => x.supplierId))].map(id => SUP(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    formDlg({ title: 'Export supplier prices as PDF', rows: [[{ id: 'sup', label: 'Supplier', type: 'select', options: [['', 'All suppliers'], ...sups.map(s => [s.id, s.name])], value: lsGet('sup.sp-sup') || '' }, { id: 'pv', label: 'Prices', type: 'select', options: [['all', 'Every province (one column each)'], ['', 'Base price only'], ...L.PROV.map(([k, n]) => [k, n + ' only'])], value: 'all' }], { id: 'exp', label: 'Include expired prices', type: 'check' }], saveLabel: 'Make PDF',
      onSave: v => { const xs = spAll().filter(x => (!v.sup || x.supplierId === v.sup) && (v.exp || spLive(x))).sort((a, b) => String((SUP(a.supplierId) || {}).name).localeCompare((SUP(b.supplierId) || {}).name) || iname(IT(a.itemId)).localeCompare(iname(IT(b.itemId))));
        if (!xs.length) return toast('No prices to export'), false; const all = v.pv === 'all', groups = all ? groupProv(provCols(xs, x => x.prov), x => x.prov, xs) : [];
        const mixed = window.spCurOf && xs.some(x => spCurOf(x) !== (S.cfg.cur || 'CAD'));
        const bestTxt = x => { const b = window.spBestIn ? spBestIn(x.itemId, myProv()) : null; return b ? money2(b.p) + ' ' + ((SUP(b.x.supplierId) || {}).name || '') : ''; };
        const head = [...(v.sup ? [] : ['Supplier']), 'Their code', 'Item', 'DIN', 'UPC', 'Strength', 'Pack', 'Unit', 'Tax', 'Best price', ...(all ? (groups.length ? groups.map(gr => gr.join('/')) : ['Price']) : [v.pv ? v.pv + ' price' : 'Price']), 'Disc %', 'Valid until', ...(mixed ? ['Currency'] : [])];
        const rows = xs.map(x => { const i = IT(x.itemId) || {}; return [...(v.sup ? [] : [(SUP(x.supplierId) || {}).name || '']), x.vsku || '', iname(i) + (i.generic ? ' (' + i.generic + ')' : ''), i.din || x.din || '', i.upc || i.gtin || '', i.strength || '', i.pack || '', i.form || i.uom || '', x.tax || (i.tax === 'std' ? 'Y' : i.tax ? 'N' : ''), bestTxt(x), ...(all ? (groups.length ? groups.map(gr => money2(spUnitIn(x, gr[0]))) : [money2(x.price)]) : [money2(spUnitIn(x, v.pv))]), num(x.disc) ? num(x.disc) + '%' : '', x.validTo ? fmtDate(x.validTo) : '', ...(mixed ? [spCurOf(x)] : [])]; });
        const nP = head.length - rows[0].length + rows[0].length; const pStart = (v.sup ? 0 : 1) + 9, pEnd = head.length - 2 - (mixed ? 1 : 0);
        pdfTableDoc({ title: v.sup ? (SUP(v.sup) || {}).name + ' price list' : 'Supplier prices', sub: `${xs.length} lines · prices in each supplier's currency${xs.some(x => window.spCurOf && spCurOf(x) !== (S.cfg.cur || 'CAD')) ? '' : ' (' + (S.cfg.cur || 'CAD') + ')'} · best price in ${S.cfg.cur || 'CAD'} · ${fmtDate(today())}`, head, rows, widths: head.map((h, j) => j >= pStart && j < pEnd ? 4.2 : [ 'Item'].includes(h) ? 15 : h === 'Supplier' ? 9 : h === 'Best price' ? 10 : h === 'Their code' ? 7 : h === 'UPC' ? 8 : h === 'DIN' ? 6 : h === 'Valid until' ? 6 : 4.5), right: head.map((h, j) => j >= pStart && j < pEnd), name: `supplier-prices-${today()}.pdf` });
        audit('Supplier prices exported (PDF)', `${xs.length} lines`); } }); };
  /* CSV with a column per province */
  ACT.spcsv = () => { const xs = spAll(), ks = provCols(xs, x => x.prov); saveFile(`supplier-prices-${today()}.csv`, toCSV([['Supplier', 'SKU', 'Item', 'Generic name', 'DIN', 'UPC', 'Strength', 'Pack size', 'Unit', 'Taxable', 'Their code', 'Unit price', ...ks, 'Currency', 'Discount %', 'Net price', 'Volume prices', 'Min order', 'Lead time days', 'Ships from', 'Country', 'Shipping terms', 'Quote number', 'Valid from', 'Valid until', 'Notes'],
    ...xs.map(x => { const i = IT(x.itemId) || {}; return [(SUP(x.supplierId) || {}).name || '', i.sku || '', iname(i), i.generic || '', i.din || x.din || '', i.upc || '', i.strength || '', i.pack || '', i.form || '', x.tax || '', x.vsku || '', x.price, ...ks.map(k => (x.prov || {})[k] ?? ''), x.cur || '', x.disc || '', spNet(x), x.breaks || '', x.moq || '', x.lead || '', x.city || '', x.country || '', x.terms || '', x.quoteRef || '', x.validFrom || '', x.validTo || '', x.notes || '']; })]), 'Exported'); };
  function plRows(pl) { const ids = [...new Set([...Object.keys(pl.prices || {}), ...Object.keys(pl.pprov || {})])].filter(id => IT(id)); return ids.map(id => IT(id)).sort((a, b) => iname(a).localeCompare(iname(b))); }
  ACT.plexpdf = id => { if (!pdfOk()) return; const pl = S.pricelists[id]; if (!pl) return; if (!plRows(pl).length) return toast('This price list has no item prices yet');
    formDlg({ title: 'Export ' + pl.name + ' as PDF', rows: [{ id: 'best', label: 'Add a Best price column (our best supplier price and supplier). For internal use: leave it off for a PDF you send to customers.', type: 'check' }], saveLabel: 'Make PDF', onSave: v => { plPdf(id, !!v.best); } }); };
  function plPdf(id, withBest) { const pl = S.pricelists[id], its = plRows(pl);
    const flat = its.some(i => (pl.prices || {})[i.id] != null && (pl.prices || {})[i.id] !== ''), get = flat ? (i => Object.fromEntries(PV.map(k => [k, plPriceIn(pl, i.id, k)]))) : (i => (pl.pprov || {})[i.id]), ks = flat ? (its.some(i => Object.keys((pl.pprov || {})[i.id] || {}).length) ? PV : []) : provCols(its, get), groups = groupProv(ks, get, its);
    const head = ['Item', 'DIN', 'UPC', 'Strength', 'Pack', 'Unit', 'Tax', ...(withBest ? ['Best price'] : []), ...(groups.length ? groups.map(g => g.join('/')) : ['Price'])], pStart = withBest ? 8 : 7;
    const bestTxt = i => { const b = window.spBestIn ? spBestIn(i.id, myProv()) : null; return b ? money2(b.p) + ' ' + ((SUP(b.x.supplierId) || {}).name || '') : ''; };
    const rows = its.map(i => [iname(i) + (i.generic ? ' (' + i.generic + ')' : ''), i.din || '', i.upc || i.gtin || '', i.strength || '', i.pack || '', i.form || i.uom || '', i.tax === 'std' ? 'Y' : 'N', ...(withBest ? [bestTxt(i)] : []), ...(groups.length ? groups.map(g => money2(plPriceIn(pl, i.id, g[0]))) : [money2(plPriceIn(pl, i.id, ''))])]);
    pdfTableDoc({ title: pl.name, sub: `Customer price list · ${its.length} items · ${S.cfg.cur || 'CAD'} · prices before tax`, head, rows, widths: head.map((h, j) => j >= pStart ? 4.2 : h === 'Best price' ? 10 : j === 0 ? 18 : h === 'UPC' ? 8 : h === 'DIN' ? 6 : 4.6), right: head.map((_, j) => j >= pStart), name: `${String(pl.name).replace(/[^\w-]+/g, '-')}-${today()}.pdf` }); audit('Customer price list exported (PDF)', pl.name); }
  ACT.plexcsv = id => { const pl = S.pricelists[id]; if (!pl) return; const its = plRows(pl), ks = provCols(its, i => (pl.pprov || {})[i.id]);
    saveFile(`${String(pl.name).replace(/[^\w-]+/g, '-')}-${today()}.csv`, toCSV([['SKU', 'Item', 'Generic name', 'DIN', 'UPC', 'Strength', 'Pack size', 'Unit', 'Taxable', 'Price', ...ks], ...its.map(i => [i.sku || '', iname(i), i.generic || '', i.din || '', i.upc || '', i.strength || '', i.pack || '', i.form || '', i.tax === 'std' ? 'Y' : 'N', (pl.prices || {})[i.id] ?? '', ...ks.map(k => ((pl.pprov || {})[i.id] || {})[k] ?? '')])]), 'Exported'); };

  /* ---------- customer price lists screen ---------- */
  let FIND = '';
  window.renderPriceLists = function (b) { const pls = list('pricelists').sort((a, c) => (c.dflt ? 1 : 0) - (a.dflt ? 1 : 0) || String(a.name).localeCompare(c.name));
    b.innerHTML = `<p class="note" style="margin-top:0">Contract and customer-group pricing. A customer on a price list pays its price for <b>their province</b> (from the customer's address); everyone else pays the default price list, or the item's list price. Use a percentage to discount the whole catalogue.</p>
      <div class="row" style="margin-bottom:10px;gap:8px;flex-wrap:wrap"><input type="search" id="pl-find" placeholder="Find a DIN, UPC, code or item in every price list" value="${esc(FIND)}" style="flex:1 1 280px" aria-label="Find a DIN or item in all price lists"><span class="sp"></span><button class="btn" data-a="plimport" data-id="cus">Import (CSV, Excel, PDF)</button>${document.querySelector('.head [data-a="plnew"]:not([hidden])') && !b.closest('#v-pricelists') ? '' : '<button class="btn p" data-a="plnew">+ Price list</button>'}</div>
      <div id="pl-found"></div>` +
      tbl(['Price list', 'Discount', 'Item prices', 'By province', 'Customers', ''], pls.map(p => { const n = plRows(p).length, np = Object.keys(p.pprov || {}).length, cs = list('customers').filter(c => c.plId === p.id);
        return `<tr><td><b>${esc(p.name)}</b>${p.dflt ? ' <span class="tag o">Default for everyone else</span>' : ''}${p.src ? `<div class="mute">From ${esc(p.src)}</div>` : ''}</td><td>${num(p.pct) ? num(p.pct) + '% off list' : '—'}</td><td>${n}</td><td>${np ? np + ' items' : '—'}</td><td>${cs.map(c => esc(c.name)).join(', ') || (p.dflt ? '<span class="mute">Customers without a list</span>' : '<span class="mute">None</span>')}</td>
          <td><div style="display:flex;gap:4px;justify-content:flex-end;flex-wrap:wrap"><button class="btn sm" data-a="pledit" data-id="${p.id}">Edit</button><button class="btn sm" data-a="plimport" data-id="cus" data-pl="${p.id}">Import</button><button class="btn sm" data-a="plexpdf" data-id="${p.id}">PDF</button><button class="btn sm" data-a="plexcsv" data-id="${p.id}">CSV</button></div></td></tr>`; }), 'No price lists yet');
    b.insertAdjacentHTML('beforeend', '<div id="pl-items"></div>'); drawItems(pls);
    let tm; const fi = $('pl-find'); const run = () => { $('pl-found').innerHTML = findHTML(FIND); }; fi.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { FIND = fi.value; run(); }, 200); }; run(); };
  /* the items in one customer price list: same columns as supplier prices */
  let SHOW = null, IQ = '';
  function drawItems(pls) { const box = $('pl-items'); if (!box) return; if (!pls.length) return box.innerHTML = '';
    if (!SHOW || !S.pricelists[SHOW]) SHOW = (pls.find(p => p.dflt) || pls[0]).id; const pl = S.pricelists[SHOW], ks = L.PROV.map(p => p[0]), my = myProv();
    const lq = lc(IQ), dq = L.digits(IQ), rows = plRows(pl).filter(i => !lq || [iname(i), i.generic, i.sku, i.din, i.upc, i.gtin].some(x => lc(x).includes(lq)) || (dq.length >= 3 && (L.din(i.din).includes(dq) || L.digits(i.upc).includes(dq))));
    const bestOf = i => window.spBestIn ? spBestIn(i.id, my) : null, cost = i => { const x = bestOf(i); return x ? x.p : num(i.cost); };
    const tax = i => { const sx = typeof spBest === 'function' ? spBest(i.id) : null, t = (sx && sx.tax) || (i.tax === 'std' ? 'Y' : i.tax === 'zero' ? 'N' : ''); return t === 'Y' ? '<span class="tag w">Yes</span>' : t === 'N' ? 'No' : '—'; };
    const sups = i => typeof spAll === 'function' ? [...new Set(spAll().filter(x => x.itemId === i.id && spLive(x)).map(x => x.supplierId))].map(SUP).filter(Boolean) : [];
    box.innerHTML = `<div class="card" style="margin-top:14px"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><h3 style="margin:0">Prices in</h3>
      <select id="pl-show" style="width:auto" aria-label="Price list to show">${pls.map(p => `<option value="${p.id}"${p.id === SHOW ? ' selected' : ''}>${esc(p.name)}${p.dflt ? ' (default)' : ''}</option>`).join('')}</select>
      <input type="search" id="pl-iq" placeholder="Search DIN, UPC or item in this list" value="${esc(IQ)}" style="flex:1 1 220px"><span class="mute">${rows.length} item${rows.length === 1 ? '' : 's'}</span><button class="btn sm" data-a="pledit" data-id="${pl.id}">Edit prices</button></div>
      ${rows.length ? `<div class="tw scroll"><table id="pl-items-t"><thead><tr><th style="min-width:220px">Item</th><th>DIN</th><th>UPC</th><th>Suppliers</th><th>Taxable</th><th style="min-width:170px">Best cost</th><th class="r">List price</th>${ks.map(k => `<th class="r${k === my ? ' sp-wh' : ''}" title="${esc(L.PROV.find(p => p[0] === k)[1])}">${k}</th>`).join('')}<th class="r">Margin</th></tr></thead><tbody>
        ${rows.map(i => { const base = (pl.prices || {})[i.id], c = cost(i), mine = plPriceIn(pl, i.id, my) ?? (num(pl.pct) ? r2(num(i.price) * (1 - num(pl.pct) / 100)) : null), m = mine ? Math.round((mine - c) / mine * 100) : null, su = sups(i);
          return `<tr><td><b>${esc(iname(i))}</b><div class="mute">${esc([i.generic, i.pack ? 'pack ' + i.pack : '', i.uom].filter(Boolean).join(' · '))}</div></td><td class="nw">${esc(i.din || '—')}</td><td class="nw">${esc(i.upc || i.gtin || '—')}</td>
            ${(() => { const bb = bestOf(i), bs = bb && SUP(bb.x.supplierId), o = bb && typeof spOrigin === 'function' ? spOrigin(bb.x) : '';
              return `<td class="nw">${su.length ? su.map(x => bs && x.id === bs.id && su.length > 1 ? `<b>★ <a href="#" data-a="supview" data-id="${x.id}">${esc(x.name)}</a></b>` : `<a href="#" data-a="supview" data-id="${x.id}">${esc(x.name)}</a>`).join('<br>') : '—'}</td><td>${tax(i)}</td>
              <td class="pl-best">${bb ? `<b>${cur(bb.p)}</b>${window.spCurOf && spCurOf(bb.x) !== (S.cfg.cur || 'CAD') ? ` <span class="mute">(${spMoney(r2(bb.p / spRate(spCurOf(bb.x))), spCurOf(bb.x))})</span>` : ''}<div class="mute" style="font-size:.88em">${esc(bs.name)}${o ? ' · ships from ' + esc(o) : ''}</div>${bb.any && bb.any.p < bb.p - 0.004 ? `<div class="mute" style="font-size:.82em">Lowest anywhere ${cur(bb.any.p)} in ${bb.any.k}</div>` : ''}` : c ? cur(c) : '—'}</td>`; })()}<td class="r">${base != null && base !== '' ? cur(base) : '—'}</td>
            ${ks.map(k => { const v = plPriceIn(pl, i.id, k), dif = v != null && base != null && base !== '' && num(v) !== num(base); return `<td class="r${k === my ? ' sp-wh' : ''}">${v == null ? '—' : dif ? `<b>${cur(v)}</b>` : cur(v)}</td>`; }).join('')}
            <td class="r${m != null && m < 0 ? ' neg' : ''}">${m == null ? '—' : m + '%'}</td></tr>`; }).join('')}</tbody></table></div>
        <p class="note">Bold prices differ from this list's usual price. Best cost is the lowest current supplier price, with who it is from and where it ships from (★ marks that supplier), converted to ${esc(S.cfg.cur || 'CAD')} at your exchange rates; margin uses it.</p>` : `<p class="note">${IQ ? 'No items in this list match.' : num(pl.pct) ? `This list gives ${num(pl.pct)}% off every item's list price and has no item prices of its own.` : 'This list has no item prices yet. Use Edit prices or Import.'}</p>`}</div>`;
    if (!document.getElementById('pl-it-css')) { const st = document.createElement('style'); st.id = 'pl-it-css'; st.textContent = '#pl-items-t th.r,#pl-items-t td.r{text-align:right;white-space:nowrap}#pl-items-t td.pl-best{background:color-mix(in srgb,#16a34a 8%,var(--card,#fff))}#pl-items-t td.pl-best b{color:#15803d}#pl-items-t td.nw{white-space:nowrap;font-variant-numeric:tabular-nums}#pl-items-t .sp-wh{background:color-mix(in srgb,var(--brand,#0f766e) 10%,transparent)}'; document.head.appendChild(st); }
    $('pl-show').onchange = e => { SHOW = e.target.value; drawItems(pls); };
    let t2; $('pl-iq').oninput = e => { clearTimeout(t2); t2 = setTimeout(() => { IQ = e.target.value; drawItems(pls); const f = $('pl-iq'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }, 250); };
    if (window.LCT && $('pl-items-t')) LCT.enhance('pl-items-t', 'pl-items', { lock: ['Item'] }); }
  /* one search across supplier and customer prices: DIN (leading zeros optional), UPC, code or name */
  function findHTML(q) { q = String(q || '').trim(); if (q.length < 2) return ''; const d = L.digits(q), lq = lc(q);
    const hit = i => i && ((d.length >= 3 && (L.din(i.din).includes(d) || L.digits(i.upc).includes(d) || L.digits(i.gtin).includes(d))) || [i.name, i.generic, i.sku, i.strength].some(x => lc(x).includes(lq)));
    const its = list('items').filter(hit).slice(0, 40); const ids = new Set(its.map(i => i.id)); for (const x of spAll()) if (lc(x.vsku) === lq || (d.length >= 3 && L.din(x.din).includes(d))) ids.add(x.itemId);
    const items = [...ids].map(IT).filter(Boolean).slice(0, 40); if (!items.length) return `<p class="note">Nothing matches "${esc(q)}".</p>`;
    const pls = list('pricelists'), my = myProv();
    return `<div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">Prices for "${esc(q)}"</h3>${items.map(i => { const sp = spAll().filter(x => x.itemId === i.id && spLive(x)), cp = pls.filter(p => plPriceIn(p, i.id, '') != null || (p.pprov || {})[i.id]);
      return `<div style="margin-bottom:12px"><b>${esc(iname(i))}</b> <span class="mute">${esc([i.din && 'DIN ' + i.din, i.upc && 'UPC ' + i.upc, i.generic, i.pack && 'pack ' + i.pack].filter(Boolean).join(' · '))}</span>
        <div class="tw scroll"><table class="nosort lx-no pl-find"><thead><tr><th>Price list</th><th>Code</th>${PV.map(k => `<th class="r"${k === my ? ' style="text-decoration:underline"' : ''}>${k}</th>`).join('')}</tr></thead><tbody>
        ${sp.map(x => `<tr><td>Supplier: ${esc((SUP(x.supplierId) || {}).name || '')}</td><td>${esc(x.vsku || '')}</td>${PV.map(k => `<td class="r">${cur(spUnitIn(x, k))}</td>`).join('')}</tr>`).join('')}
        ${cp.map(p => `<tr><td>Customer: ${esc(p.name)}</td><td>${esc(i.sku || '')}</td>${PV.map(k => `<td class="r">${plPriceIn(p, i.id, k) != null ? cur(plPriceIn(p, i.id, k)) : '—'}</td>`).join('')}</tr>`).join('')}
        ${!sp.length && !cp.length ? `<tr><td colspan="${PV.length + 2}" class="mute">Not on any price list yet. List price ${cur(i.price)}.</td></tr>` : ''}</tbody></table></div></div>`; }).join('')}</div>`; }

  /* edit a customer price list: one price, or a price per province */
  ACT.pledit = id => { const p = S.pricelists[id] || { prices: {}, pprov: {} }, its = list('items').filter(i => !i.inactive).sort((a, b) => iname(a).localeCompare(iname(b)));
    const W = { '': { ...(p.prices || {}) } }; for (const k of PV) { W[k] = {}; for (const [iid, m] of Object.entries(p.pprov || {})) if (m[k] != null && m[k] !== '') W[k][iid] = m[k]; }
    let pv = '', q = ''; const keep = () => { for (const i of its) { const e = $('f-pp-' + i.id); if (e) { if (e.value === '') delete W[pv][i.id]; else W[pv][i.id] = num(e.value); } } };
    const body = () => its.filter(i => !q || matchQ(q, iname(i), i.din, i.upc, i.sku, i.generic)).slice(0, 400).map(i => `<tr><td>${esc(iname(i))}<div class="mute">${esc([i.din && 'DIN ' + i.din, i.pack && 'pack ' + i.pack].filter(Boolean).join(' · '))}</div></td><td>${cur(i.price)}</td>${pv ? `<td class="mute">${W[''][i.id] != null ? cur(W[''][i.id]) : '—'}</td>` : ''}<td><input id="f-pp-${i.id}" type="number" step="any" value="${esc(W[pv][i.id] ?? '')}" style="max-width:120px" aria-label="Price"></td></tr>`).join('');
    const tblHTML = () => `<table class="nosort lx-no"><thead><tr><th>Item</th><th>List price</th>${pv ? '<th>Price for all provinces</th>' : ''}<th>${pv ? esc(PN[pv]) + ' price' : 'Contract price'}</th></tr></thead><tbody id="pl-body">${body()}</tbody></table>`;
    formDlg({ title: id ? 'Edit price list' : 'New price list', wide: true,
      rows: [[{ id: 'name', label: 'Name', value: p.name, req: true }, { id: 'pct', label: 'Discount off list price (%)', type: 'number', value: p.pct }], { id: 'dflt', label: 'Default: use for every customer that has no price list of its own', type: 'check', value: !!p.dflt }],
      html: `<div class="row" style="gap:8px;flex-wrap:wrap;margin:6px 0"><label class="row" style="gap:6px">Prices for <select id="pl-pv" style="width:auto">${opts([['', 'All provinces (one price)'], ...L.PROV.map(([k, n]) => [k, n])], '')}</select></label><input type="search" id="pl-q" placeholder="Search item or DIN" style="flex:1 1 200px" aria-label="Search item or DIN"></div>
        <p class="note">Fixed prices override the discount. A province price overrides the one price for customers in that province. Leave blank to fall back.</p><div class="tw scroll" style="max-height:52vh" id="pl-wrap">${tblHTML()}</div>`,
      after: () => { $('pl-pv').onchange = e => { keep(); pv = e.target.value; $('pl-wrap').innerHTML = tblHTML(); }; $('pl-q').oninput = e => { keep(); q = e.target.value.toLowerCase(); $('pl-body').innerHTML = body(); }; },
      del: id ? () => del('pricelists', id) : null,
      onSave: v => { keep(); const prices = { ...W[''] }, pprov = {}; for (const k of PV) for (const [iid, val] of Object.entries(W[k])) (pprov[iid] = pprov[iid] || {})[k] = val;
        for (const k of Object.keys(v)) if (k.startsWith('pp-')) delete v[k];
        if (v.dflt) for (const o of list('pricelists').filter(o => o.dflt && o.id !== id)) save('pricelists', { ...o, dflt: false });
        save('pricelists', { ...p, id: id || uid(), name: v.name, pct: num(v.pct), dflt: !!v.dflt, prices, pprov }); audit('Price list saved', v.name); } }); };
})();
