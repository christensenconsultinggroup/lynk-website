/* Dashboard cards for Lynk Pharmacy. Loaded after main.js. Shown at the top of the Owner dashboard. */
(function () {
  if (!window.LDASH) return; LDASH.app = 'pharmacy';
  const L = c => (typeof S !== 'undefined' && S[c]) ? Object.values(S[c]) : [];
  const n = v => +v || 0, T = () => LDASH.today(), fd = d => typeof fmtDate === 'function' ? fmtDate(d) : d;
  const drug = id => { const d = (S.drugs || {})[id]; return d ? `${d.name} ${d.strength || ''}`.trim() : 'Unknown drug'; };
  const pt = id => { const p = (S.patients || {})[id]; return p ? `${p.first || ''} ${p.last || ''}`.trim() : ''; };
  const emp = id => ((S.employees || {})[id] || {}).name || 'Employee';
  const doc = id => { const p = (S.prescribers || {})[id]; return p ? (p.name || `${p.first || ''} ${p.last || ''}`.trim()) : 'Unknown prescriber'; };
  const rxs = () => L('rxs').filter(r => !['cancelled', 'void', 'transferred'].includes(r.status));
  const rxRev = r => n((r.price || {}).total);
  const ordOwing = o => (o.lines || []).reduce((s, l) => s + Math.max(0, n(l.qty) - n(l.recv)) * n(l.cost), 0);
  const ordOpen = () => L('orders').filter(o => !['received', 'cancelled', 'closed'].includes(o.status) && ordOwing(o) > 0.005);
  const rej = () => L('claims').filter(c => c.status === 'rejected' && !c.fixed && !c.resolved);
  const W = [
    { k: 'rxcount', g: 'Dispensing', t: 'Prescriptions filled', type: 'stat', size: 's', go: '#workflow', def: 1, run: R => LDASH.count(rxs(), r => r.created, R) },
    { k: 'rxrev', g: 'Sales', t: 'Prescription sales', d: 'Drug cost, markup and fees', type: 'stat', size: 's', money: 1, go: '#reports', def: 1, run: R => LDASH.stat(rxs(), r => r.created, rxRev, R) },
    { k: 'fs', g: 'Sales', t: 'Front-store sales', type: 'stat', size: 's', money: 1, go: '#pos', def: 1, run: R => LDASH.stat(L('sales'), s => s.t, s => n(s.total), R) },
    { k: 'ordowe', g: 'Ordering', t: 'Owing on wholesaler orders', d: 'Ordered and not received yet', type: 'stat', size: 's', money: 1, asOf: 1, go: '#ordering', def: 1,
      run: () => { const o = ordOpen(); return { v: o.reduce((s, x) => s + ordOwing(x), 0), note: `${o.length} order${o.length === 1 ? '' : 's'} open` }; } },
    { k: 'salesChart', g: 'Sales', t: 'Sales over time', d: 'Prescriptions and front store', type: 'bars', size: 'm', money: 1, def: 1,
      run: R => ({ series: [{ name: 'Prescriptions', values: R.sumBy(rxs(), r => r.created, rxRev) }, { name: 'Front store', values: R.sumBy(L('sales'), s => s.t, s => n(s.total)) }] }) },
    { k: 'rxChart', g: 'Dispensing', t: 'Prescriptions per day', type: 'line', size: 'm', def: 1, run: R => ({ series: [{ name: 'Prescriptions', values: R.sumBy(rxs(), r => r.created, () => 1) }] }) },
    { k: 'topdrugs', g: 'Dispensing', t: 'Most dispensed drugs', type: 'hbar', size: 'm', go: '#inventory', def: 1, run: R => ({ rows: R.top(rxs().filter(r => R.inR(r.created)), r => drug(r.drugId), () => 1, 8) }) },
    { k: 'topprod', g: 'Sales', t: 'Top front-store products', type: 'hbar', size: 'm', money: 1, go: '#pos', run: R => ({ rows: R.top(L('sales').filter(s => R.inR(s.t)).flatMap(s => s.lines || []), l => l.name, l => n(l.qty) * n(l.price), 8) }) },
    { k: 'topdocs', g: 'Dispensing', t: 'Top prescribers', type: 'hbar', size: 'm', go: '#clinics', run: R => ({ rows: R.top(rxs().filter(r => R.inR(r.created)), r => doc(r.prescriberId), () => 1, 8) }) },
    { k: 'staffsales', g: 'Team', t: 'Top sellers at the till', d: 'Front-store sales by staff member', type: 'hbar', size: 'm', money: 1, run: R => ({ rows: R.top(L('sales').filter(s => R.inR(s.t)), s => (S.employees || {})[s.by] ? emp(s.by) : (s.by === 'local' ? 'This device' : s.by || 'Unknown'), s => n(s.total), 8) }) },
    { k: 'ordvendor', g: 'Ordering', t: 'Orders owing, by wholesaler', type: 'hbar', size: 'm', money: 1, asOf: 1, go: '#ordering', run: () => ({ rows: LDASH.range('year').top(ordOpen(), o => o.wholesaler || 'Wholesaler', ordOwing, 8) }) },
    { k: 'claimsrej', g: 'Billing', t: 'Rejected claims to fix', type: 'list', size: 'm', asOf: 1, go: '#claims', def: 1,
      run: () => ({ items: rej().sort((a, b) => b.t - a.t).map(c => ({ t: `Rx ${c.num || ''} · ${pt(c.patientId)}`, d: `${c.payer || ''} · ${c.code || ''} ${c.msg || ''}`.trim(), lvl: Date.now() - c.t > 3 * 864e5 ? 'high' : 'med', go: '#claims' })), empty: 'No rejected claims.' }) },
    { k: 'incidents', g: 'Quality', t: 'Incidents to resolve', d: 'Errors and near misses still open', type: 'list', size: 'm', asOf: 1, go: '#ops', def: 1,
      run: () => ({ items: L('incidents').filter(i => i.status !== 'closed').map(i => ({ t: `${i.type || 'Incident'}: ${i.category || ''}`, d: `${fd(i.date)}${i.stage ? ' · ' + i.stage : ''}${i.harm ? ' · harm: ' + i.harm : ''}`, lvl: i.harm && i.harm !== 'None' ? 'high' : 'med', go: '#ops' })), empty: 'No open incidents.' }) },
    { k: 'timeoff', g: 'Team', t: 'Time-off requests', type: 'list', size: 'm', asOf: 1, go: '#employees', def: 1,
      run: () => ({ items: L('timeoff').filter(x => ['pending', 'requested'].includes(x.status)).map(x => ({ t: `${emp(x.empId)}: ${x.type || 'time off'}`, d: `${fd(x.from)}${x.to && x.to !== x.from ? ' to ' + fd(x.to) : ''}${x.days ? ' · ' + x.days + ' day' + (x.days > 1 ? 's' : '') : ''}${x.note ? ' · ' + x.note : ''}`, lvl: x.from <= LDASH.add(T(), 7) ? 'med' : 'low', go: '#employees' })), empty: 'No requests waiting.' }) },
    { k: 'lowstock', g: 'Ordering', t: 'Below reorder point', type: 'list', size: 'm', asOf: 1, go: '#ordering', def: false,
      run: () => ({ items: L('drugs').filter(d => n(d.reorder) && n(d.onHand) < n(d.reorder)).map(d => ({ t: drug(d.id), d: `${n(d.onHand)} on hand · reorder at ${n(d.reorder)}`, lvl: n(d.onHand) <= 0 ? 'high' : 'med', go: '#ordering' })), empty: 'Stock is above reorder points.' }) },
    { k: 'attn', g: 'Messages', t: 'Needs attention', type: 'list', size: 'l', asOf: 1, def: 1,
      run: () => { const a = [], c = (x, f) => x.length && a.push(f(x));
        c(rxs().filter(r => r.status === 'check'), x => ({ t: `${x.length} prescription${x.length > 1 ? 's' : ''} waiting for the pharmacist check`, lvl: 'high', go: '#workflow' }));
        c(rxs().filter(r => r.status === 'hold'), x => ({ t: `${x.length} prescription${x.length > 1 ? 's' : ''} on hold`, d: x.slice(0, 4).map(r => 'Rx ' + r.num).join(', '), lvl: 'med', go: '#workflow' }));
        c(rej(), x => ({ t: `${x.length} rejected claim${x.length > 1 ? 's' : ''} to fix`, lvl: 'high', go: '#claims' }));
        c(L('incidents').filter(i => i.status !== 'closed'), x => ({ t: `${x.length} incident${x.length > 1 ? 's' : ''} still open`, lvl: 'med', go: '#ops' }));
        c(L('orders').filter(o => o.status === 'sent' && o.due && o.due <= T()), x => ({ t: `${x.length} wholesaler order${x.length > 1 ? 's' : ''} due today or late`, d: x.map(o => 'PO ' + o.po).join(', '), lvl: 'med', go: '#ordering' }));
        c(L('timeoff').filter(x => ['pending', 'requested'].includes(x.status)), x => ({ t: `${x.length} time-off request${x.length > 1 ? 's' : ''} to approve`, lvl: 'low', go: '#employees' }));
        c(L('employees').filter(e => e.licExp && e.licExp <= LDASH.add(T(), 60)), x => ({ t: `${x.length} staff licence${x.length > 1 ? 's' : ''} expiring within 60 days`, d: x.map(e => e.name).join(', '), lvl: 'med', go: '#employees' }));
        c(L('drugs').filter(d => n(d.reorder) && n(d.onHand) < n(d.reorder)), x => ({ t: `${x.length} drug${x.length > 1 ? 's' : ''} below reorder point`, lvl: 'low', go: '#ordering' }));
        return { items: a, empty: 'All clear.' }; } }
  ];
  LDASH.reg(W);
  if (typeof renderOwner === 'function') {
    const o = renderOwner; const w = function () { o.apply(this, arguments); const b = document.getElementById('ow-body'); if (!b) return; const box = document.createElement('div'); box.id = 'ow-dash'; b.prepend(box); LDASH.mount(box); };
    window.renderOwner = renderOwner = w; if (typeof VIEWS !== 'undefined') VIEWS.owner = w;
  }
  if (typeof soon === 'function') soon();
})();
