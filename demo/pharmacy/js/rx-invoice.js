/* Full-page invoices for the pharmacy, in the bordered form set up in Setup → Document formats:
   prescriptions (DIN, lot and expiry from the fill, what the plan pays and what the patient owes),
   front-store sales, and purchase orders to suppliers. The small till receipts stay as they are. */
(function () {
  'use strict';
  const today_ = () => new Date().toISOString().slice(0, 10);
  const fd = d => typeof fmtDate === 'function' ? fmtDate(d) : d;
  const isoOf = t => t ? new Date(t).toISOString().slice(0, 10) : today_();
  const addrOf = p => [p.address || p.addr, [p.city, p.prov, p.postal].filter(Boolean).join(' ')].filter(Boolean).join('\n');
  const st = () => (typeof store === 'function' ? store(typeof curStore !== 'undefined' ? curStore : 'main') : {}) || {};

  /* prescriptions: one invoice for one or more prescriptions of the same patient */
  window.rxInvoicePDF = function (rxs) {
    if (!window.bizDoc || !rxs || !rxs.length) return null;
    const p = P(rxs[0].patientId) || {}, items = [];
    let tot = 0, plan = 0, plan2 = 0, pt = 0, fees = 0;
    for (const r of rxs) {
      const d = D(r.drugId) || {}, pr = r.price || {}, q = num(r.qty) || 1, fee = num(pr.fee), drug = num(pr.total) - fee;
      const lots = (r.lots || []).filter(u => u.lot);
      const base = { item: `${dname(d)} ${d.form || ''}`.trim(), desc: `Rx ${rxNo(r)}${r.sig ? ' · ' + r.sig : ''}`, code: d.code || '', din: d.din || '', upc: d.upc || '', unit: d.form || '' };
      if (lots.length > 1) lots.forEach((u, i) => items.push({ ...base, desc: i ? '' : base.desc, lot: u.lot, exp: u.exp, qty: String(num(u.qty)), price: money(drug / q), amount: money(drug / q * num(u.qty)) }));
      else items.push({ ...base, lot: (lots[0] || {}).lot || '', exp: (lots[0] || {}).exp || '', qty: String(q), price: money(drug / q), amount: money(drug) });
      if (fee) items.push({ item: 'Dispensing fee', desc: `Rx ${rxNo(r)}`, qty: '1', price: money(fee), amount: money(fee) });
      tot += num(pr.total); plan += num(pr.plan); plan2 += num(pr.plan2); pt += num(pr.pt); fees += fee;
    }
    const r0 = rxs[0], paid = rxs.every(r => r.status === 'picked' && r.paidBy && !/account/i.test(r.paidBy)) ? pt : 0, s = st();
    const extra = []; if (plan) extra.push([`Paid by ${p.plan || 'drug plan'}`, '(' + money(plan) + ')']); if (plan2) extra.push([`Paid by ${p.plan2 || 'second plan'}`, '(' + money(plan2) + ')']);
    const doc = bizDoc({ kind: 'invoice', title: 'Invoice', info: [['Invoice #', 'RX-' + rxNo(r0)], ['Date', fd(isoOf(r0.pickedAt || r0.filledAt || r0.t))], ['Terms', paid ? 'Paid' : 'Due on receipt']],
      info2: [['Patient born', p.dob ? fd(p.dob) : ''], ['Health card', p.hcn ? '••••' + String(p.hcn).slice(-4) : ''], ['Plan', p.plan || ''], ['Prescriber', ((S.prescribers || {})[r0.prescriberId] || {}).name || ''], ['Pharmacy', s.name || '']],
      parties: [['Bill to', p.first ? `${p.first} ${p.last}` : '', addrOf(p)]], items,
      totals: { sub: money(tot), extra, total: money(pt), paid: paid ? money(paid) : '', balance: money(Math.max(0, pt - paid)) },
      notes: [r0.paidBy ? 'Payment: ' + r0.paidBy : '', 'Keep this invoice for your insurance or tax records.'], pay: pt - paid > 0.005, sign: true });
    return doc ? doc.output('blob') : null;
  };
  /* front-store sale */
  window.saleInvoicePDF = function (s) {
    if (!window.bizDoc || !s) return null;
    const p = s.patientId ? P(s.patientId) || {} : {}, rate = num(S.cfg.tax);
    const items = (s.lines || []).map(l => { const x = l.k === 'p' ? (S.products || {})[l.id] || {} : {}; return { item: l.name, code: x.code || x.sku || '', upc: x.upc || '', din: x.din || '', lot: l.lot || '', exp: l.exp || '', qty: String(num(l.qty)), price: money(num(l.price)), tax: l.tax ? rate + '%' : '', amount: money(num(l.price) * num(l.qty)) }; });
    const doc = bizDoc({ kind: 'invoice', title: 'Invoice', info: [['Invoice #', 'S-' + String(s.id).slice(-6).toUpperCase()], ['Date', fd(isoOf(s.t))], ['Terms', s.pay ? 'Paid' : 'Due on receipt']],
      info2: [['Paid by', s.pay || ''], ['Store', (st() || {}).name || '']], parties: [['Bill to', p.first ? `${p.first} ${p.last}` : 'Customer', p.first ? addrOf(p) : '']], items,
      totals: { sub: money(num(s.sub)), disc: num(s.disc) ? '(' + money(num(s.disc)) + ')' : '', tax: money(num(s.tax)), total: money(num(s.total)), paid: s.pay ? money(num(s.total)) : '', balance: money(s.pay ? 0 : num(s.total)) },
      notes: [s.refunded ? 'Refunded' : ''], pay: !s.pay, sign: false });
    return doc ? doc.output('blob') : null;
  };
  /* purchase orders use the same bordered form */
  const _po = window.poPDF;
  if (typeof _po === 'function') window.poPDF = function (o) {
    if (!window.bizDoc) return _po(o);
    const s = SUP(o.supplierId) || {}, sto = store(o.store), packs = s.unit === 'packs', lines = o.lines.map(nl);
    const doc = bizDoc({ kind: 'po', title: 'Purchase order', info: [['PO #', o.po || ''], ['Date', fd(isoOf(o.sentAt))], ['Terms', s.terms ? 'Net ' + s.terms : '']],
      info2: [['Our account', s.acct], ['Supplier phone', s.phone], ['Supplier fax', s.fax], ['Ordered by', typeof myInitials === 'function' ? myInitials() : '']],
      parties: [['Supplier', s.name || o.wholesaler || '', s.addr || ''], ['Deliver to', sto.name || '', [sto.addr, sto.phone ? 'Tel ' + sto.phone : ''].filter(Boolean).join('\n')]],
      items: lines.map(l => { const x = ITEM(l.k, l.id) || {}, pk = num(x.pack) || 1; return { item: itemName(l.k, x), desc: [x.mfr, pk > 1 ? 'pack of ' + pk : ''].filter(Boolean).join(' · '), code: l.code || x.code || '', din: x.din || '', upc: x.upc || '', unit: packs ? 'pack' : (x.form || ''), qty: String(packs ? r2(num(l.qty) / pk) : num(l.qty)), price: money(num(l.cost) * (packs ? pk : 1)), amount: money(num(l.qty) * num(l.cost)) }; }),
      totals: { sub: money(lines.reduce((a, l) => a + num(l.qty) * num(l.cost), 0)), total: money(lines.reduce((a, l) => a + num(l.qty) * num(l.cost), 0)) },
      notes: [o.note ? 'Note: ' + o.note : '', 'Please include lot numbers and expiry dates on the packing slip.'], pay: false, sign: true });
    return doc ? doc.output('blob') : _po(o);
  };
  ACT.saleinv = id => { const b = saleInvoicePDF(S.sales[id]); if (b) saveFile(`invoice-S-${String(id).slice(-6)}.pdf`, b, 'Invoice saved'); };
  ACT.rxinv = id => { const r = S.rxs[id]; if (!r) return; const same = list('rxs').filter(x => x.patientId === r.patientId && x.pickedAt && r.pickedAt && Math.abs(x.pickedAt - r.pickedAt) < 60000); const b = rxInvoicePDF(same.length ? same : [r]); if (b) saveFile(`invoice-RX-${rxNo(r)}.pdf`, b, 'Invoice saved'); };
})();
