/* Lynk Clinic: the documents and patient letters shown in Setup → Templates (lynk-tpl.js).
   Every document's preview also has Print, Word, Excel, Email and Download PDF buttons. */
(function () {
  const L = c => (typeof list === 'function' ? list(c) : []), pt = id => (S.patients || {})[id] || {};
  const who = p => p && p.first ? `${p.first} ${p.last}` : (p && p.last) || '';
  const nm = id => { const p = pt(id); return p.last ? `${p.last}, ${p.first}` : ''; };
  const newest = (a, b) => String(b.date || b.ordered || '').localeCompare(a.date || a.ordered || '') || (b.t || 0) - (a.t || 0);
  const mny = v => '$' + (Number(v) || 0).toFixed(2);
  const fd = d => d && typeof fmtDate === 'function' ? fmtDate(d) : d || '';
  window.LYNK_TPL_APP = {
    kinds: () => [
      { k: 'invoice', n: 'Patient invoice or receipt', g: 'Billing', look: 'invoice', pick: () => L('claims').filter(c => c.patientId).sort(newest).map(c => [c.id, `${c.no || ''} · ${nm(c.patientId)} · ${fd(c.date)}`]), make: id => invPdf(S.claims[id]) },
      { k: 'rx', n: 'Prescription', g: 'Clinical', noUpload: 1, pick: () => L('rxs').sort(newest).map(r => [r.id, `${r.drug || ''} · ${nm(r.patientId)} · ${fd(r.date)}`]), make: id => ACT.rxprint(id) },
      { k: 'note', n: 'Visit note', g: 'Clinical', noUpload: 1, pick: () => L('notes').sort(newest).map(n => [n.id, `${nm(n.patientId)} · ${fd(n.date)}`]), make: id => notePdf(S.notes[id]) },
      { k: 'summary', n: 'Patient summary', g: 'Clinical', noUpload: 1, pick: () => L('patients').sort((a, b) => nm(a.id).localeCompare(nm(b.id))).map(p => [p.id, nm(p.id)]), make: id => ACT.chartpdf(id) },
      { k: 'req', n: 'Lab requisition', g: 'Clinical', noUpload: 1, pick: () => L('labs').sort(newest).map(l => [l.id, `${nm(l.patientId)} · ${fd(l.ordered)}`]), make: id => ACT.labreq(id) },
      ...(typeof refPdf === 'function' ? [{ k: 'ref', n: 'Referral letter', g: 'Clinical', noUpload: 1, pick: () => L('refs').sort(newest).map(r => [r.id, `${nm(r.patientId)} · ${r.to || r.specialty || ''}`]), make: id => refPdf(S.refs[id]) }] : []),
      { k: 'daysheet', n: 'Day sheet', g: 'Front desk', noUpload: 1, pick: () => [['today', 'Today']], make: () => ACT.daysheet() }
    ],
    letterPick: () => L('patients').sort((a, b) => nm(a.id).localeCompare(nm(b.id))).map(p => [p.id, `${nm(p.id)}${p.dob ? ' · ' + p.dob : ''}`]),
    letterVals: id => {
      const p = pt(id), td = today(), nx = L('appts').filter(a => a.patientId === id && a.date >= td && a.status !== 'cancelled').sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')))[0];
      const owing = L('claims').filter(c => c.patientId === id).reduce((s, c) => s + (typeof clOwing === 'function' ? clOwing(c) : 0), 0);
      return { c: { name: who(p), addr: [p.addr, [p.city, p.prov, p.postal].filter(Boolean).join(' ')].filter(Boolean).join(', ') },
        v: { patient: who(p), first: p.first || '', dob: fd(p.dob), next_appt: nx ? `${fd(nx.date)}${nx.start ? ' at ' + nx.start : ''}` : 'your next visit', balance: mny(owing), company: S.cfg.name || '', company_phone: S.cfg.phone || '', me: typeof userName === 'function' ? userName() : '', date: fd(td) } };
    },
    letterHelp: 'Fill-ins: {patient} {first} {dob} {next_appt} {balance} {company} {company_phone} {me} {date}. A blank line starts a new paragraph. Check that a letter contains only the health information the patient needs, and send it the way your privacy policy allows.',
    letters: {
      lc_appt: { n: 'Appointment reminder', g: 'Patient letters', b: 'Dear {first},\n\nThis is a reminder of your appointment on {next_appt}.\n\nPlease bring your health card and a list of your medications. If you cannot come, call us at {company_phone} at least 24 hours before so we can offer the time to someone else.\n\nKind regards,\n{me}\n{company}' },
      lc_recall: { n: 'Recall for a check-up', g: 'Patient letters', b: 'Dear {first},\n\nOur records show that you are due for a check-up or follow-up visit.\n\nPlease call us at {company_phone} to book a time that suits you.\n\nKind regards,\n{me}\n{company}' },
      lc_results: { n: 'Results are ready', g: 'Patient letters', b: 'Dear {first},\n\nYour recent test results have been reviewed. Please call us at {company_phone} to book a time to go over them with your provider.\n\nKind regards,\n{me}\n{company}' },
      lc_balance: { n: 'Balance owing', g: 'Patient letters', b: 'Dear {first},\n\nOur records show a balance of {balance} for services that are not covered by your health plan.\n\nYou can pay at the front desk or call us at {company_phone}. If you have already paid, thank you, and please disregard this letter.\n\nKind regards,\n{me}\n{company}' },
      lc_welcome: { n: 'Welcome, new patient', g: 'Patient letters', b: 'Dear {first},\n\nWelcome to {company}. We look forward to caring for you.\n\nAt your first visit, please bring your health card, a list of your medications and any recent test results. You can reach us at {company_phone}.\n\nKind regards,\n{me}\n{company}' },
      lc_note: { n: 'To whom it may concern (work or school)', g: 'Patient letters', b: 'To whom it may concern,\n\n{patient} (date of birth {dob}) was seen at {company} on {date}.\n\nFor medical reasons, they were unable to attend work or school. [Add dates and any limits here.]\n\nSincerely,\n{me}\n{company}' }
    }
  };
})();
