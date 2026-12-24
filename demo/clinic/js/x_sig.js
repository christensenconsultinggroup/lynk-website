/* Lynk Clinic: signing a visit note or a prescription records a drawn or typed signature, the exact time,
   a fingerprint of what was signed and a verification code. The code travels with e-prescriptions to the pharmacy. */
(function () {
  const _sn = window.signNote;
  window.signNote = async function (n) {
    const pr = PR(n.providerId) || meProv() || {}, p = P(n.patientId);
    const sg = await LSIG.capture({ heading: 'Sign note', title: `${n.type || 'Visit'} note · ${fmtDate(n.date)}`, meaning: 'Author signature: this note is complete and accurate',
      ref: p ? 'Patient: ' + pfull(p) : '', doc: { patient: n.patientId, date: n.date, type: n.type, s: n.s, o: n.o, a: n.a, p: n.p, text: n.text, dx: n.dx, codes: n.codes },
      name: pr.name, role: pr.title || 'Provider', reason: false, quick: true, kind: 'note', button: 'Sign note' });
    if (!sg) return;
    return _sn({ ...n, esig: { id: sg.id, code: sg.code, by: sg.by, t: sg.t, local: sg.local } });
  };
  LSIG.mount({ appName: 'Lynk Clinic', after: '#reports' });
})();
