/* Lynk Sign: the page a person opens from their emailed signing link. No account is needed: the link is the key,
   and the server lets it see and sign only this person's fields on one envelope. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), m = $('m');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = new URLSearchParams(location.search).get('t') || '';
  const API = (p, body) => fetch('/api/sign/guest/' + encodeURIComponent(T) + p, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-lynk': '1' }, body: JSON.stringify(body) } : {})
    .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j; });
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } })();
  const when = iso => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'long' });
  const ini = n => String(n || '').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 3).join('').toUpperCase();
  const typed = (txt, w = 600, h = 160) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#14263a'; let s = 72; x.font = `italic ${s}px "Segoe Script","Brush Script MT","Snell Roundhand",cursive`; while (x.measureText(txt).width > w - 30 && s > 20) { s -= 4; x.font = `italic ${s}px "Segoe Script","Brush Script MT","Snell Roundhand",cursive`; } x.textBaseline = 'middle'; x.fillText(txt, 14, h / 2); return c.toDataURL('image/png'); };
  let V = null, sig = null; const vals = {};
  const fail = msg => { m.innerHTML = `<div class="card"><h1>This link cannot be used</h1><p>${esc(msg)}</p><p class="mute">If you expected to sign something, contact the person who sent it.</p></div>`; };

  if (!T) return fail('The link is missing part of its address. Open it again from your email.');
  API('').then(v => { V = v; $('h-org').textContent = v.org; document.title = `${v.env.title} · Lynk Sign`; start(); }, e => fail(e.message));

  function start() {
    const { env, me } = V;
    if (me.status === 'signed') return thanks(me.code, null);
    if (env.status !== 'out') return fail(env.status === 'done' ? 'Everyone has already signed this document.' : 'This document can no longer be signed. It may have been voided, declined or expired.');
    if (me.status !== 'sent') return fail('It is not your turn to sign yet. You will get an email when it is.');
    const verb = me.kind === 'approver' ? 'review and approve' : me.kind === 'witness' ? 'witness' : 'review and sign';
    m.innerHTML = `<div class="card"><h1>${esc(env.title)}</h1><p class="mute">${esc(env.no)} · sent by ${esc(env.sender)}, ${esc(V.org)}</p>
      <p>Hello ${esc(me.name)}. ${esc(env.sender)} asked you to ${verb} this document${me.title ? ' as <b>' + esc(me.title) + '</b>' : ''}.</p>${env.msg ? `<blockquote>${esc(env.msg)}</blockquote>` : ''}
      ${V.others.length ? `<p class="mute">Also on this document: ${V.others.map(o => esc(o.name) + ' (' + o.status + ')').join(', ')}</p>` : ''}
      <details open><summary>Electronic records and signatures disclosure</summary><p>${esc(env.disclosure || 'You agree to receive and sign this document electronically. Your electronic signature has the same effect as a handwritten one. You may ask the sender for a paper copy, and you may withdraw consent before you sign by choosing Decline.')}</p></details>
      ${me.needCode ? '<label for="ac">Access code (the sender gave it to you separately)</label><input type="text" id="ac" autocomplete="one-time-code" style="max-width:240px">' : ''}
      <label class="ck"><input type="checkbox" id="agree"> <span>I agree to use electronic records and signatures</span></label>
      <p class="err" id="err" role="alert"></p>
      <div class="row"><button type="button" class="p" id="go">Continue</button><button type="button" id="dec">Decline to sign</button></div></div>`;
    $('dec').onclick = decline;
    $('go').onclick = async () => {
      $('err').textContent = ''; if (!$('agree').checked) return ($('err').textContent = 'Tick the box to agree to sign electronically.');
      $('go').disabled = true;
      try { const r = await API('/open', { agree: true, accessCode: me.needCode ? $('ac').value : '' }); if (r.error) { $('err').textContent = r.error; $('go').disabled = false; return; } doc(); }
      catch (e) { $('err').textContent = e.message; $('go').disabled = false; }
    };
  }

  const filled = f => f.type === 'sig' ? !!sig : ['date', 'name'].includes(f.type) ? !!sig : f.type === 'init' ? !!vals[f.id] : f.type === 'check' ? true : !!String(vals[f.id] || '').trim();
  const leftOf = () => V.fields.filter(f => f.req && f.type !== 'check' && !filled(f));

  async function doc() {
    m.innerHTML = `<div class="bar"><span id="left"></span><span style="flex:1"></span><button type="button" id="nx">Next field</button><button type="button" class="p" id="fin">Finish</button><button type="button" id="dec">Decline</button></div><div id="pages"><div class="card"><p class="mute">Loading the document…</p></div></div>`;
    $('dec').onclick = decline; $('nx').onclick = next; $('fin').onclick = finish;
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
      const pdf = await pdfjsLib.getDocument({ url: '/api/sign/guest/' + encodeURIComponent(T) + '/pdf' }).promise, box = $('pages'); box.innerHTML = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 1.6 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        const d = document.createElement('div'); d.className = 'page'; d.style.width = Math.min(vp.width / 1.6 * 1.25, 860) + 'px'; d.setAttribute('aria-label', `Page ${i} of ${pdf.numPages}`); d.append(c); d.dataset.p = i - 1; box.append(d);
      }
      draw();
    } catch (e) { $('pages').innerHTML = `<div class="card"><p class="err">The document could not be shown: ${esc(e.message)}</p></div>`; }
  }
  function draw() {
    document.querySelectorAll('.f').forEach(x => x.remove());
    for (const f of V.fields) {
      const pg = document.querySelector(`.page[data-p="${f.page}"]`); if (!pg) continue;
      const el = document.createElement('div'); el.className = 'f' + (filled(f) ? ' done' : ''); el.dataset.f = f.id;
      Object.assign(el.style, { left: f.x * 100 + '%', top: f.y * 100 + '%', width: f.w * 100 + '%', height: f.h * 100 + '%' });
      if (f.type === 'sig') { el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', 'Signature'); el.innerHTML = sig ? `<img src="${sig.img}" alt="Your signature">` : 'Sign here'; el.onclick = () => pad(); }
      else if (f.type === 'init') { el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', 'Initials'); el.innerHTML = vals[f.id] ? `<img src="${vals[f.id]}" alt="Your initials">` : 'Initial'; el.onclick = () => { vals[f.id] = vals[f.id] ? '' : typed(ini(sig ? sig.name : V.me.name), 240, 120); draw(); }; }
      else if (f.type === 'date') el.textContent = sig ? new Date().toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Date signed';
      else if (f.type === 'name') el.textContent = sig ? sig.name : 'Full name';
      else if (f.type === 'check') { el.innerHTML = `<input type="checkbox" aria-label="${esc(f.label || 'Checkbox')}" ${vals[f.id] ? 'checked' : ''}>`; el.querySelector('input').onchange = ev => { vals[f.id] = ev.target.checked; }; }
      else { el.innerHTML = `<input type="text" aria-label="${esc(f.label || 'Text')}" value="${esc(vals[f.id] || '')}" placeholder="${f.req ? 'Required' : 'Optional'}">`; el.querySelector('input').oninput = ev => { vals[f.id] = ev.target.value; el.classList.toggle('done', !!ev.target.value.trim()); bar(); }; }
      el.onkeydown = ev => { if ((ev.key === 'Enter' || ev.key === ' ') && el.onclick) { ev.preventDefault(); el.onclick(); } };
      pg.append(el);
    }
    bar();
  }
  function bar() { const n = leftOf().length; $('left').innerHTML = n ? `<b>${n}</b> required field${n > 1 ? 's' : ''} left` : '<span class="ok">All set.</span> Choose Finish to sign.'; }
  function next() { const f = leftOf()[0], el = f && document.querySelector(`.f[data-f="${f.id}"]`); if (!el) return $('fin').focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1000); (el.querySelector('input') || el).focus({ preventScroll: true }); }

  /* the signature pad */
  function pad() {
    const d = $('sd'), cv = $('pad'), x = cv.getContext('2d'); let mode = 'draw', drawn = false, down = false;
    $('sd-n').value = sig ? sig.name : V.me.name; $('sd-err').textContent = '';
    const size = () => { const r = cv.getBoundingClientRect(); cv.width = r.width * 2; cv.height = r.height * 2; x.scale(2, 2); x.lineWidth = 2.4; x.lineCap = 'round'; x.strokeStyle = '#14263a'; drawn = false; };
    const show = () => { d.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === mode))); if (mode === 'type') { size(); const img = new Image(); img.onload = () => { x.drawImage(img, 0, 0, cv.width / 2, cv.height / 2); }; img.src = typed($('sd-n').value || ' '); $('sd-hint').textContent = 'Your typed name becomes your signature.'; } else { size(); $('sd-hint').textContent = 'Draw with your finger, a pen or the mouse.'; } };
    d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; show(); });
    $('sd-n').oninput = () => { if (mode === 'type') show(); };
    const pt = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    cv.onpointerdown = ev => { if (mode !== 'draw') return; down = true; cv.setPointerCapture(ev.pointerId); const [a, b] = pt(ev); x.beginPath(); x.moveTo(a, b); };
    cv.onpointermove = ev => { if (!down) return; const [a, b] = pt(ev); x.lineTo(a, b); x.stroke(); drawn = true; };
    cv.onpointerup = () => { down = false; };
    $('sd-clr').onclick = () => show(); $('sd-x').onclick = () => d.close();
    $('sd-f').onsubmit = ev => { ev.preventDefault(); const name = $('sd-n').value.trim(); if (name.length < 2) return ($('sd-err').textContent = 'Enter your full name.');
      if (mode === 'draw' && !drawn) return ($('sd-err').textContent = 'Draw your signature in the box, or choose Type.');
      sig = { name, method: mode, img: mode === 'type' ? typed(name) : cv.toDataURL('image/png') }; d.close(); draw(); };
    d.showModal(); show();
  }

  async function finish() {
    if (!sig) return pad();
    const left = leftOf(); if (left.length) return next();
    $('fin').disabled = true; $('left').textContent = 'Signing…';
    try { const r = await API('/sign', { name: sig.name, img: sig.img, method: sig.method, tz, vals }); thanks(r.code, r); }
    catch (e) { $('fin').disabled = false; bar(); alertBox(e.message); }
  }
  const alertBox = msg => { const p = document.createElement('div'); p.className = 'card'; p.setAttribute('role', 'alert'); p.innerHTML = `<p class="err">${esc(msg)}</p>`; m.prepend(p); scrollTo(0, 0); };
  function thanks(code, r) {
    m.innerHTML = `<div class="card"><h1>Thank you${V ? ', ' + esc(V.me.name) : ''}</h1><p>${r ? 'Your signature was recorded on ' + esc(when(r.when)) + '.' : 'You have already signed this document.'}</p>
      ${code ? `<p>Your verification code:</p><p class="code">${esc(code)}</p><p class="mute">Keep this code. Anyone can check it at <a href="/verify/?c=${encodeURIComponent(code)}">the Lynk verify page</a>.</p>` : ''}
      ${r && r.done ? '<p class="ok">Everyone has now signed. You will get an email when it is complete.</p>' : r ? '<p class="mute">The next person has been asked to sign.</p>' : ''}<p class="mute">You can close this page.</p></div>`;
  }
  function decline() {
    const d = $('dd'); $('dd-err').textContent = ''; $('dd-x').onclick = () => d.close();
    $('dd-f').onsubmit = async ev => { ev.preventDefault(); try { await API('/decline', { why: $('dd-w').value }); d.close(); m.innerHTML = '<div class="card"><h1>You declined to sign</h1><p>The sender has been told. You can close this page.</p></div>'; } catch (e) { $('dd-err').textContent = e.message; } };
    d.showModal();
  }
})();
