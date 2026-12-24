/* Lynk Pharmacy: the pharmacist signs at verification and at final check. Each signature has the exact time,
   a fingerprint of the prescription as checked, and a verification code. A saved signature makes it one click. */
(function () {
  const _rxA = window.rxAction;
  const fp = r => ({ rx: r.num, patient: r.patientId, drug: r.drugId, qty: r.qty, sig: r.sig, refills: r.refills, lots: r.lots || null, counted: r.counted || null, prescriber: r.prescriberId || null });
  window.rxAction = async function (a) {
    if ((a !== 'verify' && a !== 'approve') || !openRx || !S.rxs[openRx]) return _rxA(a);
    const r = S.rxs[openRx], before = r.status, N = 'Rx ' + (r.num || '');
    const dn = (typeof D === 'function' && D(r.drugId)) ? dname(D(r.drugId)) : '';
    const sg = await LSIG.capture({ title: `${N} · ${dn}`, meaning: a === 'verify' ? 'Pharmacist verification: clinically appropriate to fill' : 'Final check: correct drug, strength, quantity and patient; released',
      ref: typeof pname === 'function' && P(r.patientId) ? 'Patient: ' + pname(P(r.patientId)) : '', doc: fp(r), role: 'Pharmacist', reason: false, quick: true, kind: 'rx', link: r.id });
    if (!sg) return;
    await _rxA(a);
    const now = S.rxs[r.id];
    if (now && now.status !== before) save('rxs', { ...now, sigs: [...(now.sigs || []), { step: a, code: sg.code, by: sg.by, t: sg.t, id: sg.id }] });
    else LSIG.void(sg, 'Step did not complete');
  };
  LSIG.mount({ appName: 'Lynk Pharmacy', after: '#reports' });
})();
