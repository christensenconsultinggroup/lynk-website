/* Dashboard cards for Lynk Clinic EMR. Loaded after main.js. Shown as the first view of Today (Dashboard tab). */
(function () {
  if (!window.LDASH) return; LDASH.app = 'clinic';
  const L = c => (typeof S !== 'undefined' && S[c]) ? Object.values(S[c]) : [];
  const n = v => +v || 0, T = () => LDASH.today(), fd = d => typeof fmtDate === 'function' ? fmtDate(d) : d;
  const prov = id => ((S.providers || {})[id] || {}).name || 'Unassigned';
  const pt = id => { const p = (S.patients || {})[id]; return p ? `${p.first || ''} ${p.last || ''}`.trim() : ''; };
  const visits = () => L('appts').filter(a => !['cancelled'].includes(a.status));
  const seen = () => L('appts').filter(a => ['done', 'arrived', 'room'].includes(a.status));
  const fee = c => (c.items || []).reduce((s, i) => s + n(i.fee) * (n(i.units) || 1), 0);
  const claims = () => L('claims').filter(c => !['void', 'draft'].includes(c.status));
  const paidOn = id => L('payments').filter(p => p.claimId === id).reduce((s, p) => s + n(p.amount), 0);
  const owing = c => c.status === 'paid' ? 0 : Math.max(0, fee(c) - paidOn(c.id));
  const W = [
    { k: 'visits', g: 'Visits', t: 'Patients seen', type: 'stat', size: 's', go: '#schedule', def: 1, run: R => LDASH.count(seen(), a => a.date, R) },
    { k: 'billed', g: 'Billing', t: 'Billed', d: 'Claims and invoices for visits', type: 'stat', size: 's', money: 1, go: '#billing', def: 1, run: R => LDASH.stat(claims(), c => c.date, fee, R) },
    { k: 'collected', g: 'Billing', t: 'Collected', type: 'stat', size: 's', money: 1, go: '#billing', def: 1, run: R => LDASH.stat(L('payments'), p => p.date, p => n(p.amount), R) },
    { k: 'owing', g: 'Billing', t: 'Still owing', d: 'Billed and not paid yet', type: 'stat', size: 's', money: 1, asOf: 1, go: '#billing', def: 1,
      run: () => { const o = claims().filter(c => owing(c) > 0.005); return { v: o.reduce((s, c) => s + owing(c), 0), note: `${o.length} claim${o.length === 1 ? '' : 's'} open · ${o.filter(c => c.status === 'rejected').length} rejected` }; } },
    { k: 'noshow', g: 'Visits', t: 'No-shows', type: 'stat', size: 's', lowGood: 1, go: '#schedule', run: R => LDASH.count(L('appts').filter(a => a.status === 'noshow'), a => a.date, R) },
    { k: 'visitChart', g: 'Visits', t: 'Visits over time', type: 'bars', size: 'm', def: 1, run: R => ({ series: [{ name: 'Visits', values: R.sumBy(visits(), a => a.date, () => 1) }] }) },
    { k: 'money', g: 'Billing', t: 'Billed and collected', type: 'line', size: 'm', money: 1, def: 1,
      run: R => ({ series: [{ name: 'Billed', values: R.sumBy(claims(), c => c.date, fee) }, { name: 'Collected', values: R.sumBy(L('payments'), p => p.date, p => n(p.amount)) }] }) },
    { k: 'byprov', g: 'Visits', t: 'Visits by provider', type: 'hbar', size: 'm', go: '#schedule', def: 1, run: R => ({ rows: R.top(visits().filter(a => R.inR(a.date)), a => prov(a.providerId), () => 1, 8) }) },
    { k: 'billprov', g: 'Billing', t: 'Billing by provider', type: 'hbar', size: 'm', money: 1, go: '#billing', run: R => ({ rows: R.top(claims().filter(c => R.inR(c.date)), c => prov(c.providerId), fee, 8) }) },
    { k: 'reasons', g: 'Visits', t: 'Top reasons for visits', type: 'hbar', size: 'm', run: R => ({ rows: R.top(visits().filter(a => R.inR(a.date)), a => a.reason || a.type || 'Visit', () => 1, 8) }) },
    { k: 'labs', g: 'Clinical', t: 'Lab results to review', type: 'list', size: 'm', asOf: 1, go: '#labs', def: 1,
      run: () => ({ items: L('labs').filter(l => l.status === 'resulted').map(l => ({ t: `${pt(l.patientId)} · ${(l.tests || []).join(', ')}`, d: `resulted ${fd(l.resulted)} · ${prov(l.providerId)}`, lvl: (l.results || []).some(r => r.flag) ? 'high' : 'med', go: '#labs' })), empty: 'No results waiting.' }) },
    { k: 'refs', g: 'Clinical', t: 'Referrals waiting', type: 'list', size: 'm', asOf: 1, go: '#referrals', run: () => ({ items: L('refs').filter(r => ['sent', 'pending', 'draft'].includes(r.status)).map(r => ({ t: `${pt(r.patientId)} → ${r.specialty || r.to}`, d: `${r.status} · ${fd(r.date)}${r.urgency ? ' · ' + r.urgency : ''}`, lvl: r.urgency === 'urgent' ? 'high' : 'low', go: '#referrals' })), empty: 'No referrals waiting.' }) },
    { k: 'rejected', g: 'Billing', t: 'Claims to fix', type: 'list', size: 'm', asOf: 1, go: '#billing', def: 1, run: () => ({ items: L('claims').filter(c => c.status === 'rejected').map(c => ({ t: `${pt(c.patientId)} · ${fd(c.date)}`, d: c.reason || 'Rejected', lvl: 'high', go: '#billing' })), empty: 'No rejected claims.' }) },
    { k: 'staffoff', g: 'Team', t: 'Staff time off', d: 'Vacation and leave on the staff schedule in the period', type: 'list', size: 'm', go: '#schedule', def: 1,
      run: R => ({ items: L('shifts').filter(s => s.kind && s.kind !== 'work' && R.inR(s.date)).map(s => ({ t: s.name || 'Staff', d: `${{ vac: 'Vacation', sick: 'Sick', off: 'Off', stat: 'Holiday' }[s.kind] || s.kind} · ${fd(s.date)}`, go: '#schedule' })), empty: 'Nobody is off in this period.' }) },
    { k: 'attn', g: 'Messages', t: 'Needs attention', type: 'list', size: 'l', asOf: 1, def: 1,
      run: () => { const a = [], c = (x, f) => x.length && a.push(f(x));
        c(L('labs').filter(l => l.status === 'resulted'), x => ({ t: `${x.length} lab result${x.length > 1 ? 's' : ''} to review`, lvl: 'high', go: '#labs' }));
        c(L('inbox').filter(m => m.status === 'open'), x => ({ t: `${x.length} message${x.length > 1 ? 's' : ''} in the inbox`, d: x.slice(0, 2).map(m => m.from).join(', '), lvl: 'med', go: '#inbox' }));
        c(L('tasks').filter(t => !t.done && t.due && t.due <= T()), x => ({ t: `${x.length} task${x.length > 1 ? 's' : ''} due today or late`, d: x.slice(0, 2).map(t => t.text).join(' · '), lvl: 'med', go: '#inbox' }));
        c(L('notes').filter(nn => nn.status !== 'signed'), x => ({ t: `${x.length} visit note${x.length > 1 ? 's' : ''} not signed`, lvl: 'med', go: '#schedule' }));
        c(L('claims').filter(cl => cl.status === 'rejected'), x => ({ t: `${x.length} rejected claim${x.length > 1 ? 's' : ''}`, lvl: 'high', go: '#billing' }));
        c(L('claims').filter(cl => cl.status === 'ready'), x => ({ t: `${x.length} claim${x.length > 1 ? 's' : ''} ready to submit`, lvl: 'low', go: '#billing' }));
        c(L('appts').filter(ap => ap.date === T() && ap.status === 'booked'), x => ({ t: `${x.length} appointment${x.length > 1 ? 's' : ''} still to come today`, lvl: 'low', go: '#today' }));
        return { items: a, empty: 'All clear.' }; } }
  ];
  LDASH.reg(W);
  if (typeof xtab === 'function') { xtab('today', 'dash', 'Dashboard', d => LDASH.mount(d)); if (typeof SEG !== 'undefined' && !SEG.today) SEG.today = 'dash'; }
  if (typeof soon === 'function') soon();
})();
