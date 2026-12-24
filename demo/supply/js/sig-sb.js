/* Lynk Supply and Lynk Books: every e-signature (QA release, approvals, CAPA, period close, payroll approval…) now uses
   Lynk signatures: drawn or typed signature, exact time with time zone, record fingerprint and a verification code. */
(function () {
  const APPN = typeof FIRM_COLS !== 'undefined' ? 'Lynk Books' : 'Lynk Supply';
  window.esign = function (title, meaning, doc) {
    return LSIG.capture({ title, meaning, doc, role: (window.ROLES && ROLES[myRole]) || '', name: lsGet('sup.user') || '' }).then(r => {
      if (!r) return null;
      lsSet('sup.user', r.by);
      return { by: r.by, role: myRole, t: r.t, meaning, reason: r.reason, code: r.code, sigId: r.id, img: r.img, local: r.local };
    });
  };
  /* the Signatures screen sits under Reports in the side menu */
  LSIG.mount({ appName: APPN, after: document.querySelector('#nav a[href="#forecast"]') ? '#forecast' : '#reports' });
})();
