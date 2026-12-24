/* One-step invoice: choose the customer, find each product by name, SKU, barcode or lot number, pick the lot, save.
   Behind the scenes it still records the stock leaving each lot (a shipment marked "Direct invoice") so traceability,
   recalls and cost of goods stay right, but the person only sees one invoice. The finished invoice opens on screen. */
(function () {
  'use strict';
  let QL = [], QC = '';
  const net = l => r2(num(l.price) * (1 - Math.min(100, Math.max(0, num(l.disc))) / 100));
  const avail = itemId => {
    const by = {};
    for (const r of stockRows(r => r.itemId === itemId)) {
      const free = r.qty - (STK.res.get(skey(r.itemId, r.lotId, r.binId)) || 0);
      if (free <= 0 || !SELLABLE_ZONES.includes(binZone(r.binId)) || (r.lotId && !lotOk(LOT(r.lotId)))) continue;
      const k = r.lotId || '-'; const x = by[k] || (by[k] = { lotId: r.lotId, free: 0, bins: [] }); x.free += free; x.bins.push({ binId: r.binId, free });
    }
    return Object.values(by).sort((a, b) => String((LOT(a.lotId) || {}).exp || '9999').localeCompare((LOT(b.lotId) || {}).exp || '9999'));
  };
  const lotLabel = (l, free) => { const L = LOT(l) || {}; return `${L.no || 'No lot'}${L.exp ? ' · exp ' + fmtDate(L.exp) : ''} · ${qty(free)} available`; };
  /* everything the search box can find */
  function choices() {
    const out = [];
    for (const it of list('items').filter(i => i.active !== false)) {
      const a = avail(it.id); if (!a.length && it.type !== 'service') continue;
      out.push({ v: `${iname(it)}${it.sku ? ' · ' + it.sku : ''}`, itemId: it.id, lotId: '' });
      for (const x of a) if (x.lotId) out.push({ v: `Lot ${(LOT(x.lotId) || {}).no} · ${iname(it)} · exp ${(LOT(x.lotId) || {}).exp || '—'} · ${qty(x.free)} available`, itemId: it.id, lotId: x.lotId });
    }
    return out;
  }
  function find(text) {
    const t = String(text || '').trim(); if (!t) return null; const lo = t.toLowerCase();
    const ch = choices(), exact = ch.find(c => c.v === t); if (exact) return exact;
    const g = window.gs1Parse ? gs1Parse(t) : null; const lotNo = g && g['10'] ? String(g['10']).toLowerCase() : lo.replace(/^lot\s+/, '');
    const lot = list('lots').find(l => String(l.no || '').toLowerCase() === lotNo && avail(l.itemId).some(x => x.lotId === l.id)); if (lot) return { itemId: lot.itemId, lotId: lot.id };
    const gt = g && g['01'];
    const it = list('items').find(i => [i.sku, i.gtin, i.upc, i.din, i.ndc, i.npn].some(x => x && (String(x).toLowerCase() === lo || (gt && String(x) === gt)))) || list('items').find(i => iname(i).toLowerCase() === lo) || list('items').filter(i => iname(i).toLowerCase().includes(lo))[0];
    if (it) return { itemId: it.id, lotId: '' };
    const lotPart = list('lots').find(l => String(l.no || '').toLowerCase().includes(lotNo) && avail(l.itemId).some(x => x.lotId === l.id));
    return lotPart ? { itemId: lotPart.itemId, lotId: lotPart.id } : null;
  }
  let QI_SORT = '';
  function addLine(hit) {
    const a = avail(hit.itemId), it = IT(hit.itemId) || {};
    const lotId = hit.lotId || (a[0] || {}).lotId || '';
    const ex = QL.find(l => l.itemId === hit.itemId && l.lotId === lotId); if (ex) { ex.qty = num(ex.qty) + 1; return draw(); }
    QL.push({ itemId: hit.itemId, lotId, qty: 1, price: priceFor(hit.itemId, QC) || num(it.price) });
    draw();
  }
  function totals() { const c = CUS(QC); let sum = 0, tax = 0; for (const l of QL) { const a = num(l.qty) * net(l); sum += a; tax += a * num(typeof taxRate === 'function' ? taxRate(IT(l.itemId), c) : 0) / 100; } const fr = num(($('f-freight') || {}).value); return { net: sum, tax, fr, total: sum + tax + fr * (1 + num(typeof taxRate === 'function' && fr ? taxRate({ tax: 'std' }, c) : 0) / 100) }; }
  function draw() {
    const el = $('qi-lines'); if (!el) return;
    el.innerHTML = (QL.length > 1 && window.LSORT ? `<div style="display:flex;justify-content:flex-end;margin-bottom:6px">${LSORT.lineSortSelect('qi-sort', QI_SORT)}</div>` : '') + (QL.length ? `<table class="qi-t"><thead><tr><th>Item</th><th>Lot</th><th style="width:90px">Qty</th><th style="width:110px">Price</th><th style="width:80px">Disc %</th><th style="text-align:right">Amount</th><th></th></tr></thead><tbody>${QL.map((l, k) => {
      const a = avail(l.itemId), fr = (a.find(x => x.lotId === l.lotId) || {}).free || 0, over = num(l.qty) > fr + 1e-9;
      return `<tr><td><b>${esc(iname(IT(l.itemId)))}</b><div class="note" style="margin:0">${esc((IT(l.itemId) || {}).sku || '')}</div></td>
        <td><select data-qi="lot" data-k="${k}" aria-label="Lot">${a.map(x => `<option value="${esc(x.lotId || '')}"${x.lotId === l.lotId ? ' selected' : ''}>${esc(lotLabel(x.lotId, x.free))}</option>`).join('')}</select>${over ? `<div class="alert a" style="margin:4px 0 0;padding:4px 8px">Only ${qty(fr)} in this lot</div>` : ''}</td>
        <td><input type="number" min="0" step="any" value="${esc(l.qty)}" data-qi="qty" data-k="${k}" aria-label="Quantity"></td>
        <td><input type="number" min="0" step="any" value="${esc(l.price)}" data-qi="price" data-k="${k}" aria-label="Price"></td>
        <td><input type="number" min="0" max="100" step="any" value="${esc(l.disc || '')}" data-qi="disc" data-k="${k}" aria-label="Discount percent"></td>
        <td style="text-align:right">${cur(net(l) * num(l.qty))}</td><td><button type="button" class="btn sm" data-qi="rm" data-k="${k}" aria-label="Remove line">✕</button></td></tr>`;
    }).join('')}</tbody></table>` : '<p class="note" style="margin:8px 0">Search above to add a product. Scanning a barcode or typing a lot number picks that exact lot.</p>');
    const t = totals(); $('qi-tot').innerHTML = QL.length ? `Subtotal ${cur(t.net)} · Tax ${cur(t.tax)}${t.fr ? ' · Freight ' + cur(t.fr) : ''} · <b>Total ${cur(t.total)}</b>` : '';
  }
  ACT.qinv = pre => {
    pre = pre && typeof pre === 'object' ? pre : null;
    QC = pre ? pre.customerId || '' : '';
    QL = pre ? (pre.lines || []).map(l => ({ itemId: l.itemId, lotId: (avail(l.itemId)[0] || {}).lotId || '', qty: num(l.qty), price: num(l.price), disc: num(l.disc) || '' })) : [];
    const ch = choices();
    formDlg({
      title: 'New invoice', wide: true,
      top: '<p class="note" style="margin-top:0">One step: the stock leaves the chosen lots and the invoice is ready to send.</p>',
      rows: [[{ id: 'customerId', label: 'Customer', type: 'select', options: [['', 'Choose…'], ...list('customers').filter(c => !c.inactive).sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.id, c.name])], value: QC }, { id: 'date', label: 'Date', type: 'date', value: today() }, { id: 'cpo', label: 'Customer PO (optional)', value: pre ? pre.cpo || '' : '' }, { id: 'freight', label: 'Freight', type: 'number', value: 0 }]],
      html: `<label for="qi-q">Add a product: name, SKU, barcode or lot number</label>
        <input id="qi-q" list="qi-dl" placeholder="e.g. amoxicillin, SKU-0003 or lot number" autocomplete="off"><datalist id="qi-dl">${ch.map(c => `<option value="${esc(c.v)}">`).join('')}</datalist>
        <div id="qi-lines"></div><p id="qi-tot" style="text-align:right;margin:8px 0 0"></p>
        <label for="f-memo">Note on the invoice (optional)</label><input id="f-memo" placeholder="e.g. Thank you for your order">`,
      saveLabel: 'Create invoice',
      after: () => {
        const q = $('qi-q'), go = () => { const h = find(q.value); if (!h) return toast('Nothing in stock matches that'); addLine(h); q.value = ''; q.focus(); };
        q.addEventListener('change', go); q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
        $('f-customerId').addEventListener('change', e => { QC = e.target.value; const c = CUS(QC); if (c && (c.hold || (c.licExp && c.licExp < today()))) toast(c.hold ? 'This account is on hold' : 'This customer\'s licence has expired'); QL.forEach(l => { const p = priceFor(l.itemId, QC); if (p) l.price = p; }); draw(); });
        $('f-freight').addEventListener('input', draw);
        $('qi-lines').addEventListener('input', e => { const t = e.target.closest('[data-qi]'); if (!t) return; const l = QL[+t.dataset.k]; if (!l) return; if (t.dataset.qi === 'qty') l.qty = t.value; if (t.dataset.qi === 'price') l.price = t.value; if (t.dataset.qi === 'disc') l.disc = t.value; const td = t.closest('tr').children[5]; if (td) td.textContent = cur(net(l) * num(l.qty)); const t2 = totals(); $('qi-tot').innerHTML = `Subtotal ${cur(t2.net)} · Tax ${cur(t2.tax)}${t2.fr ? ' · Freight ' + cur(t2.fr) : ''} · <b>Total ${cur(t2.total)}</b>`; });
        $('qi-lines').addEventListener('change', e => { if (e.target.id === 'qi-sort') { QI_SORT = e.target.value; const s2 = LSORT.sortLines(QL, QI_SORT, l => (IT(l.itemId) || {}).name || ''); QL.splice(0, QL.length, ...s2); return draw(); } });
        $('qi-lines').addEventListener('change', e => { const t = e.target.closest('[data-qi]'); if (!t) return; const l = QL[+t.dataset.k]; if (!l) return; if (t.dataset.qi === 'lot') { l.lotId = t.value; draw(); } });
        $('qi-lines').addEventListener('click', e => { const t = e.target.closest('[data-qi="rm"]'); if (!t) return; QL.splice(+t.dataset.k, 1); draw(); });
        draw(); setTimeout(() => $('f-customerId').focus(), 50);
      },
      onSave: v => {
        if (!v.customerId) return toast('Choose a customer'), false;
        const lines = QL.filter(l => num(l.qty) > 0); if (!lines.length) return toast('Add at least one product'), false;
        const c = CUS(v.customerId);
        const stop = (typeof soChecks === 'function' ? soChecks({ customerId: v.customerId, lines: lines.map(l => ({ itemId: l.itemId, qty: num(l.qty), price: num(l.price), alloc: [] })) }) : []).filter(x => x[0] === 'a');
        if (stop.length) return toast(stop[0][1]), false;
        /* take each line from its lot, bin by bin */
        const soLines = [];
        for (const l of lines) {
          const a = avail(l.itemId).find(x => x.lotId === l.lotId); let left = num(l.qty);
          if (!a || a.free + 1e-9 < left) return toast(`Not enough stock of ${iname(IT(l.itemId))} in lot ${(LOT(l.lotId) || {}).no || ''}`), false;
          const alloc = []; for (const b of a.bins) { if (left <= 0) break; const q = Math.min(left, b.free); alloc.push({ lotId: l.lotId, binId: b.binId, qty: q }); left -= q; }
          soLines.push({ itemId: l.itemId, qty: num(l.qty), price: net(l), alloc, short: 0, disc: num(l.disc), listPrice: num(l.price) });
        }
        const d = v.date || today();
        const so = save('sos', { id: uid(), no: nextNo('sos', 'SO'), customerId: v.customerId, cpo: v.cpo || '', date: d, status: 'shipped', src: 'Direct invoice', confirmed: Date.now(), picked: Date.now(), picker: userName(), checked: Date.now(), checker: userName(), rep: (c || {}).rep || '', lines: soLines });
        const sh = save('ships', { id: uid(), no: nextNo('ships', 'SH'), t: Date.now(), date: d, soId: so.id, carrier: 'Direct invoice', who: userName(), lines: soLines.flatMap(l => l.alloc.map(a => ({ itemId: l.itemId, lotId: a.lotId, binId: a.binId, qty: a.qty, price: l.price }))) });
        addMoves(sh.lines.map(l => ({ type: 'ship', itemId: l.itemId, lotId: l.lotId, binId: l.binId, qty: -l.qty, ref: `${sh.no} · ${so.no} · ${(c || {}).name || ''}`, docId: sh.id, customerId: so.customerId, cost: lotCost(l.itemId, l.lotId), date: d })));
        save('sos', { ...S.sos[so.id], shipped: Date.now(), shipId: sh.id });
        let inv = invoiceFromShipment(sh.id, num(v.freight));
        inv = save('invoices', { ...inv, memo: v.memo || '', lines: inv.lines.map(il => { const q = soLines.find(x => x.itemId === il.itemId && Math.abs(x.price - num(il.price)) < 0.005 && x.disc); return q ? { ...il, disc: q.disc, listPrice: q.listPrice } : il; }) });
        const r = typeof needAppr === 'function' ? needAppr('inv', inv) : null;
        if (r) { inv = save('invoices', { ...inv, status: 'pending', apprRule: r[0], apprWhy: r[1], apprReq: { by: userName(), t: Date.now() } }); }
        else inv = save('invoices', { ...inv, status: 'open', confirmed: Date.now() });
        postInvoice(inv);
        if (pre && pre.quoteId && S.quotes && S.quotes[pre.quoteId]) save('quotes', { ...S.quotes[pre.quoteId], status: 'ordered', invId: inv.id });
        audit('Invoice created', `${inv.no} · ${(c || {}).name || ''} · ${cur(invTot(inv).total)}${r ? ' · waiting for approval: ' + r[1] : ''}`, 'books');
        toast(r ? `${inv.no} created and sent for approval: ${r[1]}` : `${inv.no} created`);
        setTimeout(() => ACT.invopen(inv.id), 120);
      }
    });
  };
  /* "+ Invoice" opens the one-step invoice. A charge with no product (a service or fee) still uses the simple form. */
  const _inv = ACT.invnew;
  ACT.invnew = kind => kind === 'credit' || kind === 'service' ? _inv(kind === 'service' ? 'invoice' : kind) : ACT.qinv();
  ACT.invsvc = () => _inv('invoice');
  const css = document.createElement('style');
  css.textContent = '.qi-t{width:100%;border-collapse:collapse;margin-top:10px}.qi-t th,.qi-t td{border-bottom:1px solid #e3e8ec;padding:6px;text-align:left;vertical-align:top}.qi-t th{font-size:12.5px;color:#5f6b78}.qi-t input,.qi-t select{width:100%}';
  document.head.append(css);
})();
