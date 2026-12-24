/* Dashboard cards for Lynk Sign. Loaded after main.js. Shown at the top of Home. */
(function () {
  if (!window.LDASH) return; LDASH.app = 'sign';
  const L = c => (typeof S !== 'undefined' && S[c]) ? Object.values(S[c]) : [];
  const T = () => LDASH.today(), fd = d => typeof fmtDate === 'function' ? fmtDate(d) : d;
  const envs = () => L('envelopes').filter(e => e.status !== 'draft');
  const sender = e => e.by || e.sender || e.from || e.owner || 'Unknown sender';
  const waiting = e => (e.recipients || []).filter(r => !['signed', 'done', 'declined'].includes(r.status)).map(r => r.name).join(', ');
  const W = [
    { k: 'sent', g: 'Documents', t: 'Sent for signature', type: 'stat', size: 's', go: '#docs', def: 1, run: R => LDASH.count(envs(), e => e.sentAt, R) },
    { k: 'done', g: 'Documents', t: 'Completed', type: 'stat', size: 's', go: '#docs', def: 1, run: R => LDASH.count(envs().filter(e => e.completedAt), e => e.completedAt, R) },
    { k: 'out', g: 'Documents', t: 'Out for signature', d: 'Waiting on someone right now', type: 'stat', size: 's', asOf: 1, go: '#docs', def: 1,
      run: () => { const o = envs().filter(e => e.status === 'out'); return { v: o.length, note: `${o.filter(e => e.expires && e.expires <= LDASH.add(T(), 7)).length} expire within 7 days` }; } },
    { k: 'speed', g: 'Documents', t: 'Average time to sign', type: 'stat', size: 's', hours: 1, lowGood: 1, def: 1,
      run: R => { const a = x => { const d = x.filter(e => e.completedAt && e.sentAt); return d.length ? d.reduce((s, e) => s + (e.completedAt - e.sentAt), 0) / d.length / 36e5 : null; }; const all = envs(); return { v: a(all.filter(e => R.inR(e.completedAt))), prev: a(all.filter(e => R.inP(e.completedAt))) }; } },
    { k: 'chart', g: 'Documents', t: 'Sent and completed', type: 'bars', size: 'm', def: 1,
      run: R => ({ series: [{ name: 'Sent', values: R.sumBy(envs(), e => e.sentAt, () => 1) }, { name: 'Completed', values: R.sumBy(envs().filter(e => e.completedAt), e => e.completedAt, () => 1) }] }) },
    { k: 'senders', g: 'Team', t: 'Top senders', type: 'hbar', size: 'm', def: 1, run: R => ({ rows: R.top(envs().filter(e => R.inR(e.sentAt)), sender, () => 1, 8) }) },
    { k: 'types', g: 'Documents', t: 'Most used documents', type: 'hbar', size: 'm', go: '#templates', run: R => ({ rows: R.top(envs().filter(e => R.inR(e.sentAt)), e => e.tplName || e.title, () => 1, 8) }) },
    { k: 'waiting', g: 'Documents', t: 'Waiting on signers', d: 'Oldest first', type: 'list', size: 'm', asOf: 1, go: '#docs', def: 1,
      run: () => ({ items: envs().filter(e => e.status === 'out').sort((a, b) => a.sentAt - b.sentAt).map(e => ({ t: e.title, d: `waiting on ${waiting(e) || 'signers'} · sent ${fd(LDASH.ds(e.sentAt))}`, lvl: e.expires && e.expires <= LDASH.add(T(), 3) ? 'high' : Date.now() - e.sentAt > 5 * 864e5 ? 'med' : 'low', go: () => { location.hash = 'doc'; if (typeof ACT !== 'undefined' && ACT.open) ACT.open(e.id); } })), empty: 'Nothing is waiting.' }) },
    { k: 'attn', g: 'Messages', t: 'Needs attention', type: 'list', size: 'l', asOf: 1, def: 1,
      run: () => { const a = [], c = (x, f) => x.length && a.push(f(x)); const out = envs().filter(e => e.status === 'out');
        c(out.filter(e => e.expires && e.expires <= LDASH.add(T(), 7)), x => ({ t: `${x.length} document${x.length > 1 ? 's' : ''} expire within 7 days`, d: x.slice(0, 3).map(e => e.title).join(', '), lvl: 'high', go: '#docs' }));
        c(out.filter(e => (e.recipients || []).some(r => r.status === 'sent' && Date.now() - (r.remindedAt || r.sentAt || e.sentAt) > (e.remindDays || 3) * 864e5)), x => ({ t: `${x.length} signer${x.length > 1 ? 's' : ''} due a reminder`, lvl: 'med', go: '#docs' }));
        c(L('envelopes').filter(e => e.status === 'declined'), x => ({ t: `${x.length} document${x.length > 1 ? 's' : ''} declined`, d: x.slice(0, 3).map(e => e.title).join(', '), lvl: 'med', go: '#docs' }));
        c(L('envelopes').filter(e => e.status === 'draft'), x => ({ t: `${x.length} draft${x.length > 1 ? 's' : ''} not sent yet`, lvl: 'low', go: '#docs' }));
        return { items: a, empty: 'All clear.' }; } }
  ];
  LDASH.reg(W);
  if (typeof renderHome === 'function') {
    const o = renderHome; const w = function () { o.apply(this, arguments); const b = document.getElementById('home-body'); if (!b || !L('envelopes').length) return; const st = b.querySelector(':scope > .stats'); if (st) st.remove(); const box = document.createElement('div'); b.prepend(box); LDASH.mount(box); };
    window.renderHome = renderHome = w; if (typeof VIEWS !== 'undefined') VIEWS.home = w;
  }
  if (typeof soon === 'function') soon();
})();
