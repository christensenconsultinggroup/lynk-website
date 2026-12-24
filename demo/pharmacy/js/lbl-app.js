/* What Lynk Pharmacy can print as labels. Prescription labels stay in the dispensing workflow (they follow pharmacy rules). */
(function () {
  const pn = p => `${p.first || ''} ${p.last || ''}`.trim();
  function sources() { return [
    { k: 'shelf', label: 'Shelf and price labels (front store)', stock: 't2x1', rows: () => list('products').sort((a, b) => a.name.localeCompare(b.name)).map(p => ({ id: p.id, title: p.name, lines: [money(p.price), p.code || ''], barcode: p.upc || p.code, search: [p.name, p.upc, p.code].join(' ') })) },
    { k: 'pat', label: 'Patient address labels (mail, delivery)', stock: 'av5160', rows: () => list('patients').sort((a, b) => String(a.last).localeCompare(b.last)).map(p => ({ id: p.id, title: pn(p), lines: LLBL.addrLines(p.address, [p.city, p.prov, p.postal].filter(Boolean).join(' ')), search: pn(p) + ' ' + (p.phone || '') })) },
    { k: 'bag', label: 'Delivery bag labels', stock: 't4x3', from: true, rows: () => list('patients').filter(p => p.delivery || p.address).map(p => ({ id: p.id, title: pn(p), lines: [...LLBL.addrLines(p.address), p.phone || '', 'Signature required on delivery'], small: 'From: ' + [S.cfg.name, S.cfg.phone].filter(Boolean).join(' · '), barcode: 'PT' + p.id.slice(-8).toUpperCase(), search: pn(p) })) },
    { k: 'sup', label: 'Supplier address labels (returns)', stock: 'av5160', rows: () => list('suppliers').map(s => ({ id: s.id, title: s.name, lines: [s.acct ? 'Account ' + s.acct : '', s.phone || ''], search: s.name })) }
  ]; }
  ACT.labels = k => { if (window.LLBL) LLBL.open({ title: 'Print labels', sources: sources(), source: k || 'shelf' }); };
})();
