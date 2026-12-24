/* Lynk Sign: send documents for signature, sign in person or by link, track every step, and verify the result. */
const RKIND = { signer: 'Signs', approver: 'Approves', witness: 'Witness', cc: 'Gets a copy' };
const RCOL = ['#0d7a73', '#b54708', '#5b3fd1', '#c0254a', '#1d5fae', '#5d7a12'];
const FT = { sig: 'Signature', init: 'Initials', date: 'Date signed', name: 'Full name', text: 'Text', check: 'Checkbox' };
const FSIZE = { sig: [0.26, 0.055], init: [0.09, 0.045], date: [0.16, 0.025], name: [0.22, 0.025], text: [0.24, 0.025], check: [0.025, 0.019] };
const ST = { draft: ['Draft', ''], out: ['Out for signature', 'w'], done: ['Completed', 'o'], declined: ['Declined', 'a'], void: ['Voided', 'a'], expired: ['Expired', 'a'] };
const ENV = id => S.envelopes[id];
const stTag = e => { const [l, c] = ST[e.status] || [e.status, '']; return `<span class="tag ${c}">${l}</span>`; };
const signers = e => e.recipients.filter(r => r.kind !== 'cc');
const progress = e => `${signers(e).filter(r => r.status === 'signed').length} of ${signers(e).length}`;
const nextUp = e => e.recipients.filter(r => r.kind !== 'cc' && r.status === 'sent');
const meName = () => S.cfg.sender || lsGet('sup.user') || '';
const isEmail = s => !s || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
const ini = n => String(n || '').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 3).join('').toUpperCase();
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
let OPEN = null; /* envelope shown in #doc */
const C = { eid: null, step: 1, rid: null, sel: null, ft: 'sig' }; /* compose state */
let SG = null; /* signing state */

/* ---------- envelope history: each event is linked to the one before ---------- */
async function addEv(env, e, by) {
  const prev = (env.hist[env.hist.length - 1] || {}).h || '', x = { t: Date.now(), e, by: by || '' };
  x.h = await LSIG.sha256(prev + '|' + LSIG.canon(x)); env.hist.push(x); return env;
}
async function histOk(env) { let prev = ''; for (const x of env.hist) { const { h, ...r } = x; if (h !== await LSIG.sha256(prev + '|' + LSIG.canon(r))) return false; prev = h; } return true; }
const touch = env => { env.updated = Date.now(); return save('envelopes', env); };

function newEnv(o) {
  const t = Date.now();
  return { id: uid(), no: 'ENV-' + rnd(4) + '-' + rnd(4), code: 'LE-' + rnd(4) + '-' + rnd(4) + '-' + rnd(4) + '-' + rnd(4), title: o.title || 'Untitled document', msg: '', status: 'draft', sender: meName() || userName(),
    createdAt: t, updated: t, ordered: o.ordered ?? true, expDays: num(S.cfg.expDays) || 30, remindDays: num(S.cfg.remindDays) || 3, tpl: o.tpl || '', recipients: [], fields: [], hist: [], doc: o.doc, senderEmail: (window.LYNK_CLOUD && LYNK_CLOUD.me && LYNK_CLOUD.me.user && LYNK_CLOUD.me.user.email) || '', ...o };
}

/* ---------- notifications: real email on Lynk Cloud; in this browser nothing is emailed ---------- */
/* sent a moment later, so the envelope has reached the server first; retried if it has not arrived yet */
async function notify(env, r, kind) {
  if (!(window.LYNK_CLOUD && LYNK_CLOUD.api)) return false;
  for (let i = 0; i < 4; i++) {
    await new Promise(z => setTimeout(z, 1200 * (i + 1)));
    try { await LYNK_CLOUD.api('/api/sign/notify', { json: { eid: env.id, rid: r.id, kind } }); return true; }
    catch (e) { if (e.status !== 404 || i === 3) { toast('Email could not be sent: ' + (e.message || e)); return false; } }
  }
  return false;
}
const noMailNote = () => window.LYNK_CLOUD ? '' : '<p class="note">This version does not send email. Use <b>Sign in person</b> on this device, or copy the invitation and send it yourself. On Lynk Cloud each person gets a private signing link by email.</p>';

/* ---------- routing a sent envelope ---------- */
async function startRouting(env) {
  const act = signers(env); if (!act.length) return env;
  const first = env.ordered ? Math.min(...act.map(r => r.order)) : null;
  for (const r of env.recipients) {
    if (r.kind === 'cc') { r.status = 'waiting'; continue; }
    if (!env.ordered || r.order === first) { r.status = 'sent'; r.sentAt = Date.now(); await addEv(env, `Sent to ${r.name}${r.email ? ' <' + r.email + '>' : ''}`, env.sender); notify(env, r, 'invite'); }
    else r.status = 'waiting';
  }
  return env;
}
async function sendEnv(env) {
  env.status = 'out'; env.sentAt = Date.now(); env.expires = addDays(today(), env.expDays || 30); env.disclosure = S.cfg.disclosure || '';
  await addEv(env, `Envelope sent: "${env.title}"`, env.sender);
  await startRouting(env);
  for (const r of env.recipients) if (r.email && !list('contacts').some(c => c.email && c.email.toLowerCase() === r.email.toLowerCase())) save('contacts', { id: uid(), name: r.name, email: r.email, title: r.title || '', t: Date.now() });
  touch(env); audit('Sent for signature', `${env.no} · ${env.title}`); return env;
}
async function afterSign(env) {
  const left = signers(env).filter(r => r.status !== 'signed');
  if (left.length) {
    if (env.ordered && !left.some(r => r.status === 'sent')) {
      const o = Math.min(...left.map(r => r.order));
      for (const r of left.filter(r => r.order === o)) { r.status = 'sent'; r.sentAt = Date.now(); await addEv(env, `Sent to ${r.name}${r.email ? ' <' + r.email + '>' : ''} (next in order)`, 'Lynk Sign'); notify(env, r, 'invite'); }
    }
    return touch(env);
  }
  env.status = 'done'; env.completedAt = Date.now();
  for (const r of env.recipients.filter(r => r.kind === 'cc')) { r.status = 'signed'; r.signedAt = env.completedAt; }
  await addEv(env, 'All parties signed. Envelope completed', 'Lynk Sign');
  await makeFinal(env);
  for (const r of env.recipients) notify(env, r, 'completed');
  audit('Envelope completed', `${env.no} · ${env.title}`); return touch(env);
}
/* the signed PDF with its certificate. When the last person signs from an emailed link, the server marks the envelope
   finalPending and the sender's app makes the PDF the next time it is open. */
