/* Dashboard cards for Lynk Supply and Lynk Books (same data model). Loaded after lynk-dash.js. */
(function () {
  if (!window.LDASH) return;
  const isBooks = typeof renderClient === 'function' && typeof renderFirm === 'function';
  LDASH.app = isBooks ? 'books' : 'supply';
  const L = c => (typeof S !== 'undefined' && S[c]) ? Object.values(S[c]) : [];
  const n = v => +v || 0;
  const T = () => LDASH.today();
  const live = i => !['void', 'draft', 'pending', 'cancelled'].includes(i.status);
  const sales = () => L('invoices').filter(i => live(i));
  const sign = i => i.kind === 'credit' ? -1 : 1;
  const net = i => sign(i) * (typeof invTot === 'function' ? invTot(i).net : (i.lines || []).reduce((s, l) => s + n(l.qty) * n(l.price), 0));
  const cogs = i => sign(i) * (i.lines || []).reduce((s, l) => s + n(l.qty) * n(l.cost), 0);
  const open = i => typeof invOpen === 'function' ? invOpen(i) : 0;
  const bOpen = b => typeof billOpen === 'function' ? billOpen(b) : 0;
  const bTot = b => typeof billTot === 'function' ? billTot(b).net : (b.lines || []).reduce((s, l) => s + n(l.qty) * n(l.price), 0);
  const cust = id => ((S.customers || {})[id] || {}).name || 'Unknown customer';
  const supp = id => ((S.suppliers || {})[id] || {}).name || 'Unknown vendor';
  const rep = i => i.rep || ((S.customers || {})[i.customerId] || {}).rep || '';
  const iname = id => { const it = (S.items || {})[id]; return it ? [it.name, it.strength].filter(Boolean).join(' ') : ''; };
  const poOwing = p => (p.lines || []).reduce((s, l) => s + Math.max(0, n(l.qty) - n(l.recv)) * n(l.price), 0);
  const poOpen = () => L('pos').filter(p => ['sent', 'partial', 'confirmed', 'approved', 'draft'].includes(p.status) && poOwing(p) > 0.005);
  const emp = id => ((S.emps || {})[id] || {}).name || 'Employee';
  const fd = d => typeof fmtDate === 'function' ? fmtDate(d) : d;
  const W = [
    { k: 'sales', g: 'Sales', t: 'Sales', d: 'Invoiced before tax, credits taken off', type: 'stat', size: 's', money: 1, go: '#sell', def: 1,
      run: R => LDASH.stat(sales(), i => i.date, net, R) },
    { k: 'gm', g: 'Sales', t: 'Gross margin', d: 'Sales minus the cost of what was sold', type: 'stat', size: 's', pct: 1,
      run: R => { const a = sales().filter(i => R.inR(i.date)), p = sales().filter(i => R.inP(i.date)); const m = x => { const s = x.reduce((t, i) => t + net(i), 0); return s ? (s - x.reduce((t, i) => t + cogs(i), 0)) / s * 100 : null; }; return { v: m(a), prev: m(p) }; }, def: !isBooks },
    { k: 'ar', g: 'Money owed', t: 'Customers owe you', d: 'Open invoices right now', type: 'stat', size: 's', money: 1, asOf: 1, go: isBooks ? '#client' : '#sell', def: 1,
      run: () => { const o = sales().filter(i => open(i) > 0.005); const od = o.filter(i => i.due && i.due < T()); return { v: o.reduce((s, i) => s + open(i), 0), note: `${o.length} open · ${typeof cur === 'function' ? cur(od.reduce((s, i) => s + open(i), 0)) : ''} overdue` }; } },
    { k: 'poowe', g: 'Purchasing', t: 'Owing on purchase orders', d: 'Ordered from vendors and not received yet', type: 'stat', size: 's', money: 1, asOf: 1, go: '#buy', def: !isBooks,
      run: () => { const o = poOpen(); return { v: o.reduce((s, p) => s + poOwing(p), 0), note: `${o.length} purchase order${o.length === 1 ? '' : 's'} open` }; } },
    { k: 'ap', g: 'Money owed', t: 'You owe vendors', d: 'Open bills right now', type: 'stat', size: 's', money: 1, asOf: 1, go: isBooks ? '#client' : '#buy', def: isBooks,
      run: () => { const o = L('bills').filter(b => bOpen(b) > 0.005); const d7 = o.filter(b => b.due && b.due <= LDASH.add(T(), 7)); return { v: o.reduce((s, b) => s + bOpen(b), 0), note: `${d7.length} due within 7 days` }; } },
    { k: 'salesChart', g: 'Sales', t: 'Sales over time', type: 'bars', size: 'm', money: 1, def: 1,
      run: R => ({ series: [{ name: 'Sales', values: R.sumBy(sales(), i => i.date, net) }] }) },
    { k: 'salesPurch', g: 'Sales', t: 'Sales and purchases', d: 'Invoices against vendor bills', type: 'line', size: 'm', money: 1, def: isBooks,
      run: R => ({ series: [{ name: 'Sales', values: R.sumBy(sales(), i => i.date, net) }, { name: 'Purchases', values: R.sumBy(L('bills').filter(b => b.status !== 'void'), b => b.date, bTot) }] }) },
    { k: 'reps', g: 'Sales', t: 'Top sales reps', d: 'Sales by the rep on each invoice or customer', type: 'hbar', size: 'm', money: 1, def: 1, go: isBooks ? '#comm' : '#staff',
      run: R => ({ rows: R.top(sales().filter(i => R.inR(i.date)), i => rep(i) || 'No rep', net, 8) }) },
    { k: 'topcust', g: 'Sales', t: 'Top customers', type: 'hbar', size: 'm', money: 1, go: '#customers',
      run: R => ({ rows: R.top(sales().filter(i => R.inR(i.date)), i => cust(i.customerId), net, 8) }) },
    { k: 'topitems', g: 'Sales', t: 'Top items', d: 'Sales by item', type: 'hbar', size: 'm', money: 1, go: '#inv', def: false,
      run: R => ({ rows: R.top(sales().filter(i => R.inR(i.date)).flatMap(i => (i.lines || []).map(l => ({ ...l, s: sign(i) }))), l => iname(l.itemId) || l.desc || 'Other', l => l.s * n(l.qty) * n(l.price), 8) }) },
    { k: 'aging', g: 'Money owed', t: 'What customers owe, by age', d: 'Open invoices by days past due', type: 'hbar', size: 'm', money: 1, asOf: 1, go: isBooks ? '#client' : '#sell', def: isBooks,
      run: () => { const b = [['Not due yet', 0], ['1–30 days late', 0], ['31–60 days late', 0], ['61–90 days late', 0], ['Over 90 days late', 0]]; const t = LDASH.today();
        for (const i of sales()) { const o = open(i); if (o <= 0.005) continue; const late = i.due ? Math.round((new Date(t) - new Date(i.due)) / 864e5) : 0; b[late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : late <= 90 ? 3 : 4][1] += o; } return { rows: b }; } },
    { k: 'povendor', g: 'Purchasing', t: 'Purchase orders owing, by vendor', type: 'hbar', size: 'm', money: 1, asOf: 1, go: '#buy', def: !isBooks,
      run: () => ({ rows: LDASH.range('year').top(poOpen(), p => supp(p.supplierId), poOwing, 8) }) },
    { k: 'apvendor', g: 'Purchasing', t: 'Bills owing, by vendor', type: 'hbar', size: 'm', money: 1, asOf: 1, go: isBooks ? '#vendors' : '#buy',
      run: () => ({ rows: LDASH.range('year').top(L('bills').filter(b => bOpen(b) > 0.005), b => supp(b.supplierId), bOpen, 8) }) },
    { k: 'quality', g: 'Quality', t: 'Quality records to resolve', d: 'Open deviations, CAPA, complaints and change controls', type: 'list', size: 'm', asOf: 1, go: '#quality', def: !isBooks && !!L('qe').length,
      run: () => ({ items: L('qe').filter(e => e.status !== 'closed').sort((a, b) => String(a.due || '9').localeCompare(b.due || '9')).map(e => ({ t: `${e.no || ''} ${e.title || e.type || ''}`.trim(), d: `${e.status || 'open'}${e.owner ? ' · ' + e.owner : ''}${e.due ? ' · due ' + fd(e.due) : ''}`, lvl: e.due && e.due < T() ? 'high' : e.due && e.due <= LDASH.add(T(), 7) ? 'med' : 'low', go: '#quality' })), empty: 'No open quality records.' }) },
    { k: 'qcount', g: 'Quality', t: 'Quality records opened', type: 'stat', size: 's', lowGood: 1, go: '#quality', def: false,
      run: R => LDASH.count(L('qe'), e => e.opened || e.t, R) },
    { k: 'expiring', g: 'Quality', t: 'Stock expiring within 90 days', type: 'list', size: 'm', asOf: 1, go: '#inv', def: false,
      run: () => ({ items: L('lots').filter(l => l.exp && l.exp <= LDASH.add(T(), 90) && (typeof lotQty !== 'function' || lotQty(l.id) > 0)).sort((a, b) => a.exp.localeCompare(b.exp)).map(l => ({ t: `${iname(l.itemId)} · lot ${l.no}`, d: `expires ${fd(l.exp)}${typeof lotQty === 'function' ? ' · ' + lotQty(l.id) + ' on hand' : ''}`, lvl: l.exp < T() ? 'high' : l.exp <= LDASH.add(T(), 30) ? 'med' : 'low', go: '#inv' })), empty: 'Nothing expires in the next 90 days.' }) },
    { k: 'timeoff', g: 'Team', t: 'Time-off requests', d: 'Vacation, sick and personal days waiting for a decision', type: 'list', size: 'm', asOf: 1, go: '#staff', def: 1,
      run: () => ({ items: L('leave').filter(l => l.status === 'requested').sort((a, b) => String(a.from || a.date).localeCompare(b.from || b.date)).map(l => ({ t: `${emp(l.empId)}: ${l.kind || l.type || 'time off'}`, d: `${fd(l.from || l.date)}${l.to && l.to !== l.from ? ' to ' + fd(l.to) : ''}${l.days ? ' · ' + l.days + ' day' + (l.days > 1 ? 's' : '') : l.hours ? ' · ' + l.hours + ' h' : ''}${l.note ? ' · ' + l.note : ''}`, lvl: (l.from || l.date) <= LDASH.add(T(), 7) ? 'med' : 'low', go: '#staff' })), empty: 'No requests waiting.' }) },
    { k: 'away', g: 'Team', t: 'Who is away', d: 'Approved time off in the period', type: 'list', size: 'm', go: '#hours', def: false,
      run: R => ({ items: L('leave').filter(l => l.status === 'approved' && (l.to || l.from || l.date) >= R.from && (l.from || l.date) <= R.to).map(l => ({ t: emp(l.empId), d: `${l.kind || 'time off'} · ${fd(l.from || l.date)}${l.to && l.to !== l.from ? ' to ' + fd(l.to) : ''}` })), empty: 'Nobody is away in this period.' }) },
    { k: 'attn', g: 'Messages', t: 'Needs attention', d: 'Short alerts that link to the record', type: 'list', size: 'l', asOf: 1, def: 1,
      run: () => { let a = [];
        if (typeof attention === 'function') a = attention().map(x => ({ t: x.t, d: [x.area, x.d].filter(Boolean).join(' · '), lvl: x.p, go: x.a === 'go' ? '#' + x.id : () => ACT[x.a] && ACT[x.a](x.id) }));
        else { const od = sales().filter(i => open(i) > 0.005 && i.due && i.due < T()); if (od.length) a.push({ t: `${od.length} overdue invoice${od.length > 1 ? 's' : ''}`, d: od.slice(0, 4).map(i => i.no).join(', '), lvl: 'high', go: '#client' });
          const bd = L('bills').filter(b => bOpen(b) > 0.005 && b.due && b.due <= LDASH.add(T(), 7)); if (bd.length) a.push({ t: `${bd.length} bill${bd.length > 1 ? 's' : ''} due within 7 days`, d: bd.slice(0, 4).map(b => b.ref || b.no).join(', '), lvl: 'med', go: '#client' });
          const lv = L('leave').filter(l => l.status === 'requested'); if (lv.length) a.push({ t: `${lv.length} time-off request${lv.length > 1 ? 's' : ''} to approve`, lvl: 'med', go: '#staff' });
          const dr = L('invoices').filter(i => i.status === 'draft'); if (dr.length) a.push({ t: `${dr.length} draft invoice${dr.length > 1 ? 's' : ''} to review`, lvl: 'low', go: '#client' }); }
        return { items: a, empty: 'All clear.' }; } }
  ];
  LDASH.reg(W);
  const TABS = [['dash', 'Dashboard'], ['sum', 'Summary'], ['docs', 'Documents'], ['notes', 'Notes']];
  if (isBooks && typeof renderClient === 'function') {
    const o = renderClient; const w = function () { const want = SEG.client == null ? 'dash' : SEG.client; o.apply(this, arguments); if (want === 'dash') SEG.client = 'dash'; const c = typeof curClient === 'function' && curClient(); if (!c) return;
      document.getElementById('client-seg').innerHTML = segHTML('client', TABS); if (SEG.client === 'dash') LDASH.mount(document.getElementById('client-body')); };
    window.renderClient = renderClient = w; if (typeof VIEWS !== 'undefined') VIEWS.client = w;
  } else if (typeof renderHome === 'function') {
    const o = renderHome; const w = function () { o.apply(this, arguments); if (!L('items').length && !L('invoices').length) return; const b = document.getElementById('home-body'); const box = document.createElement('div'); b.innerHTML = ''; b.appendChild(box); LDASH.mount(box); };
    window.renderHome = renderHome = w; if (typeof VIEWS !== 'undefined') VIEWS.home = w;
  }
  if (typeof soon === 'function') soon();
})();
