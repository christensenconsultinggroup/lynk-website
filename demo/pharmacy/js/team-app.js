/* Time-off year view connector for Lynk Pharmacy (Employees → Year calendar). */
window.TEAM_AD = {
  people: () => emps(curStore).map(e => ({ id: e.id, name: e.name, role: ({ rph: 'Pharmacist', tech: 'Technician', admin: 'Manager', cashier: 'Cashier' })[e.role] || e.role || '' })),
  offs: () => list('timeoff').map(o => ({ id: o.id, pid: o.empId, kind: { vacation: 'vac', sick: 'sick', personal: 'pers' }[o.type] || 'other', label: (OFF_TYPE[o.type] || [o.type])[0], from: o.from, to: o.to || o.from, days: +o.days || 0, status: o.status === 'pending' ? 'requested' : o.status === 'denied' ? 'declined' : o.status, note: o.note || '' })),
  allow: p => { const e = EMP(p.id); return e ? { vac: +e.vacDays || 0, sick: +e.sickDays || 0, pers: +e.persDays || 0 } : null; },
  setAllow: (id, a) => { const e = EMP(id); save('employees', { ...e, vacDays: a.vac, sickDays: a.sick, persDays: a.pers }); audit('Time-off allowance changed', `${e.name}: ${a.vac} vacation, ${a.sick} sick, ${a.pers} personal`); toast('Allowance saved'); },
  edit: o => ACT.timeoff(o.id),
  add: d => ACT.timeoff('vacation:' + d),
  canEdit: () => typeof can !== 'function' || can('setup'),
  unitNote: 'in workdays'
};
