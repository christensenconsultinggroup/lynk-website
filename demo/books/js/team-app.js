/* Time-off year view connector for Lynk Books (Employees → Schedule & time off → Year view). Leave is kept in hours per day; shown here in days. */
window.TEAM_AD = {
  people: () => actEmps().map(e => ({ id: e.id, name: e.name, role: e.job || '' })),
  offs: () => list('leave').filter(x => x.kind !== 'dt').map(x => { const e = S.emps[x.empId] || {}; const dh = +((+e.stdHrs || 2080) / 260).toFixed(2) || 8;
    return { id: x.id, pid: x.empId, kind: { vac: 'vac', sick: 'sick' }[x.kind] || 'other', label: LEAVE_K[x.kind] || x.kind, from: x.date, to: x.date, days: +((+x.hours || dh) / dh).toFixed(2), status: x.status, note: x.note || '' }; }),
  allow: p => { const e = S.emps[p.id]; return e ? { vac: +e.vacDays || 0, sick: +e.sickDays || 0, pers: +e.persDays || 0 } : null; },
  setAllow: (id, a) => { const e = S.emps[id]; save('emps', { ...e, vacDays: a.vac, sickDays: a.sick, persDays: a.pers }); audit('Time-off allowance changed', `${e.name}: ${a.vac} vacation, ${a.sick} sick, ${a.pers} personal`); toast('Allowance saved'); },
  edit: o => ACT.lvedit(o.id),
  add: (d, pid) => ACT.lvrange(pid),
  unitNote: 'in days (hours ÷ the employee\'s usual hours a day)'
};
