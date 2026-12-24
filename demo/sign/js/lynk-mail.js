/* Lynk Email centre: one email or many, with PDF, Word and Excel attachments.
   - Bulk email to customers, vendors, employees, patients, partners, contacts and CRM leads, one personal email each
   - Attach each person's own documents: statements, open invoices, purchase orders, pay stubs, hours, schedules,
     commission breakdowns, patient summaries; or any file you choose; as PDF, Word and/or Excel
   - Marketing emails with an ad image, headline and tracked button link (CRM & Marketing add-on), consent and unsubscribes
   - On Lynk Cloud the server sends them (Postmark or SendGrid). Elsewhere: one by one in your email app, or a mail-merge pack
   - Send history with per-person results and "retry failed"; CRM leads get the email logged as a follow-up */
(function () {
  if (window.LMAIL) return;
  const $ = id => document.getElementById(id), E = s => typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const APP = $('v-ship') ? 'supply' : $('v-firm') ? 'books' : $('v-counter') ? 'pharmacy' : $('v-labs') ? 'clinic' : 'sign';
  const has = c => typeof S !== 'undefined' && S[c] && typeof S[c] === 'object';
  const L = c => !has(c) ? [] : (typeof list === 'function' ? list(c) : Object.values(S[c])).filter(x => x && !x.deleted && !x._del);
  const N = v => typeof num === 'function' ? num(v) : (parseFloat(v) || 0);
  const nm = r => r ? (r.name || [r.first || r.firstName || r.fname, r.last || r.lastName || r.lname].filter(Boolean).join(' ') || r.company || r.email || '') : '';
  const firstOf = r => { if (r.first || r.firstName) return r.first || r.firstName; const c = r.contact || r.contactName || r.attn; const person = !!(r.first || r.last || r.dob || r.health || r.hcn || r.empId || r.role || r.job || r.rate != null || r.wage != null);
    const n = String(c || (person || !r.company && !/\b(inc|ltd|llc|pharmacy|clinic|corp|co|group|health|home|centre|center|wholesale|supply|limited|services|hospital|medical|living)\b/i.test(nm(r)) ? nm(r) : '') || '').replace(/^(dr|mr|mrs|ms|miss|mx|prof)\.?\s+/i, '').trim();
    return n ? n.split(/\s+/)[0] : 'there'; };
  const okEmail = e => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(String(e || '').trim());
  const money = n => typeof cur === 'function' ? cur(n) : (Math.round(N(n) * 100) / 100).toFixed(2);
  const fd = d => d ? (typeof fmtDate === 'function' ? fmtDate(d) : d) : '';
  const td = () => typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10);
  const plus = (d, n) => typeof addDays === 'function' ? addDays(d, n) : new Date(new Date(d + 'T12:00:00').getTime() + n * 864e5).toISOString().slice(0, 10);
  const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'file';
  const say = m => typeof toast === 'function' ? toast(m) : alert(m);
  const me = () => typeof userName === 'function' ? userName() : '';
  const CFG = () => (typeof S !== 'undefined' && S.cfg && S.cfg.mail) || {};
  const setC = o => typeof saveCfg === 'function' && saveCfg({ mail: { ...CFG(), ...o } });
  const unsubs = () => new Set((CFG().unsub || []).map(x => String(x).toLowerCase().trim()).filter(Boolean));
  const ourCo = () => (typeof S !== 'undefined' && S.cfg && (S.cfg.name || S.cfg.company || S.cfg.bizName)) || (window.LYNK_CLOUD && LYNK_CLOUD.me && LYNK_CLOUD.me.org && LYNK_CLOUD.me.org.name) || '';
  const cloud = () => !!(window.LYNK_CLOUD && LYNK_CLOUD.me && LYNK_CLOUD.me.services && LYNK_CLOUD.me.services.mail && LYNK_CLOUD.api);
  const smsOn = () => !!(window.LYNK_CLOUD && LYNK_CLOUD.me && LYNK_CLOUD.me.services && LYNK_CLOUD.me.services.sms && LYNK_CLOUD.api);
  const phoneOf = r => String((r && (r.mobile || r.cell || r.sms || r.phone || r.phone1 || r.tel)) || '').trim();
  const okPhone = p => String(p || '').replace(/\D/g, '').length >= 10;
  const segs = t => { const n = String(t || '').length, uni = /[^\x00-\x7F]/.test(t || ''); return n <= (uni ? 70 : 160) ? 1 : Math.ceil(n / (uni ? 67 : 153)); };
  const myEmail = () => (window.LYNK_CLOUD && LYNK_CLOUD.me && LYNK_CLOUD.me.user && LYNK_CLOUD.me.user.email) || '';
  const crmOn = () => typeof window.crmOn === 'function' ? window.crmOn() : true;
  const T = () => window.LYNK_TPL, kind = k => T() && T().KINDS().find(x => x.k === k);
  const MIME = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', txt: 'text/plain' };
  const mimeOf = n => MIME[(String(n).match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase()] || 'application/octet-stream';
  const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
  const stem = n => String(n || 'document').replace(/\.[a-z0-9]+$/i, '');

  /* ---------- who can be emailed ---------- */
  function AUDS() {
    const a = [], add = (k, n, col, kd, x = {}) => { if (has(col)) a.push({ k, n, col, kind: kd, emailOf: r => r.email, ...x }); };
    add('cust', APP === 'books' ? "Customers (open client's books)" : 'Customers', 'customers', 'customer', { emailOf: r => r.apEmail || r.email });
    add('vend', 'Vendors and suppliers', 'suppliers', 'vendor', { emailOf: r => r.email || r.orderEmail });
    add('emps', 'Employees', 'emps', 'employee'); add('emps2', 'Employees', 'employees', 'employee'); add('prov', 'Providers and staff', 'providers', 'employee');
    add('pat', 'Patients', 'patients', 'patient', { consentOf: r => !!(r.consent === true || r.mktConsent) });
    add('fac', 'Care homes and facilities', 'facilities', 'partner'); add('cli', 'Partner clinics', 'clinics', 'partner'); add('pha', 'Partner pharmacies', 'pharmacies', 'partner');
    add('clients', 'Firm clients', 'clients', 'client', { emailOf: r => r.email || r.contactEmail });
    add('ctc', 'Contacts', 'contacts', 'contact');
    add('leads', 'CRM leads', 'crmLeads', 'lead', { rel: 'lead' }); add('crmc', 'CRM contacts', 'crmCtcs', 'lead', { rel: 'ctc' });
    const seen = new Set(); return a.filter(x => !seen.has(x.n + x.kind) && seen.add(x.n + x.kind));
  }
  const audOf = k => AUDS().find(a => a.k === k) || AUDS()[0];
  const invOpenOf = i => typeof invOpen === 'function' ? N(invOpen(i)) : 0;
  const openInv = r => L('invoices').filter(i => i.customerId === r.id && i.kind !== 'credit' && !['void', 'draft'].includes(i.status) && invOpenOf(i) > 0.01).sort((a, b) => String(a.date).localeCompare(b.date));
  const balOf = r => openInv(r).reduce((s, i) => s + invOpenOf(i), 0);
  const isRep = e => !!(e.isRep || e.rep || L('comms').some(c => c.empId === e.id));

  /* ---------- documents per person ---------- */
  const DOCS = {
    customer: [
      { k: 'stmt', n: 'Statement of account', ok: () => !!kind('statement'), get: r => [{ make: () => kind('statement').make(r.id) }] },
      { k: 'open', n: 'Each open invoice', ok: () => !!kind('invoice') && has('invoices'), get: r => openInv(r).map(i => ({ make: () => kind('invoice').make(i.id) })) },
      { k: 'last', n: 'Latest invoice', ok: () => !!kind('invoice') && has('invoices'), get: r => { const i = L('invoices').filter(x => x.customerId === r.id && x.kind !== 'credit' && x.status !== 'void').sort((a, b) => String(b.date).localeCompare(a.date))[0]; return i ? [{ make: () => kind('invoice').make(i.id) }] : []; } }],
    vendor: [
      { k: 'po', n: 'Open purchase orders', ok: () => !!kind('po') && has('pos'), get: r => L('pos').filter(p => p.supplierId === r.id && !/received|closed|cancel|void|done/i.test(p.status || '')).map(p => ({ make: () => kind('po').make(p.id) })) },
      { k: 'bill', n: 'Open bills (copies)', ok: () => !!kind('bill') && has('bills'), get: r => L('bills').filter(b => b.supplierId === r.id && (typeof billOpen !== 'function' || N(billOpen(b)) > 0.01)).map(b => ({ make: () => kind('bill').make(b.id) })) }],
    employee: [
      { k: 'sum', n: 'Hours, pay and commission summary', per: 1, get: (r, o) => [{ model: () => empModel(r, o.from, o.to, { hours: 1, pay: 1, comm: 1 }) }] },
      { k: 'hours', n: 'Hours worked (timesheet)', per: 1, get: (r, o) => [{ model: () => empModel(r, o.from, o.to, { hours: 1 }, 'Timesheet') }] },
      { k: 'sched', n: 'Schedule', per: 1, ok: () => has('shifts'), get: (r, o) => [{ model: () => empModel(r, o.from, o.to, { sched: 1 }, 'Work schedule') }] },
      { k: 'comm', n: 'Commission breakdown', per: 1, ok: () => typeof ssInvs === 'function' || typeof commByEmp === 'function', get: (r, o) => [{ model: () => empModel(r, o.from, o.to, { comm: 1 }, 'Commission breakdown') }] },
      { k: 'stub', n: 'Pay stubs in the period', per: 1, ok: () => (has('stubs') && ACT.ssstubpdf) || (has('payruns') && typeof stubsPdf === 'function'), get: (r, o) => stubsFor(r, o.from, o.to) }],
    patient: [{ k: 'summary', n: 'Patient summary', ok: () => !!kind('summary'), get: r => [{ make: () => kind('summary').make(r.id) }] }],
    partner: [], client: [], contact: [], lead: []
  };
  function stubsFor(e, from, to) {
    const inR = d => d && (!from || d >= from) && (!to || d <= to);
    if (has('stubs') && ACT.ssstubpdf) return L('stubs').filter(s => s.empId === e.id && inR(s.payDate || s.to)).map(s => ({ make: () => ACT.ssstubpdf(s.id) }));
    if (has('payruns') && typeof stubsPdf === 'function') return L('payruns').filter(r => r.status === 'posted' && inR(r.payDate) && (r.lines || []).some(l => l.empId === e.id)).map(r => ({ make: () => stubsPdf(r, e.id) }));
    return [];
  }
  const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const span = (a, b) => { const p = s => { const m = String(s || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] + m[2] / 60 : null; }; const x = p(a), y = p(b); return x == null || y == null ? 0 : (y >= x ? y - x : y + 24 - x); };
  function empModel(e, from, to, inc, title) {
    const rows = [], t = { h: 0, s: 0, g: 0, n: 0, c: 0 }, inR = d => d && (!from || d >= from) && (!to || d <= to);
    const mine = x => x.empId === e.id || x.providerId === e.id || x.staffId === e.id || x.u === e.id || (!x.empId && x.name && x.name === e.name);
    if (inc.hours) {
      for (const h of [...L('hours'), ...L('times')].filter(x => mine(x) && inR(x.date))) { const v = N(h.hours); t.h += v; rows.push({ d: h.date, item: `Worked${h.in ? ' ' + h.in + '–' + (h.out || '…') : ''}${N(h.brk) ? ' · break ' + N(h.brk) + ' min' : ''}${h.note ? ' · ' + h.note : ''}`, qty: v.toFixed(2) }); }
      for (const c of L('clock').filter(mine)) { const d = new Date(c.in).toISOString().slice(0, 10); if (!inR(d)) continue; const v = c.out ? (c.out - c.in) / 36e5 : 0; t.h += v; rows.push({ d, item: `Clocked in ${hm(c.in)}, out ${c.out ? hm(c.out) : '…'}`, qty: v.toFixed(2) }); }
    }
    if (inc.sched) for (const s of L('shifts').filter(x => mine(x) && inR(x.date))) { const a = s.start || s.from || '', b = s.end || s.to || '', v = Math.max(0, span(a, b) - N(s.lunch || s.brk) / 60); t.s += v; rows.push({ d: s.date, item: `Shift ${a}–${b}${N(s.lunch || s.brk) ? ' · break ' + N(s.lunch || s.brk) + ' min' : ''}${s.role ? ' · ' + s.role : ''}${s.note ? ' · ' + s.note : ''}`, qty: v ? v.toFixed(2) : '' }); }
    if (inc.sched) for (const l of [...L('leave'), ...L('timeoff')].filter(x => mine(x) && (inR(x.from) || inR(x.to) || (x.from <= from && x.to >= to)) && x.status !== 'declined')) rows.push({ d: l.from, item: `Time off: ${l.type || 'leave'} ${fd(l.from)} to ${fd(l.to)}${l.status ? ' (' + l.status + ')' : ''}` });
    if (inc.pay) {
      for (const s of L('stubs').filter(x => x.empId === e.id && inR(x.payDate || x.to))) { t.g += N(s.gross); t.n += N(s.net); rows.push({ d: s.payDate || s.to, item: `Pay stub ${s.no || ''} · ${fd(s.from)} to ${fd(s.to)} · gross ${money(s.gross)}, deductions ${money(N(s.gross) - N(s.net))}`, qty: N(s.hours) ? N(s.hours).toFixed(2) : '', amount: money(s.net) }); }
      for (const r of L('payruns').filter(x => x.status === 'posted' && inR(x.payDate))) for (const l of (r.lines || []).filter(l => l.empId === e.id)) { const net = N(l.net), g = N(l.gross); t.g += g; t.n += net; rows.push({ d: r.payDate, item: `Pay run ${r.no || ''} · gross ${money(g)}${net ? ', net' : ''}`, qty: N(l.hours) ? (N(l.hours) + N(l.otH)).toFixed(2) : '', amount: money(net || g) }); }
    }
    if (inc.comm) {
      if (typeof ssInvs === 'function' && has('emps')) { try { for (const c of ssInvs(e, from, to)) { t.c += N(c.amt); rows.push({ d: c.when, item: `Commission · invoice ${c.inv.no} · sales ${money(c.net)}`, amount: money(c.amt) }); } } catch (x) { } }
      else if (typeof commByEmp === 'function') { try { const x = commByEmp(from, to)[e.id]; for (const l of (x && x.lines) || []) { t.c += N(l.amt); rows.push({ d: l.date || '', item: `Commission · ${l.no || l.doc || l.desc || l.inv || ''}${l.base != null ? ' · on ' + money(l.base) : ''}`, amount: money(l.amt) }); } } catch (x) { } }
    }
    rows.sort((a, b) => String(a.d).localeCompare(b.d));
    const totals = [...(t.h ? [['Hours worked', t.h.toFixed(2)]] : []), ...(t.s ? [['Hours scheduled', t.s.toFixed(2)]] : []), ...(t.g ? [['Gross pay', money(t.g)], ['Net pay', money(t.n)]] : []), ...(t.c ? [['Commission earned', money(t.c)]] : [])];
    const ttl = title || 'Hours, pay and commission';
    return { key: 'empsum', title: ttl, info: [['Period', `${fd(from)} to ${fd(to)}`], ['Prepared', fd(td())]], parties: [['Employee', nm(e), e.role || e.job || e.title || '']],
      cols: [['date', 'Date'], ['item', 'Details'], ['qty', 'Hours'], ['amount', 'Amount']], items: rows.length ? rows.map(r => ({ date: fd(r.d), item: r.item, qty: r.qty || '', amount: r.amount || '' })) : [{ date: '', item: 'Nothing recorded in this period', qty: '', amount: '' }],
      totals: totals.length ? totals : [['Total', '0']], notes: [inc.pay ? 'Pay and tax figures are estimates until your payroll is filed. Ask us if anything looks wrong.' : 'Ask us if anything looks wrong.'], file: `${slug(ttl)}-${slug(nm(e))}-${from}.pdf` };
  }

  /* ---------- turn a document into files ---------- */
  async function build(spec, fmts) {
    const out = []; let pdf = null, model = null;
    try {
      if (spec.model) { model = spec.model(); if (!model) return out; if (window.LPV) pdf = await LPV.grab(() => T().pdfModel(model, model.file)); }
      else if (window.LPV) pdf = await LPV.grab(spec.make);
      if (!pdf && !model) return out;
      const name = pdf ? pdf.name : model.file;
      if (fmts.includes('pdf') && pdf) out.push({ name: stem(name) + '.pdf', blob: pdf.blob });
      for (const f of ['docx', 'xlsx']) if (fmts.includes(f) && T()) out.push({ name: stem(name) + '.' + f, blob: await T().toFmt(f, pdf ? pdf.blob : null, name, model) });
    } catch (e) { console.error(e); }
    return out;
  }
  async function filesFor(job, r) {
    const out = [], D = DOCS[job.kind] || [];
    for (const d of D.filter(d => job.docs.includes(d.k))) for (const spec of d.get(r, job)) out.push(...await build(spec, job.fmts));
    for (const f of job.shared || []) out.push(f);
    return out;
  }

  /* ---------- merge fields ---------- */
  function fields(r, job) {
    const a = audOf(job.aud);
    return { name: nm(r), first: firstOf(r), email: a.emailOf(r) || '', company: r.company || r.name || '', our_company: ourCo(), balance: job.kind === 'customer' ? money(balOf(r)) : '', period: job.from ? `${fd(job.from)} to ${fd(job.to)}` : '', today: fd(td()), phone: phoneOf(r), shifts: job.kind === 'employee' ? shiftsTxt(r, job.from, job.to) : '' };
  }
  function shiftsTxt(e, from, to) {
    const mine = x => x.empId === e.id || x.providerId === e.id || x.staffId === e.id || (!x.empId && x.name && x.name === e.name);
    const dn = d => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    const xs = L('shifts').filter(x => mine(x) && x.date >= from && x.date <= to).sort((a, b) => String(a.date).localeCompare(b.date)).map(x => `${dn(x.date)} ${x.start || x.from || ''}-${x.end || x.to || ''}`);
    return xs.length ? xs.join(', ') : 'no shifts scheduled';
  }
  const merge = (s, F) => String(s || '').replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k) => F[k.toLowerCase()] ?? m);
  function htmlFor(job, F) {
    const p = String(merge(job.body, F)).split(/\n{2,}/).map(x => `<p style="margin:0 0 14px">${E(x).replace(/\n/g, '<br>')}</p>`).join('');
    if (!job.marketing) return null;
    const btn = job.link ? `<p style="margin:22px 0"><a href="${E(job.link)}" style="background:#0f766e;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block">${E(job.btn || 'Learn more')}</a></p>` : '';
    return `<!doctype html><html><body style="margin:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1f2937"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:12px;overflow:hidden">
      ${job.img ? `<tr><td><img src="cid:ad1" alt="${E(job.head || '')}" width="600" style="display:block;width:100%;height:auto"></td></tr>` : ''}
      <tr><td style="padding:26px 28px 8px">${job.head ? `<h1 style="font-size:24px;margin:0 0 14px;color:#0f172a">${E(merge(job.head, F))}</h1>` : ''}${p}${btn}</td></tr>
      <tr><td style="padding:14px 28px 24px;font-size:12px;color:#6b7280;border-top:1px solid #eef0f2">${E(ourCo())}${job.addr ? ' · ' + E(job.addr) : ''}<br>You are receiving this because you are a customer or asked us for information. To stop these emails, reply with "unsubscribe".</td></tr></table></td></tr></table></body></html>`;
  }

  /* ---------- sending ---------- */
  async function sendCloud(m) {
    const att = [], size = m.files.reduce((s, f) => s + (f.blob ? f.blob.size : 0), 0);
    if (size > 10 * 1024 * 1024) throw new Error('Attachments are over 10 MB');
    for (const f of m.files) att.push({ name: f.name, type: f.blob.type || mimeOf(f.name), base64: await b64(f.blob), cid: f.cid });
    await LYNK_CLOUD.api('/api/mail', { method: 'POST', json: { app: LYNK_CLOUD.app || APP, to: m.to, cc: m.cc || '', subject: m.subject, text: m.text, html: m.html || undefined, attachments: att, bulk: !!m.bulk, marketing: !!m.marketing } });
  }
  async function sendSmsCloud(to, text, marketing) { await LYNK_CLOUD.api('/api/sms', { method: 'POST', json: { app: LYNK_CLOUD.app || APP, to, text, marketing: !!marketing } }); }
  const smsLink = (to, text) => { const a = document.createElement('a'); a.href = `sms:${encodeURIComponent(String(to).replace(/[^\d+]/g, ''))}${/iPhone|iPad|Mac/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(text)}`; document.body.append(a); a.click(); a.remove(); };
  const dl = (name, blob) => { if (typeof saveFile === 'function' && !/\.pdf$/i.test(name)) return saveFile(name, blob, 'Saved ' + name); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
  const mailto = (to, subj, body, cc) => { const a = document.createElement('a'); a.href = `mailto:${encodeURIComponent(to || '')}?${cc ? 'cc=' + encodeURIComponent(cc) + '&' : ''}subject=${encodeURIComponent(subj || '')}&body=${encodeURIComponent(body || '')}`; a.target = '_blank'; document.body.append(a); a.click(); a.remove(); };

  function logRun(o) { const log = [o, ...(CFG().log || [])].slice(0, 60); setC({ log }); }
  function crmLog(a, r, job, F) {
    if (!a.rel || typeof save !== 'function' || !has('crmActs')) return;
    save('crmActs', { id: typeof uid === 'function' ? uid() : String(Date.now() + Math.random()), at: Date.now(), by: me(), owner: me(), rel: { k: a.rel, id: r.id }, type: 'email', subj: merge(job.subject, F), body: merge(job.body, F).slice(0, 2000), to: a.emailOf(r), done: true, doneAt: Date.now(), bulk: true, camp: job.camp || '' });
    if (a.rel === 'lead' && (!r.status || /^new/i.test(r.status))) save('crmLeads', { ...S.crmLeads[r.id], status: 'Attempting contact' });
  }

  /* ---------- recipients for a job ---------- */
  function people(job) {
    const a = audOf(job.aud), U = unsubs(); if (!a) return { ok: [], skip: [] };
    const ok = [], skip = [], seen = new Set();
    for (const r of L(a.col).sort((x, y) => nm(x).localeCompare(nm(y)))) {
      const em = String(a.emailOf(r) || '').trim(), ph = phoneOf(r), ch = job.ch || 'email', canE = okEmail(em), canT = okPhone(ph), why = ch === 'email' && !canE ? 'no email' : ch === 'sms' && !canT ? 'no mobile number' : ch === 'both' && !canE && !canT ? 'no email or mobile' : job.marketing && (U.has(em.toLowerCase()) || (ph && U.has(ph.replace(/\D/g, '')))) ? 'unsubscribed' : job.marketing && (r.optOut || r.unsub || r.noMarketing) ? 'opted out' : job.marketing && a.consentOf && !a.consentOf(r) ? 'no marketing consent' : seen.has((em || ph).toLowerCase()) ? 'duplicate' : job.balOnly && balOf(r) < 0.01 ? 'no balance' : job.repsOnly && !isRep(r) ? 'not a sales rep' : '';
      if (why) skip.push({ r, why }); else { seen.add((em || ph).toLowerCase()); ok.push(r); }
    }
    return { ok, skip };
  }

  /* ---------- the bulk email dialog ---------- */
  const PRESETS = () => [
    { k: 'stmt', sms: "{{our_company}}: Hi {{first}}, your balance is {{balance}}. We've emailed your statement. Questions? Just reply.", n: 'Statements to customers who owe', d: 'Each customer gets their own statement of account', aud: 'cust', docs: ['stmt'], balOnly: 1, subject: 'Statement of account from {{our_company}}', body: 'Hello {{first}},\n\nPlease find your statement of account attached. The balance due is {{balance}}.\n\nThank you for your business.' },
    { k: 'inv', sms: '{{our_company}}: Hi {{first}}, you have open invoices totalling {{balance}}. Copies are in your email.', n: 'Open invoices to customers', d: 'Every open invoice, attached to each customer', aud: 'cust', docs: ['open'], balOnly: 1, subject: 'Your open invoices from {{our_company}}', body: 'Hello {{first}},\n\nAttached are your open invoices, {{balance}} in all. Please let us know if you have any questions.\n\nThank you.' },
    { k: 'po', sms: "{{our_company}}: Hi {{first}}, we've emailed our open purchase orders. Please confirm delivery dates.", n: 'Open purchase orders to vendors', d: 'Each vendor gets their open purchase orders', aud: 'vend', docs: ['po'], subject: 'Purchase orders from {{our_company}}', body: 'Hello {{first}},\n\nPlease find our open purchase orders attached. Kindly confirm the delivery dates.\n\nThank you.' },
    { k: 'pay', sms: 'Hi {{first}}, your pay stub and hours for {{period}} have been emailed to you.', n: 'Pay stubs and hours to employees', d: 'Pay stubs plus an hours, pay and commission summary', aud: ['emps', 'emps2', 'prov'], docs: ['stub', 'sum'], days: [-14, 0], subject: 'Your pay and hours: {{period}}', body: 'Hi {{first}},\n\nAttached are your pay stub and a summary of your hours for {{period}}.\n\nThank you for your work.' },
    { k: 'sched', sms: "Hi {{first}}, your shifts {{period}}: {{shifts}}. Reply if you can't make one.", n: 'Schedules to employees', d: 'Each person gets their own shifts and time off', aud: ['emps', 'emps2', 'prov'], docs: ['sched'], days: [0, 13], subject: 'Your schedule: {{period}}', body: 'Hi {{first}},\n\nHere is your schedule for {{period}}. Let us know as soon as possible if you cannot work a shift.\n\nThank you.' },
    { k: 'comm', sms: 'Hi {{first}}, your commission breakdown for {{period}} has been emailed to you.', n: 'Commission breakdowns to sales reps', d: 'Every sale and the commission on it', aud: ['emps'], docs: ['comm'], repsOnly: 1, days: [-30, 0], subject: 'Your commission: {{period}}', body: 'Hi {{first}},\n\nAttached is your commission breakdown for {{period}}.\n\nGreat work.' },
    { k: 'pts', sms: '{{our_company}}: Hi {{first}}, your health summary has been emailed to you.', n: 'Patient summaries', d: 'Only with the patient\u2019s permission: email is not fully private', aud: ['pat'], docs: ['summary'], subject: 'Your health summary', body: 'Hello {{first}},\n\nAs you asked, your health summary is attached.\n\nKind regards.' },
    { k: 'mkt', sms: '{{our_company}}: Hi {{first}}, ', n: 'Marketing email', d: 'An offer or newsletter with a picture and a link', aud: ['leads', 'cust', 'pat', 'crmc', 'ctc', 'clients'], docs: [], marketing: 1, subject: '', body: 'Hello {{first}},\n\n' },
    { k: 'file', sms: '{{our_company}}: Hi {{first}}, ', n: 'Any file to a group', d: 'Upload a PDF, Word or Excel file and send it to everyone you pick', aud: null, docs: [], subject: '', body: 'Hello {{first}},\n\nPlease find the attached file.\n\nThank you.' }
  ].filter(p => !p.aud || (Array.isArray(p.aud) ? p.aud : [p.aud]).some(k => AUDS().some(a => a.k === k)))
    .filter(p => !p.docs.length || (DOCS[audOf(pickAud(p.aud)).kind] || []).some(d => p.docs.includes(d.k) && (!d.ok || d.ok())));
  const pickAud = a => !a ? AUDS()[0] && AUDS()[0].k : Array.isArray(a) ? (a.find(k => AUDS().some(x => x.k === k)) || a[0]) : a;

  function bulk(o = {}) {
    if (!AUDS().length) return say('There is nobody to email yet');
    const P = o.preset ? PRESETS().find(p => p.k === o.preset) || {} : {};
    const job = { aud: o.aud || pickAud(P.aud), docs: [...(P.docs || [])], fmts: ['pdf'], shared: [], subject: P.subject || '', body: P.body || 'Hello {{first}},\n\n', marketing: !!(P.marketing || o.marketing), balOnly: !!P.balOnly, repsOnly: !!P.repsOnly, ids: o.ids || null, camp: o.camp || '', head: '', link: '', btn: 'Learn more', img: null, addr: CFG().addr || '', what: P.n || o.what || 'Email', ch: o.ch || 'email', sms: P.sms || '{{our_company}}: Hi {{first}}, ', smsOk: false };
    const days = P.days || [-30, 0]; job.from = plus(td(), days[0]); job.to = plus(td(), days[1]);
    if (job.marketing && !crmOn()) return say('Marketing emails are part of the CRM & Marketing add-on');
    if (o.camp && has('crmCamps') && S.crmCamps[o.camp]) campFill(job, S.crmCamps[o.camp]);
    if (job.marketing && !AUDS().some(a => a.k === job.aud)) job.aud = AUDS()[0].k;
    let picked = null; const sel = new Set();
    const draw = () => {
      const a = audOf(job.aud); job.kind = a.kind; const pp = people(job);
      if (picked === null || picked !== job.aud + job.ch + job.marketing + job.balOnly + job.repsOnly) { sel.clear(); for (const r of pp.ok) if (!job.ids || job.ids.includes(r.id)) sel.add(r.id); picked = job.aud + job.ch + job.marketing + job.balOnly + job.repsOnly; }
      const D = (DOCS[a.kind] || []).filter(d => !d.ok || d.ok()), per = D.some(d => d.per && job.docs.includes(d.k));
      const camps = has('crmCamps') ? L('crmCamps') : [];
      $('f-b').innerHTML = `<div class="lm-grid">
        <div class="lm-col"><h4>1 · Who</h4><div class="row" style="gap:12px;margin-bottom:6px;flex-wrap:wrap"><b>Send by</b>${[['email', 'Email'], ['sms', 'Text message'], ['both', 'Both']].map(([k, n]) => `<label class="ck"><input type="radio" name="lm-ch" value="${k}"${job.ch === k ? ' checked' : ''}> ${n}</label>`).join('')}</div><label>Send to <select id="lm-aud">${AUDS().map(x => `<option value="${x.k}"${x.k === job.aud ? ' selected' : ''}>${E(x.n)} (${L(x.col).length})</option>`).join('')}</select></label>
          <div class="row" style="gap:10px;flex-wrap:wrap;margin:6px 0">${a.kind === 'customer' ? `<label class="ck"><input type="checkbox" id="lm-bal"${job.balOnly ? ' checked' : ''}> Only those who owe</label>` : ''}${a.kind === 'employee' && D.some(d => d.k === 'comm') ? `<label class="ck"><input type="checkbox" id="lm-reps"${job.repsOnly ? ' checked' : ''}> Only sales reps</label>` : ''}${crmOn() ? `<label class="ck"><input type="checkbox" id="lm-mkt"${job.marketing ? ' checked' : ''}> Marketing email</label>` : ''}</div>
          <input id="lm-q" placeholder="Search names" style="width:100%;margin-bottom:6px"><div class="lm-list">${pp.ok.map(r => `<label class="ck lm-p" data-q="${E((nm(r) + ' ' + a.emailOf(r)).toLowerCase())}"><input type="checkbox" data-lmp="${E(r.id)}"${sel.has(r.id) ? ' checked' : ''}> <span><b>${E(nm(r))}</b> <span class="mute">${E([job.ch !== 'sms' ? a.emailOf(r) : '', job.ch !== 'email' ? phoneOf(r) : ''].filter(Boolean).join(' · '))}${a.kind === 'customer' && has('invoices') ? ' · owes ' + money(balOf(r)) : ''}</span></span></label>`).join('') || '<p class="note">Nobody here has an email address yet.</p>'}</div>
          <p class="note" style="margin:6px 0 0"><b id="lm-n">${sel.size}</b> selected${pp.skip.length ? ` · ${pp.skip.length} left out (${[...new Set(pp.skip.map(s => s.why))].join(', ')})` : ''} · <a href="#" data-lm="all">all</a> · <a href="#" data-lm="none">none</a></p>
          ${job.marketing && a.consentOf ? '<p class="note">Only patients who agreed to offers are listed. Tick “Agrees to health reminders and offers” on the patient to add them.</p>' : ''}</div>
        <div class="lm-col"><h4>2 · Attach</h4>${D.length ? D.map(d => `<label class="ck"><input type="checkbox" data-lmd="${d.k}"${job.docs.includes(d.k) ? ' checked' : ''}> ${E(d.n)}</label>`).join('<br>') : '<p class="note" style="margin:0">No documents of their own for this group: attach a file below if you like.</p>'}
          ${per ? `<div class="row" style="gap:6px;margin-top:8px"><label>From <input type="date" id="lm-from" value="${job.from}"></label><label>To <input type="date" id="lm-to" value="${job.to}"></label></div>` : ''}
          <p style="margin:10px 0 4px"><b>As</b> ${['pdf', 'docx', 'xlsx'].map(f => `<label class="ck" style="margin-right:8px"><input type="checkbox" data-lmf="${f}"${job.fmts.includes(f) ? ' checked' : ''}> ${f === 'pdf' ? 'PDF' : f === 'docx' ? 'Word' : 'Excel'}</label>`).join('')}</p>
          <label class="btn sm" style="cursor:pointer;display:inline-block;margin-top:6px">Attach a file for everyone<input type="file" id="lm-file" multiple hidden></label>
          <div class="note">${job.shared.map((f, i) => `${E(f.name)} <a href="#" data-lmx="${i}">remove</a>`).join('<br>')}</div></div>
        <div class="lm-col lm-wide"><h4>3 · Message</h4>
          ${job.marketing ? `<div class="row" style="gap:8px;flex-wrap:wrap">${camps.length ? `<label>Campaign <select id="lm-camp"><option value="">None</option>${camps.map(c => `<option value="${E(c.id)}"${c.id === job.camp ? ' selected' : ''}>${E(c.name)}</option>`).join('')}</select></label>` : ''}<label style="flex:1">Headline <input id="lm-head" value="${E(job.head)}" style="width:100%"></label></div>
            <div class="row" style="gap:8px;flex-wrap:wrap"><label style="flex:2">Button link <input id="lm-link" value="${E(job.link)}" placeholder="https://…" style="width:100%"></label><label style="flex:1">Button text <input id="lm-btn" value="${E(job.btn)}" style="width:100%"></label><label class="btn sm" style="cursor:pointer;align-self:end">${job.img ? 'Change picture' : 'Add ad picture'}<input type="file" id="lm-img" accept="image/png,image/jpeg,image/gif" hidden></label></div>
            <label>Your mailing address (required in marketing emails) <input id="lm-addr" value="${E(job.addr)}" style="width:100%"></label>` : ''}
          ${job.ch !== 'email' ? `<label>Text message <textarea id="lm-sms" rows="3" style="width:100%">${E(job.sms)}</textarea></label><p class="note" style="margin:2px 0"><span id="lm-smsn">${job.sms.length}</span> characters. Texts over 160 characters go as several parts and cost more. Texts cannot carry files: choose <b>Both</b> to also email the documents.${job.marketing ? ' “Reply STOP to opt out” is added.' : ''}</p>${job.marketing ? `<label class="ck"><input type="checkbox" id="lm-smsok"${job.smsOk ? ' checked' : ''}> These people agreed to get marketing texts from us (required by law in the US and Canada)</label>` : ''}` : ''}<div${job.ch === 'sms' ? ' hidden' : ''}><label>Subject <input id="lm-subj" value="${E(job.subject)}" style="width:100%"></label>
          <label>Message <textarea id="lm-body" rows="7" style="width:100%">${E(job.body)}</textarea></label>
          <p class="note" style="margin:2px 0">Fill-ins: {{first}} {{name}} {{company}} {{email}} {{balance}} {{period}} {{our_company}} {{today}}. Everyone gets their own email: nobody sees the others' addresses.</p></div>
          ${job.marketing ? '<p class="note" style="margin:2px 0">Send marketing only to people who agreed to hear from you or bought from you recently (CASL in Canada, CAN-SPAM in the US, GDPR in Europe). An unsubscribe line is added and anyone who replies “unsubscribe” should be added to the Email centre’s unsubscribe list.</p>' : ''}
          ${job.ch !== 'email' && !smsOn() ? '<p class="note" style="margin:2px 0"><b>Texts:</b> this copy cannot send texts by itself. Send opens each text in your messages app, one by one (on a computer, one linked to your phone). On Lynk Cloud with Twilio set up, texts send straight away.</p>' : ''}${cloud() || job.ch === 'sms' ? '' : '<p class="note" style="margin:2px 0"><b>This copy cannot send email by itself.</b> Use <b>One by one</b> (your email app opens for each person and their files download) or <b>Mail-merge pack</b>. On Lynk Cloud, emails send straight away with the files attached.</p>'}</div></div>`;
    };
    const read = () => {
      const g = id => $(id) ? $(id).value : undefined;
      job.subject = g('lm-subj') ?? job.subject; job.sms = g('lm-sms') ?? job.sms; if ($('lm-smsok')) job.smsOk = $('lm-smsok').checked; job.body = g('lm-body') ?? job.body;
      if ($('lm-from')) { job.from = g('lm-from'); job.to = g('lm-to'); }
      if (job.marketing) { job.head = g('lm-head') ?? job.head; job.link = g('lm-link') ?? job.link; job.btn = g('lm-btn') ?? job.btn; job.addr = g('lm-addr') ?? job.addr; }
    };
    const chosen = () => people(job).ok.filter(r => sel.has(r.id));
    formDlg({ title: 'Bulk email or text', wide: true, noWhy: true, html: '<div></div>', saveLabel: 'Send',
      buttons: [{ act: 'prev', label: 'Preview' }, ...(cloud() ? [{ act: 'test', label: 'Send me a test' }] : []), { act: 'pack', label: 'Mail-merge pack' }],
      onAct: async a => { read(); if (a === 'prev') return preview(job, chosen()[0]); if (a === 'test') return test(job, chosen()[0]); if (a === 'pack') return pack(job, chosen()); },
      onSave: () => { read(); const rs = chosen(); if (!rs.length) { say('Pick at least one person'); return false; } if (job.ch !== 'sms' && !job.subject.trim()) { say('Add a subject'); return false; } if (job.ch !== 'email' && job.sms.replace(/\{\{[^}]+\}\}/g, '').replace(/[\s:,]/g, '').length < 3) { say('Write the text message'); return false; } if (job.ch !== 'email' && job.marketing && !job.smsOk) { say('Tick the box to confirm these people agreed to marketing texts'); return false; } if (job.marketing && job.ch !== 'sms' && !job.addr.trim()) { say('Add your mailing address: the law requires it in marketing emails'); return false; } setC({ addr: job.addr }); run(job, rs); return false; } });
    const dlg = $('dlg-f'); dlg.classList.add('lm-dlg'); draw();
    const b = $('f-b');
    b.onchange = async e => {
      const t = e.target; read();
      if (t.name === 'lm-ch') { job.ch = t.value; picked = null; }
      else if (t.id === 'lm-smsok') return;
      else if (t.id === 'lm-aud') { job.aud = t.value; job.ids = null; const k = audOf(job.aud).kind; job.docs = job.docs.filter(d => (DOCS[k] || []).some(x => x.k === d)); }
      else if (t.id === 'lm-bal') job.balOnly = t.checked; else if (t.id === 'lm-reps') job.repsOnly = t.checked;
      else if (t.id === 'lm-mkt') { job.marketing = t.checked; if (job.marketing && /^Hello \{\{first\}\},\n\n$/.test(job.body)) job.body += 'We have something new for you.\n\n'; }
      else if (t.dataset.lmp) { t.checked ? sel.add(t.dataset.lmp) : sel.delete(t.dataset.lmp); $('lm-n').textContent = sel.size; return; }
      else if (t.dataset.lmd) job.docs = t.checked ? [...job.docs, t.dataset.lmd] : job.docs.filter(x => x !== t.dataset.lmd);
      else if (t.dataset.lmf) { job.fmts = t.checked ? [...job.fmts, t.dataset.lmf] : job.fmts.filter(x => x !== t.dataset.lmf); return; }
      else if (t.id === 'lm-file') { for (const f of t.files) { if (f.size > 8e6) { say(f.name + ' is over 8 MB'); continue; } job.shared.push({ name: f.name, blob: f }); } }
      else if (t.id === 'lm-img') { const f = t.files[0]; if (f) { if (f.size > 2e6) return say('Use a picture under 2 MB'); job.img = { name: 'ad' + (f.name.match(/\.[a-z]+$/i) || ['.png'])[0], blob: f, cid: 'ad1' }; } }
      else if (t.id === 'lm-camp') { job.camp = t.value; if (S.crmCamps[t.value]) campFill(job, S.crmCamps[t.value]); }
      else if (t.id === 'lm-from' || t.id === 'lm-to') return;
      else return;
      draw();
    };
    b.oninput = e => { if (e.target.id === 'lm-sms') { const v = e.target.value; $('lm-smsn').textContent = v.length + (segs(v) > 1 ? ` (${segs(v)} parts)` : ''); return; } if (e.target.id !== 'lm-q') return; const q = e.target.value.toLowerCase(); for (const x of b.querySelectorAll('.lm-p')) x.hidden = q && !x.dataset.q.includes(q); };
    b.onclick = e => { const x = e.target.closest('[data-lm],[data-lmx]'); if (!x) return; e.preventDefault(); read();
      if (x.dataset.lmx != null) { job.shared.splice(+x.dataset.lmx, 1); return draw(); }
      const vis = [...b.querySelectorAll('.lm-p:not([hidden]) input')].map(i => i.dataset.lmp); if (x.dataset.lm === 'all') vis.forEach(i => sel.add(i)); else vis.forEach(i => sel.delete(i)); draw(); };
  }
  function campFill(job, c) {
    job.camp = c.id; const ad = c.ads || {}, h = (ad.h || []).filter(Boolean);
    job.head = job.head || ad.headline || h[0] || c.name || ''; if (!job.subject) job.subject = ad.headline || h[0] || c.name || '';
    const desc = ad.primary || (ad.d || []).filter(Boolean).join(' ') || ad.desc || '';
    if (desc && !job.body.includes(desc)) job.body = `Hello {{first}},\n\n${desc}\n\n`;
    if (c.url) { try { const u = new URL(/^https?:/i.test(c.url) ? c.url : 'https://' + c.url); u.searchParams.set('utm_source', 'email'); u.searchParams.set('utm_medium', 'email'); u.searchParams.set('utm_campaign', c.utmC || slug(c.name)); job.link = u.toString(); } catch (e) { } }
    if (ad.cta) job.btn = String(ad.cta).replace(/_/g, ' ').toLowerCase().replace(/^./, m => m.toUpperCase());
  }
  async function msgFor(job, r, files) {
    const a = audOf(job.aud), F = fields(r, job), html = htmlFor(job, F), fs = files || await filesFor(job, r);
    if (html && job.img) fs.unshift(job.img);
    return { to: a.emailOf(r), subject: merge(job.subject, F), text: merge(job.body, F) + (job.marketing && job.link ? `\n\n${job.btn || 'Learn more'}: ${job.link}` : '') + (job.marketing && job.addr ? `\n\n${ourCo()} · ${job.addr}` : ''), html, files: fs, marketing: job.marketing, bulk: true, F };
  }
  async function preview(job, r) {
    if (!r) return say('Pick at least one person');
    const m = await msgFor(job, r), w = window.open('', '_blank', 'width=720,height=820'); if (!w) return say('Allow pop-ups to see the preview');
    const att = m.files.map(f => `<a download="${E(f.name)}" href="${URL.createObjectURL(f.blob)}">${E(f.name)}</a> (${Math.max(1, Math.round(f.blob.size / 1024))} KB)`).join('<br>') || 'none';
    w.document.write(`<title>Preview</title><div style="font:14px Arial;padding:14px;background:#f1f5f9"><b>To:</b> ${E(m.to)}<br><b>Subject:</b> ${E(m.subject)}<br><b>Files:</b><br>${att}</div>${m.html ? m.html.replace('cid:ad1', job.img ? URL.createObjectURL(job.img.blob) : '') : `<pre style="font:15px Arial;white-space:pre-wrap;padding:14px">${E(m.text)}</pre>`}`);
  }
  async function test(job, r) {
    if (!r) return say('Pick at least one person'); const to = myEmail(); if (!to) return say('Sign in to Lynk Cloud to send a test');
    try { const m = await msgFor(job, r); await sendCloud({ ...m, to, subject: '[Test] ' + m.subject }); say('Test sent to ' + to); } catch (e) { say(e.message || 'Could not send'); }
  }
  async function pack(job, rs) {
    if (!rs.length) return say('Pick at least one person'); if (!T()) return say('This app cannot make zip files');
    say('Preparing files…'); const files = [], rows = [['Email', 'Mobile', 'Name', 'Subject', 'Message', 'Text message', 'Files']];
    for (const r of rs) { const m = await msgFor(job, r), dir = slug(nm(r)) + '/'; for (const f of m.files) files.push({ name: dir + f.name, data: new Uint8Array(await f.blob.arrayBuffer()) }); rows.push([job.ch === 'sms' ? '' : m.to, job.ch === 'email' ? '' : phoneOf(r), nm(r), m.subject, m.text, job.ch === 'email' ? '' : merge(job.sms, m.F), m.files.map(f => dir + f.name).join('; ')]); }
    const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    files.push({ name: 'email-list.csv', data: '\ufeff' + csv }, { name: 'README.txt', data: 'Mail-merge pack from Lynk\r\n\r\nemail-list.csv has one row per person: email, name, subject, message and their files (in the folder with their name).\r\nUse it with your email program\'s mail merge (for example Word + Outlook, or a Gmail mail-merge add-on), or send each one yourself.\r\n' + (job.marketing ? '\r\nMarketing emails must include your mailing address and a way to unsubscribe.\r\n' : '') });
    if (job.marketing && job.img) files.push({ name: job.img.name, data: new Uint8Array(await job.img.blob.arrayBuffer()) });
    dl(`email-pack-${slug(job.what)}-${td()}.zip`, new Blob(T().zipWrite(files), { type: 'application/zip' }));
    logRun({ id: Date.now().toString(36), t: Date.now(), by: me(), what: job.what + ' (mail-merge pack)', aud: audOf(job.aud).n, n: rs.length, sent: 0, failed: 0, how: 'pack', list: rs.slice(0, 300).map(r => ({ to: audOf(job.aud).emailOf(r), name: nm(r), ok: null })) });
  }

  /* send everyone: on the cloud automatically, otherwise one by one */
  async function run(job, rs) {
    const a = audOf(job.aud), wantE = job.ch !== 'sms', wantT = job.ch !== 'email', auto = (!wantE || cloud()) && (!wantT || smsOn());
    const rec = { id: Date.now().toString(36), t: Date.now(), by: me(), what: job.what + (job.marketing ? ' (marketing)' : '') + (job.ch === 'sms' ? ' · text' : job.ch === 'both' ? ' · email + text' : ''), aud: a.n, n: rs.length, sent: 0, texts: 0, failed: 0, how: auto ? 'cloud' : 'app', list: [] };
    let stop = false, i = 0;
    const b = $('f-b'), f = $('f-f');
    const paint = msg => { b.innerHTML = `<h4 style="margin-top:0">${auto ? 'Sending' : 'One by one'} · ${i} of ${rs.length}</h4><div class="lm-bar"><i style="width:${Math.round(i / rs.length * 100)}%"></i></div><p class="note">${E(msg || '')}</p><p>${wantE ? rec.sent + ' emailed' : ''}${wantE && wantT ? ' · ' : ''}${wantT ? rec.texts + ' texted' : ''}${rec.skipped ? ` · ${rec.skipped} skipped (nothing to send)` : ''}${rec.failed ? ` · <b style="color:#b91c1c">${rec.failed} failed</b>` : ''}</p><div class="lm-list" style="max-height:200px">${rec.list.slice().reverse().map(x => `<div>${x.ok ? '✓' : x.ok === false ? '✗' : '·'} ${E(x.name)} <span class="mute">${E(x.to)}${x.err ? ' · ' + E(x.err) : ''}</span></div>`).join('')}</div>`; };
    f.innerHTML = `<button type="button" class="btn" id="lm-stop">${auto ? 'Stop' : 'Finish'}</button>${auto ? '' : `<button type="button" class="btn" id="lm-skip">Skip</button><button type="button" class="btn p" id="lm-next">${wantE ? 'Open email' : 'Open text'} for next person</button>`}`;
    const done = () => { logRun(rec); f.innerHTML = '<button type="button" class="btn p" id="lm-close">Close</button>'; $('lm-close').onclick = () => { $('dlg-f').close(); if (location.hash === '#mail' && typeof soon === 'function') soon(); }; paint(stop ? 'Stopped' : 'Done'); if (typeof audit === 'function') audit(job.ch === 'sms' ? 'Bulk text' : 'Bulk email', `${rec.what} · ${rec.sent} emailed, ${rec.texts} texted of ${rec.n}${rec.failed ? ', ' + rec.failed + ' failed' : ''}`, 'mail'); };
    $('lm-stop').onclick = () => { stop = true; if (!auto) done(); };
    const one = async (r, x) => {
      const m = await msgFor(job, r), ph = phoneOf(r), errs = [];
      const hasFiles = m.files.filter(q => q !== job.img).length || job.shared.length;
      if (wantE && okEmail(m.to)) { if (job.docs.length && !hasFiles && !wantT) { x.ok = null; x.err = 'skipped: nothing to send them in this period'; rec.skipped = (rec.skipped || 0) + 1; return m; }
        if (auto) { try { await sendCloud(m); rec.sent++; } catch (e) { errs.push('email: ' + (e.message || 'failed')); } } else { for (const fl of m.files) dl(fl.name, fl.blob); mailto(m.to, m.subject, m.text); rec.sent++; } }
      if (wantT && okPhone(ph)) { const t = merge(job.sms, m.F);
        if (auto) { try { await sendSmsCloud(ph, t, job.marketing); rec.texts++; } catch (e) { errs.push('text: ' + (e.message || 'failed')); } } else { setTimeout(() => smsLink(ph, t + (job.marketing ? ' Reply STOP to opt out.' : '')), wantE && okEmail(m.to) ? 1200 : 0); rec.texts++; } }
      if (errs.length) { x.ok = false; x.err = errs.join('; '); rec.failed++; if (/402|add-on|limit|not set up/i.test(x.err)) stop = true; } else x.ok = true;
      if (x.ok) crmLog(a, r, job, m.F);
      return m;
    };
    const who = r => [wantE ? a.emailOf(r) : '', wantT ? phoneOf(r) : ''].filter(Boolean).join(' · ');
    if (auto) {
      for (; i < rs.length && !stop; i++) { const r = rs[i]; paint('Preparing ' + nm(r) + '…'); const x = { to: who(r), name: nm(r), id: r.id };
        try { await one(r, x); } catch (e) { x.ok = false; x.err = e.message || 'failed'; rec.failed++; }
        rec.list.push(x); await new Promise(z => setTimeout(z, 250)); }
      paint(); return done();
    }
    const next = async skip => { if (i >= rs.length) return done(); const r = rs[i]; const x = { to: who(r), name: nm(r), id: r.id };
      if (skip) { x.ok = null; x.err = 'skipped'; } else await one(r, x);
      rec.list.push(x); i++; paint(i < rs.length ? `Next: ${nm(rs[i])}. ${wantE ? 'Attach the downloaded files to the email that opened and send it' : 'Send the text that opened'}, then continue.` : 'That was the last one.'); if (i >= rs.length) done(); };
    $('lm-next').onclick = () => next(false); $('lm-skip').onclick = () => next(true);
    paint(`First: ${nm(rs[0])}. Each click ${wantE ? 'downloads their files and opens a filled-in email in your email app' : ''}${wantE && wantT ? ', then ' : ''}${wantT ? 'opens a filled-in text in your messages app' : ''}.`);
  }


  /* ---------- one email with files, from any document preview ---------- */
  function allEmails() { const m = new Map(); for (const a of AUDS()) for (const r of L(a.col)) { const e = a.emailOf(r); if (okEmail(e) && !m.has(e.toLowerCase())) m.set(e.toLowerCase(), [e, nm(r)]); } return [...m.values()].slice(0, 2000); }
  function compose(o = {}) {
    const files = [...(o.files || [])], title = o.title || (files[0] ? stem(files[0].name).replace(/[-_]+/g, ' ') : '');
    const extra = { docx: false, xlsx: false };
    formDlg({ title: 'Email', wide: true, noWhy: true, html: `<datalist id="lm-dl">${allEmails().map(([e, n]) => `<option value="${E(e)}">${E(n)}</option>`).join('')}</datalist>`,
      rows: [[{ id: 'to', label: 'To', value: o.to || '', req: true }, { id: 'cc', label: 'Cc', value: o.cc || '' }], { id: 'subj', label: 'Subject', value: o.subject || (title + (ourCo() ? ' · ' + ourCo() : '')) }, { id: 'body', label: 'Message', type: 'textarea', rows: 7, value: o.text || `Hello,\n\nPlease find ${title || 'the attached file'} attached.\n\nThank you.` }],
      top: `<p class="note" style="margin-top:0">Files: <b>${E(files.map(f => f.name).join(', ') || 'none')}</b>${files.some(f => /\.pdf$/i.test(f.name)) && T() ? ` · also attach as <label class="ck"><input type="checkbox" id="lm-x-docx"> Word</label> <label class="ck"><input type="checkbox" id="lm-x-xlsx"> Excel</label>` : ''}</p>${cloud() ? '' : '<p class="note">This copy cannot send email by itself: the files download and your email app opens with the message filled in, ready for you to attach them.</p>'}`,
      saveLabel: cloud() ? 'Send' : 'Download and open email app',
      onSave: async v => {
        const tos = String(v.to || '').split(/[,;]/).map(x => x.trim()).filter(Boolean); if (!tos.length || !tos.every(okEmail)) { say('Check the email address'); return false; }
        extra.docx = $('lm-x-docx') && $('lm-x-docx').checked; extra.xlsx = $('lm-x-xlsx') && $('lm-x-xlsx').checked;
        const fs = [...files]; for (const f of ['docx', 'xlsx']) if (extra[f]) for (const p of files.filter(x => /\.pdf$/i.test(x.name))) try { fs.push({ name: stem(p.name) + '.' + f, blob: await T().toFmt(f, p.blob, p.name) }); } catch (e) { }
        if (cloud()) { try { await sendCloud({ to: tos.join(','), cc: v.cc, subject: v.subj, text: v.body, files: fs }); } catch (e) { say(e.message || 'Could not send'); return false; } say('Email sent'); }
        else { for (const f of fs) dl(f.name, f.blob); setTimeout(() => mailto(tos.join(','), v.subj, v.body + (ourCo() ? '\n' + ourCo() : ''), v.cc), 400); say('Files downloaded: attach them to the email that opened'); }
        logRun({ id: Date.now().toString(36), t: Date.now(), by: me(), what: v.subj, aud: 'One email', n: 1, sent: 1, failed: 0, how: cloud() ? 'cloud' : 'app', list: [{ to: tos.join(', '), name: '', ok: true }] });
        if (typeof audit === 'function') audit('Email', `${v.subj} to ${tos.join(', ')}`, 'mail'); $('dlg-f').close(); return false; } });
    const t = $('f-to'); if (t) t.setAttribute('list', 'lm-dl');
  }

  /* ---------- the Email centre page ---------- */
  function page() {
    const el = $('mail-body'); if (!el) return; const log = CFG().log || [], mo = td().slice(0, 7);
    const sent = log.filter(r => new Date(r.t).toISOString().slice(0, 7) === mo).reduce((s, r) => s + (r.sent || 0), 0), failed = log.reduce((s, r) => s + (r.failed || 0), 0);
    el.innerHTML = `<div class="card" style="border-left:4px solid ${cloud() ? '#0f766e' : '#b45309'}"><b>${cloud() ? 'Emails are sent for you by Lynk Cloud' : 'This copy cannot send email by itself'}</b><span class="note" style="margin-left:8px">· Text messages: ${smsOn() ? 'sent for you by Lynk Cloud' : 'open one by one in your messages app'}</span><p class="note" style="margin:4px 0 0">${cloud() ? `Replies go to ${E(myEmail())}. Each person gets their own email with their own files.` : 'Bulk emails open one by one in your email app with each person’s files downloaded, or come as a mail-merge pack (zip with a list) for Outlook, Gmail or Word mail merge. On Lynk Cloud they are sent automatically with the files attached.'}</p></div>
      <div class="kpis" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0">${[['Sent this month', sent], ['Texts this month', log.filter(r => new Date(r.t).toISOString().slice(0, 7) === mo).reduce((s, r) => s + (r.texts || 0), 0)], ['Failed (all time)', failed], ['Unsubscribed', (CFG().unsub || []).length], ['People with email', allEmails().length]].map(([k, v]) => `<div class="card" style="margin:0"><div class="note" style="margin:0">${k}</div><div style="font-size:24px;font-weight:700">${v}</div></div>`).join('')}</div>
      <h3>Start a bulk email or text</h3><p class="note" style="margin-top:-4px">Each one can go by email, text message or both: choose in the first step.</p><div class="lm-cards">${PRESETS().map(p => `<button type="button" class="card lm-card" data-a="lmbulk" data-id="${p.k}"><b>${E(p.n)}</b><span class="note">${E(p.d)}</span>${p.marketing && !crmOn() ? '<span class="tag">Add-on</span>' : ''}</button>`).join('')}</div>
      <h3>Sent</h3>${log.length ? `<div class="tw"><table class="tbl"><thead><tr><th>When</th><th>What</th><th>To</th><th>Sent</th><th>Failed</th><th>By</th><th></th></tr></thead><tbody>${log.map(r => `<tr><td>${E(new Date(r.t).toLocaleString())}</td><td>${E(r.what)}</td><td>${E(r.aud)} (${r.n})</td><td>${r.how === 'pack' ? 'pack' : r.sent}</td><td>${r.failed ? `<b style="color:#b91c1c">${r.failed}</b>` : 0}</td><td>${E(r.by || '')}</td><td><button type="button" class="btn sm" data-a="lmlog" data-id="${E(r.id)}">Details</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nothing sent yet.</p>'}
      <h3>Unsubscribed</h3><p class="note">Marketing emails and texts skip these. Add anyone who replies “unsubscribe” or “STOP”: email addresses or mobile numbers, one per line.</p><textarea id="lm-unsub" rows="4" style="width:100%;max-width:560px">${E((CFG().unsub || []).join('\n'))}</textarea><br><button type="button" class="btn sm" data-a="lmunsub">Save list</button>`;
  }
  ACT.lmbulk = k => bulk({ preset: k }); ACT.lmnew = () => bulk({ preset: 'file' });
  ACT.lmunsub = () => { const v = $('lm-unsub').value.split(/[\n,;]+/).map(x => x.trim().toLowerCase()).map(x => okEmail(x) ? x : okPhone(x) ? x.replace(/\D/g, '') : '').filter(Boolean); setC({ unsub: [...new Set(v)] }); say(`${v.length} unsubscribed address${v.length === 1 ? '' : 'es'} saved`); page(); };
  ACT.lmlog = id => { const r = (CFG().log || []).find(x => x.id === id); if (!r) return; const bad = r.list.filter(x => x.ok === false);
    formDlg({ title: r.what, wide: true, noWhy: true, html: `<p class="note">${E(new Date(r.t).toLocaleString())} · ${E(r.by || '')} · ${E(r.aud)}</p><div class="lm-list" style="max-height:360px">${r.list.map(x => `<div>${x.ok ? '✓' : x.ok === false ? '✗' : '·'} ${E(x.name)} <span class="mute">${E(x.to)}${x.err ? ' · ' + E(x.err) : ''}</span></div>`).join('')}</div>`,
      buttons: bad.length ? [{ act: 'csv', label: 'Download list' }, { act: 'retry', label: `Copy ${bad.length} failed addresses` }] : [{ act: 'csv', label: 'Download list' }], saveLabel: 'Close',
      onAct: a => { if (a === 'csv') dl(`email-${r.id}.csv`, new Blob(['\ufeffName,Email,Result\r\n' + r.list.map(x => `"${x.name}","${x.to}","${x.ok ? 'sent' : x.err || ''}"`).join('\r\n')], { type: 'text/csv' })); if (a === 'retry') { navigator.clipboard && navigator.clipboard.writeText(bad.map(x => x.to).join(', ')); say('Failed addresses copied'); } }, onSave: () => { $('dlg-f').close(); return false; } }); };
  if (typeof VIEWS !== 'undefined') VIEWS.mail = page;

  /* ---------- an Email button on each tab, set up for that tab ---------- */
  const TABS = { customers: ['cust', 'stmt'], ar: ['cust', 'stmt'], sell: ['cust', 'inv'], quotes: ['cust', 'file'], credits: ['cust', 'file'], vendors: ['vend', 'po'], buy: ['vend', 'po'], ap: ['vend', 'po'], pos: ['vend', 'po'], ordering: ['vend', 'file'],
    staff: [['emps', 'emps2', 'prov'], 'pay'], employees: [['emps2', 'emps'], 'pay'], hours: [['emps'], 'pay'], stubs: [['emps'], 'pay'], payroll: [['emps'], 'pay'], comm: [['emps'], 'comm'], schedule: [['emps2', 'emps', 'prov'], 'sched'],
    clients: ['clients', 'file'], patients: ['pat', APP === 'clinic' ? 'pts' : 'file'], chart: ['pat', 'pts'], clinics: ['cli', 'file'], pharmacy: ['pha', 'file'], contacts: ['ctc', 'file'], crm: ['leads', 'file'], ops: [['emps2'], 'sched'] };
  if (APP === 'clinic') delete TABS.schedule; if (APP === 'pharmacy') delete TABS.pos;
  function tabBtn(v) {
    const sec = $('v-' + v), m = TABS[v]; if (!sec || !m || sec.querySelector('.lm-tabbtn')) return;
    const aud = (Array.isArray(m[0]) ? m[0] : [m[0]]).find(k => AUDS().some(a => a.k === k)); if (!aud) return;
    const pre = PRESETS().find(p => p.k === m[1]) ? m[1] : 'file';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn lm-tabbtn'; btn.title = 'Email everyone on this list, with their own documents attached';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-3px;margin-right:4px"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>Email';
    btn.onclick = () => bulk({ preset: pre, aud });
    const tb = btn.cloneNode(true); tb.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-3px;margin-right:4px"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>Text'; tb.title = 'Text message everyone on this list'; tb.onclick = () => bulk({ preset: pre, aud, ch: 'sms' });
    const head = sec.querySelector('.head'); if (head) { const sp = head.querySelector('.sp'); sp ? sp.after(btn, tb) : head.append(btn, tb); return; }
    const bar = document.createElement('div'); bar.className = 'lm-tabbar'; bar.append(btn, tb); sec.prepend(bar);
  }
  function tabsInit() { if (typeof S === 'undefined') return; for (const v of Object.keys(TABS)) { const sec = $('v-' + v); if (!sec || sec.__lmo) continue; sec.__lmo = 1; new MutationObserver(() => tabBtn(v)).observe(sec, { childList: true }); tabBtn(v); } }
  setTimeout(tabsInit, 1500); setTimeout(tabsInit, 6000); window.addEventListener('hashchange', () => setTimeout(() => { tabsInit(); const v = location.hash.slice(1); if (TABS[v]) tabBtn(v); }, 300));

  const css = document.createElement('style');
  css.textContent = `.lm-tabbar{display:flex;justify-content:flex-end;gap:8px;margin:0 0 8px}.lm-tabbtn{white-space:nowrap}#mail-body h3{margin:22px 0 10px}.lm-dlg{max-width:1100px!important;width:96vw!important}.lm-grid{display:grid;grid-template-columns:minmax(260px,1.1fr) minmax(220px,.9fr);gap:16px}.lm-wide{grid-column:1/-1}.lm-col h4{margin:0 0 8px}.lm-col label{display:block;margin:4px 0}.lm-col label.ck{display:inline-flex;gap:6px;align-items:center}.lm-list{max-height:230px;overflow:auto;border:1px solid var(--line,#e2e8f0);border-radius:8px;padding:6px 8px}.lm-p{display:flex!important;gap:8px;padding:3px 0}.lm-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}.lm-card{text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:4px;margin:0;font:inherit;color:inherit}.lm-card:hover{border-color:#0f766e}.lm-bar{height:10px;background:#e2e8f0;border-radius:6px;overflow:hidden}.lm-bar i{display:block;height:100%;background:#0f766e}@media(max-width:760px){.lm-grid{grid-template-columns:1fr}}`;
  document.head.append(css);
  window.LMAIL = { bulk, compose, sendCloud, cloud, empModel, AUDS, PRESETS, people };
})();
