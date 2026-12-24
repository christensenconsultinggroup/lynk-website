/* Lynk signatures: one signing method for every Lynk app (Supply, Books, Pharmacy, Clinic, Sign).
   A signature records who signed, what they signed (a SHA-256 fingerprint of the record), what it means, the exact time
   with time zone, a drawn or typed signature image, and a unique verification code (LS-XXXX-XXXX-XXXX-XXXX).
   Each signature is linked to the one before it, so changing or deleting one is detected.
   In the browser this is tamper-evident, not tamper-proof: on Lynk Cloud the server also timestamps and seals each one. */
(function () {
  'use strict';
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I: easy to read aloud
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (x) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (x) {} } };
  const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().filter(k => v[k] !== undefined && typeof v[k] !== 'function').map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v == null ? null : v);
  async function sha256(s) {
    const b = typeof s === 'string' ? new TextEncoder().encode(s) : s;
    const h = await crypto.subtle.digest('SHA-256', b);
    return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const codeOf = hex => { let bits = 0, val = 0, out = ''; for (let i = 0; i < 20 && out.length < 16; i += 2) { val = (val << 8) | parseInt(hex.slice(i, i + 2), 16); bits += 8; while (bits >= 5 && out.length < 16) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } return 'LS-' + out.match(/.{4}/g).join('-'); };
  const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^LS/, '');
  const app = () => (window.LYNK_CLOUD && LYNK_CLOUD.app) || (document.title.match(/Supply|Books|Pharmacy|Clinic|Sign/) || ['Lynk'])[0].toLowerCase();
  const tzName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (x) { return ''; } };
  const fmtWhen = t => new Date(t).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });

  /* ---------- storage: the app's own 'signatures' collection when it has one, otherwise this browser ---------- */
  const hasCol = () => { try { return typeof S === 'object' && S && !!S.signatures && typeof save === 'function'; } catch (x) { return false; } };
  function all() {
    if (hasCol()) return Object.values(S.signatures);
    try { return JSON.parse(LS.get('lsig.list') || '[]'); } catch (x) { return []; }
  }
  function put(rec) {
    if (hasCol()) return save('signatures', rec);
    const l = all().filter(x => x.id !== rec.id); l.push(rec); LS.set('lsig.list', JSON.stringify(l.slice(-800))); return rec;
  }
  const last = () => all().sort((a, b) => (a.t - b.t) || String(a.id).localeCompare(b.id)).pop();

  /* ---------- the signing dialog ---------- */
  const CSS = `
#lsig-d{border:0;border-radius:16px;padding:0;width:min(560px,94vw);box-shadow:0 24px 70px rgba(10,30,50,.35);color:#14263a;font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
#lsig-d::backdrop{background:rgba(10,25,40,.45)}
#lsig-d form{margin:0}#lsig-d header{display:flex;align-items:center;gap:10px;padding:16px 20px;border-bottom:1px solid #e3e9ef}
#lsig-d header h2{font-size:18px;margin:0;flex:1}#lsig-d .x{border:0;background:none;font-size:22px;cursor:pointer;color:#5b6b7a;line-height:1}
#lsig-d .b{padding:16px 20px;max-height:70vh;overflow:auto}#lsig-d footer{display:flex;gap:10px;justify-content:flex-end;padding:14px 20px;border-top:1px solid #e3e9ef;background:#f7f9fb;border-radius:0 0 16px 16px}
#lsig-d .what{background:#f2f6f9;border:1px solid #e1e8ee;border-radius:10px;padding:10px 12px;font-size:14px;margin-bottom:12px}
#lsig-d .what b{display:block}#lsig-d .what code{font-size:12px;color:#5b6b7a;word-break:break-all}
#lsig-d label{display:block;font-weight:600;font-size:13.5px;margin:10px 0 4px}#lsig-d input[type=text],#lsig-d textarea,#lsig-d input[type=password]{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #c6d1db;border-radius:8px;font:inherit}
#lsig-d .tabs{display:flex;gap:4px;margin:12px 0 6px}#lsig-d .tabs button{border:1px solid #d3dce5;background:#fff;border-radius:999px;padding:5px 13px;font:inherit;font-size:13.5px;cursor:pointer}
#lsig-d .tabs button[aria-selected=true]{background:#14263a;color:#fff;border-color:#14263a}
#lsig-d .pad{position:relative;border:1.5px dashed #9fb0c0;border-radius:10px;background:#fff;height:150px;touch-action:none}
#lsig-d .pad canvas{width:100%;height:100%;display:block;cursor:crosshair}#lsig-d .pad .line{position:absolute;left:18px;right:18px;bottom:34px;border-top:1px solid #c9d3dc;pointer-events:none}
#lsig-d .pad .hint{position:absolute;left:18px;bottom:12px;font-size:12px;color:#8a99a8;pointer-events:none}#lsig-d .pad .clr{position:absolute;right:8px;top:8px;border:1px solid #d3dce5;background:#fff;border-radius:7px;font-size:12.5px;padding:3px 8px;cursor:pointer}
#lsig-d .typed{font:italic 38px "Segoe Script","Brush Script MT","Lucida Handwriting",cursive;padding:30px 18px 10px;border:1.5px dashed #9fb0c0;border-radius:10px;min-height:100px;box-sizing:border-box;white-space:nowrap;overflow:hidden}
#lsig-d .saved img{max-height:110px;border:1.5px dashed #9fb0c0;border-radius:10px;background:#fff;padding:6px}
#lsig-d .ck{display:flex;gap:8px;align-items:flex-start;font-weight:400;font-size:13.5px}#lsig-d .ck input{margin-top:3px}
#lsig-d .btn{padding:9px 16px;border-radius:9px;border:1px solid #c6d1db;background:#fff;font:inherit;font-weight:600;cursor:pointer}
#lsig-d .btn.p{background:#0d7a73;border-color:#0d7a73;color:#fff}#lsig-d .err{color:#b42318;font-size:13.5px;min-height:18px;margin-top:6px}
#lsig-d .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.lsig-badge{display:inline-flex;gap:10px;align-items:center;border:1px solid #d6e0e8;border-radius:10px;padding:6px 10px;background:#fbfdfe;font-size:13px;line-height:1.3;vertical-align:middle}
.lsig-badge img{height:34px;max-width:120px;object-fit:contain}.lsig-badge code{font-size:12px;color:#0d6b64;font-weight:700}
.lsig-ok{color:#1f7a3a;font-weight:700}.lsig-bad{color:#b42318;font-weight:700}`;
  let dlg;
  function ensure() {
    if (dlg) return dlg;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    dlg = document.createElement('dialog'); dlg.id = 'lsig-d'; dlg.setAttribute('aria-labelledby', 'lsig-h');
    document.body.appendChild(dlg); return dlg;
  }
  function trimCanvas(c) {
    const x = c.getContext('2d'), { width: w, height: h } = c, d = x.getImageData(0, 0, w, h).data; let t = h, l = w, r = 0, b = 0, any = false;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 20) { any = true; if (y < t) t = y; if (y > b) b = y; if (i < l) l = i; if (i > r) r = i; }
    if (!any) return null; const m = 6; l = Math.max(0, l - m); t = Math.max(0, t - m); r = Math.min(w - 1, r + m); b = Math.min(h - 1, b + m);
    const sc = Math.min(1, 360 / (r - l + 1), 120 / (b - t + 1)), o = document.createElement('canvas'); o.width = Math.round((r - l + 1) * sc); o.height = Math.round((b - t + 1) * sc);
    o.getContext('2d').drawImage(c, l, t, r - l + 1, b - t + 1, 0, 0, o.width, o.height); return o.toDataURL('image/png');
  }
  function typedImage(name) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 720; c.height = 160; x.font = 'italic 72px "Segoe Script","Brush Script MT","Lucida Handwriting",cursive'; x.fillStyle = '#16233a'; x.textBaseline = 'middle'; x.fillText(name, 12, 86);
    return trimCanvas(c);
  }

  /* ---------- saved signatures: a library shared by everyone in the company (kept in the app's settings) ---------- */
  const hasCfg = () => typeof S !== 'undefined' && S && S.cfg && typeof saveCfg === 'function';
  function lib() { if (hasCfg()) return Array.isArray(S.cfg.sigLib) ? S.cfg.sigLib : []; try { return JSON.parse(LS.get('lsig.lib') || '[]'); } catch (x) { return []; } }
  function setLib(a) { if (hasCfg()) saveCfg({ sigLib: a }); else LS.set('lsig.lib', JSON.stringify(a)); }
  const libFind = n => { n = String(n || '').trim().toLowerCase(); return n ? lib().find(x => x.name.toLowerCase() === n) : null; };
  const myName = () => LS.get('lsig.name') || (typeof userName === 'function' ? userName() : '') || '';
  /* a photo or scan of a signature on paper: white becomes transparent, then trimmed */
  function fromImage(file) {
    return new Promise((res, rej) => {
      const rd = new FileReader(); rd.onerror = rej;
      rd.onload = () => {
        const im = new Image(); im.onerror = () => rej(new Error('That file is not a picture'));
        im.onload = () => {
          const k = Math.min(1, 1400 / im.width), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
          const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
          for (let i = 0; i < p.length; i += 4) { const lum = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000; if (lum > 215) p[i + 3] = 0; else if (lum > 160) p[i + 3] = Math.round(p[i + 3] * (215 - lum) / 55); }
          x.putImageData(d, 0, 0); res(trimCanvas(c));
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
  }
  const ratio = img => new Promise(res => { const im = new Image(); im.onload = () => res(im.width / Math.max(1, im.height)); im.onerror = () => res(2); im.src = img; });
  /* print a saved signature on invoices, purchase orders and other documents (same setting as Document formats) */
  async function useOnDocs(x) {
    if (!hasCfg()) return;
    if (!x) return saveCfg({ signImg: '', signR: 0, sigLibDoc: '' });
    saveCfg({ signImg: x.img, signR: await ratio(x.img), signName: x.name + (x.role ? ', ' + x.role : ''), sigLibDoc: x.id });
  }
  /* newSig(): add a signature to the library by drawing, typing or uploading it */
  function newSig(pre = {}) {
    return new Promise(resolve => {
      const d = ensure(); let mode = 'draw', drawn = false, up = null, done = false;
      d.innerHTML = `<form method="dialog" novalidate><header><h2 id="lsig-h">New signature</h2><button type="button" class="x" data-x aria-label="Cancel">×</button></header>
        <div class="b"><p style="margin:0 0 10px;color:#5b6b7a;font-size:14px">A saved signature can be used when its owner signs off, and can print on your documents. Each person should add their own.</p>
          <div class="row2"><div><label for="lsig-n">Full name</label><input type="text" id="lsig-n" value="${e(pre.name || '')}" autocomplete="name" required></div>
          <div><label for="lsig-r">Role or title</label><input type="text" id="lsig-r" value="${e(pre.role || '')}" placeholder="e.g. Owner, Pharmacist, Controller"></div></div>
          <div class="tabs" role="tablist"><button type="button" data-m="draw">Draw</button><button type="button" data-m="type">Type</button><button type="button" data-m="upload">Upload a picture</button></div>
          <div data-p="draw" class="pad"><canvas width="1040" height="300" aria-label="Draw the signature here with a mouse, finger or stylus"></canvas><div class="line"></div><span class="hint">Sign above the line</span><button type="button" class="clr">Clear</button></div>
          <div data-p="type"><div class="typed" id="lsig-ty"></div></div>
          <div data-p="upload"><label for="lsig-up">A photo or scan of the signature on white paper (PNG or JPG)</label><input type="file" id="lsig-up" accept="image/png,image/jpeg"><div class="saved" id="lsig-upv" style="margin-top:8px"></div></div>
          <label class="ck"><input type="checkbox" id="lsig-mine" checked> Use this as my signature on this device</label>
          ${hasCfg() ? '<label class="ck"><input type="checkbox" id="lsig-docs"> Print this signature on invoices, purchase orders and other documents</label>' : ''}
          <label class="ck"><input type="checkbox" id="lsig-ok"> This is my own signature, or I am authorized to add it for this person.</label>
          <div class="err" id="lsig-err" role="alert"></div></div>
        <footer><button type="button" class="btn" data-x>Cancel</button><button type="submit" class="btn p">Save signature</button></footer></form>`;
      const q = sel => d.querySelector(sel), cv = q('canvas'), cx = cv.getContext('2d'); cx.lineWidth = 4.2; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.strokeStyle = '#16233a'; let pen = null;
      const pt = ev => { const rc = cv.getBoundingClientRect(); return [(ev.clientX - rc.left) * cv.width / rc.width, (ev.clientY - rc.top) * cv.height / rc.height]; };
      cv.addEventListener('pointerdown', ev => { cv.setPointerCapture(ev.pointerId); pen = pt(ev); cx.beginPath(); cx.moveTo(...pen); cx.lineTo(pen[0] + .1, pen[1] + .1); cx.stroke(); drawn = true; });
      cv.addEventListener('pointermove', ev => { if (!pen) return; const p2 = pt(ev); cx.beginPath(); cx.moveTo(...pen); cx.lineTo(...p2); cx.stroke(); pen = p2; });
      cv.addEventListener('pointerup', () => { pen = null; }); cv.addEventListener('pointercancel', () => { pen = null; });
      q('.clr').onclick = () => { cx.clearRect(0, 0, cv.width, cv.height); drawn = false; };
      const show = m => { mode = m; d.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.m === m))); d.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== m); q('#lsig-ty').textContent = q('#lsig-n').value; };
      d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => show(b.dataset.m)); show(mode);
      q('#lsig-n').addEventListener('input', () => { q('#lsig-ty').textContent = q('#lsig-n').value; if (pre.role && q('#lsig-r').value === pre.role && q('#lsig-n').value.trim().toLowerCase() !== String(pre.name || '').toLowerCase()) q('#lsig-r').value = ''; });
      q('#lsig-up').onchange = async ev => { const f = ev.target.files[0]; if (!f) return; try { up = await fromImage(f); q('#lsig-upv').innerHTML = up ? `<img src="${up}" alt="Uploaded signature">` : 'Nothing was found in that picture'; } catch (x) { q('#lsig-err').textContent = x.message || String(x); } };
      const finish = v => { if (done) return; done = true; if (d.open) d.close(); resolve(v); };
      d.querySelectorAll('[data-x]').forEach(b => b.onclick = () => finish(null)); d.onclose = () => finish(null);
      q('form').onsubmit = async ev => {
        ev.preventDefault(); const err = m => { q('#lsig-err').textContent = m; };
        const name = q('#lsig-n').value.trim(), role = q('#lsig-r').value.trim(); if (name.length < 2) return err('Enter the full name.');
        const img = mode === 'draw' ? (drawn ? trimCanvas(cv) : null) : mode === 'type' ? typedImage(name) : up;
        if (!img) return err(mode === 'upload' ? 'Choose a picture of the signature.' : 'Draw the signature in the box.');
        if (!q('#lsig-ok').checked) return err('Tick the box to confirm you may add this signature.');
        const x = { id: 'sl' + Date.now().toString(36), name, role, img, method: mode, t: Date.now(), by: myName() };
        setLib([...lib().filter(y => y.name.toLowerCase() !== name.toLowerCase()), x]);
        if (q('#lsig-mine').checked) { LS.set('lsig.name', name); if (role) LS.set('lsig.role', role); LS.set('lsig.img:' + name.toLowerCase(), img); }
        if (q('#lsig-docs') && q('#lsig-docs').checked) await useOnDocs(x);
        if (typeof window.audit === 'function') { try { audit('Signature added', name + (role ? ' · ' + role : '') + ' (' + mode + ')'); } catch (z) {} }
        finish(x);
      };
      d.showModal(); setTimeout(() => q('#lsig-n').focus(), 30);
    });
  }
  function libPanel(el, again) {
    const L = lib().slice().sort((a, b) => a.name.localeCompare(b.name)), docId = hasCfg() ? S.cfg.sigLibDoc : '';
    const box = document.createElement('div'); box.className = 'card'; box.style.marginBottom = '14px';
    box.innerHTML = `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">Saved signatures</h3><span style="flex:1"></span><button type="button" class="btn p" data-sl="new">+ New signature</button></div>
      <p class="note" style="margin:6px 0 10px">Add a signature for each person who signs: draw it, type it, or upload a photo of it on paper. When that person signs off, it is offered as "My saved signature", and you can choose one to print on your documents.</p>
      ${L.length ? `<div class="tw"><table class="stack"><thead><tr><th>Signature</th><th>Name</th><th>Added</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td><img src="${x.img}" alt="Signature of ${e(x.name)}" style="height:38px;max-width:150px;object-fit:contain"></td><td><b>${e(x.name)}</b>${x.role ? `<br><span class="mute">${e(x.role)}</span>` : ''}${x.id === docId ? '<br><span class="lsig-ok">Prints on documents</span>' : ''}</td><td>${e(fmtWhen(x.t))}${x.by ? `<br><span class="mute">by ${e(x.by)}</span>` : ''}</td>
        <td style="white-space:nowrap"><button type="button" class="btn sm" data-sl="me" data-id="${x.id}">Use on this device</button> ${hasCfg() ? (x.id === docId ? '<button type="button" class="btn sm" data-sl="nodoc">Stop printing</button>' : `<button type="button" class="btn sm" data-sl="doc" data-id="${x.id}">Print on documents</button>`) : ''} <button type="button" class="btn sm" data-sl="rm" data-id="${x.id}">Remove</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="mute" style="margin:0">No saved signatures yet.</p>'}`;
    el.prepend(box);
    box.onclick = async ev => {
      const b = ev.target.closest('[data-sl]'); if (!b) return; const x = lib().find(y => y.id === b.dataset.id), say = m => typeof toast === 'function' && toast(m);
      if (b.dataset.sl === 'new') { const n = await newSig({ name: myName(), role: LS.get('lsig.role') || '' }); if (n) say('Signature saved for ' + n.name); }
      if (b.dataset.sl === 'me' && x) { LS.set('lsig.name', x.name); if (x.role) LS.set('lsig.role', x.role); LS.set('lsig.img:' + x.name.toLowerCase(), x.img); say('This device now signs as ' + x.name); }
      if (b.dataset.sl === 'doc' && x) { await useOnDocs(x); say(x.name + "'s signature now prints on documents"); }
      if (b.dataset.sl === 'nodoc') { await useOnDocs(null); say('No signature picture prints on documents now'); }
      if (b.dataset.sl === 'rm' && x) { if (!confirm(`Remove ${x.name}'s saved signature? Past sign-offs keep their signature.`)) return; setLib(lib().filter(y => y.id !== x.id)); if (hasCfg() && S.cfg.sigLibDoc === x.id) await useOnDocs(null); say('Signature removed'); }
      setTimeout(() => again(), 60);
    };
  }

  /* capture(o): o = {title, meaning, ref, doc, name, role, quick, reason, store:false, extra}
     returns the signature record, or null if the person cancelled */
  function capture(o = {}) {
    return new Promise(async resolve => {
      const d = ensure();
      const docHash = await sha256(canon(o.doc == null ? { title: o.title, ref: o.ref } : o.doc));
      const who = o.name || LS.get('lsig.name') || (window.userName && typeof userName === 'function' ? userName() : '') || '';
      const savedImg = LS.get('lsig.img:' + who.toLowerCase()) || (libFind(who) || {}).img || null;
      const consentOk = LS.get('lsig.consent:' + who.toLowerCase()) === '1';
      let mode = savedImg && o.quick !== false ? 'saved' : 'draw', drawn = false, done = false;
      d.innerHTML = `<form method="dialog" novalidate><header><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0d7a73" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 17c3-3 5-9 8-9s-1 10 2 10 3-5 5-5 2 3 3 3"/><path d="M3 21h18"/></svg><h2 id="lsig-h">${e(o.heading || 'Sign')}</h2><button type="button" class="x" data-x aria-label="Cancel">×</button></header>
        <div class="b">
          <div class="what"><b>${e(o.title || 'Record')}</b>${o.meaning ? `Meaning of this signature: <b style="display:inline">${e(o.meaning)}</b><br>` : ''}${o.ref ? e(o.ref) + '<br>' : ''}<code>Record fingerprint (SHA-256): ${docHash.slice(0, 32)}…</code></div>
          <div class="row2"><div><label for="lsig-n">Full name</label><input type="text" id="lsig-n" value="${e(who)}" autocomplete="name" required></div>
          <div><label for="lsig-r">Role or title</label><input type="text" id="lsig-r" value="${e(o.role || LS.get('lsig.role') || '')}" placeholder="e.g. Pharmacist, QA Manager, CPA"></div></div>
          <div class="tabs" role="tablist">${savedImg ? '<button type="button" data-m="saved">My saved signature</button>' : ''}<button type="button" data-m="draw">Draw</button><button type="button" data-m="type">Type</button></div>
          <div data-p="saved" class="saved">${savedImg ? `<img src="${savedImg}" alt="Your saved signature">` : ''}</div>
          <div data-p="draw" class="pad"><canvas width="1040" height="300" aria-label="Draw your signature here with a mouse, finger or stylus"></canvas><div class="line"></div><span class="hint">Sign above the line</span><button type="button" class="clr">Clear</button></div>
          <div data-p="type"><div class="typed" id="lsig-ty"></div></div>
          ${o.reason === false ? '' : `<label for="lsig-why">Comment <span style="font-weight:400;color:#6b7b8a">(optional)</span></label><textarea id="lsig-why" rows="2">${e(o.why || '')}</textarea>`}
          <label class="ck"><input type="checkbox" id="lsig-keep" ${savedImg ? '' : 'checked'}> Save this signature on this device for my next sign-off</label>
          <label class="ck"><input type="checkbox" id="lsig-ok" ${consentOk ? 'checked' : ''}> I agree that my electronic signature is the legal equivalent of my handwritten signature, and that I have reviewed what I am signing.</label>
          <div class="err" id="lsig-err" role="alert"></div>
        </div>
        <footer><button type="button" class="btn" data-x>Cancel</button><button type="submit" class="btn p">${e(o.button || 'Sign')}</button></footer></form>`;
      const q = s => d.querySelector(s), cv = q('canvas'), cx = cv.getContext('2d');
      cx.lineWidth = 4.2; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.strokeStyle = '#16233a';
      let pen = null;
      const pt = ev => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) * cv.width / r.width, (ev.clientY - r.top) * cv.height / r.height]; };
      cv.addEventListener('pointerdown', ev => { cv.setPointerCapture(ev.pointerId); pen = pt(ev); cx.beginPath(); cx.moveTo(...pen); cx.lineTo(pen[0] + .1, pen[1] + .1); cx.stroke(); drawn = true; });
      cv.addEventListener('pointermove', ev => { if (!pen) return; const p = pt(ev); cx.beginPath(); cx.moveTo(...pen); cx.lineTo(...p); cx.stroke(); pen = p; });
      const up = () => { pen = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      q('.clr').onclick = () => { cx.clearRect(0, 0, cv.width, cv.height); drawn = false; };
      const showMode = m => { mode = m; d.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.m === m))); d.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== m); q('#lsig-ty').textContent = q('#lsig-n').value; };
      d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => showMode(b.dataset.m));
      q('#lsig-n').addEventListener('input', () => { q('#lsig-ty').textContent = q('#lsig-n').value; });
      showMode(mode);
      const finish = v => { if (done) return; done = true; if (d.open) d.close(); resolve(v); };
      d.querySelectorAll('[data-x]').forEach(b => b.onclick = () => finish(null));
      d.onclose = () => finish(null);
      d.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); finish(null); } };
      q('form').onsubmit = async ev => {
        ev.preventDefault();
        const err = m => { q('#lsig-err').textContent = m; };
        const name = q('#lsig-n').value.trim(), role = q('#lsig-r').value.trim();
        if (name.length < 2) return err('Enter your full name.');
        let img = null;
        if (mode === 'saved') img = LS.get('lsig.img:' + name.toLowerCase()) || (libFind(name) || {}).img || (name.toLowerCase() === who.toLowerCase() ? savedImg : null);
        else if (mode === 'draw') img = drawn ? trimCanvas(cv) : null;
        else img = typedImage(name);
        if (!img) return err(mode === 'saved' ? 'This saved signature belongs to someone else: draw or type yours.' : 'Draw your signature in the box.');
        if (!q('#lsig-ok').checked) return err('Tick the box to agree to sign electronically.');
        LS.set('lsig.name', name); if (role) LS.set('lsig.role', role); LS.set('lsig.consent:' + name.toLowerCase(), '1');
        if (q('#lsig-keep').checked) LS.set('lsig.img:' + name.toLowerCase(), img);
        const rec = await make({ name, role, img, method: mode, docHash, o, why: q('#lsig-why') ? q('#lsig-why').value.trim() : '' });
        finish(rec);
      };
      d.showModal();
      setTimeout(() => { const n = q('#lsig-n'); (n.value ? (mode === 'type' ? n : q('[type=submit]')) : n).focus(); }, 30);
    });
  }

  async function make({ name, role, img, method, docHash, o, why }) {
    const t = Date.now(), iso = new Date(t).toISOString(), prev = last();
    const nonce = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('');
    const imgHash = await sha256(img || '');
    const rec = { id: 'sg' + t.toString(36) + nonce.slice(0, 4), by: name, role, meaning: o.meaning || 'Signed', title: o.title || '', ref: o.ref || '', reason: why || '', kind: o.kind || '', link: o.link || '',
      t, iso, tz: tzName(), local: fmtWhen(t), docHash, imgHash, img, method, nonce, prev: prev ? prev.hash : '', app: o.app || app(), ua: navigator.userAgent.slice(0, 160), status: 'valid', ...(o.extra || {}) };
    rec.hash = await sha256(sealText(rec));
    rec.code = codeOf(rec.hash);
    // On Lynk Cloud the server adds its own clock time and seal, so the time cannot be set by the signer's computer.
    if (window.LYNK_CLOUD && LYNK_CLOUD.api) {
      try { const r = await LYNK_CLOUD.api('/api/signatures', { json: { rec: { ...rec, img: undefined } } }); if (r && r.serverT) { rec.serverT = r.serverT; rec.seal = r.seal; } } catch (x) { rec.serverErr = String(x.message || x); }
    }
    if (o.store !== false) put(rec);
    if (typeof window.audit === 'function') { try { audit('E-signature: ' + rec.meaning, (rec.title || '') + ' · ' + rec.code); } catch (x) {} }
    return rec;
  }
  const sealText = r => [r.docHash, r.by, r.role || '', r.meaning, r.title || '', r.ref || '', r.reason || '', r.iso, r.tz || '', r.imgHash, r.method, r.nonce, r.prev || '', r.app || ''].join('|');

  /* verify(codeOrRecord, doc?) → {ok, rec, why} */
  async function verify(x, doc) {
    const rec = typeof x === 'object' && x ? x : all().find(r => normCode(r.code) === normCode(x));
    if (!rec) return { ok: false, why: 'No signature with that code was found in these records.' };
    if (rec.status === 'void') return { ok: false, rec, why: 'This signature was voided' + (rec.voidWhy ? ': ' + rec.voidWhy : '.') };
    const h = await sha256(sealText(rec));
    if (h !== rec.hash || codeOf(h) !== rec.code) return { ok: false, rec, why: 'The signature record has been changed since it was signed.' };
    if (rec.img && (await sha256(rec.img)) !== rec.imgHash) return { ok: false, rec, why: 'The signature image has been changed.' };
    if (doc !== undefined && (await sha256(canon(doc))) !== rec.docHash) return { ok: false, rec, why: 'The signature is genuine, but the record it was placed on has changed since it was signed.' };
    return { ok: true, rec, why: 'Valid: signed by ' + rec.by + ' on ' + rec.local + '.' };
  }
  async function chainCheck() {
    const l = all().sort((a, b) => (a.t - b.t) || String(a.id).localeCompare(b.id)); let bad = 0, prev = '';
    for (const r of l) { const h = await sha256(sealText(r)); if (h !== r.hash || (r.prev || '') !== prev) bad++; prev = r.hash; }
    return { n: l.length, bad };
  }
  function voidSig(rec, why) { if (!rec) return; put({ ...rec, status: 'void', voidWhy: why || '', voidAt: Date.now() }); }

  const badge = (r, o = {}) => r ? `<span class="lsig-badge" title="Signature ${e(r.code)}">${r.img && !o.noImg ? `<img src="${r.img}" alt="Signature of ${e(r.by)}">` : ''}<span><b>${e(r.by)}</b>${r.role ? ' · ' + e(r.role) : ''}<br>${e(r.local || new Date(r.t).toLocaleString())}<br><code>${e(r.code)}</code>${r.status === 'void' ? ' <span class="lsig-bad">VOID</span>' : ''}</span></span>` : '';

  /* draw a signature block in a jsPDF document; returns the new y (inches) */
  function pdf(doc, y, r, o = {}) {
    if (!r) return y; const x = o.x || 0.6, H = doc.internal.pageSize.getHeight();
    if (y > H - 1.4) { doc.addPage(); y = 0.8; }
    if (r.img) { try { const p = doc.getImageProperties(r.img), w = Math.min(2.2, 0.62 * p.width / p.height); doc.addImage(r.img, 'PNG', x, y, w, w * p.height / p.width); } catch (z) {} }
    y += 0.68; doc.setDrawColor(120); doc.line(x, y, x + 3, y); y += 0.17;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.text(`${r.by}${r.role ? ', ' + r.role : ''}`, x, y); y += 0.16;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2);
    doc.text(`${r.meaning} · ${r.local}`, x, y); y += 0.14;
    doc.text(`Verification code ${r.code}${r.serverT ? ' · sealed by Lynk Cloud' : ''} · fingerprint ${r.docHash.slice(0, 16)}…`, x, y); return y + 0.22;
  }

  /* the signature register: every signature in this app, with a verify box */
  async function register(el) {
    const st = window.SEG || {}; const f = st.lsigf || '';
    const rows = all().filter(r => !f || (r.by + ' ' + r.title + ' ' + r.code + ' ' + r.meaning + ' ' + r.ref).toLowerCase().includes(f.toLowerCase())).sort((a, b) => b.t - a.t);
    const ch = await chainCheck();
    el.innerHTML = `<div class="card" style="margin-bottom:14px"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end">
        <div style="flex:1;min-width:240px"><label for="lsig-v">Check a signature</label><input id="lsig-v" placeholder="Verification code, e.g. LS-7KQ2-M9XD-4TPA-W3HN" style="width:100%"></div>
        <button class="btn p" type="button" id="lsig-vb">Verify</button></div><p id="lsig-vr" style="margin:10px 0 0" role="status"></p></div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><input id="lsig-f" placeholder="Search name, record or code" value="${e(f)}" style="max-width:320px">
        <span class="${ch.bad ? 'lsig-bad' : 'lsig-ok'}">${ch.bad ? `Signature chain broken at ${ch.bad} place${ch.bad > 1 ? 's' : ''}` : `Signature chain intact · ${ch.n} signature${ch.n === 1 ? '' : 's'}`}</span><span style="flex:1"></span>
        <button class="btn" type="button" id="lsig-csv">Export CSV</button></div>
      <div class="tw scroll"><table class="stack"><thead><tr><th>Signature</th><th>Signed by</th><th>Record</th><th>Meaning</th><th>When</th><th>Code</th></tr></thead><tbody>
      ${rows.length ? rows.slice(0, 400).map(r => `<tr><td>${r.img ? `<img src="${r.img}" alt="" style="height:30px;max-width:110px;object-fit:contain">` : ''}</td><td><b>${e(r.by)}</b><br><span class="mute">${e(r.role || '')}</span></td><td>${e(r.title)}${r.ref ? `<br><span class="mute">${e(r.ref)}</span>` : ''}</td><td>${e(r.meaning)}${r.reason ? `<br><span class="mute">${e(r.reason)}</span>` : ''}</td><td>${e(r.local)}<br><span class="mute">${e(r.iso)}</span></td><td><code>${e(r.code)}</code>${r.status === 'void' ? ' <span class="lsig-bad">VOID</span>' : ''}${r.serverT ? '<br><span class="mute">Server-sealed</span>' : ''}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">No signatures yet. Sign-offs made anywhere in this app appear here.</td></tr>'}
      </tbody></table></div><p class="note">Each signature stores the signer's name, role, the meaning, the date and time with time zone, a fingerprint of the record signed and a unique code. Each one is linked to the one before, so a changed or deleted signature shows up above.</p>`;
    libPanel(el, () => register(el));
    const go = async () => { const v = el.querySelector('#lsig-v').value.trim(); if (!v) return; const r = await verify(v); el.querySelector('#lsig-vr').innerHTML = (r.ok ? '<span class="lsig-ok">✓ ' : '<span class="lsig-bad">✗ ') + e(r.why) + '</span>' + (r.rec ? '<br>' + badge(r.rec) + ` <span class="mute">${e(r.rec.title)} · ${e(r.rec.meaning)}</span>` : ''); };
    el.querySelector('#lsig-vb').onclick = go; el.querySelector('#lsig-v').onkeydown = ev => { if (ev.key === 'Enter') go(); };
    el.querySelector('#lsig-f').oninput = ev => { st.lsigf = ev.target.value; clearTimeout(register.t); register.t = setTimeout(() => register(el).then(() => { const i = el.querySelector('#lsig-f'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }), 300); };
    el.querySelector('#lsig-csv').onclick = () => {
      const csv = [['Code', 'Signed by', 'Role', 'Record', 'Reference', 'Meaning', 'Comment', 'Local time', 'UTC', 'Time zone', 'Record fingerprint', 'Signature hash', 'Status', 'App']].concat(rows.map(r => [r.code, r.by, r.role, r.title, r.ref, r.meaning, r.reason, r.local, r.iso, r.tz, r.docHash, r.hash, r.status, r.app]))
        .map(r => r.map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(',')).join('\n');
      if (typeof saveFile === 'function') saveFile('signatures.csv', new Blob([csv], { type: 'text/csv' }), 'Signature register saved');
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'signatures.csv'; a.click(); }
    };
  }

  /* add a "Signatures" screen to an app that uses VIEWS + <section id="v-x"> + a side menu */
  function mount(o = {}) {
    if (typeof VIEWS !== 'object' || document.getElementById('v-signatures')) return;
    const sec = document.createElement('section'); sec.id = 'v-signatures'; sec.hidden = true;
    sec.innerHTML = `<div class="head"><div><h1>Signatures</h1><p>Every sign-off in ${e(o.appName || 'this app')}, with its verification code</p></div><span class="sp"></span></div><div id="signatures-body"></div>`;
    const ref = document.querySelector('section[id^="v-"]'); ref.parentNode.appendChild(sec);
    VIEWS.signatures = () => register(document.getElementById('signatures-body'));
    const after = document.querySelector(`#nav a[href="${o.after || '#reports'}"]`);
    if (after) {
      const a = after.cloneNode(false); a.href = '#signatures'; a.removeAttribute('aria-current'); a.classList.remove('on', 'active');
      a.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17c3-3 5-9 8-9s-1 10 2 10 3-5 5-5 2 3 3 3"/><path d="M3 21h18"/></svg>' + (after.querySelector('span') ? '<span>Signatures</span>' : ' Signatures');
      after.parentNode.insertBefore(a, after.nextSibling);
    }
  }

  /* record(o): a signature made by code (sample data, or a signing page that collected the signature itself) */
  async function record(o) { const docHash = await sha256(canon(o.doc == null ? { title: o.title, ref: o.ref } : o.doc)); return make({ name: o.name, role: o.role || '', img: o.img || typedImage(o.name), method: o.method || 'type', docHash, o, why: o.why || '' }); }
  /* jsPDF's default line is 0.2 of a unit, which is 0.2 inch in documents measured in inches: make it a hairline */
  if (window.jspdf && jspdf.jsPDF && !jspdf.__lynkLW) { const J = jspdf.jsPDF; const W = function (...a) { const d = new J(...a); const o = a[0] || {}; if (o.unit === 'in' || a[1] === 'in') d.setLineWidth(0.01); return d; }; W.prototype = J.prototype; Object.assign(W, J); jspdf.jsPDF = W; jspdf.__lynkLW = 1; }
  window.LSIG = { newSig, library: lib, useOnDocs, record, typed: typedImage, fmtWhen, capture, verify, chainCheck, void: voidSig, badge, pdf, register, mount, all, sha256, canon, codeOf, normCode };
})();
