/* Time-off year view for Lynk Clinic (Schedule → Time off). Time off is kept as vacation, sick or off days on the staff rota. */
(function () {
  const K2 = { vac: 'vac', sick: 'sick', off: 'other' }, K1 = { vac: 'vac', sick: 'sick', pers: 'off', other: 'off' };
  const names = () => { const m = new Map(); for (const p of list('providers')) m.set(p.name, ({ md: 'Physician', np: 'Nurse practitioner' })[p.type] || ''); for (const s of list('shifts')) if (s.name && !m.has(s.name)) m.set(s.name, (typeof STAFF_ROLE !== 'undefined' && STAFF_ROLE[s.role]) || s.role || ''); return [...m].sort((a, b) => a[0].localeCompare(b[0])); };
  window.TEAM_AD = {
    people: () => names().map(([n, r]) => ({ id: n, name: n, role: r })),
    offs: () => list('shifts').filter(s => s.kind && s.kind !== 'work').map(s => ({ id: s.id, pid: s.name, kind: K2[s.kind] || 'other', label: ({ vac: 'Vacation', sick: 'Sick', off: 'Off' })[s.kind] || s.kind, from: s.date, to: s.date, days: 1, status: s.status || 'approved', note: s.note || '' })),
    allow: p => { const a = (S.cfg.teamAllow || {})[p.id]; return a || { vac: +(S.cfg.vacDefault ?? 15), sick: +(S.cfg.sickDefault ?? 6), pers: 0 }; },
    setAllow: (id, a) => { saveCfg({ teamAllow: { ...(S.cfg.teamAllow || {}), [id]: a } }); audit('Time-off allowance changed', `${id}: ${a.vac} vacation, ${a.sick} sick`); toast('Allowance saved'); },
    edit: o => ACT.shift(o.id),
    create: r => { const last = list('shifts').filter(s => s.name === r.pid).sort((a, b) => String(b.date).localeCompare(a.date))[0] || {}; let n = 0;
      for (let d = r.from; d <= r.to; d = addDays(d, 1)) { const w = parseYmd(d).getDay(); if (!w || w === 6) continue; save('shifts', { id: uid(), name: r.pid, role: last.role || '', date: d, kind: K1[r.kind] || 'off', start: '', end: '', siteId: last.siteId || 'main', status: r.status, note: r.note, t: Date.now() }); if (++n > 120) break; }
      audit('Time off added', `${r.pid} ${r.from} to ${r.to}`); toast(`${n} day${n === 1 ? '' : 's'} added to the rota`); },
    unitNote: 'in days on the staff rota'
  };
  if (typeof xtab === 'function') xtab('schedule', 'off', 'Time off (year)', el => LTEAM.year(el, TEAM_AD));
})();
/* Staff pay stubs for Clinic (Schedule → Staff pay): hours come from worked shifts on the staff rota, rates are set here.
   Taxes are estimates from lynk-paytax.js; this is not a payroll run. Physician payouts stay under Reports → Provider payouts. */
(function () {
  if (typeof xtab !== 'function') return;
  const hm = t => { const [h, m] = String(t || '').split(':').map(Number); return (h || 0) + (m || 0) / 60; };
  const dur = s => { let d = hm(s.end) - hm(s.start); if (d < 0) d += 24; return Math.max(0, d - (+s.brk || 0) / 60); };
  const per = () => { const v = JSON.parse(localStorage.getItem('lynk.cpay') || '{}'); const t = today(), d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7); const f = v.from || ymdL(d); return { from: f, to: v.to || addDays(f, 13) }; };
  const ymdL = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const pay = () => S.cfg.staffPay || {};
  function rows(P) { const m = new Map(); for (const s of list('shifts')) { if ((s.kind && s.kind !== 'work') || !s.name || s.date < P.from || s.date > P.to) continue; const r = m.get(s.name) || { name: s.name, role: s.role, hrs: 0, n: 0 }; r.hrs += dur(s); r.n++; m.set(s.name, r); } return [...m.values()].sort((a, b) => a.name.localeCompare(b.name)); }
  function render(el) {
    const P = per(), rs = rows(P), cfg = pay();
    el.innerHTML = `<div class="row" style="gap:8px;align-items:end;flex-wrap:wrap;margin-bottom:12px"><div><label for="cp-from">From</label><input type="date" id="cp-from" value="${P.from}" style="width:auto"></div><div><label for="cp-to">To</label><input type="date" id="cp-to" value="${P.to}" style="width:auto"></div><span class="note">Hours are worked shifts on the staff rota in this period, minus breaks.</span></div>
      <div class="scroll"><table class="lt-tb"><thead><tr><th>Staff</th><th class="num">Shifts</th><th class="num">Hours</th><th class="num">Hourly rate</th><th class="num">Gross (est.)</th><th></th></tr></thead><tbody>
      ${rs.map(r => { const rate = +((cfg[r.name] || {}).rate) || 0; return `<tr><td><b>${esc(r.name)}</b><div class="note">${esc((typeof STAFF_ROLE !== 'undefined' && STAFF_ROLE[r.role]) || r.role || '')}</div></td><td class="num">${r.n}</td><td class="num">${r.hrs.toFixed(2)}</td><td class="num"><input type="number" step="0.01" min="0" data-cprate="${esc(r.name)}" value="${rate || ''}" placeholder="0.00" style="width:100px;text-align:right" aria-label="Hourly rate for ${esc(r.name)}"></td><td class="num">${rate ? money(rate * r.hrs) : '—'}</td><td><button class="btn sm" data-cpstub="${esc(r.name)}" ${rate ? '' : 'disabled title="Enter an hourly rate first"'}>Pay stub</button></td></tr>`; }).join('') || '<tr><td colspan="6">No worked shifts in this period. Add shifts under Staff rota.</td></tr>'}</tbody></table></div>
      <p class="note">Pay stubs show estimated taxes and contributions for each person's country and province or state (CPP, EI, federal and provincial tax in Canada; Social Security, Medicare, federal and state tax in the US; and so on). They are not a payroll run: pay and remit through a payroll provider or Lynk Books.</p>`;
    el.onchange = e => { if (e.target.id === 'cp-from' || e.target.id === 'cp-to') { localStorage.setItem('lynk.cpay', JSON.stringify({ from: el.querySelector('#cp-from').value, to: el.querySelector('#cp-to').value })); render(el); }
      const n = e.target.dataset.cprate; if (n != null) { saveCfg({ staffPay: { ...pay(), [n]: { ...(pay()[n] || {}), rate: +e.target.value || 0 } } }); render(el); } };
    el.onclick = e => { const b = e.target.closest('[data-cpstub]'); if (!b) return; const n = b.dataset.cpstub, r = rows(per()).find(x => x.name === n), c = pay()[n] || {}, rate = +c.rate || 0;
      const prov = list('providers').find(p => p.name === n) || {};
      LPAYTAX.stubDlg({ name: n, role: (typeof STAFF_ROLE !== 'undefined' && STAFF_ROLE[r.role]) || r.role || '', email: prov.email || c.email || '', from: per().from, to: per().to, earnings: [{ what: 'Hours worked', hrs: +r.hrs.toFixed(2), rate, amt: Math.round(rate * r.hrs * 100) / 100 }], tax: c.tax || { freq: 'biweekly' }, money, fmtDate,
        remember: t => saveCfg({ staffPay: { ...pay(), [n]: { ...(pay()[n] || {}), tax: t } } }) }); };
  }
  xtab('schedule', 'pay', 'Staff pay', render);
})();
