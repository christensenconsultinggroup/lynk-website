/* Lynk Pharmacy: the documents and patient letters shown in Setup → Templates (lynk-tpl.js).
   Every document's preview also has Print, Word, Excel, Email and Download PDF buttons. */
(function () {
  const L = c => (typeof list === 'function' ? list(c) : []), pt = id => (S.patients || {})[id] || {};
  const who = p => p && p.first ? `${p.first} ${p.last}` : (p && p.last) || '';
  const sd = s => s.date || (s.t ? new Date(s.t).toISOString().slice(0, 10) : '');
  const byNew = (a, b) => (b.pickedAt || b.t || 0) - (a.pickedAt || a.t || 0) || String(b.date || '').localeCompare(a.date || '');
  const mny = v => '$' + (Number(v) || 0).toFixed(2);
  window.LYNK_TPL_APP = {
    kinds: () => [
      { k: 'invoice', n: 'Prescription invoice', g: 'Billing', look: 'invoice', pick: () => L('rxs').filter(r => r.pickedAt).sort(byNew).map(r => [r.id, `${rxNo(r)} · ${who(pt(r.patientId))}`]), make: id => ACT.rxinv(id) },
      { k: 'invoice_s', n: 'Front-store invoice', g: 'Billing', look: 'invoice', noUpload: 1, pick: () => L('sales').sort(byNew).map(s => [s.id, `${fmtDate(sd(s))} · ${mny(s.total || 0)}`]), make: id => ACT.saleinv(id) },
      { k: 'rxreceipt', n: 'Prescription receipt', g: 'Billing', noUpload: 1, pick: () => L('rxs').filter(r => r.pickedAt).sort(byNew).map(r => [r.id, `${rxNo(r)} · ${who(pt(r.patientId))}`]), make: id => { const r = S.rxs[id]; const b = r && receiptPDF([r], r.paidBy || '—'); if (b) saveFile(`receipt-${rxNo(r)}.pdf`, b, 'Receipt saved'); } },
      { k: 'receipt', n: 'Front-store receipt', g: 'Billing', noUpload: 1, pick: () => L('sales').sort(byNew).map(s => [s.id, `${fmtDate(sd(s))} · ${mny(s.total || 0)}`]), make: id => ACT.salepdf(id) },
      { k: 'po', n: 'Purchase order', g: 'Ordering', look: 'po', pick: () => L('orders').sort(byNew).map(o => [o.id, `${o.po || o.id} · ${o.wholesaler || ''}`]), make: id => { const o = S.orders[id]; const b = o && poPDF(o); if (b) saveFile(`PO-${o.po}.pdf`, b, 'Purchase order saved'); } }
    ],
    letterPick: () => L('patients').sort((a, b) => who(a).localeCompare(who(b))).map(p => [p.id, `${p.last}, ${p.first}${p.dob ? ' · ' + p.dob : ''}`]),
    letterVals: id => {
      const p = pt(id), td = today(), nx = L('rxs').filter(r => r.patientId === id && r.nextDue && r.nextDue >= td).sort((a, b) => String(a.nextDue).localeCompare(b.nextDue))[0];
      return { c: { name: who(p), addr: p.address || '' }, v: { patient: who(p), first: p.first || '', balance: mny(p.balance || 0), next_refill: nx ? fmtDate(nx.nextDue) : 'soon', company: S.cfg.name || '', company_phone: S.cfg.phone || '', me: typeof userName === 'function' ? userName() : '', date: fmtDate(td) } };
    },
    letterHelp: 'Fill-ins: {patient} {first} {balance} {next_refill} {company} {company_phone} {me} {date}. A blank line starts a new paragraph. Check that a letter contains only the health information the patient needs, and send it the way your privacy policy allows.',
    letters: {
      lp_refill: { n: 'Refill reminder', g: 'Patient letters', b: 'Dear {first},\n\nThis is a reminder that one of your prescriptions is due for a refill around {next_refill}.\n\nCall us at {company_phone} or visit the pharmacy and we will have it ready for you. If your doctor has changed your medication, please let us know.\n\nKind regards,\n{me}\n{company}' },
      lp_review: { n: 'Medication review invitation', g: 'Patient letters', b: 'Dear {first},\n\nWe would like to invite you for a free medication review with one of our pharmacists. It takes about 20 minutes and helps make sure all your medications work well together.\n\nPlease bring all your medications, including vitamins and anything you buy without a prescription. Call us at {company_phone} to book a time.\n\nKind regards,\n{me}\n{company}' },
      lp_vaccine: { n: 'Vaccine reminder', g: 'Patient letters', b: 'Dear {first},\n\nYou may be due for a vaccine this season. Our pharmacists can give many vaccines at the pharmacy, often without an appointment.\n\nCall us at {company_phone} to check what you are eligible for or to book a time.\n\nKind regards,\n{me}\n{company}' },
      lp_balance: { n: 'Account balance letter', g: 'Patient letters', b: 'Dear {first},\n\nOur records show a balance of {balance} on your pharmacy account.\n\nYou can pay at the counter or call us at {company_phone}. If you have already paid, thank you, and please disregard this letter.\n\nKind regards,\n{me}\n{company}' },
      lp_welcome: { n: 'Welcome to the pharmacy', g: 'Patient letters', b: 'Dear {first},\n\nWelcome to {company}. We are glad to be your pharmacy.\n\nWe can transfer your prescriptions from another pharmacy, sync your refills so they are ready on the same day, package your medications, and answer any questions you have. Call us at {company_phone} anytime.\n\nKind regards,\n{me}\n{company}' }
    },
    goDocs: () => { SEG.st = 'docs'; soon(); },
    place: page => {
      const _rs = renderSetup; renderSetup = function (...a) {
        const r = _rs.apply(this, a), seg = $('st-seg');
        if (seg && !seg.querySelector('[data-tab="tpl"]')) seg.insertAdjacentHTML('beforeend', `<button type="button" data-tab="tpl" aria-selected="${SEG.st === 'tpl'}">Templates</button>`);
        if (SEG.st === 'tpl') { for (const x of seg.querySelectorAll('button')) x.setAttribute('aria-selected', x.dataset.tab === 'tpl'); const b = $('st-body'); b.innerHTML = '<div id="tpl-host" style="max-width:1100px"></div>'; page($('tpl-host')); }
        return r;
      };
    }
  };
})();
