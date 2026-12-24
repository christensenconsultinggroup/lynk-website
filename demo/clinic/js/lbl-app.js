/* What Lynk Clinic can print as labels: chart labels, specimen labels, patient and referral address labels. */
(function () {
  const pn = p => p ? `${String(p.last || '').toUpperCase()}, ${p.first || ''}` : '';
  const PT = id => (S.patients || {})[id];
  const idl = p => [p.dob ? 'DOB ' + p.dob : '', p.sex || '', p.hin ? 'HIN ' + p.hin + (p.hinProv ? ' ' + p.hinProv : '') : ''].filter(Boolean).join(' · ');
  function sources() { return [
    { k: 'chart', label: 'Chart and requisition labels', stock: 'av5160', rows: () => list('patients').sort((a, b) => String(a.last).localeCompare(b.last)).map(p => ({ id: p.id, title: pn(p), lines: [idl(p), p.phone || ''], barcode: (p.hin || p.id).replace(/\W/g, ''), search: pn(p) + ' ' + (p.hin || '') })) },
    { k: 'spec', label: 'Specimen labels (lab orders)', stock: 't225', rows: () => list('labs').sort((a, b) => String(b.ordered).localeCompare(a.ordered)).map(l => { const p = PT(l.patientId) || {}; return { id: l.id, title: pn(p), lines: [idl(p).split(' · ').slice(0, 2).join(' · '), `${(l.tests || []).join(', ')} · ${l.ordered || ''}`], barcode: 'L' + l.id.slice(-9).toUpperCase(), search: pn(p) + ' ' + (l.tests || []).join(' '), qty: Math.max(1, (l.tests || []).length) }; }), note: 'Check specimen labels against the patient (two identifiers) at the time of collection.' },
    { k: 'addr', label: 'Patient address labels', stock: 'av5160', rows: () => list('patients').map(p => ({ id: p.id, title: `${p.first || ''} ${p.last || ''}`.trim(), lines: LLBL.addrLines(p.addr, [p.city, p.prov, p.postal].filter(Boolean).join(' ')), search: pn(p) })) },
    { k: 'ref', label: 'Referral envelope labels', stock: 'av5160', from: true, rows: () => list('refs').map(r => ({ id: r.id, title: r.to || r.specialty, lines: [r.specialty || '', 'Re: ' + pn(PT(r.patientId)), r.urgency === 'urgent' ? 'URGENT' : ''], small: 'From: ' + [S.cfg.name, S.cfg.phone].filter(Boolean).join(' · '), search: (r.to || '') + ' ' + (r.specialty || '') })), note: 'Labels show the patient name: use them only on sealed envelopes.' }
  ]; }
  ACT.labels = k => { if (window.LLBL) LLBL.open({ title: 'Print labels', sources: sources(), source: k || 'chart' }); };
})();