async function makeFinal(env) {
  try {
    const bytes = await finishPdf(env), f = await putPdf(bytes, env.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') + '-signed.pdf');
    if (f) { env.final = { file: f, sha256: await sha(bytes) }; await addEv(env, `Signed PDF created. SHA-256 ${env.final.sha256.slice(0, 16)}…`, 'Lynk Sign'); }
  } catch (e) { console.error(e); await addEv(env, 'Signed PDF could not be created: ' + (e.message || e), 'Lynk Sign'); }
  delete env.finalPending;
}
const FINALIZING = new Set();
async function finalizePending() {
  if (!(typeof can !== 'function' || can('send'))) return;
  for (const e of list('envelopes').filter(x => x.status === 'done' && x.finalPending && !x.final && !FINALIZING.has(x.id))) {
    FINALIZING.add(e.id);
    try { const env = JSON.parse(JSON.stringify(e)); await makeFinal(env); touch(env); audit('Envelope completed', `${env.no} · ${env.title}`); } finally { FINALIZING.delete(e.id); }
  }
}
async function expireCheck() {
  for (const e of list('envelopes')) if (e.status === 'out' && e.expires && e.expires < today()) { e.status = 'expired'; await addEv(e, 'Envelope expired before everyone signed', 'Lynk Sign'); touch(e); }
}

/* ---------- home ---------- */
function renderHome() {
  const E = list('envelopes'), out = E.filter(e => e.status === 'out'), m0 = today().slice(0, 7);
  const done = E.filter(e => e.status === 'done'), soon7 = out.filter(e => e.expires && e.expires <= addDays(today(), 7));
  const avg = done.length ? done.reduce((a, e) => a + (e.completedAt - e.sentAt), 0) / done.length / 36e5 : 0;
  const due = out.filter(e => e.recipients.some(r => r.status === 'sent' && Date.now() - (r.remindedAt || r.sentAt) > (e.remindDays || 3) * 864e5));
  const acts = E.flatMap(e => e.hist.map(h => ({ ...h, env: e })).slice(-6)).sort((a, b) => b.t - a.t).slice(0, 9);
  $('home-body').innerHTML = `<div class="stats">${stat(out.length, 'Out for signature', out.length)}${stat(done.filter(e => ymd(new Date(e.completedAt)).startsWith(m0)).length, 'Completed this month')}${stat(soon7.length, 'Expire within 7 days', soon7.length)}${stat(avg ? (avg < 48 ? avg.toFixed(1) + ' h' : (avg / 24).toFixed(1) + ' d') : '—', 'Average time to complete')}</div>
  <div class="sg-go">
    <a class="sg-big" href="#new"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 18v-6M9 15l3-3 3 3"/></svg><b>Send a PDF for signature</b><span>Upload, add people, drop in fields, send</span></a>
    <a class="sg-big" href="#templates"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg><b>Start from a template</b><span>Prescriptions, QA release, financial approvals, NDAs…</span></a>
    <a class="sg-big" href="#verify"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg><b>Verify a document</b><span>Enter a code or drop in a signed PDF</span></a>
  </div>
  <div class="grid g2" style="margin-top:16px"><div class="card"><h2 style="margin-top:0">Waiting on someone</h2>${out.length ? `<ul class="sg-list">${out.sort((a, b) => (a.expires || '').localeCompare(b.expires || '')).slice(0, 8).map(e => { const n = nextUp(e); return `<li><button type="button" class="linkb" data-a="opendoc" data-id="${e.id}"><b>${esc(e.title)}</b></button><br><span class="mute">${progress(e)} signed · waiting for ${esc(n.map(r => r.name).join(', ') || '—')}${e.expires ? ' · expires ' + fmtDate(e.expires) : ''}</span>
      <div class="sg-row">${n.slice(0, 1).map(r => `<button type="button" class="btn sm p" data-a="inperson" data-id="${e.id}:${r.id}">Sign in person: ${esc(r.name)}</button>`).join('')}<button type="button" class="btn sm" data-a="remind" data-id="${e.id}">Remind</button></div></li>`; }).join('')}</ul>` : '<p class="mute">Nothing is waiting. Send a document to get started.</p>'}
    ${due.length ? `<p class="note">${due.length} envelope${due.length > 1 ? 's are' : ' is'} due for a reminder. <button type="button" class="btn sm" data-a="remindall">Send reminders</button></p>` : ''}</div>
  <div class="card"><h2 style="margin-top:0">Recent activity</h2>${acts.length ? `<ul class="sg-act">${acts.map(a => `<li><span class="mute">${ago(a.t)}</span> ${esc(a.e)}<br><button type="button" class="linkb mute" data-a="opendoc" data-id="${a.env.id}">${esc(a.env.title)}</button></li>`).join('')}</ul>` : '<p class="mute">No activity yet.</p>'}</div></div>`;
}

/* ---------- documents ---------- */
const DSEG = [['all', 'All'], ['draft', 'Drafts'], ['out', 'Out for signature'], ['done', 'Completed'], ['closed', 'Declined, voided, expired']];
function renderDocs() {
  $('docs-seg').innerHTML = segHTML('docs', DSEG); const t = SEG.docs, q = (SEG.docq || '').toLowerCase();
  const rows = list('envelopes').filter(e => t === 'all' || (t === 'closed' ? ['declined', 'void', 'expired'].includes(e.status) : e.status === t))
    .filter(e => !q || (e.title + ' ' + e.no + ' ' + e.code + ' ' + e.recipients.map(r => r.name + ' ' + r.email).join(' ')).toLowerCase().includes(q)).sort((a, b) => b.updated - a.updated);
  $('docs-body').innerHTML = `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px"><input id="doc-q" type="search" placeholder="Search title, person, email or code" value="${esc(SEG.docq || '')}" style="max-width:340px"><span style="flex:1"></span><a class="btn p" href="#new">New document</a></div>
  ${tbl(['Document', 'People', 'Status', 'Signed', 'Last change'], rows.map(e => `<tr><td><button type="button" class="linkb" data-a="opendoc" data-id="${e.id}"><b>${esc(e.title)}</b></button><br><span class="mute">${esc(e.no)}</span></td><td>${e.recipients.map(r => `<span class="sg-dot" style="background:${RCOL[r.ci % RCOL.length]}"></span>${esc(r.name)}${r.status === 'signed' ? ' ✓' : r.status === 'declined' ? ' ✗' : ''}`).join('<br>')}</td><td>${stTag(e)}</td><td>${e.status === 'draft' ? '—' : progress(e)}</td><td>${fmtTime(e.updated)}</td></tr>`), 'No documents here.')}`;
  const qi = $('doc-q'); qi.oninput = () => { SEG.docq = qi.value; clearTimeout(qi.t); qi.t = setTimeout(() => { renderDocs(); const n = $('doc-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
}
ACT.opendoc = id => { const e = ENV(id); if (!e) return; if (e.status === 'draft') { C.eid = id; C.step = e.recipients.length ? (e.fields.length ? 4 : 3) : 2; location.hash = 'new'; soon(); return; } OPEN = id; location.hash = 'doc'; soon(); };

/* ---------- one envelope ---------- */
function renderDoc() {
  const e = ENV(OPEN); const el = $('doc-body'); if (!e) { el.innerHTML = '<p class="empty">This document was not found.</p>'; return; }
  $('doc-h1').textContent = e.title; $('doc-sub').innerHTML = `${esc(e.no)} · verification code <b>${esc(e.code)}</b> · ${stTag(e)}`;
  const btn = [];
  if (e.status === 'out') { const n = nextUp(e); n.forEach(r => btn.push(`<button type="button" class="btn p" data-a="inperson" data-id="${e.id}:${r.id}">Sign in person: ${esc(r.name)}</button>`)); btn.push('<button type="button" class="btn" data-a="remind" data-id="' + e.id + '">Send reminder</button>', '<button type="button" class="btn" data-a="invite" data-id="' + e.id + '">Copy invitation</button>', '<button type="button" class="btn d" data-a="voidenv" data-id="' + e.id + '">Void</button>'); }
  if (e.status === 'done') btn.push(`<button type="button" class="btn p" data-a="dlfinal" data-id="${e.id}">Download signed PDF</button>`, `<button type="button" class="btn" data-a="copycode" data-id="${e.id}">Copy verification code</button>`);
  btn.push(`<button type="button" class="btn" data-a="dlorig" data-id="${e.id}">Original PDF</button>`, `<button type="button" class="btn" data-a="savetpl" data-id="${e.id}">Save as template</button>`, `<button type="button" class="btn" data-a="dupenv" data-id="${e.id}">Send again</button>`);
  const tl = r => { const s = [['Sent', r.sentAt], ['Viewed', r.viewedAt], [r.status === 'declined' ? 'Declined' : r.kind === 'cc' ? 'Received' : 'Signed', r.signedAt || r.declinedAt]]; return `<ol class="sg-tl">${s.map(([l, t]) => `<li class="${t ? 'on' : ''}"><b>${l}</b>${t ? `<span>${esc(LSIG.fmtWhen(t))}</span>` : '<span class="mute">—</span>'}</li>`).join('')}</ol>`; };
  el.innerHTML = `<div class="sg-row" style="margin-bottom:14px">${btn.join('')}</div>${e.status === 'out' ? noMailNote() : ''}
  ${e.status === 'declined' ? `<div class="alert">Declined by ${esc((e.recipients.find(r => r.status === 'declined') || {}).name || '')}: ${esc(e.declineWhy || 'no reason given')}</div>` : ''}${e.status === 'void' ? `<div class="alert">Voided: ${esc(e.voidWhy || '')}</div>` : ''}
  <div class="grid g2"><div class="card"><h2 style="margin-top:0">People</h2>${e.recipients.sort((a, b) => a.order - b.order).map(r => `<div class="sg-person"><div><span class="sg-av" style="background:${RCOL[r.ci % RCOL.length]}">${esc(ini(r.name))}</span></div><div style="flex:1"><b>${esc(r.name)}</b> <span class="mute">${esc(r.email || '')}</span><br><span class="mute">${e.ordered ? 'Step ' + r.order + ' · ' : ''}${RKIND[r.kind]}${r.title ? ' · ' + esc(r.title) : ''}${r.code ? ' · access code' : ''}</span>${tl(r)}${r.sigId && S.signatures[r.sigId] ? LSIG.badge(S.signatures[r.sigId]) : ''}</div></div>`).join('')}</div>
  <div class="card"><h2 style="margin-top:0">Details</h2><dl class="kv"><dt>Sent by</dt><dd>${esc(e.sender)}</dd><dt>Created</dt><dd>${esc(fmtTime(e.createdAt))}</dd><dt>Sent</dt><dd>${esc(fmtTime(e.sentAt) || '—')}</dd><dt>Expires</dt><dd>${esc(e.expires ? fmtDate(e.expires) : '—')}</dd><dt>Completed</dt><dd>${esc(fmtTime(e.completedAt) || '—')}</dd><dt>Signing order</dt><dd>${e.ordered ? 'In order' : 'Any order'}</dd><dt>Fields</dt><dd>${e.fields.length}</dd><dt>Original file</dt><dd>${esc(e.doc.file.name)}<br><code style="font-size:11px;word-break:break-all">${esc(e.doc.sha256)}</code></dd>${e.final ? `<dt>Signed file</dt><dd><code style="font-size:11px;word-break:break-all">${esc(e.final.sha256)}</code></dd>` : ''}</dl>${e.msg ? `<p class="note">${esc(e.msg)}</p>` : ''}</div></div>
  <div class="card" style="margin-top:14px"><h2 style="margin-top:0">History <span id="hist-ok" class="mute" style="font-size:14px;font-weight:500">checking…</span></h2>${tbl(['When (your time)', 'UTC', 'Event', 'By'], e.hist.slice().reverse().map(h => `<tr><td>${esc(LSIG.fmtWhen(h.t))}</td><td class="mute">${esc(new Date(h.t).toISOString().slice(0, 19).replace('T', ' '))}</td><td>${esc(h.e)}</td><td>${esc(h.by)}</td></tr>`))}</div>
  <h2>Document</h2><div id="doc-pages" class="sg-pages"><p class="mute">Loading pages…</p></div>`;
  histOk(e).then(ok => { const h = $('hist-ok'); if (h) { h.textContent = ok ? '· chain intact' : '· chain broken: history was changed'; h.className = ok ? 'lsig-ok' : 'lsig-bad'; } });
  drawPages($('doc-pages'), e, { mode: 'view' });
}

/* ---------- page canvas with fields (used to place, sign and view) ---------- */
async function drawPages(el, e, o) {
  let imgs; try { imgs = await pageImages(e.doc.file); } catch (x) { el.innerHTML = `<p class="alert">${esc(x.message || x)}</p>`; return; }
  if (!el.isConnected) return;
  el.innerHTML = imgs.map((p, i) => `<div class="sg-page" data-p="${i}" style="aspect-ratio:${p.w}/${p.h}"><img src="${p.url}" alt="Page ${i + 1}" draggable="false"><span class="sg-pn">${i + 1} / ${imgs.length}</span>${e.fields.filter(f => f.page === i).map(f => fieldBox(e, f, o)).join('')}</div>`).join('');
  o.after && o.after(el);
}
function fieldBox(e, f, o) {
  const r = e.recipients.find(q => q.id === f.rid) || {}, col = RCOL[(r.ci || 0) % RCOL.length], st = `left:${f.x * 100}%;top:${f.y * 100}%;width:${f.w * 100}%;height:${f.h * 100}%;--c:${col}`;
  const done = r.status === 'signed', mine = o.mode === 'sign' && SG && r.id === SG.rid;
  let inner = '';
  if (done || (mine && (SG.vals[f.id] != null || (f.type === 'sig' && SG.sig) || f.type === 'date' || f.type === 'name'))) {
    const v = mine ? SG.vals[f.id] : f.value;
    if (f.type === 'sig') { const sg = mine ? SG.sig : S.signatures[r.sigId]; inner = sg ? `<img src="${sg.img}" alt="Signature of ${esc(r.name)}">` : ''; }
    else if (f.type === 'init') inner = v ? `<img src="${v}" alt="Initials">` : '';
    else if (f.type === 'date') inner = esc(new Date(done ? r.signedAt : Date.now()).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }));
    else if (f.type === 'name') inner = esc(r.name);
    else if (f.type === 'check') inner = v ? '✓' : '';
    else inner = esc(v || '');
  }
  if (mine && f.type === 'text') inner = `<input data-fv="${f.id}" value="${esc(SG.vals[f.id] || '')}" placeholder="${esc(f.label || 'Type here')}" aria-label="${esc(f.label || 'Text')}">`;
  if (mine && f.type === 'check') inner = `<input type="checkbox" data-fv="${f.id}" ${SG.vals[f.id] ? 'checked' : ''} aria-label="${esc(f.label || 'Checkbox')}">`;
  const cls = `sg-f t-${f.type}${done ? ' done' : ''}${mine ? ' mine' : ''}${o.mode === 'place' && C.sel === f.id ? ' sel' : ''}${mine && f.req !== false && !SG.vals[f.id] && !['date', 'name'].includes(f.type) && !(f.type === 'sig' && SG.sig) ? ' need' : ''}`;
  const label = o.mode === 'view' && !done ? '' : !inner ? `<em>${esc(f.label || FT[f.type])}${f.req === false ? '' : ' *'}</em>` : '';
  if (o.mode !== 'place' && o.mode !== 'sign' && !done) return `<div class="${cls} ghost" style="${st}" title="${esc(r.name || '')}: ${FT[f.type]}"></div>`;
  if (o.mode === 'sign' && !mine && !done) return `<div class="${cls} ghost" style="${st}" title="For ${esc(r.name || '')}"></div>`;
  return `<div class="${cls}" style="${st}" data-f="${f.id}" ${mine && !['text', 'check'].includes(f.type) ? 'role="button" tabindex="0"' : ''} title="${esc((r.name || '') + ': ' + (f.label || FT[f.type]))}">${inner}${label}${o.mode === 'place' ? `<button type="button" class="sg-x" data-fx="${f.id}" aria-label="Remove field">×</button><span class="sg-rs" data-rs="${f.id}"></span>` : ''}</div>`;
}

/* ---------- compose: 1 document, 2 people, 3 fields, 4 review and send ---------- */
const STEPS = ['Document', 'People', 'Fields', 'Review and send'];
function renderNew() {
  let e = C.eid && ENV(C.eid); if (e && e.status !== 'draft') { C.eid = null; e = null; } if (!e) C.step = 1;
  const el = $('new-body'); $('new-h1').textContent = e ? e.title : 'Send a document for signature';
  const bar = `<ol class="sg-steps">${STEPS.map((s, i) => `<li class="${i + 1 === C.step ? 'on' : i + 1 < C.step ? 'done' : ''}">${i + 1 < C.step && e ? `<button type="button" class="linkb" data-a="cstep" data-id="${i + 1}">${s}</button>` : s}</li>`).join('')}</ol>`;
  if (C.step === 1) {
    el.innerHTML = bar + `<label class="sg-drop" id="drop"><input type="file" id="pdf-in" accept="application/pdf,.pdf" hidden><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 18v-6M9 15l3-3 3 3"/></svg><b>Drop a PDF here or choose a file</b><span class="mute">The original is fingerprinted (SHA-256) so any later change can be detected</span></label>
      <p style="text-align:center">or <a href="#templates">start from a template</a>${list('templates').length ? ` · <a href="#templates">your saved templates (${list('templates').length})</a>` : ''}</p>`;
    const inp = $('pdf-in'), drop = $('drop');
    inp.onchange = () => inp.files[0] && takePdf(inp.files[0]);
    drop.ondragover = ev => { ev.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = ev => { ev.preventDefault(); drop.classList.remove('over'); const f = ev.dataTransfer.files[0]; if (f) takePdf(f); };
    return;
  }
  if (C.step === 2) return stepPeople(el, bar, e);
  if (C.step === 3) return stepFields(el, bar, e);
  stepReview(el, bar, e);
}
ACT.cstep = n => { C.step = +n; soon(); };
async function takePdf(file) {
  if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) return toast('Choose a PDF file');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') return toast('This file is not a readable PDF');
  let pages = 0; try { const d = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }); pages = d.getPageCount(); } catch (x) { return toast('This PDF could not be opened. If it has a password, remove it first.'); }
  const f = await putPdf(bytes, file.name); if (!f) return;
  const e = newEnv({ title: file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '), doc: { file: f, sha256: await sha(bytes), pages } });
  await addEv(e, `Document uploaded: ${file.name} (${pages} page${pages > 1 ? 's' : ''}, SHA-256 ${e.doc.sha256.slice(0, 16)}…)`, e.sender);
  touch(e); C.eid = e.id; C.step = 2; soon();
}

function stepPeople(el, bar, e) {
  if (!C.people || C.people.eid !== e.id) C.people = { eid: e.id, rows: e.recipients.length ? e.recipients.map(r => ({ ...r })) : [{ id: uid(), name: '', email: '', kind: 'signer', order: 1, title: '', code: '', ci: 0 }], ordered: e.ordered, title: e.title };
  const P = C.people;
  el.innerHTML = bar + `<div class="card"><label for="p-title">Document name</label><input id="p-title" value="${esc(P.title)}">
    <h2>Who needs to sign?</h2><datalist id="ct-list">${list('contacts').map(c => `<option value="${esc(c.name)}">${esc(c.email || '')}</option>`).join('')}</datalist>
    <div id="p-rows">${P.rows.map((r, i) => `<div class="sg-prow" style="--c:${RCOL[r.ci % RCOL.length]}"><span class="sg-av" style="background:var(--c)">${P.ordered ? r.order : esc(ini(r.name) || '?')}</span>
      <div><label for="pn-${i}">Name</label><input id="pn-${i}" data-pr="${i}" data-k="name" value="${esc(r.name)}" list="ct-list" autocomplete="off"></div>
      <div><label for="pe-${i}">Email</label><input id="pe-${i}" data-pr="${i}" data-k="email" type="email" value="${esc(r.email)}" placeholder="for the signing link"></div>
      <div><label for="pk-${i}">Action</label><select id="pk-${i}" data-pr="${i}" data-k="kind">${opts(Object.entries(RKIND), r.kind)}</select></div>
      <div><label for="pt-${i}">Role or title</label><input id="pt-${i}" data-pr="${i}" data-k="title" value="${esc(r.title || '')}" placeholder="e.g. Prescriber"></div>
      ${P.ordered ? `<div style="max-width:80px"><label for="po-${i}">Step</label><input id="po-${i}" data-pr="${i}" data-k="order" type="number" min="1" value="${r.order}"></div>` : ''}
      <div><label for="pc-${i}">Access code</label><input id="pc-${i}" data-pr="${i}" data-k="code" value="${esc(r.code || '')}" placeholder="optional"></div>
      <button type="button" class="sg-x2" data-a="prm" data-id="${i}" aria-label="Remove ${esc(r.name || 'person')}">×</button></div>`).join('')}</div>
    <div class="sg-row"><button type="button" class="btn" data-a="padd">Add person</button><button type="button" class="btn" data-a="pme">Add me</button><label class="ck" style="margin-left:auto"><input type="checkbox" id="p-ord" ${P.ordered ? 'checked' : ''}> Sign in order (step 1 first, then step 2…)</label></div>
    <p class="note">An access code is a second check: give it to the person by phone or text, not in the same email. People with the same step number sign at the same time.</p></div>
    <div class="sg-row" style="justify-content:flex-end;margin-top:14px"><button type="button" class="btn" data-a="pdelenv">Discard</button><button type="button" class="btn p" data-a="pnext">Next: place fields</button></div>`;
  el.querySelectorAll('[data-pr]').forEach(i => i.addEventListener('input', () => { const r = P.rows[i.dataset.pr]; r[i.dataset.k] = i.dataset.k === 'order' ? Math.max(1, parseInt(i.value) || 1) : i.value;
    if (i.dataset.k === 'name') { const c = list('contacts').find(c => c.name === i.value); if (c) { r.email = c.email || ''; r.title = r.title || c.title || ''; const em = $('pe-' + i.dataset.pr); if (em) em.value = r.email; } } }));
  el.querySelectorAll('[data-pr][data-k=kind]').forEach(i => i.addEventListener('change', () => { P.rows[i.dataset.pr].kind = i.value; }));
  $('p-title').oninput = ev => { P.title = ev.target.value; };
  $('p-ord').onchange = ev => { P.ordered = ev.target.checked; soon(); };
}
ACT.padd = () => { const P = C.people; const ci = Math.max(-1, ...P.rows.map(r => r.ci)) + 1; P.rows.push({ id: uid(), name: '', email: '', kind: 'signer', order: Math.max(0, ...P.rows.map(r => r.order)) + 1, title: '', code: S.cfg.accessCode ? rnd(6) : '', ci }); soon(); };
ACT.pme = () => { const P = C.people, n = meName(); if (!n) { toast('Add your name in Setup first'); location.hash = 'setup'; return; } const ci = Math.max(-1, ...P.rows.map(r => r.ci)) + 1; const empty = P.rows.find(r => !r.name); if (empty) { empty.name = n; empty.email = S.cfg.senderEmail || ''; } else P.rows.push({ id: uid(), name: n, email: S.cfg.senderEmail || '', kind: 'signer', order: Math.max(0, ...P.rows.map(r => r.order)) + 1, title: '', code: '', ci }); soon(); };
ACT.prm = i => { const P = C.people; if (P.rows.length < 2) return toast('Keep at least one person'); P.rows.splice(+i, 1); soon(); };
ACT.pdelenv = async () => { const e = ENV(C.eid); if (!e || !await ask('Discard this draft?', 'The document and its fields are removed.', { yes: 'Discard' })) return; if (e.doc.file.fid && !list('envelopes').some(x => x.id !== e.id && x.doc.file.fid === e.doc.file.fid)) del('files', e.doc.file.fid); del('envelopes', e.id); C.eid = null; C.people = null; location.hash = 'docs'; };
ACT.pnext = async () => {
  const e = ENV(C.eid), P = C.people, rows = P.rows.map(r => ({ ...r, name: r.name.trim(), email: r.email.trim(), code: (r.code || '').trim() }));
  if (!rows.some(r => r.kind !== 'cc' && r.name)) return toast('Add at least one person who signs');
  const bad = rows.find(r => !r.name || !isEmail(r.email)); if (bad) return toast(!bad.name ? 'Every person needs a name' : `Check the email for ${bad.name}`);
  if (rows.some(r => r.kind === 'cc' && !r.email)) return toast('People who get a copy need an email');
  e.recipients = rows.map(r => ({ ...r, order: P.ordered ? r.order : 1, status: 'new' })); e.ordered = P.ordered; e.title = P.title.trim() || e.title;
  e.fields = e.fields.filter(f => e.recipients.some(r => r.id === f.rid));
  touch(e); C.step = 3; C.rid = signers(e)[0].id; soon();
};

function stepFields(el, bar, e) {
  if (!e.recipients.some(r => r.id === C.rid)) C.rid = (signers(e)[0] || {}).id;
  const missing = signers(e).filter(r => !e.fields.some(f => f.rid === r.id && f.type === 'sig'));
  const sel = e.fields.find(f => f.id === C.sel);
  el.innerHTML = bar + `<div class="sg-place"><aside class="sg-tools card"><h3 style="margin-top:0">Fields for</h3>
      ${signers(e).map(r => `<button type="button" class="sg-who ${r.id === C.rid ? 'on' : ''}" data-a="frid" data-id="${r.id}" style="--c:${RCOL[r.ci % RCOL.length]}"><span class="sg-dot" style="background:var(--c)"></span>${esc(r.name)}<small>${e.fields.filter(f => f.rid === r.id).length}</small></button>`).join('')}
      <h3>Add a field</h3><p class="mute" style="margin:0 0 8px;font-size:13px">Pick a field, then click on the page where it goes. Drag to move.</p>
      <div class="sg-ftypes">${Object.entries(FT).map(([k, l]) => `<button type="button" class="${C.ft === k ? 'on' : ''}" data-a="fft" data-id="${k}">${l}</button>`).join('')}</div>
      ${sel ? `<div class="panel"><b>${FT[sel.type]}</b> for ${esc((e.recipients.find(r => r.id === sel.rid) || {}).name || '')}<label for="fl">Label</label><input id="fl" value="${esc(sel.label || '')}" placeholder="${esc(FT[sel.type])}"><label class="ck"><input type="checkbox" id="frq" ${sel.req === false ? '' : 'checked'}> Required</label><button type="button" class="btn sm d" data-a="fdel" data-id="${sel.id}">Remove field</button></div>` : ''}
      <button type="button" class="btn" style="width:100%;margin-top:12px" data-a="fauto">Add signature and date for everyone</button>
      ${missing.length ? `<p class="note">${missing.map(r => esc(r.name)).join(', ')} ${missing.length > 1 ? 'have' : 'has'} no signature field yet.</p>` : ''}
    </aside><div id="new-pages" class="sg-pages place"><p class="mute">Loading pages…</p></div></div>
    <div class="sg-row sg-stick" style="justify-content:flex-end"><button type="button" class="btn" data-a="cstep" data-id="2">Back</button><button type="button" class="btn p" data-a="fnext">Next: review and send</button></div>`;
  if (sel) { $('fl').oninput = ev => { sel.label = ev.target.value; clearTimeout(C.lt); C.lt = setTimeout(() => touch(e), 400); }; $('frq').onchange = ev => { sel.req = ev.target.checked; touch(e); }; }
  drawPages($('new-pages'), e, { mode: 'place', after: pg => placeEvents(pg, e) });
}
function placeEvents(root, e) {
  let drag = null;
  root.addEventListener('pointerdown', ev => {
    const x = ev.target.closest('[data-fx]'); if (x) { ev.preventDefault(); e.fields = e.fields.filter(f => f.id !== x.dataset.fx); C.sel = null; touch(e); return; }
    const page = ev.target.closest('.sg-page'); if (!page) return; const R = page.getBoundingClientRect();
    const rs = ev.target.closest('[data-rs]'), fe = ev.target.closest('[data-f]');
    if (rs || fe) { const f = e.fields.find(q => q.id === (rs ? rs.dataset.rs : fe.dataset.f)); C.sel = f.id; drag = { f, rs: !!rs, sx: ev.clientX, sy: ev.clientY, o: { ...f }, R, el: (rs || fe).closest('.sg-f') }; root.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    const [w, h] = FSIZE[C.ft], fx = Math.min(1 - w, Math.max(0, (ev.clientX - R.left) / R.width - w / 2)), fy = Math.min(1 - h, Math.max(0, (ev.clientY - R.top) / R.height - h / 2));
    const f = { id: uid(), page: +page.dataset.p, x: fx, y: fy, w, h, type: C.ft, rid: C.rid, req: C.ft !== 'check' }; e.fields.push(f); C.sel = f.id; touch(e);
  });
  root.addEventListener('pointermove', ev => { if (!drag) return; const dx = (ev.clientX - drag.sx) / drag.R.width, dy = (ev.clientY - drag.sy) / drag.R.height, f = drag.f;
    if (drag.rs) { f.w = Math.max(0.02, Math.min(1 - f.x, drag.o.w + dx)); f.h = Math.max(0.015, Math.min(1 - f.y, drag.o.h + dy)); } else { f.x = Math.max(0, Math.min(1 - f.w, drag.o.x + dx)); f.y = Math.max(0, Math.min(1 - f.h, drag.o.y + dy)); }
    Object.assign(drag.el.style, { left: f.x * 100 + '%', top: f.y * 100 + '%', width: f.w * 100 + '%', height: f.h * 100 + '%' }); });
  root.addEventListener('pointerup', () => { if (drag) { drag = null; touch(e); } });
}
ACT.frid = id => { C.rid = id; soon(); }; ACT.fft = k => { C.ft = k; soon(); };
ACT.fdel = id => { const e = ENV(C.eid); e.fields = e.fields.filter(f => f.id !== id); C.sel = null; touch(e); };
ACT.fauto = async () => { const e = ENV(C.eid), imgs = await pageImages(e.doc.file), last = imgs.length - 1; let k = 0;
  for (const r of signers(e)) { if (e.fields.some(f => f.rid === r.id && f.type === 'sig')) continue; const col = k % 2, row = Math.floor(k / 2), y = Math.min(0.86, 0.72 + row * 0.1);
    e.fields.push({ id: uid(), page: last, x: 0.08 + col * 0.45, y, w: 0.26, h: 0.055, type: 'sig', rid: r.id, req: true }, { id: uid(), page: last, x: 0.08 + col * 0.45, y: y + 0.06, w: 0.16, h: 0.022, type: 'date', rid: r.id, req: true }); k++; }
  if (!k) toast('Everyone already has a signature field'); touch(e); };
ACT.fnext = () => { const e = ENV(C.eid), miss = signers(e).filter(r => !e.fields.some(f => f.rid === r.id)); if (miss.length) return toast(`Add at least one field for ${miss.map(r => r.name).join(', ')}`); C.step = 4; soon(); };

function stepReview(el, bar, e) {
  el.innerHTML = bar + `<div class="grid g2"><div class="card"><label for="r-title">Document name</label><input id="r-title" value="${esc(e.title)}">
      <label for="r-msg">Message to everyone</label><textarea id="r-msg" rows="4" placeholder="Please review and sign. Thank you.">${esc(e.msg || '')}</textarea>
      <div class="grid g2"><div><label for="r-exp">Expires after (days)</label><input id="r-exp" type="number" min="1" value="${e.expDays}"></div><div><label for="r-rem">Remind every (days)</label><input id="r-rem" type="number" min="1" value="${e.remindDays}"></div></div></div>
    <div class="card"><h2 style="margin-top:0">Summary</h2><ul class="sg-list">${e.recipients.sort((a, b) => a.order - b.order).map(r => `<li><span class="sg-dot" style="background:${RCOL[r.ci % RCOL.length]}"></span><b>${esc(r.name)}</b> ${esc(r.email || '')}<br><span class="mute">${e.ordered ? 'Step ' + r.order + ' · ' : ''}${RKIND[r.kind]} · ${e.fields.filter(f => f.rid === r.id).length} field${e.fields.filter(f => f.rid === r.id).length === 1 ? '' : 's'}${r.code ? ' · access code ' + esc(r.code) : ''}</span></li>`).join('')}</ul>
    <p class="mute">${esc(e.doc.file.name)} · ${e.doc.pages || ''} page${e.doc.pages === 1 ? '' : 's'} · fingerprint ${esc(e.doc.sha256.slice(0, 20))}…</p>${noMailNote()}</div></div>
    <div class="sg-row" style="justify-content:flex-end;margin-top:14px"><button type="button" class="btn" data-a="cstep" data-id="3">Back</button><button type="button" class="btn" data-a="rsave">Save draft</button><button type="button" class="btn p" data-a="rsend">Send</button></div>`;
}
const reviewVals = e => { e.title = $('r-title').value.trim() || e.title; e.msg = $('r-msg').value.trim(); e.expDays = Math.max(1, parseInt($('r-exp').value) || 30); e.remindDays = Math.max(1, parseInt($('r-rem').value) || 3); };
ACT.rsave = () => { const e = ENV(C.eid); reviewVals(e); touch(e); toast('Draft saved'); };
ACT.rsend = async () => { const e = ENV(C.eid); reviewVals(e); await sendEnv(e); C.eid = null; C.people = null; OPEN = e.id; toast('Sent: ' + e.title); location.hash = 'doc'; soon(); };

/* ---------- actions on a sent envelope ---------- */
ACT.remind = async id => { const e = ENV(id); for (const r of nextUp(e)) { r.remindedAt = Date.now(); await addEv(e, `Reminder sent to ${r.name}`, e.sender); notify(e, r, 'remind'); } touch(e); toast(window.LYNK_CLOUD ? 'Reminder emailed' : 'Reminder logged. This version does not send email.'); };
ACT.remindall = async () => { for (const e of list('envelopes').filter(e => e.status === 'out')) await ACT.remind(e.id); };
ACT.voidenv = id => { const e = ENV(id); formDlg({ title: 'Void this envelope?', top: '<p class="note" style="margin-top:0">No one can sign it after this. Everyone already invited is told it was voided.</p>', rows: [{ id: 'vw', label: 'Reason', type: 'textarea', rows: 2, req: true }], saveLabel: 'Void envelope',
  onSave: v => { if (!v.vw) return toast('Give a reason'), false; (async () => { e.status = 'void'; e.voidWhy = v.vw; await addEv(e, 'Voided: ' + v.vw, e.sender); for (const r of e.recipients.filter(r => r.sentAt)) notify(e, r, 'void'); touch(e); audit('Voided envelope', e.no + ' · ' + v.vw); })(); } }); };
ACT.invite = id => { const e = ENV(id), r = nextUp(e)[0]; const txt = `${r ? 'Hi ' + r.name.split(' ')[0] + ',\n\n' : ''}${e.sender} from ${S.cfg.name} sent you "${e.title}" to sign.\n${e.msg ? '\n' + e.msg + '\n' : ''}\nEnvelope ${e.no}${r && r.code ? '\nYour access code will be given to you separately.' : ''}\n`;
  formDlg({ title: 'Invitation text', top: '<p class="note" style="margin-top:0">Send this yourself by email or text. Signing links work on Lynk Cloud.</p>', html: `<textarea id="inv-t" rows="9" style="width:100%">${esc(txt)}</textarea>`, buttons: [{ act: 'copy', label: 'Copy', cls: 'p' }], onAct: () => copyText($('inv-t').value) }); };
ACT.copycode = id => copyText(ENV(id).code);
ACT.dlfinal = async id => { const e = ENV(id); if (!e.final) return toast('The signed PDF is not ready'); const b = await getPdf(e.final.file); saveFile(e.final.file.name, new Blob([b], { type: 'application/pdf' }), 'Signed PDF saved'); };
ACT.dlorig = async id => { const e = ENV(id), b = await getPdf(e.doc.file); saveFile(e.doc.file.name, new Blob([b], { type: 'application/pdf' }), 'PDF saved'); };
ACT.dupenv = id => { const s = ENV(id), e = newEnv({ title: s.title, doc: s.doc, ordered: s.ordered, msg: s.msg });
  const map = {}; e.recipients = s.recipients.map(r => { const n = { ...r, id: uid(), status: 'new' }; for (const k of ['sentAt', 'viewedAt', 'signedAt', 'sigId', 'declinedAt', 'remindedAt', 'inPerson']) delete n[k]; delete n.code; n.code = s.recipients.find(q => q.id === r.id).code || ''; map[r.id] = n.id; return n; });
  e.fields = s.fields.map(f => ({ ...f, id: uid(), rid: map[f.rid], value: undefined })); addEv(e, 'Copied from ' + s.no, e.sender).then(() => { touch(e); C.eid = e.id; C.step = 2; C.people = null; location.hash = 'new'; soon(); }); };
ACT.savetpl = id => { const s = ENV(id); formDlg({ title: 'Save as template', rows: [{ id: 'tn', label: 'Template name', value: s.title, req: true }, { id: 'td', label: 'Description', value: '' }], saveLabel: 'Save template',
  onSave: v => { const roles = s.recipients.map(r => ({ role: r.title || RKIND[r.kind], kind: r.kind, rid: r.id })); save('templates', { id: uid(), name: v.tn || s.title, desc: v.td, cat: 'My templates', file: s.doc.file, sha256: s.doc.sha256, pages: s.doc.pages, roles: roles.map(({ role, kind }) => ({ role, kind })), fields: s.fields.map(f => ({ ...f, slot: roles.findIndex(r => r.rid === f.rid), rid: undefined, value: undefined })), ordered: s.ordered, t: Date.now() }); toast('Template saved'); } }); };

/* ---------- templates: gallery by industry, search, and an editor to customize any template ---------- */
const TF = { q: '', cat: '' };
function renderTemplates() {
  const mine = list('templates').sort((a, b) => b.t - a.t), q = TF.q.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = q ? new RegExp('(^|[^a-z])' + q, 'i') : null, found = t => !rx || rx.test(t.name + ' ' + (t.desc || '') + ' ' + (t.cat || ''));
  const hit = t => (!TF.cat || t.cat === TF.cat) && found(t);
  const card = (t, custom) => { const key = custom ? 'm:' + t.id : 'b:' + t.k; return `<div class="card sg-tpl${TSEL.has(key) ? ' tsel-on' : ''}"><label class="tsel-ck" title="Select"><input type="checkbox" data-tsel="${esc(key)}"${TSEL.has(key) ? ' checked' : ''} aria-label="Select ${esc(t.name)}"></label><span class="sg-cat">${esc(custom ? 'My templates' : t.cat)}</span><h3>${esc(t.name)}</h3><p class="mute">${esc(t.desc || '')}</p><p style="font-size:13px">${t.roles.map((r, i) => `<span class="sg-dot" style="background:${RCOL[i % RCOL.length]}"></span>${esc(r.role)}`).join(' &nbsp;')}</p><div class="sg-row"><button type="button" class="btn p sm" data-a="usetpl" data-id="${esc(custom ? t.id : t.k)}">Use</button>${!custom || t.text || t.blocks ? `<button type="button" class="btn sm" data-a="edittpl" data-id="${esc(custom ? t.id : t.k)}">${custom ? 'Edit' : 'Customize'}</button>` : ''}${custom ? `<button type="button" class="btn sm" data-a="deltpl" data-id="${t.id}">Delete</button>` : ''}</div></div>`; };
  const cats = ['My templates', ...TPL_CATS].filter(c => c !== 'My templates' || mine.length);
  const top = `<div class="card sg-tf"><div class="sg-row" style="flex-wrap:wrap;gap:10px;align-items:end"><div style="flex:1 1 240px"><label for="tf-q">Search templates</label><input id="tf-q" type="search" value="${esc(TF.q)}" placeholder="Lease, change order, waiver…"></div><button type="button" class="btn" data-a="edittpl" data-id="">Start a blank template</button></div>
    <div class="sg-chips" role="group" aria-label="Industry"><button type="button" class="chip" aria-pressed="${!TF.cat}" data-tfc="">All (${TPL.length + mine.length})</button>${cats.map(c => `<button type="button" class="chip" aria-pressed="${TF.cat === c}" data-tfc="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>`;
  const groups = [mine.length && (!TF.cat || TF.cat === 'My templates') ? `<h2>My templates</h2><div class="sg-tpls">${mine.filter(found).map(t => card(t, 1)).join('')}</div>` : '',
    ...TPL_CATS.filter(c => !TF.cat || TF.cat === c).map(c => { const ts = TPL.filter(t => t.cat === c && hit(t)); return ts.length ? `<h2>${c}</h2><div class="sg-tpls">${ts.map(t => card(t)).join('')}</div>` : ''; })].join('');
  const shown = [...(mine.length && (!TF.cat || TF.cat === 'My templates') ? mine.filter(found).map(t => 'm:' + t.id) : []), ...TPL.filter(t => (!TF.cat || TF.cat === t.cat) && hit(t)).map(t => 'b:' + t.k)];
  const nMine = [...TSEL].filter(k => k.startsWith('m:')).length;
  const bar = `<div class="tsel-bar sg-row" style="gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px"><label class="ck" style="margin:0"><input type="checkbox" id="tsel-all"${shown.length && shown.every(k => TSEL.has(k)) ? ' checked' : ''}> Select all ${shown.length} shown</label>${TSEL.size ? `<b>${TSEL.size} selected</b><button type="button" class="btn sm" id="tsel-clr">Clear</button><button type="button" class="btn sm" id="tsel-csv">Export list (CSV)</button><button type="button" class="btn sm" id="tsel-copy">Copy to My templates</button>${nMine ? `<button type="button" class="btn sm" id="tsel-del">Delete ${nMine} of mine</button>` : ''}` : '<span class="mute">Tick templates to export, copy or delete several at once.</span>'}</div>`;
  $('templates-body').innerHTML = top + bar + (groups || '<p class="note">No templates match. Try another word, or start a blank template.</p>') +
    '<p class="note">All templates are free to use and change. They are plain-language starting points: have them reviewed for your province, state or country. Where a regulator or association requires its own form, upload that form and place the fields on it.</p>';
  const qi = $('tf-q'); qi.oninput = () => { TF.q = qi.value; const p = qi.selectionStart; renderTemplates(); const n = $('tf-q'); n.focus(); n.setSelectionRange(p, p); };
  document.querySelectorAll('[data-tfc]').forEach(b => b.onclick = () => { TF.cat = b.dataset.tfc; renderTemplates(); });
  const keep = () => { const y = scrollY; renderTemplates(); scrollTo(0, y); };
  document.querySelectorAll('[data-tsel]').forEach(c => c.onchange = () => { c.checked ? TSEL.add(c.dataset.tsel) : TSEL.delete(c.dataset.tsel); keep(); });
  $('tsel-all').onchange = e => { shown.forEach(k => e.target.checked ? TSEL.add(k) : TSEL.delete(k)); keep(); };
  const tOf = k => k.startsWith('m:') ? (S.templates || {})[k.slice(2)] : TPL.find(t => t.k === k.slice(2));
  if ($('tsel-clr')) $('tsel-clr').onclick = () => { TSEL.clear(); keep(); };
  if ($('tsel-csv')) $('tsel-csv').onclick = () => { const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; const rows = [['Template', 'Group', 'Signers', 'Description'], ...[...TSEL].map(tOf).filter(Boolean).map(t => [t.name, t.cat || 'My templates', (t.roles || []).map(r => r.role).join('; '), t.desc || ''])]; saveFile('templates-selected.csv', new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' }), rows.length - 1 + ' templates exported'); };
  if ($('tsel-copy')) $('tsel-copy').onclick = () => { let n = 0; for (const k of TSEL) { const t = tOf(k); if (!t) continue; const c = JSON.parse(JSON.stringify(t)); delete c.k; c.id = uid(); c.name = t.name + (k.startsWith('m:') ? ' (copy)' : ''); c.cat = undefined; c.t = Date.now(); if (!c.blocks && typeof tplBlocks === 'function' && !k.startsWith('m:')) { try { c.blocks = tplBlocks(t); } catch (e) {} } save('templates', c); n++; } audit('Templates copied', n + ' to My templates'); TSEL.clear(); toast(n + ' copied to My templates'); keep(); };
  if ($('tsel-del')) $('tsel-del').onclick = async () => { const ids = [...TSEL].filter(k => k.startsWith('m:')).map(k => k.slice(2)); if (!await ask(`Delete ${ids.length} of your templates?`, 'Built-in templates are not deleted. Documents already sent are not affected.', { yes: 'Delete' })) return; ids.forEach(id => del('templates', id)); audit('Templates deleted', ids.length + ''); ids.forEach(id => TSEL.delete('m:' + id)); toast('Deleted'); keep(); };
}
const TSEL = new Set();
(() => { const st = document.createElement('style'); st.textContent = '.sg-tpl{position:relative}.tsel-ck{position:absolute;top:10px;right:10px;margin:0;cursor:pointer}.tsel-ck input{width:18px;height:18px;min-height:0;margin:0}.sg-tpl.tsel-on{outline:2px solid var(--accent,#0b6e6e);outline-offset:-2px}'; document.head.appendChild(st); })();
/* turn a built-in template into editable blocks: run its text with each blank shown as {{blank}} */
function tplBlocks(t) {
  if (t.blocks) return JSON.parse(JSON.stringify(t.blocks));
  const v = {}; for (const [id] of t.vars || []) v[id] = '{{' + id + '}}';
  return t.body(v).map(([k, x]) => [k, k === 'kv' ? x.map(([a, b]) => [a, String(b)]) : (k === 'ul' || k === 'rt') ? x.slice() : String(x)]);
}
const BK = { h: 'Heading', p: 'Paragraph', ul: 'Bullet list', kv: 'Details (label: value)', n: 'Small note', rt: 'Responsibility table' };
const KINDS2 = [['signer', 'Signs'], ['approver', 'Approves'], ['witness', 'Witness'], ['cc', 'Gets a copy']];
let TE = null;
ACT.edittpl = k => {
  const src = k ? tplByK(k) : null, own = src && S.templates[k];
  TE = src ? { id: own ? k : '', name: own ? src.name : src.name, desc: src.desc || '', cat: src.cat && src.cat !== 'My templates' ? src.cat : 'My templates', roles: src.roles.map(r => ({ ...r })), vars: (src.vars || []).map(x => x.slice()), blocks: tplBlocks(src), ordered: src.ordered ?? true, subj: src.subj || '', from: own ? '' : src.name }
    : { id: '', name: '', desc: '', cat: 'My templates', roles: [{ role: 'Client', kind: 'signer' }, { role: 'Company representative', kind: 'signer' }], vars: [['client', 'Client name', '']], blocks: [['h', 'Agreement'], ['p', '{{company}} and {{client}} agree to the following.']], ordered: true };
  drawTE();
};
function drawTE() {
  let d = $('te-d');
  if (!d) { d = document.createElement('dialog'); d.id = 'te-d'; d.className = 'te'; d.setAttribute('aria-labelledby', 'te-h'); document.body.append(d); }
  const ts = $('toast'); if (ts && d.contains(ts)) document.body.append(ts);
  const t = TE, opt = (a, v) => a.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('');
  const blk = (b, i) => { const [k, x] = b; const val = k === 'kv' ? x.map(([a, c]) => a + ': ' + c).join('\n') : (k === 'ul' || k === 'rt') ? x.join('\n') : x;
    return `<div class="te-b"><div class="sg-row" style="gap:6px;align-items:center"><select data-bk="${i}" aria-label="Block ${i + 1} type">${opt(Object.entries(BK), k)}</select><span class="sp" style="flex:1"></span>
      <button type="button" class="btn sm" data-bu="${i}" aria-label="Move block ${i + 1} up"${i ? '' : ' disabled'}>↑</button><button type="button" class="btn sm" data-bd="${i}" aria-label="Move block ${i + 1} down"${i < t.blocks.length - 1 ? '' : ' disabled'}>↓</button><button type="button" class="btn sm" data-bx="${i}" aria-label="Remove block ${i + 1}">Remove</button></div>
      <textarea data-bt="${i}" rows="${Math.min(8, Math.max(2, String(val).split('\n').length + 1))}" aria-label="Block ${i + 1} text">${esc(val)}</textarea>${k === 'kv' || (k === 'ul' || k === 'rt') ? '<small class="mute">One per line' + (k === 'kv' ? ', as Label: value' : '') + '</small>' : ''}</div>`; };
  d.innerHTML = `<form method="dialog" id="te-f" onsubmit="return false"><div class="te-head"><h2 id="te-h">${t.id ? 'Edit template' : t.from ? 'Customize: ' + esc(t.from) : 'New template'}</h2><button type="button" class="btn" id="te-x">Close</button></div>
    <div class="te-grid"><div>
    <div class="grid g2"><div><label for="te-n">Template name</label><input id="te-n" value="${esc(t.name)}" required></div><div><label for="te-c">Group</label><select id="te-c">${opt(['My templates', ...TPL_CATS].map(c => [c, c]), t.cat)}</select></div></div>
    <label for="te-ds">Description</label><input id="te-ds" value="${esc(t.desc)}">
    <h3>People</h3><p class="note" style="margin-top:0">Each person gets a signature and date line, in this order.</p>
    ${t.roles.map((r, i) => `<div class="sg-row te-r"><input data-rn="${i}" value="${esc(r.role)}" aria-label="Role ${i + 1} name"><select data-rk="${i}" aria-label="Role ${i + 1} action">${opt(KINDS2, r.kind)}</select><button type="button" class="btn sm" data-rx="${i}"${t.roles.length > 1 ? '' : ' disabled'}>Remove</button></div>`).join('')}
    <button type="button" class="btn sm" id="te-ar">Add a person</button>
    <label class="ck"><input type="checkbox" id="te-o"${t.ordered ? ' checked' : ''}> <span>Sign in this order</span></label>
    <h3>Blanks to fill in</h3><p class="note" style="margin-top:0">Use a blank in the text as <code>{{name}}</code>. <code>{{company}}</code> is your company name.</p>
    ${t.vars.map(([id, l, dv], i) => `<div class="te-v"><code>{{${esc(id)}}}</code><input data-vl="${i}" value="${esc(l)}" aria-label="Blank ${i + 1} label"><input data-vd="${i}" value="${esc(dv || '')}" placeholder="Example or default" aria-label="Blank ${i + 1} default"><button type="button" class="btn sm" data-vx="${i}">Remove</button></div>`).join('')}
    <div class="sg-row" style="gap:6px"><input id="te-nv" placeholder="New blank, e.g. Project address" aria-label="New blank name"><button type="button" class="btn sm" id="te-av">Add blank</button></div>
    </div><div>
    <h3 style="margin-top:0">Wording</h3>${t.blocks.map(blk).join('')}
    <div class="sg-row" style="gap:6px;flex-wrap:wrap">${Object.entries(BK).map(([k, n]) => `<button type="button" class="btn sm" data-ab="${k}">+ ${n}</button>`).join('')}</div>
    </div></div>
    <p class="err" id="te-err" role="alert"></p>
    <div class="sg-row te-foot"><button type="button" class="btn p" id="te-s">Save to My templates</button><button type="button" class="btn" id="te-p">Preview PDF</button></div></form>`;
  const sync = () => { t.name = $('te-n').value; t.desc = $('te-ds').value; t.cat = $('te-c').value; t.ordered = $('te-o').checked;
    d.querySelectorAll('[data-rn]').forEach(x => t.roles[+x.dataset.rn].role = x.value); d.querySelectorAll('[data-rk]').forEach(x => t.roles[+x.dataset.rk].kind = x.value);
    d.querySelectorAll('[data-vl]').forEach(x => t.vars[+x.dataset.vl][1] = x.value); d.querySelectorAll('[data-vd]').forEach(x => t.vars[+x.dataset.vd][2] = x.value);
    d.querySelectorAll('[data-bt]').forEach(x => { const i = +x.dataset.bt, k = t.blocks[i][0], v = x.value; t.blocks[i][1] = k === 'kv' ? v.split('\n').filter(s => s.trim()).map(s => { const m = s.indexOf(':'); return m < 0 ? [s.trim(), ''] : [s.slice(0, m).trim(), s.slice(m + 1).trim()]; }) : (k === 'ul' || k === 'rt') ? v.split('\n').filter(s => s.trim()) : v; }); };
  const redraw = () => { sync(); const y = d.querySelector('.te-grid') ? d.scrollTop : 0; drawTE(); d.scrollTop = y; };
  d.querySelectorAll('[data-bk]').forEach(x => x.onchange = () => { sync(); const i = +x.dataset.bk, o = t.blocks[i], nk = x.value, txt = o[0] === 'kv' ? o[1].map(([a, c]) => a + ': ' + c) : (o[0] === 'ul' || o[0] === 'rt') ? o[1] : String(o[1]).split('\n');
    t.blocks[i] = [nk, nk === 'kv' ? txt.map(s => { const m = s.indexOf(':'); return m < 0 ? [s, ''] : [s.slice(0, m).trim(), s.slice(m + 1).trim()]; }) : n(k === 'ul' || k === 'rt') ? txt : txt.join('\n')]; drawTE(); });
  d.querySelectorAll('[data-bu]').forEach(x => x.onclick = () => { sync(); const i = +x.dataset.bu; [t.blocks[i - 1], t.blocks[i]] = [t.blocks[i], t.blocks[i - 1]]; drawTE(); });
  d.querySelectorAll('[data-bd]').forEach(x => x.onclick = () => { sync(); const i = +x.dataset.bd; [t.blocks[i + 1], t.blocks[i]] = [t.blocks[i], t.blocks[i + 1]]; drawTE(); });
  d.querySelectorAll('[data-bx]').forEach(x => x.onclick = () => { sync(); t.blocks.splice(+x.dataset.bx, 1); drawTE(); });
  d.querySelectorAll('[data-ab]').forEach(x => x.onclick = () => { sync(); const k = x.dataset.ab; t.blocks.push([k, k === 'kv' ? [['Label', 'value']] : k === 'rt' ? ['Responsibility | Party A | Party B', '# Section', 'First responsibility | X | X'] : k === 'ul' ? ['First point'] : '']); drawTE(); const ta = d.querySelectorAll('[data-bt]'); ta[ta.length - 1].focus(); });
  d.querySelectorAll('[data-rx]').forEach(x => x.onclick = () => { sync(); t.roles.splice(+x.dataset.rx, 1); drawTE(); });
  d.querySelectorAll('[data-vx]').forEach(x => x.onclick = () => { sync(); t.vars.splice(+x.dataset.vx, 1); drawTE(); });
  $('te-ar').onclick = () => { sync(); t.roles.push({ role: 'Person ' + (t.roles.length + 1), kind: 'signer' }); drawTE(); };
  $('te-av').onclick = () => { sync(); const l = $('te-nv').value.trim(); if (!l) return; let id = l.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'blank'; while (t.vars.some(v => v[0] === id)) id += '2'; t.vars.push([id, l, '']); drawTE(); toast(`Added {{${id}}}: type it in the wording where it belongs`); };
  const check = () => { sync(); const used = new Set(), known = new Set(t.vars.map(v => v[0]).concat('company')); const txt = JSON.stringify(t.blocks); for (const m of txt.matchAll(/\{\{(\w+)\}\}/g)) used.add(m[1]);
    const bad = [...used].filter(u => !known.has(u)); if (!t.name.trim()) return 'Give the template a name.'; if (!t.roles.some(r => r.kind !== 'cc')) return 'Add at least one person who signs.'; if (bad.length) return `These blanks are used in the wording but not listed: ${bad.map(b => '{{' + b + '}}').join(', ')}. Add them or fix the spelling.`; if (!t.blocks.length) return 'Add some wording.'; return ''; };
  $('te-p').onclick = async () => { const e = check(); $('te-err').textContent = e; if (e) return; const v = {}; for (const [id, , dv] of t.vars) v[id] = dv || '________'; const g = tplPdf({ name: t.name, roles: t.roles, body: tplBody(t.blocks) }, v, null); if (g) { const u = URL.createObjectURL(new Blob([g.bytes], { type: 'application/pdf' })); window.open(u, '_blank') || toast('Allow pop-ups to see the preview'); } };
  $('te-s').onclick = () => { const e = check(); $('te-err').textContent = e; if (e) return; const id = t.id || uid(); save('templates', { id, text: true, name: t.name.trim(), desc: t.desc.trim(), cat: t.cat, roles: t.roles, vars: t.vars, blocks: t.blocks, ordered: t.ordered, subj: t.vars.some(v => v[0] === t.subj) ? t.subj : (t.vars[0] || [])[0] || '', t: Date.now() }); t.id = id; d.close(); TF.cat = ''; location.hash = 'templates'; toast('Template saved to My templates'); };
  $('te-x').onclick = () => { d.close(); location.hash = 'templates'; };
  if (!d.open) d.showModal();
}
ACT.deltpl = async id => { if (await ask('Delete this template?', 'Documents already sent are not affected.', { yes: 'Delete' })) del('templates', id); };
ACT.usetpl = k => {
  const t = tplByK(k); if (!t) return;
  const rows = [];
  t.roles.forEach((r, i) => rows.push([{ id: 'rn' + i, label: `${r.role}: name`, list: 'ct-list2', req: r.kind !== 'cc' }, { id: 're' + i, label: 'Email', type: 'email' }]));
  if (!t.custom) rows.push({ type: 'html', html: '<h3 style="margin:8px 0 0">Fill in the blanks</h3>', wide: true }, ...t.vars.map(([id, label, def]) => ({ id: 'v_' + id, label, value: def })));
  formDlg({ title: t.name, wide: true, top: `<datalist id="ct-list2">${list('contacts').map(c => `<option value="${esc(c.name)}">${esc(c.email || '')}</option>`).join('')}</datalist><p class="note" style="margin-top:0">${esc(t.desc || '')}</p>`, rows, saveLabel: 'Create document',
    after: () => t.roles.forEach((r, i) => { const n = $('f-rn' + i); n.addEventListener('change', () => { const c = list('contacts').find(c => c.name === n.value); if (c && !$('f-re' + i).value) $('f-re' + i).value = c.email || ''; }); }),
    onSave: v => { const slots = t.roles.map((r, i) => ({ name: v['rn' + i], email: v['re' + i], role: r.role, kind: r.kind })); if (slots.some(s => s.kind !== 'cc' && !s.name)) return toast('Add a name for each person who signs'), false; if (slots.some(s => !isEmail(s.email))) return toast('Check the email addresses'), false;
      const vars = {}; if (!t.custom) for (const [id] of t.vars) vars[id] = v['v_' + id]; makeFromTpl(t, vars, slots).then(e => { if (e) { C.eid = e.id; C.step = 4; C.people = null; location.hash = 'new'; soon(); } }); }
  });
};
async function makeFromTpl(t, vars, slots, o = {}) {
  let file, sha256, pages, fields;
  if (t.custom) { file = t.file; sha256 = t.sha256; pages = t.pages; fields = t.fields; }
  else { const g = tplPdf(t, vars, slots); if (!g) return null; file = await putPdf(g.bytes, t.name.replace(/\s+/g, '-') + '.pdf'); if (!file) return null; sha256 = await sha(g.bytes); pages = (await PDFLib.PDFDocument.load(g.bytes)).getPageCount(); fields = g.fields; }
  const subject = (t.subj && vars[t.subj]) || vars.patient || vars.lot || vars.client || vars.other || vars.cand || vars.supplier || vars.ref || '';
  const e = newEnv({ title: t.name + (subject ? ' · ' + subject : ''), doc: { file, sha256, pages }, tpl: t.k || t.id, ordered: t.ordered ?? true, ...o });
  e.recipients = slots.map((s, i) => ({ id: uid(), name: s.name || s.role, email: s.email || '', kind: s.kind, title: s.role, order: i + 1, code: s.code || '', ci: i, status: 'new' })).filter(r => r.kind !== 'cc' || r.email);
  e.fields = fields.map(f => ({ ...f, id: uid(), rid: (e.recipients.find(r => r.ci === f.slot) || {}).id, req: f.req ?? true })).filter(f => f.rid);
  await addEv(e, `Created from template "${t.name}" (SHA-256 ${sha256.slice(0, 16)}…)`, e.sender); touch(e); return e;
}

/* ---------- bulk send ---------- */
function renderBulk() {
  const k = SEG.bulkt || 'consent', t = tplByK(k) || TPL[0];
  const head = [...t.roles.flatMap((r, i) => [`person${i + 1}_name`, `person${i + 1}_email`]), ...(t.custom ? [] : t.vars.map(v => v[0]))];
  $('bulk-body').innerHTML = `<div class="card"><label for="bk-t">Template</label><select id="bk-t">${[...list('templates').map(x => [x.id, x.name + ' (mine)']), ...TPL.map(x => [x.k, x.name])].map(([a, b]) => `<option value="${esc(a)}" ${a === k ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>
    <p>One row per envelope. People: ${t.roles.map((r, i) => `person${i + 1} = <b>${esc(r.role)}</b>`).join(', ')}. Empty blanks use the template's example text.</p>
    <label for="bk-csv">Paste rows (CSV with this header)</label><textarea id="bk-csv" rows="8" style="width:100%;font-family:ui-monospace,monospace;font-size:13px">${esc(SEG.bulkcsv || head.join(',') + '\n')}</textarea>
    <div class="sg-row"><button type="button" class="btn" data-a="bkhead">Copy header</button><label class="btn" for="bk-file">Open CSV file</label><input type="file" id="bk-file" accept=".csv,text/csv" hidden><span style="flex:1"></span><button type="button" class="btn p" data-a="bkgo">Create and send</button></div><p id="bk-msg" class="note" role="status">${noMailNote() ? 'In this version each envelope is created and logged as sent; sign them in person or use Lynk Cloud for email links.' : ''}</p></div>`;
  $('bk-t').onchange = ev => { SEG.bulkt = ev.target.value; SEG.bulkcsv = ''; soon(); };
  $('bk-csv').oninput = ev => { SEG.bulkcsv = ev.target.value; };
  $('bk-file').onchange = async ev => { const f = ev.target.files[0]; if (f) { SEG.bulkcsv = await f.text(); soon(); } };
  ACT.bkhead = () => copyText(head.join(','));
}
ACT.bkgo = async () => {
  const t = tplByK(SEG.bulkt || 'consent') || TPL[0], rows = parseCSV($('bk-csv').value); if (rows.length < 2) return toast('Add at least one row under the header');
  const h = rows[0].map(x => x.trim().toLowerCase()), data = rows.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()])));
  const bad = data.findIndex(d => t.roles.some((r, i) => r.kind !== 'cc' && !d[`person${i + 1}_name`]) || t.roles.some((r, i) => !isEmail(d[`person${i + 1}_email`])));
  if (bad >= 0) return toast(`Row ${bad + 1}: every person who signs needs a name and a valid email`);
  if (!await ask(`Send ${data.length} envelope${data.length > 1 ? 's' : ''}?`, `Each row becomes its own "${t.name}" envelope.`, { yes: 'Send all', safe: true })) return;
  let n = 0; for (const d of data) { const vars = {}; if (!t.custom) for (const [id, , def] of t.vars) vars[id] = d[id.toLowerCase()] || def;
    const e = await makeFromTpl(t, vars, t.roles.map((r, i) => ({ name: d[`person${i + 1}_name`], email: d[`person${i + 1}_email`], role: r.role, kind: r.kind }))); if (e) { await sendEnv(e); n++; $('bk-msg').textContent = `Sent ${n} of ${data.length}…`; } }
  SEG.bulkcsv = ''; toast(`${n} envelopes sent`); location.hash = 'docs'; SEG.docs = 'out';
};

/* ---------- signing ---------- */
ACT.inperson = id => { const [eid, rid] = id.split(':'); SG = { eid, rid, stage: 'consent', vals: {}, sig: null, inPerson: true }; location.hash = 'sign'; soon(); };
function renderSign() {
  const el = $('sign-body'), e = SG && ENV(SG.eid), r = e && e.recipients.find(q => q.id === SG.rid);
  if (!e || !r) { el.innerHTML = '<p class="empty">Nothing to sign. Open a document and choose Sign in person.</p>'; return; }
  if (e.status !== 'out' || r.status !== 'sent') { el.innerHTML = `<div class="card"><h2>${r.status === 'signed' ? 'Signed. Thank you.' : 'This document cannot be signed now.'}</h2><p>${esc(e.title)} · ${stTag(e)}</p>${r.status === 'signed' && r.code ? `<p>Your verification code: <b>${esc(r.code)}</b></p>` : ''}<button type="button" class="btn p" data-a="opendoc" data-id="${e.id}">Back to the document</button></div>`; return; }
  $('sign-h1').textContent = e.title; $('sign-sub').textContent = `${S.cfg.name} · sent by ${e.sender} · ${e.no}`;
  if (SG.stage === 'consent') {
    el.innerHTML = `<div class="card sg-consent">${SG.inPerson ? `<p class="sg-hand">Please hand this device to <b>${esc(r.name)}</b>.</p>` : ''}<h2 style="margin-top:0">Hello ${esc(r.name)}</h2><p>${esc(e.sender)} asked you to ${r.kind === 'approver' ? 'review and approve' : r.kind === 'witness' ? 'witness' : 'review and sign'} <b>${esc(e.title)}</b>${r.title ? ' as <b>' + esc(r.title) + '</b>' : ''}.</p>${e.msg ? `<blockquote>${esc(e.msg)}</blockquote>` : ''}
      <details open><summary>Electronic records and signatures disclosure</summary><p>${esc(S.cfg.disclosure)}</p></details>
      ${r.code ? `<label for="sg-code">Access code</label><input id="sg-code" autocomplete="one-time-code" style="max-width:220px">` : ''}
      <label class="ck"><input type="checkbox" id="sg-agree" ${SG.agree ? 'checked' : ''}> I agree to use electronic records and signatures</label><p id="sg-err" class="lsig-bad" role="alert">${esc(SG.err || '')}</p>
      <div class="sg-row"><button type="button" class="btn p" data-a="sgcont">Continue</button><button type="button" class="btn" data-a="sgdecline">Decline to sign</button><button type="button" class="btn" data-a="sgexit">Not now</button></div></div>`;
    return;
  }
  const mine = e.fields.filter(f => f.rid === r.id), left = mine.filter(f => f.req !== false && !filled(f));
  el.innerHTML = `<div class="sg-signbar"><span>${left.length ? `<b>${left.length}</b> required field${left.length > 1 ? 's' : ''} left` : '<b class="lsig-ok">All set.</b> Choose Finish to sign.'}</span><span style="flex:1"></span><button type="button" class="btn" data-a="sgnext">${left.length ? 'Next field' : 'Review'}</button><button type="button" class="btn p" data-a="sgfinish" ${left.length ? 'aria-disabled="true"' : ''}>Finish</button><button type="button" class="btn" data-a="sgdecline">Decline</button></div><div id="sign-pages" class="sg-pages sign"><p class="mute">Loading pages…</p></div>`;
  drawPages($('sign-pages'), e, { mode: 'sign', after: pg => {
    pg.querySelectorAll('[data-fv]').forEach(i => i.addEventListener(i.type === 'checkbox' ? 'change' : 'input', () => { SG.vals[i.dataset.fv] = i.type === 'checkbox' ? i.checked : i.value; clearTimeout(SG.t); SG.t = setTimeout(() => { if (i.type === 'checkbox') soon(); else updBar(); }, 500); }));
    pg.addEventListener('click', ev => { const f = ev.target.closest('.sg-f.mine[role=button]'); if (f) fillField(f.dataset.f); });
    pg.addEventListener('keydown', ev => { const f = ev.target.closest('.sg-f.mine[role=button]'); if (f && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); fillField(f.dataset.f); } });
  } });
}
const filled = f => f.type === 'sig' ? !!SG.sig : ['date', 'name'].includes(f.type) ? true : !!SG.vals[f.id];
function updBar() { const e = ENV(SG.eid), left = e.fields.filter(f => f.rid === SG.rid && f.req !== false && !filled(f)).length, b = document.querySelector('.sg-signbar span'); if (b) b.innerHTML = left ? `<b>${left}</b> required field${left > 1 ? 's' : ''} left` : '<b class="lsig-ok">All set.</b> Choose Finish to sign.'; const fin = document.querySelector('[data-a=sgfinish]'); if (fin) fin.setAttribute('aria-disabled', String(!!left)); }
async function fillField(fid) {
  const e = ENV(SG.eid), r = e.recipients.find(q => q.id === SG.rid), f = e.fields.find(q => q.id === fid); if (!f) return;
  if (f.type === 'sig') {
    if (!SG.sig) { const sg = await LSIG.capture({ heading: 'Adopt your signature', title: e.title, meaning: `${RKIND[r.kind]}${r.title ? ' as ' + r.title : ''}`, ref: `Envelope ${e.no}`, doc: { envelope: e.no, code: e.code, doc: e.doc.sha256, recipient: r.id, fields: e.fields.filter(x => x.rid === r.id).length }, name: r.name, role: r.title, reason: false, button: 'Adopt and sign', kind: 'envelope', link: e.id });
      if (!sg) return; SG.sig = sg; if (sg.by !== r.name) toast('Signed as ' + sg.by); }
  } else if (f.type === 'init') { SG.vals[fid] = SG.vals[fid] ? null : LSIG.typed(ini(SG.sig ? SG.sig.by : r.name)); }
  soon();
}
ACT.sgnext = () => { const e = ENV(SG.eid), f = e.fields.filter(f => f.rid === SG.rid).sort((a, b) => a.page - b.page || a.y - b.y).find(f => f.req !== false && !filled(f)); const el = f && document.querySelector(`[data-f="${f.id}"]`);
  if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); const i = el.querySelector('input'); (i || el).focus({ preventScroll: true }); } else document.querySelector('[data-a=sgfinish]').focus(); };
ACT.sgcont = async () => { const e = ENV(SG.eid), r = e.recipients.find(q => q.id === SG.rid); SG.agree = $('sg-agree').checked; SG.err = '';
  if (r.code && $('sg-code').value.trim().toUpperCase() !== r.code.toUpperCase()) { SG.bad = (SG.bad || 0) + 1; await addEv(e, `Wrong access code entered for ${r.name}`, r.name); SG.err = SG.bad >= 3 ? 'Too many wrong codes. Ask the sender for help.' : 'That access code is not right.'; $('sg-err').textContent = SG.err; touch(e); if (SG.bad >= 3) { SG = null; toast('Too many wrong access codes'); location.hash = 'home'; } return; }
  if (!SG.agree) { SG.err = 'Tick the box to agree to sign electronically.'; $('sg-err').textContent = SG.err; return; }
  r.viewedAt = r.viewedAt || Date.now(); await addEv(e, `${r.name} opened the document and agreed to sign electronically${r.code ? ' (access code checked)' : ''}${SG.inPerson ? ' (in person)' : ''}`, r.name); touch(e); SG.stage = 'sign'; soon(); };
ACT.sgexit = () => { const e = ENV(SG.eid); SG = null; OPEN = e.id; location.hash = 'doc'; };
ACT.sgfinish = async () => {
  const e = ENV(SG.eid), r = e.recipients.find(q => q.id === SG.rid), left = e.fields.filter(f => f.rid === r.id && f.req !== false && !filled(f));
  if (left.length) return ACT.sgnext();
  if (!SG.sig) { const sg = await LSIG.capture({ heading: 'Sign to finish', title: e.title, meaning: `${RKIND[r.kind]}${r.title ? ' as ' + r.title : ''}`, ref: `Envelope ${e.no}`, doc: { envelope: e.no, code: e.code, doc: e.doc.sha256, recipient: r.id }, name: r.name, role: r.title, reason: false, button: 'Sign', kind: 'envelope', link: e.id }); if (!sg) return; SG.sig = sg; }
  for (const f of e.fields.filter(f => f.rid === r.id)) if (['text', 'check', 'init'].includes(f.type)) f.value = SG.vals[f.id] ?? (f.type === 'check' ? false : '');
  Object.assign(r, { status: 'signed', signedAt: Date.now(), sigId: SG.sig.id, code: SG.sig.code, inPerson: !!SG.inPerson });
  if (SG.sig.by !== r.name) r.signedAs = SG.sig.by;
  await addEv(e, `${r.kind === 'approver' ? 'Approved' : 'Signed'} by ${SG.sig.by}${r.title ? ' (' + r.title + ')' : ''}. Code ${SG.sig.code}`, SG.sig.by);
  const done = SG; SG = { ...done, stage: 'thanks' }; await afterSign(e);
  $('sign-body').innerHTML = `<div class="card sg-consent"><h2 style="margin-top:0">Thank you, ${esc(r.name)}</h2><p>Your signature was recorded on ${esc(LSIG.fmtWhen(r.signedAt))}.</p><p>Verification code: <b>${esc(r.code)}</b></p>${e.status === 'done' ? '<p class="lsig-ok">Everyone has signed. The signed PDF and certificate are ready.</p>' : `<p>Next: ${esc(nextUp(e).map(x => x.name).join(', ') || '—')}</p>`}${SG.inPerson ? '<p class="mute">Please hand the device back to the sender.</p>' : ''}<button type="button" class="btn p" data-a="opendoc" data-id="${e.id}">Back to the document</button></div>`;
  SG = null;
};
ACT.sgdecline = () => { const e = ENV(SG.eid), r = e.recipients.find(q => q.id === SG.rid);
  formDlg({ title: 'Decline to sign', rows: [{ id: 'dw', label: 'Tell the sender why', type: 'textarea', rows: 3 }], saveLabel: 'Decline',
    onSave: v => { (async () => { r.status = 'declined'; r.declinedAt = Date.now(); e.status = 'declined'; e.declineWhy = v.dw; await addEv(e, `Declined by ${r.name}${v.dw ? ': ' + v.dw : ''}`, r.name); if (SG.sig) LSIG.void(SG.sig, 'Signer declined'); notify(e, r, 'declined'); touch(e); SG = null; OPEN = e.id; location.hash = 'doc'; })(); } }); };

/* ---------- verify ---------- */
function renderVerify() {
  $('verify-body').innerHTML = `<div class="grid g2"><div class="card"><h2 style="margin-top:0">Enter a code</h2><p class="mute">An envelope code (LE-…), envelope number (ENV-…) or a signature code (LS-…).</p><div class="sg-row"><input id="vf-c" placeholder="LE-XXXX-XXXX-XXXX-XXXX" style="flex:1;min-width:200px" value="${esc(SEG.vfc || '')}"><button type="button" class="btn p" data-a="vfcode">Check</button></div></div>
    <div class="card"><h2 style="margin-top:0">Check a PDF</h2><p class="mute">Drop in a signed PDF. Its fingerprint must match the one recorded when it was completed.</p><label class="sg-drop small" id="vf-drop"><input type="file" id="vf-f" accept="application/pdf,.pdf" hidden><b>Drop a PDF or choose a file</b><span class="mute">The file stays on this device</span></label></div></div>
    <div id="vf-out" role="status" style="margin-top:14px"></div>`;
  $('vf-c').onkeydown = ev => { if (ev.key === 'Enter') ACT.vfcode(); };
  const d = $('vf-drop'); $('vf-f').onchange = ev => ev.target.files[0] && vfFile(ev.target.files[0]);
  d.ondragover = ev => { ev.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = ev => { ev.preventDefault(); d.classList.remove('over'); ev.dataTransfer.files[0] && vfFile(ev.dataTransfer.files[0]); };
}
const envCard = (e, msg, ok) => `<div class="card sg-vres ${ok ? 'ok' : 'bad'}"><h2 style="margin-top:0">${ok ? '✓' : '✗'} ${esc(msg)}</h2><dl class="kv"><dt>Document</dt><dd>${esc(e.title)}</dd><dt>Envelope</dt><dd>${esc(e.no)} · ${esc(e.code)}</dd><dt>Status</dt><dd>${stTag(e)}</dd><dt>Sent by</dt><dd>${esc(e.sender)}, ${esc(S.cfg.name)}</dd>${e.completedAt ? `<dt>Completed</dt><dd>${esc(LSIG.fmtWhen(e.completedAt))}</dd>` : ''}</dl>
  <h3>Signatures</h3><ul class="sg-list">${signers(e).map(r => `<li>${r.status === 'signed' ? '✓' : '○'} <b>${esc(r.name)}</b>${r.title ? ' · ' + esc(r.title) : ''}${r.signedAt ? ' · ' + esc(LSIG.fmtWhen(r.signedAt)) : ' · not signed'}${r.code ? ` · <code>${esc(r.code)}</code>` : ''}</li>`).join('')}</ul></div>`;
ACT.vfcode = async () => {
  const raw = $('vf-c').value.trim(); SEG.vfc = raw; const out = $('vf-out'), n = raw.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!n) return;
  const e = list('envelopes').find(e => e.code.replace(/-/g, '') === n || e.no.replace(/-/g, '') === n);
  if (e) { out.innerHTML = envCard(e, e.status === 'done' ? 'Genuine completed envelope' : 'Envelope found: ' + ST[e.status][0].toLowerCase(), e.status === 'done'); return; }
  if (n.startsWith('LS')) { const r = await LSIG.verify(raw); out.innerHTML = `<div class="card sg-vres ${r.ok ? 'ok' : 'bad'}"><h2 style="margin-top:0">${r.ok ? '✓' : '✗'} ${esc(r.why)}</h2>${r.rec ? LSIG.badge(r.rec) + `<p>${esc(r.rec.title)} · ${esc(r.rec.meaning)}</p>` : ''}</div>`; return; }
  out.innerHTML = '<div class="card sg-vres bad"><h2 style="margin-top:0">✗ No envelope or signature with that code</h2><p>Check the code, or ask the sender. Codes are only found in the account that sent the document.</p></div>';
};
async function vfFile(file) {
  const out = $('vf-out'), bytes = new Uint8Array(await file.arrayBuffer()), h = await sha(bytes);
  let e = list('envelopes').find(e => e.final && e.final.sha256 === h);
  if (e) { out.innerHTML = envCard(e, 'Authentic: this is the signed document, unchanged since it was completed', true) + `<p class="mute">SHA-256 ${esc(h)}</p>`; return; }
  e = list('envelopes').find(e => e.doc.sha256 === h);
  if (e) { out.innerHTML = envCard(e, 'This is the original document before signing, not the signed copy', false); return; }
  let kw = ''; try { const d = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }); kw = d.getKeywords() || ''; } catch (x) {}
  e = list('envelopes').find(e => kw.includes(e.no));
  out.innerHTML = e ? envCard(e, 'Warning: this file says it is envelope ' + e.no + ', but it was changed after it was signed', false) + `<p class="mute">Fingerprint of this file ${esc(h)}<br>Fingerprint recorded at completion ${esc(e.final ? e.final.sha256 : '—')}</p>`
    : `<div class="card sg-vres bad"><h2 style="margin-top:0">✗ Not found</h2><p>This file does not match any document sent from this account. It may have been changed, or it came from another account.</p><p class="mute">SHA-256 ${esc(h)}</p></div>`;
}

/* ---------- contacts ---------- */
function renderContacts() {
  const q = (SEG.ctq || '').toLowerCase(), rows = list('contacts').filter(c => !q || (c.name + ' ' + c.email + ' ' + (c.org || '')).toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  const sent = c => list('envelopes').filter(e => e.recipients.some(r => r.email && c.email && r.email.toLowerCase() === c.email.toLowerCase()));
  $('contacts-body').innerHTML = `<div class="sg-row" style="margin-bottom:10px"><input id="ct-q" type="search" placeholder="Search contacts" value="${esc(SEG.ctq || '')}" style="max-width:300px"><span style="flex:1"></span><button type="button" class="btn p" data-a="ctedit">Add contact</button></div>
  ${tbl(['Name', 'Email', 'Organization', 'Title', 'Documents'], rows.map(c => `<tr><td><button type="button" class="linkb" data-a="ctedit" data-id="${c.id}"><b>${esc(c.name)}</b></button></td><td>${esc(c.email || '')}</td><td>${esc(c.org || '')}</td><td>${esc(c.title || '')}</td><td>${sent(c).length}</td></tr>`), 'No contacts yet. People you send to are added here.')}`;
  const i = $('ct-q'); i.oninput = () => { SEG.ctq = i.value; clearTimeout(i.t); i.t = setTimeout(() => { renderContacts(); const n = $('ct-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
}
ACT.ctedit = id => { const c = S.contacts[id] || {}; formDlg({ title: id ? 'Contact' : 'Add contact', rows: [[{ id: 'cn', label: 'Name', value: c.name || '', req: true }, { id: 'ce', label: 'Email', type: 'email', value: c.email || '' }], [{ id: 'co', label: 'Organization', value: c.org || '' }, { id: 'ctt', label: 'Title or role', value: c.title || '' }], { id: 'cp', label: 'Phone (for access codes)', value: c.phone || '' }, { id: 'caddr', label: 'Mailing address (for envelope labels)', type: 'textarea', value: c.addr || '' }],
  del: id ? () => del('contacts', id) : null, onSave: v => { if (!v.cn) return toast('Enter a name'), false; if (!isEmail(v.ce)) return toast('Check the email'), false; save('contacts', { ...c, id: c.id || uid(), name: v.cn, email: v.ce, org: v.co, title: v.ctt, phone: v.cp, addr: v.caddr, t: c.t || Date.now() }); } }); };

/* ---------- reports ---------- */
function renderReports() {
  const E = list('envelopes').filter(e => e.status !== 'draft'), by = s => E.filter(e => e.status === s).length, done = E.filter(e => e.status === 'done');
  const turn = []; for (const e of E) for (const r of signers(e)) if (r.signedAt && r.sentAt) turn.push({ e, r, h: (r.signedAt - r.sentAt) / 36e5 });
  const people = {}; for (const t of turn) { const k = t.r.email || t.r.name; (people[k] = people[k] || { name: t.r.name, n: 0, h: 0 }); people[k].n++; people[k].h += t.h; }
  const tp = {}; for (const e of E) { const t = tplByK(e.tpl); const k = t ? t.name : 'Uploaded PDF'; tp[k] = (tp[k] || 0) + 1; }
  const mx = Math.max(1, ...Object.keys(ST).map(by)), fmtH = h => h < 48 ? h.toFixed(1) + ' h' : (h / 24).toFixed(1) + ' d';
  $('reports-body').innerHTML = `<div class="stats">${stat(E.length, 'Sent')}${stat(done.length, 'Completed')}${stat(E.length ? Math.round(done.length / E.length * 100) + '%' : '—', 'Completion rate')}${stat(turn.length ? fmtH(turn.reduce((a, t) => a + t.h, 0) / turn.length) : '—', 'Average time to sign')}</div>
  <div class="grid g2"><div class="card"><h2 style="margin-top:0">By status</h2>${Object.keys(ST).filter(s => s !== 'draft').map(s => `<div class="sg-bar"><span>${ST[s][0]}</span><i style="width:${by(s) / mx * 100}%"></i><b>${by(s)}</b></div>`).join('')}</div>
  <div class="card"><h2 style="margin-top:0">By template</h2>${Object.entries(tp).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<div class="sg-bar"><span>${esc(k)}</span><i style="width:${n / Math.max(...Object.values(tp)) * 100}%"></i><b>${n}</b></div>`).join('') || '<p class="mute">Nothing sent yet.</p>'}</div></div>
  <h2>Time to sign by person</h2>${tbl(['Person', 'Signed', 'Average time'], Object.values(people).sort((a, b) => b.h / b.n - a.h / a.n).map(p => `<tr><td>${esc(p.name)}</td><td>${p.n}</td><td>${fmtH(p.h / p.n)}</td></tr>`), 'No signatures yet.')}
  <div class="sg-row" style="margin-top:12px"><button type="button" class="btn" data-a="repcsv">Export all envelopes (CSV)</button></div>`;
}
ACT.repcsv = () => saveFile('lynk-sign-envelopes.csv', new Blob([toCSV([['Envelope', 'Code', 'Title', 'Status', 'Sender', 'Created (UTC)', 'Sent (UTC)', 'Completed (UTC)', 'Signer', 'Email', 'Role', 'Signed (UTC)', 'Signature code', 'Original SHA-256', 'Signed SHA-256'],
  ...list('envelopes').flatMap(e => e.recipients.map(r => [e.no, e.code, e.title, ST[e.status][0], e.sender, iso(e.createdAt), iso(e.sentAt), iso(e.completedAt), r.name, r.email, r.title || RKIND[r.kind], iso(r.signedAt), r.code || '', e.doc.sha256, e.final ? e.final.sha256 : '']))])], { type: 'text/csv' }), 'Report saved');
const iso = t => t ? new Date(t).toISOString() : '';

/* ---------- setup ---------- */
function renderSetup() {
  const c = S.cfg;
  $('setup-body').innerHTML = `<div class="grid g2"><div class="card"><h2 style="margin-top:0">Your organization</h2>
    <label for="s-name">Name</label><input id="s-name" value="${esc(c.name)}"><label for="s-addr">Address</label><input id="s-addr" value="${esc(c.addr || '')}">
    <div class="grid g2"><div><label for="s-phone">Phone</label><input id="s-phone" value="${esc(c.phone || '')}"></div><div><label for="s-email">Email</label><input id="s-email" value="${esc(c.email || '')}"></div></div>
    <h2>You, as sender</h2><div class="grid g2"><div><label for="s-sender">Your name</label><input id="s-sender" value="${esc(c.sender || lsGet('sup.user') || '')}"></div><div><label for="s-semail">Your email</label><input id="s-semail" value="${esc(c.senderEmail || '')}"></div></div></div>
  <div class="card"><h2 style="margin-top:0">Sending</h2><div class="grid g2"><div><label for="s-exp">Documents expire after (days)</label><input id="s-exp" type="number" min="1" value="${esc(c.expDays)}"></div><div><label for="s-rem">Remind every (days)</label><input id="s-rem" type="number" min="1" value="${esc(c.remindDays)}"></div></div>
    <label class="ck"><input type="checkbox" id="s-code" ${c.accessCode ? 'checked' : ''}> Give each new person an access code</label>
    <label for="s-disc">Electronic records and signatures disclosure</label><textarea id="s-disc" rows="6">${esc(c.disclosure)}</textarea>
    <div class="sg-row" style="margin-top:12px"><button type="button" class="btn p" data-a="setsave">Save</button></div></div></div>
  <div class="card" style="margin-top:14px"><h2 style="margin-top:0">What makes these signatures trustworthy</h2><ul>
    <li>Each person agrees to sign electronically before they see the fields, and can decline.</li><li>Every signature records who, what (a SHA-256 fingerprint), when (UTC and local time with time zone), how (drawn, typed or saved) and a unique verification code.</li>
    <li>Every event in an envelope is linked to the one before it, so changes to the history are detected. The finished PDF has a certificate of completion and its own fingerprint, so a changed file fails Verify.</li>
    <li>On Lynk Cloud the server adds its own timestamp and seal and sends each person a private signing link. In this browser version, records live in this browser and email is not sent.</li></ul>
    <p class="note">Electronic signatures are generally valid under Canada's PIPEDA Part 2 and provincial electronic commerce acts, and the US ESIGN Act and UETA. Some documents need more: wills, some real estate and powers of attorney, and prescriptions, which follow your provincial or state college rules (controlled substances in the US need DEA-certified EPCS). Lynk Sign is not certified for those uses. This is not legal advice.</p></div>
  ${window.claude && claude.__demo ? '<div class="card" style="margin-top:14px"><h2 style="margin-top:0">Demo</h2><button type="button" class="btn" data-a="demoreset">Clear demo records</button></div>' : ''}`;
}
ACT.setsave = () => { saveCfg({ name: $('s-name').value.trim(), addr: $('s-addr').value.trim(), phone: $('s-phone').value.trim(), email: $('s-email').value.trim(), sender: $('s-sender').value.trim(), senderEmail: $('s-semail').value.trim(), expDays: Math.max(1, parseInt($('s-exp').value) || 30), remindDays: Math.max(1, parseInt($('s-rem').value) || 3), accessCode: $('s-code').checked, disclosure: $('s-disc').value.trim() || S.cfg.disclosure });
  if ($('s-sender').value.trim()) lsSet('sup.user', $('s-sender').value.trim()); toast('Saved'); };
