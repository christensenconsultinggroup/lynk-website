/* What Lynk Supply and Lynk Books can print as labels (shared file; parts missing in an app are skipped). */
(function () {
  const has = c => typeof S !== 'undefined' && S[c] && Object.keys(S[c]).length;
  const from = () => [S.cfg.name, S.cfg.addr].filter(Boolean).join(' · ');
  const band = st => ({ cold: 'REFRIGERATE 2–8 °C · DO NOT FREEZE', frz: 'KEEP FROZEN ≤ −20 °C', cool: 'KEEP COOL 8–15 °C' }[st] || '');
  const name = i => typeof iname === 'function' ? iname(i) : i.name;
  function sources() {
    const out = [];
    const shipRows = () => list('invoices').filter(i => i.kind !== 'credit' && i.customerId).sort((a, b) => String(b.date).localeCompare(a.date)).slice(0, 300).map(i => { const c = CUS(i.customerId) || {}, sh = (S.ships || {})[i.shipId] || {}, sp = i.pkg || {};
      const cold = (i.lines || []).some(l => { const it = typeof IT === 'function' && IT(l.itemId); return it && ['cold', 'frz'].includes(it.storage); });
      return { id: i.id, title: c.name || '', lines: [...LLBL.addrLines(i.shipTo || c.shipAddr || c.addr), `Invoice ${i.no}${i.cpo ? ' · PO ' + i.cpo : ''}`, [sp.carrier || sh.carrier, sp.track || sh.track].filter(Boolean).join(' ')], small: 'From: ' + from(), barcode: i.no, band: (sp.boxes || []).some(b => ['cold', 'frozen'].includes(b.kind)) || cold ? 'REFRIGERATE 2–8 °C · DO NOT FREEZE' : '', boxes: true, qty: (sp.boxes || []).length || +sh.boxes || 1, search: [i.no, c.name, i.cpo].join(' ') }; });
    out.push({ k: 'ship', label: 'Shipping labels (by invoice)', stock: 't4x6', from: true, rows: shipRows, note: 'One label per box: the number you choose is the number of boxes, and each label says "Box 1 of 3" and so on.' });
    out.push({ k: 'cus', label: 'Customer address labels', stock: 'av5160', from: false, rows: () => list('customers').sort((a, b) => a.name.localeCompare(b.name)).map(c => ({ id: c.id, title: c.name, lines: LLBL.addrLines(c.shipAddr || c.addr), search: c.name })) });
    out.push({ k: 'ven', label: 'Vendor address labels', stock: 'av5160', rows: () => list('suppliers').sort((a, b) => a.name.localeCompare(b.name)).map(c => ({ id: c.id, title: c.name, lines: LLBL.addrLines(c.addr), search: c.name })) });
    if (has('items')) out.push({ k: 'item', label: 'Item and shelf labels', stock: 't2x1', rows: () => list('items').filter(i => !i.inactive).sort((a, b) => a.name.localeCompare(b.name)).map(i => ({ id: i.id, title: name(i), lines: [[i.sku, i.din ? 'DIN ' + i.din : '', i.npn ? 'NPN ' + i.npn : ''].filter(Boolean).join(' · '), i.price ? (typeof cur === 'function' ? cur(i.price) : i.price) + (i.uom ? ' / ' + i.uom : '') : ''], barcode: i.gtin || i.upc || i.sku, band: band(i.storage), search: [i.name, i.sku, i.gtin].join(' ') })) });
    if (has('lots')) out.push({ k: 'lot', label: 'Lot labels (lot and expiry)', stock: 't2x1', rows: () => list('lots').filter(l => l.status !== 'destroyed').sort((a, b) => String(a.exp).localeCompare(b.exp)).map(l => { const i = IT(l.itemId) || {}; return { id: l.id, title: name(i), lines: [`Lot ${l.no}${l.exp ? ' · Exp ' + l.exp : ''}`, l.status && l.status !== 'released' ? l.status.toUpperCase() : ''], barcode: l.no, band: band(i.storage), search: [l.no, i.name].join(' ') }; }) });
    if (has('bins')) out.push({ k: 'bin', label: 'Location labels (shelves and bins)', stock: 'av5163', rows: () => list('bins').sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })).map(b => ({ id: b.id, title: b.code, lines: [b.desc || '', (WH(b.whId) || {}).name || ''], barcode: b.code, search: b.code + ' ' + (b.desc || '') })) });
    if (has('emps')) out.push({ k: 'emp', label: 'Employee name badges', stock: 'av5163', rows: () => list('emps').filter(e => e.active !== false).map(e => ({ id: e.id, title: e.name, lines: [e.role || e.job || '', S.cfg.name || ''], search: e.name })) });
    if (has('products')) out.push({ k: 'prod', label: 'Product labels', stock: 't2x1', rows: () => list('products').map(p => ({ id: p.id, title: p.name, lines: [p.sku || '', p.price ? (typeof cur === 'function' ? cur(p.price) : p.price) : ''], barcode: p.sku || p.upc, search: p.name })) });
    return out;
  }
  ACT.labels = k => { if (!window.LLBL) return; LLBL.open({ title: 'Print labels', sources: sources(), source: k || 'ship' }); };
  ACT.invlabels = id => { if (!window.LLBL) return; LLBL.open({ title: 'Shipping labels', sources: sources(), source: 'ship', ids: [id] }); };
})();
