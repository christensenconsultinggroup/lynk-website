/* Lynk Sign: Setup tabs (Organization, Document formats, Templates, Import) and the documents and letters shown in
   Setup → Templates (lynk-tpl.js). Every document's preview has Print, Word, Excel, Email and Download PDF buttons. */
(function () {
  const L = c => (typeof list === 'function' ? list(c) : []), ct = id => (S.contacts || {})[id] || {};
  const lc = s => String(s || '').toLowerCase();
  const envFor = c => L('envelopes').filter(e => (e.recipients || []).some(r => c.email && lc(r.email) === lc(c.email)));
  window.LYNK_TPL_APP = {
    kinds: () => [
      { k: 'signed', n: 'Signed document with certificate', g: 'Documents', noUpload: 1, pick: () => L('envelopes').filter(e => e.final).sort((a, b) => (b.updated || 0) - (a.updated || 0)).map(e => [e.id, `${e.no || ''} · ${e.title}`]), make: id => ACT.dlfinal(id) },
      { k: 'original', n: 'Original document', g: 'Documents', noUpload: 1, pick: () => L('envelopes').filter(e => e.doc).sort((a, b) => (b.updated || 0) - (a.updated || 0)).map(e => [e.id, `${e.no || ''} · ${e.title}`]), make: id => ACT.dlorig(id) }
    ],
    letterPick: () => L('contacts').sort((a, b) => String(a.name).localeCompare(b.name)).map(c => [c.id, `${c.name}${c.email ? ' · ' + c.email : ''}`]),
    letterVals: id => {
      const c = ct(id), es = envFor(c), wait = es.filter(e => e.status === 'out' && !(e.recipients || []).find(r => lc(r.email) === lc(c.email) && r.signedAt));
      return { c: { name: c.name || '', addr: c.org || '' }, v: { contact: c.name || '', first: String(c.name || '').split(' ')[0], organization: c.org || '', pending: String(wait.length), documents: wait.map(e => e.title).join(', ') || 'the documents we sent', company: S.cfg.name || '', company_phone: S.cfg.phone || '', me: S.cfg.sender || (typeof userName === 'function' ? userName() : ''), date: typeof fmtDate === 'function' ? fmtDate(today()) : today() } };
    },
    letterHelp: 'Fill-ins: {contact} {first} {organization} {pending} {documents} {company} {company_phone} {me} {date}. A blank line starts a new paragraph.',
    letters: {
      ls_cover: { n: 'Cover letter for documents to sign', g: 'Letters', b: 'Dear {first},\n\nPlease find {documents} for your review and signature. You will receive an email with a secure link to sign online; no account or software is needed.\n\nIf anything in the documents needs to change, or if you have any questions, please call us at {company_phone} before signing.\n\nThank you,\n{me}\n{company}' },
      ls_remind: { n: 'Reminder to sign', g: 'Letters', b: 'Dear {first},\n\nThis is a friendly reminder that {pending} document(s) are still waiting for your signature: {documents}.\n\nPlease use the link in our email to review and sign. If you did not receive it, or if you have questions, call us at {company_phone}.\n\nThank you,\n{me}\n{company}' },
      ls_thanks: { n: 'Thank you for signing', g: 'Letters', b: 'Dear {first},\n\nThank you for signing. Everyone has now signed, and a copy of the completed document with its signing certificate has been sent to you by email.\n\nPlease keep it for your records. You can confirm that it has not been changed at any time using the verification code printed on it.\n\nKind regards,\n{me}\n{company}' }
    },
    place: page => { window.__signTplPage = page; }
  };
  /* Setup tabs */
  const _rs = renderSetup;
  renderSetup = function (...a) {
    let seg = $('setup-seg'); if (!seg) { $('setup-body').insertAdjacentHTML('beforebegin', '<div class="seg" id="setup-seg" data-seg="setup" role="tablist" style="margin-bottom:14px"></div>'); seg = $('setup-seg'); }
    seg.innerHTML = segHTML('setup', [['org', 'Organization'], ['docs', 'Document formats'], ['tpl', 'Templates'], ['data', 'Import']]);
    const t = SEG.setup, b = $('setup-body');
    if (t === 'org') return _rs.apply(this, a);
    if (t === 'docs') { if (window.docFormatsUI) docFormatsUI(b); else b.innerHTML = '<p class="note">Document formats did not load.</p>'; return; }
    if (t === 'tpl') { b.innerHTML = '<div id="tpl-host" style="max-width:1100px"></div>'; if (window.__signTplPage) window.__signTplPage($('tpl-host')); return; }
    if (t === 'data') { b.innerHTML = '<div id="li-host"></div>'; if (window.LI) LI.page($('li-host')); return; }
  };
})();
