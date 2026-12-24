/* Time-off year view connector for Lynk Supply (Employees → Year calendar). */
window.TEAM_AD = {
  people: () => ssEmps().map(e => ({ id: e.id, name: e.name, role: e.role || '' })),
  offs: () => list('leave').map(l => ({ id: l.id, pid: l.empId, kind: { vacation: 'vac', sick: 'sick', personal: 'pers' }[l.kind] || 'other', label: SL_KIND[l.kind] || l.kind, from: l.from, to: l.to || l.from, days: +l.days || 0, status: l.status, note: l.note || '' })),
  allow: p => { const e = S.emps[p.id]; return e ? { vac: e.vacDays ?? 10, sick: e.sickDays ?? 5, pers: e.persDays ?? 0 } : null; },
  editAllow: id => ACT.slallow(id),
  edit: o => ACT.slnew(S.leave[o.id]),
  add: (d, pid) => ACT.slnew({ from: d, to: d, empId: pid || undefined }),
  holidays: () => (Array.isArray(S.cfg.holidays) ? S.cfg.holidays : []).map(h => ({ date: h.date, name: h.name })),
  canEdit: () => typeof ssPay !== 'function' || ssPay() || ['admin', 'mgr', 'manager'].includes(typeof myRole !== 'undefined' ? myRole : 'admin'),
  unitNote: 'in workdays'
};
