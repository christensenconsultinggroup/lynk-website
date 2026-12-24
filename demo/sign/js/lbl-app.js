/* What Lynk Sign can print as labels: envelope and return-address labels for contacts and people on envelopes. */
(function () {
  function sources() { return [
    { k: 'con', label: 'Contact mailing labels', stock: 'av5160', rows: () => list('contacts').sort((a, b) => a.name.localeCompare(b.name)).map(c => ({ id: c.id, title: c.name, lines: [c.title && c.org ? `${c.title}, ${c.org}` : c.org || c.title || '', ...LLBL.addrLines(c.addr)], search: [c.name, c.org, c.email].join(' ') })), note: 'Add a mailing address to a contact under Contacts → Edit.' },
    { k: 'ret', label: 'Return address labels (yours)', stock: 'av5167', rows: () => [{ id: 'me', title: S.cfg.name || 'Your business', lines: LLBL.addrLines(S.cfg.addr, S.cfg.phone), qty: 80 }] },
    { k: 'env', label: 'Envelope file labels', stock: 'av5160', rows: () => list('envelopes').filter(e => e.status !== 'draft').slice(0, 300).map(e => ({ id: e.id, title: e.title || e.name || 'Envelope', lines: [(e.recipients || []).map(r => r.name).filter(Boolean).join(', '), e.code ? 'Verify ' + e.code : ''], barcode: e.code || e.id.slice(-10).toUpperCase(), search: e.title || '' })) }
  ]; }
  ACT.labels = k => { if (window.LLBL) LLBL.open({ title: 'Print labels', sources: sources(), source: k || 'con' }); };
})();
