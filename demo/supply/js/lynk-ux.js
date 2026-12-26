/* Lynk shared workstation tools, the same in Supply, Books, Clinic EMR and Sign:
   barcode scanner (USB / Bluetooth scanner, camera or photo), colours and dark mode, text size and layout,
   notifications with pop-up alerts and sound, a shared to-do list with reminders, quick find, and keyboard shortcuts.
   Lynk Pharmacy has its own versions of these tools (ux.js, todo.js) and does not load this file. */
(() => {
  const T = document.title || '';
  const APP = /Books/.test(T) ? 'books' : /Clinic|EMR/.test(T) ? 'clinic' : /Sign/.test(T) ? 'sign' : 'supply';
  const NAME = { supply: 'Lynk Supply', books: 'Lynk Books', clinic: 'Lynk Clinic', sign: 'Lynk Sign' }[APP];
  const $i = id => document.getElementById(id);
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = m => { if (typeof toast === 'function') toast(m); };
  const act = n => (typeof ACT === 'object' && typeof ACT[n] === 'function') ? ACT[n] : null;
  const KEY = 'lynk.ux.' + APP;
  const DEF = { mode: 'auto', accent: '', text: '100', density: 'comfy', sound: 'on', popups: 'off', wedge: 'on', every: '5' };
  let P = { ...DEF }; try { P = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) {}
  const setP = o => { P = { ...P, ...o }; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} apply(); };
  const cfgOf = () => (typeof S === 'object' && S.cfg) || {};

  /* ---------- colours, dark mode, text size, layout ---------- */
  const COLOURS = [['Teal', '#0d6b74'], ['Blue', '#0b4f8a'], ['Navy', '#1d3a6e'], ['Green', '#13703f'], ['Purple', '#5b3fa0'], ['Rose', '#9d1f5c'], ['Red', '#b0182a'], ['Orange', '#a4500b'], ['Brown', '#6b4a2b'], ['Slate', '#34465c']];
  const mix = (hex, to, t) => { const n = parseInt(hex.slice(1), 16), m = parseInt(to.slice(1), 16); return '#' + [16, 8, 0].map(s => Math.round(((n >> s) & 255) * (1 - t) + ((m >> s) & 255) * t).toString(16).padStart(2, '0')).join(''); };
  const lum = hex => { const n = parseInt(hex.slice(1), 16), f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255); };
  const safe = hex => { let c = hex, i = 0; while (lum(c) > 0.16 && i++ < 12) c = mix(c, '#000000', 0.12); return c; }; /* keeps white header text readable */
  const okHex = v => /^#[0-9a-f]{6}$/i.test(v || '');
  const accent = () => okHex(P.accent) ? P.accent : okHex(cfgOf().uxAccent) ? cfgOf().uxAccent : '';
  function apply() {
    const root = document.documentElement, a = accent();
    let st = $i('lux-theme'); if (!st) { st = document.createElement('style'); st.id = 'lux-theme'; document.head.appendChild(st); }
    if (a) { const c = safe(a); st.textContent = `:root{--pr:light-dark(${c},${mix(c, '#ffffff', 0.55)});--prbg:light-dark(${c},${mix(c, '#000000', 0.55)});--prsoft:light-dark(${mix(c, '#ffffff', 0.9)},${mix(c, '#0f1217', 0.78)})}`; } else st.textContent = '';
    if (P.mode === 'auto') delete root.dataset.theme; else root.dataset.theme = P.mode;
    if (document.body) { document.body.style.zoom = P.text === '100' ? '' : String(+P.text / 100); document.body.classList.toggle('compact', P.density === 'compact'); }
  }
  apply();

  /* ---------- small UI helpers ---------- */
  const css = `.lux-dlg{border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--ink);padding:0;width:min(560px,94vw);max-height:88vh;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.lux-dlg::backdrop{background:rgba(10,14,20,.45)}.lux-dlg.side{margin:0 0 0 auto;height:100vh;max-height:100vh;border-radius:0;width:min(440px,96vw)}
.lux-hd{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--panel);z-index:1}.lux-hd h2{font-size:18px;flex:1;margin:0}
.lux-bd{padding:14px 18px 18px;overflow:auto}.lux-bd h3{font-size:15px;margin:16px 0 8px}.lux-bd h3:first-child{margin-top:0}
.lux-x{border:0;background:none;font-size:22px;line-height:1;padding:4px 8px;border-radius:8px;color:inherit}.lux-x:hover{background:var(--prsoft)}
.lux-g{display:grid;grid-template-columns:1fr 1fr;gap:10px}.lux-g label,.lux-f{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--mute)}
.lux-g select,.lux-g input,.lux-f input,.lux-f select{padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink)}
.lux-sw{display:flex;flex-wrap:wrap;gap:8px}.lux-sw label{display:flex;align-items:center;gap:6px;padding:6px 10px 6px 6px;border:1px solid var(--line);border-radius:99px;font-size:13px;cursor:pointer}
.lux-sw label:has(input:checked){outline:2px solid var(--pr);outline-offset:1px}.lux-sw input{position:absolute;opacity:0;pointer-events:none}.lux-sw i{width:20px;height:20px;border-radius:50%;display:inline-block}
.lux-sw input[type=color]{position:static;opacity:1;pointer-events:auto;width:26px;height:22px;border:0;padding:0;background:none}
.lux-list{list-style:none;margin:0;padding:0}.lux-list li{display:flex;gap:10px;align-items:center;padding:9px 4px;border-bottom:1px solid var(--line)}.lux-list li:last-child{border-bottom:0}
.lux-list .sp{flex:1}.lux-list small{color:var(--mute)}.lux-list button.lnk{border:0;background:none;color:var(--pr);text-align:left;padding:0;font-weight:600}
.lux-n{display:inline-block;min-width:22px;text-align:center;border-radius:99px;padding:1px 7px;font-size:12px;font-weight:700;background:var(--prsoft);color:var(--pr)}.lux-n.hot{background:var(--ac);color:#fff}
.lux-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.lux-btn{border:1px solid var(--line);background:var(--panel);border-radius:8px;padding:8px 14px;font-weight:600}.lux-btn.pr{background:var(--pr);border-color:var(--pr);color:#fff}
.lux-note{font-size:13px;color:var(--mute);margin:6px 0 0}.lux-hit{cursor:pointer}.lux-hit.on{background:var(--prsoft)}
.lux-cam{width:100%;border-radius:10px;background:#000;max-height:260px;margin-top:10px}.lux-big{font-size:18px;padding:12px!important;width:100%}
.hb .lux-cnt{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;border-radius:9px;background:#c1121f;color:#fff;font-size:11px;font-weight:700;line-height:18px;text-align:center;padding:0 4px}.hb{position:relative}
.lux-kbd{display:inline-block;border:1px solid var(--line);border-bottom-width:2px;border-radius:6px;padding:0 6px;font:12px/20px ui-monospace,monospace;background:var(--bg)}
.lux-done{text-decoration:line-through;color:var(--mute)}.lux-due{color:var(--ac);font-weight:600}
@media (max-width:560px){.lux-g{grid-template-columns:1fr}}`;
  const sty = document.createElement('style'); sty.textContent = css; document.head.appendChild(sty);
  function dlg(id, title, body, side) {
    let d = $i(id); if (d) d.remove();
    d = document.createElement('dialog'); d.id = id; d.className = 'lux-dlg' + (side ? ' side' : ''); d.setAttribute('aria-labelledby', id + '-h');
    d.innerHTML = `<div class="lux-hd"><h2 id="${id}-h">${h(title)}</h2><button type="button" class="lux-x" aria-label="Close" data-x>×</button></div><div class="lux-bd">${body}</div>`;
    document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); });
    d.addEventListener('close', () => { d.dispatchEvent(new Event('lux-close')); setTimeout(() => d.remove(), 0); });
    d.showModal(); return d;
  }
  let actx = null;
  function beep(ok) {
    if (P.sound !== 'on') return;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = ok ? 880 : 220; o.type = ok ? 'sine' : 'square'; g.gain.value = 0.06; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + (ok ? 0.09 : 0.25)); } catch (e) {}
  }

  /* ---------- finding records (used by the scanner and by quick find) ---------- */
  const OPEN = {
    supply: [['items', 'itemview', 'Item'], ['lots', 'lotview', 'Lot'], ['serials', 'serview', 'Serial'], ['invoices', 'invopen', 'Invoice'], ['pos', 'poopen', 'Purchase order'], ['quotes', 'sqopen', 'Quote'], ['ships', 'shipview', 'Shipment'], ['rcpts', 'rcptview', 'Receipt'], ['customers', 'cusview', 'Customer'], ['suppliers', 'supview', 'Supplier'], ['bills', 'billopen', 'Bill'], ['recalls', 'recallopen', 'Recall'], ['qe', 'qeopen', 'Quality record']],
    books: [['invoices', 'invopen', 'Invoice'], ['bills', 'billopen', 'Bill'], ['customers', 'cusview', 'Customer'], ['suppliers', 'supview', 'Vendor'], ['items', 'itemview', 'Product'], ['quotes', 'sqopen', 'Estimate'], ['sos', 'soopen', 'Order'], ['pos', 'poopen', 'Purchase order'], ['rcpts', 'rcptview', 'Receipt'], ['forms', 'formopen', 'Tax form']],
    clinic: [['patients', 'chart', 'Patient'], ['labs', 'labopen', 'Lab result'], ['inbox', 'inboxopen', 'Inbox item']],
    sign: [['envelopes', 'opendoc', 'Document'], ['templates', '#templates', 'Template'], ['contacts', '#contacts', 'Contact']]
  }[APP];
  const CODEF = ['sku', 'gtin', 'upc', 'din', 'ndc', 'npn', 'barcode', 'code', 'no', 'lot', 'serial', 'sscc', 'hin', 'chart', 'mrn', 'ref', 'tracking', 'po'];
  const TEXTF = ['name', 'title', 'first', 'last', 'email', 'phone', 'company', 'subject', 'memo', 'city'];
  const digits = v => String(v || '').replace(/\D/g, '');
  const gtinEq = (a, b) => { const x = digits(a).replace(/^0+/, ''), y = digits(b).replace(/^0+/, ''); return x.length >= 8 && x === y; };
  function label(col, r) {
    if (col === 'patients') return `${r.first || ''} ${r.last || ''}`.trim() + (r.dob ? ' · born ' + r.dob : '');
    if (col === 'items' && typeof iname === 'function') return iname(r) + (r.sku ? ' · ' + r.sku : '');
    if (col === 'lots') { const it = typeof IT === 'function' ? IT(r.itemId) : null; return `Lot ${r.no || ''}` + (it && typeof iname === 'function' ? ' · ' + iname(it) : '') + (r.exp ? ' · exp ' + r.exp : ''); }
    if (col === 'envelopes') return (r.title || r.name || 'Document') + (r.code ? ' · ' + r.code : '') + (r.status ? ' · ' + r.status : '');
    const party = r.customerId && typeof S === 'object' && S.customers ? (S.customers[r.customerId] || {}).name : r.supplierId && typeof S === 'object' && S.suppliers ? (S.suppliers[r.supplierId] || {}).name : '';
    return [r.no, r.name || r.title || [r.first, r.last].filter(Boolean).join(' '), party, r.sku, r.email].filter(Boolean).join(' · ') || r.id;
  }
  function find(q, exact, g) {
    const out = []; if (typeof S !== 'object' || !q) return out;
    const ql = String(q).toLowerCase().trim(), keys = [ql]; if (g) for (const k of ['lot', 'serial', 'gtin']) if (g[k]) keys.push(String(g[k]).toLowerCase());
    for (const [col, how, kind] of OPEN) {
      const rows = S[col] ? Object.values(S[col]) : []; for (const r of rows) {
        if (!r || typeof r !== 'object') continue; let score = 0;
        for (const f of CODEF) { const v = r[f]; if (v == null || typeof v === 'object') continue; const vl = String(v).toLowerCase(); if (keys.includes(vl)) score = Math.max(score, f === 'lot' || f === 'serial' || col === 'lots' ? 4 : 3); else if (/gtin|upc|barcode|din|ndc/.test(f) && keys.some(k => gtinEq(k, v))) score = Math.max(score, 3); else if (!exact && vl.includes(ql) && ql.length > 1) score = Math.max(score, 2); }
        if (col === 'lots' && g && g.lot && String(r.no || '').toLowerCase() === g.lot.toLowerCase()) score = 5;
        if (col === 'envelopes' && r.code && String(r.code).toLowerCase() === ql) score = 5;
        if (!exact && !score && ql.length > 1) { const t = TEXTF.map(f => typeof r[f] === 'string' ? r[f] : '').join(' ').toLowerCase() + ' ' + label(col, r).toLowerCase(); if (ql.split(/\s+/).every(w => t.includes(w))) score = 1; }
        if (score) out.push({ col, how, kind, r, score, t: label(col, r) });
      }
    }
    const ez = !exact && window.ezFindHits ? window.ezFindHits(q) : [];
    return ez.concat(out.sort((a, b) => b.score - a.score || String(b.r.date || '').localeCompare(String(a.r.date || ''))).slice(0, 40));
  }
  function open(hit) {
    if (hit.how[0] === '#') { location.hash = hit.how.slice(1); return; }
    const f = act(hit.how); if (f) { try { f(hit.r.id); } catch (e) { say('Could not open: ' + e.message); } } else say(hit.kind + ' ' + hit.t);
  }
  const hitList = (hs, sel) => hs.length ? `<ul class="lux-list" role="listbox">${hs.map((x, i) => `<li class="lux-hit${i === sel ? ' on' : ''}" role="option" aria-selected="${i === sel}" data-hit="${i}"><span class="lux-n">${h(x.kind)}</span><span class="sp">${h(x.t)}</span></li>`).join('')}</ul>` : '';

  /* ---------- GS1 barcodes: (01) GTIN, (17) expiry, (10) lot, (21) serial ---------- */
  function gs1(raw) {
    let s = String(raw || '').trim().replace(/^\]C1|^\]d2|^\]Q3/, ''); const o = {};
    if (/^\(\d{2,4}\)/.test(s)) { for (const m of s.matchAll(/\((\d{2,4})\)([^(]*)/g)) o[m[1]] = m[2]; }
    else if (/^01\d{14}/.test(s)) { const FIX = { '01': 14, '17': 6, '11': 6, '15': 6, '00': 18 }; let i = 0; while (i < s.length) { const ai = s.slice(i, i + 2); i += 2; if (FIX[ai]) { o[ai] = s.slice(i, i + FIX[ai]); i += FIX[ai]; } else if (ai === '10' || ai === '21') { let j = s.indexOf('\x1d', i); if (j < 0) j = s.length; o[ai] = s.slice(i, j); i = j + 1; } else break; } }
    else return null;
    const d6 = v => v && v.length === 6 ? `20${v.slice(0, 2)}-${v.slice(2, 4)}-${v.slice(4, 6) === '00' ? '28' : v.slice(4, 6)}` : '';
    return { gtin: o['01'] || '', exp: d6(o['17']), lot: o['10'] || '', serial: o['21'] || '', sscc: o['00'] || '' };
  }

  /* ---------- barcode scanner ---------- */
  let stream = null, camTimer = null;
  function stopCam() { clearInterval(camTimer); camTimer = null; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; }
  const canDetect = 'BarcodeDetector' in window;
  function scanDlg(first) {
    const d = dlg('lux-scan', 'Scan a barcode', `<label class="lux-f">Scan with a USB or Bluetooth scanner, or type the code and press Enter
      <input id="lux-sc-in" class="lux-big" autocomplete="off" placeholder="${h({ supply: 'GS1, GTIN, UPC, SKU, lot, serial or order number', books: 'UPC, SKU or invoice number', clinic: 'Health card number or chart number', sign: 'Document code' }[APP])}"></label>
      <div class="lux-btns">${canDetect && navigator.mediaDevices ? '<button type="button" class="lux-btn" id="lux-sc-cam">Use camera</button>' : ''}<label class="lux-btn" style="cursor:pointer">From a photo<input type="file" accept="image/*" capture="environment" id="lux-sc-file" hidden></label></div>
      ${canDetect ? '' : '<p class="lux-note">This browser cannot read barcodes from the camera or photos (Chrome, Edge and Android can). USB and Bluetooth scanners work everywhere.</p>'}
      <video id="lux-sc-v" class="lux-cam" playsinline muted hidden></video><div id="lux-sc-out" aria-live="polite" style="margin-top:12px"></div>`);
    d.addEventListener('lux-close', stopCam);
    const inp = $i('lux-sc-in'); inp.focus();
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); handle(inp.value); inp.select(); } });
    const cam = $i('lux-sc-cam'); if (cam) cam.onclick = async () => {
      if (stream) { stopCam(); $i('lux-sc-v').hidden = true; cam.textContent = 'Use camera'; return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { say('The camera could not be opened: ' + (e.message || e.name)); return; }
      const v = $i('lux-sc-v'); v.srcObject = stream; v.hidden = false; await v.play(); cam.textContent = 'Stop camera';
      const bd = new BarcodeDetector(); camTimer = setInterval(async () => { try { const r = await bd.detect(v); if (r[0]) { stopCam(); v.hidden = true; cam.textContent = 'Use camera'; inp.value = r[0].rawValue; handle(r[0].rawValue); } } catch (e) {} }, 300);
    };
    $i('lux-sc-file').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (!canDetect) { say('This browser cannot read barcodes from photos'); return; } try { const r = await new BarcodeDetector().detect(await createImageBitmap(f)); if (!r[0]) { beep(false); $i('lux-sc-out').innerHTML = '<p class="lux-note">No barcode found in that photo. Try a closer, sharper picture.</p>'; return; } inp.value = r[0].rawValue; handle(r[0].rawValue); } catch (x) { say('Could not read the photo'); } };
    if (first) { inp.value = first; handle(first); }
  }
  function handle(raw) {
    const code = String(raw || '').trim(); if (!code) return;
    const g = gs1(code), key = g ? (g.lot || g.serial || g.gtin || g.sscc) : code;
    if (typeof window.LYNK_SCAN === 'function' && window.LYNK_SCAN(code, g) === true) { beep(true); return; } /* a screen can take the scan itself */
    let hs = find(key, true, g); if (g && g.gtin && !hs.some(x => x.score >= 4)) hs = [...hs, ...find(g.gtin, true)].filter((x, i, a) => a.findIndex(y => y.r === x.r) === i);
    const out = $i('lux-sc-out');
    const info = g ? `<p class="lux-note">GS1 barcode: ${[g.gtin && 'GTIN ' + g.gtin, g.lot && 'lot ' + g.lot, g.exp && 'expiry ' + g.exp, g.serial && 'serial ' + g.serial, g.sscc && 'SSCC ' + g.sscc].filter(Boolean).map(h).join(' · ')}</p>` : '';
    if (!out) { if (hs.length === 1) { beep(true); open(hs[0]); } else scanDlg(code); return; }
    if (!hs.length) { beep(false); out.innerHTML = info + `<p><b>Nothing matches ${h(code)}.</b></p>${act('qk') && $i('qk-in') ? '<button type="button" class="lux-btn" id="lux-sc-qk">Search for it</button>' : ''}`; const q = $i('lux-sc-qk'); if (q) q.onclick = () => { $i('lux-scan').close(); act('qk')(); $i('qk-in').value = key; $i('qk-in').dispatchEvent(new Event('input', { bubbles: true })); }; return; }
    beep(true);
    if (hs.length === 1 && hs[0].score >= 3) { $i('lux-scan').close(); open(hs[0]); return; }
    out.innerHTML = info + `<p class="lux-note" style="margin-bottom:6px">${hs.length} matches. Pick one:</p>` + hitList(hs, -1);
    out.querySelectorAll('[data-hit]').forEach(li => li.onclick = () => { $i('lux-scan').close(); open(hs[+li.dataset.hit]); });
  }
  /* USB / Bluetooth scanners type very fast and end with Enter: catch that anywhere a text box is not focused */
  let buf = '', last = 0;
  addEventListener('keydown', e => {
    if (P.wedge !== 'on' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const now = performance.now(); if (now - last > 60) buf = ''; last = now;
    if (e.key === 'Enter') { if (buf.length >= 6) { e.preventDefault(); const c = buf; buf = ''; handle(c); } buf = ''; return; }
    if (e.key.length === 1) buf += e.key; else if (e.key === 'Unidentified') buf += '\x1d';
  }, true);

  /* ---------- notifications ---------- */
  const TKEY = 'lynk.ux.todo.' + APP;
  const shared = () => typeof save === 'function' && typeof S === 'object' && S.uxtodo;
  const todos = () => (shared() ? Object.values(S.uxtodo) : (() => { try { return JSON.parse(localStorage.getItem(TKEY) || '[]'); } catch (e) { return []; } })()).filter(Boolean);
  const me = () => { try { return (typeof meName === 'function' && meName()) || (typeof ME !== 'undefined' && ME && ME.name) || ($i('me-sel') && $i('me-sel').selectedOptions[0] && $i('me-sel').selectedOptions[0].textContent) || ($i('role-sel') && $i('role-sel').selectedOptions[0] && $i('role-sel').selectedOptions[0].textContent) || ''; } catch (e) { return ''; } };
  function putTodo(o) {
    if (shared()) { save('uxtodo', o); return; }
    const a = todos().filter(x => x.id !== o.id); if (!o.gone) a.push(o); localStorage.setItem(TKEY, JSON.stringify(a));
  }
  function dropTodo(id) { if (shared()) { if (typeof del === 'function') del('uxtodo', id); else save('uxtodo', { ...S.uxtodo[id], gone: true, done: true }); } else localStorage.setItem(TKEY, JSON.stringify(todos().filter(x => x.id !== id))); }
  const nowIso = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  const dueNow = () => todos().filter(t => !t.done && !t.gone && t.due && t.due <= nowIso());
  function badges() {
    const out = [];
    document.querySelectorAll('[id^="nb-"]').forEach(b => {
      const n = parseInt(b.textContent, 10); if (b.hidden || !n) return; const a = b.closest('a,button'); if (!a) return;
      const t = (a.textContent || '').replace(b.textContent, '').replace(/\s+/g, ' ').trim();
      if (!out.some(x => x.t === t)) out.push({ t, n, hot: b.classList.contains('hot'), href: a.getAttribute('href'), el: a });
    });
    return out;
  }
  function extra() { try { if (APP === 'supply' && typeof attention === 'function') return attention().slice(0, 12).map(x => ({ t: x.t, d: x.d, area: x.area, hot: x.p === 1 || x.p === 'high' })); } catch (e) {} return []; }
  function count() { return badges().reduce((s, b) => s + b.n, 0) + dueNow().length; }
  function paintBell() { const c = $i('lux-bell-n'); if (!c) return; const n = count(); c.hidden = !n; c.textContent = n > 99 ? '99+' : n; const b = $i('hd-bell'); if (b) b.setAttribute('aria-label', `Notifications${n ? ': ' + n : ''}`); }
  function notifyDlg() {
    const bs = badges(), ex = extra(), td = todos().filter(t => !t.gone).sort((a, b) => (a.done - b.done) || String(a.due || '9').localeCompare(String(b.due || '9')));
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    const d = dlg('lux-notif', 'Notifications', `
      <h3>Needs attention</h3>${bs.length ? `<ul class="lux-list">${bs.map((b, i) => `<li><button type="button" class="lnk sp" data-go="${i}">${h(b.t)}</button><span class="lux-n${b.hot ? ' hot' : ''}">${b.n}</span></li>`).join('')}</ul>` : '<p class="lux-note">Nothing waiting. All clear.</p>'}
      ${ex.length ? `<h3>Today</h3><ul class="lux-list">${ex.map(x => `<li><span class="sp"><b>${h(x.t)}</b>${x.d ? `<br><small>${h(x.d)}</small>` : ''}</span>${x.area ? `<small>${h(x.area)}</small>` : ''}</li>`).join('')}</ul>` : ''}
      <h3>To-do and reminders</h3>
      <form id="lux-td-f" class="lux-g" style="grid-template-columns:1fr auto auto;align-items:end"><label>New to-do<input id="lux-td-t" required maxlength="200" placeholder="e.g. Call the courier about the late pallet"></label><label>Remind me<input id="lux-td-d" type="datetime-local"></label><button class="lux-btn pr" type="submit">Add</button></form>
      <ul class="lux-list" id="lux-td-l">${td.map(t => `<li><input type="checkbox" data-td="${h(t.id)}" ${t.done ? 'checked' : ''} aria-label="Done"><span class="sp${t.done ? ' lux-done' : ''}">${h(t.t)}${t.due || t.by ? `<br><small class="${!t.done && t.due && t.due <= nowIso() ? 'lux-due' : ''}">${t.due ? 'Due ' + h(t.due.replace('T', ' ')) : ''}${t.by ? ' · added by ' + h(t.by) : ''}</small>` : ''}</span><button type="button" class="lux-x" data-tdx="${h(t.id)}" aria-label="Delete">×</button></li>`).join('') || '<li><small>No to-dos yet.</small></li>'}</ul>
      <p class="lux-note">${shared() ? 'To-dos are shared with everyone who uses this company.' : 'To-dos are kept on this computer.'}</p>
      <h3>Alerts on this computer</h3>
      <div class="lux-g"><label>Pop-up alerts<select id="lux-pop"><option value="off">Off</option><option value="on">On: show a pop-up when something new needs attention</option></select></label><label>Sound<select id="lux-snd"><option value="on">On</option><option value="off">Off</option></select></label>
      <label>Check every<select id="lux-ev"><option value="1">1 minute</option><option value="5">5 minutes</option><option value="15">15 minutes</option><option value="60">Hour</option></select></label></div>
      <p class="lux-note">${perm === 'denied' ? 'Pop-ups are blocked for this site in your browser settings. Allow notifications there to use them.' : perm === 'unsupported' ? 'This browser does not support pop-up notifications. Alerts will show inside the app.' : 'Pop-ups show even when this window is in the background. They name the area only, never patient or customer details.'}</p>`, true);
    d.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const x = bs[+b.dataset.go]; d.close(); if (x.href && x.href[0] === '#') location.hash = x.href.slice(1); else x.el.click(); });
    $i('lux-pop').value = P.popups; $i('lux-snd').value = P.sound; $i('lux-ev').value = P.every;
    $i('lux-pop').onchange = async e => { let v = e.target.value; if (v === 'on' && 'Notification' in window && Notification.permission !== 'granted') { const r = await Notification.requestPermission(); if (r !== 'granted') { v = 'off'; e.target.value = 'off'; say('Pop-ups were not allowed by the browser'); } } setP({ popups: v }); if (v === 'on') say('Pop-up alerts are on for this computer'); };
    $i('lux-snd').onchange = e => { setP({ sound: e.target.value }); beep(true); };
    $i('lux-ev').onchange = e => { setP({ every: e.target.value }); startWatch(); };
    $i('lux-td-f').onsubmit = e => { e.preventDefault(); const t = $i('lux-td-t').value.trim(); if (!t) return; putTodo({ id: 'td' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t, due: $i('lux-td-d').value || '', by: me(), at: Date.now(), done: false }); d.close(); notifyDlg(); paintBell(); };
    d.querySelectorAll('[data-td]').forEach(c => c.onchange = () => { const t = todos().find(x => x.id === c.dataset.td); if (t) putTodo({ ...t, done: c.checked, doneBy: c.checked ? me() : '', doneAt: c.checked ? Date.now() : 0 }); d.close(); notifyDlg(); paintBell(); });
    d.querySelectorAll('[data-tdx]').forEach(b => b.onclick = () => { dropTodo(b.dataset.tdx); d.close(); notifyDlg(); paintBell(); });
  }
  let seen = null, told = new Set(JSON.parse(sessionStorage.getItem('lux-told-' + APP) || '[]')), watch = null;
  function pop(title, body) {
    beep(true); say(body);
    if (P.popups === 'on' && 'Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') { try { const n = new Notification(title, { body, tag: 'lynk-' + APP + '-' + body.slice(0, 40) }); n.onclick = () => { focus(); notifyDlg(); n.close(); }; } catch (e) {} }
  }
  function check() {
    paintBell();
    const now = {}; for (const b of badges()) now[b.t] = b.n;
    if (seen) { const up = Object.keys(now).filter(k => now[k] > (seen[k] || 0)); if (up.length) pop(NAME, up.map(k => `${k}: ${now[k] - (seen[k] || 0)} new`).join(' · ')); }
    seen = now;
    for (const t of dueNow()) if (!told.has(t.id)) { told.add(t.id); pop(NAME + ' reminder', t.t); }
    sessionStorage.setItem('lux-told-' + APP, JSON.stringify([...told].slice(-200)));
  }
  function startWatch() { clearInterval(watch); watch = setInterval(check, Math.max(1, +P.every || 5) * 60000); }

  /* ---------- display settings ---------- */
  function displayDlg() {
    const cur = accent(), co = cfgOf().uxAccent || '';
    const d = dlg('lux-disp', 'Colours and display', `
      <h3>Colour</h3>
      <div class="lux-sw" role="radiogroup" aria-label="Colour"><label><input type="radio" name="lux-c" value="" ${!cur ? 'checked' : ''}><i style="background:conic-gradient(#0d6b74,#0b4f8a,#5b3fa0,#9d1f5c,#a4500b,#13703f,#0d6b74)"></i>Standard</label>
      ${COLOURS.map(([n, c]) => `<label><input type="radio" name="lux-c" value="${c}" ${cur.toLowerCase() === c ? 'checked' : ''}><i style="background:${c}"></i>${n}</label>`).join('')}
      <label><input type="radio" name="lux-c" value="custom" ${cur && !COLOURS.some(x => x[1] === cur.toLowerCase()) ? 'checked' : ''}><input type="color" id="lux-cc" value="${okHex(cur) ? cur : '#0d6b74'}" aria-label="Pick any colour">Your own</label></div>
      <div class="lux-g" style="margin-top:10px"><label>Use this colour for<select id="lux-scope"><option value="me">This computer only</option>${typeof saveCfg === 'function' ? '<option value="all">Everyone in this company</option>' : ''}</select></label></div>
      <p class="lux-note">Very light colours are darkened a little so white text on the header stays readable.${co ? ' Company colour: ' + h(co) + '.' : ''}</p>
      <h3>Screen</h3>
      <div class="lux-g"><label>Light or dark<select id="lux-mode"><option value="auto">Match this device</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
      <label>Text size<select id="lux-text"><option value="90">Small</option><option value="100">Normal</option><option value="112">Large</option><option value="125">Extra large</option></select></label>
      <label>Layout<select id="lux-dens"><option value="comfy">Comfortable</option><option value="compact">Compact: more on screen</option></select></label>
      <label>Sounds on scans and alerts<select id="lux-snd2"><option value="on">On</option><option value="off">Off</option></select></label>
      <label>Barcode scanner without a text box selected<select id="lux-wedge"><option value="on">Catch scans anywhere</option><option value="off">Only in the Scan window</option></select></label></div>
      <div class="lux-btns"><button type="button" class="lux-btn pr" id="lux-ok">Save</button><button type="button" class="lux-btn" id="lux-reset">Back to standard</button></div>
      <p class="lux-note">Screen settings are saved on this computer. Document colours, fonts and logos are in Settings under documents.</p>`);
    const was = { ...P };
    $i('lux-mode').value = P.mode; $i('lux-text').value = P.text; $i('lux-dens').value = P.density; $i('lux-snd2').value = P.sound; $i('lux-wedge').value = P.wedge;
    const pick = () => { const r = d.querySelector('input[name=lux-c]:checked'); return !r ? '' : r.value === 'custom' ? $i('lux-cc').value : r.value; };
    const live = () => { P = { ...P, accent: pick(), mode: $i('lux-mode').value, text: $i('lux-text').value, density: $i('lux-dens').value }; apply(); };
    d.querySelectorAll('input[name=lux-c],select').forEach(e => e.addEventListener('change', live));
    $i('lux-cc').addEventListener('input', () => { d.querySelector('input[name=lux-c][value=custom]').checked = true; live(); });
    let saved = false;
    $i('lux-ok').onclick = () => {
      const c = pick(), all = $i('lux-scope').value === 'all';
      if (all) { saveCfg({ uxAccent: c }); setP({ accent: '' }); if (typeof audit === 'function') try { audit('Company colour changed', c || 'standard'); } catch (e) {} }
      else setP({ accent: c });
      setP({ mode: $i('lux-mode').value, text: $i('lux-text').value, density: $i('lux-dens').value, sound: $i('lux-snd2').value, wedge: $i('lux-wedge').value });
      saved = true; d.close(); say(all ? 'Colour saved for everyone in this company' : 'Display settings saved on this computer');
    };
    $i('lux-reset').onclick = () => { setP({ ...DEF, popups: P.popups, every: P.every }); saved = true; d.close(); say('Display is back to standard'); };
    d.addEventListener('lux-close', () => { if (!saved) { P = was; apply(); } });
  }

  /* ---------- quick find (for apps without their own) ---------- */
  function findDlg() {
    const d = dlg('lux-find', 'Find', `<input id="lux-f-in" class="lux-big" type="search" autocomplete="off" aria-label="Find" placeholder="${h({ books: 'Invoice, bill, customer, vendor, product or estimate', sign: 'Document, signer, email, code or template', supply: 'Item, lot, order, customer or supplier', clinic: 'Patient name, health card or chart' }[APP])}"><div id="lux-f-out" style="margin-top:10px"></div>`);
    let hs = [], sel = 0; const inp = $i('lux-f-in'), out = $i('lux-f-out');
    const draw = () => { out.innerHTML = inp.value.trim() ? (hitList(hs, sel) || '<p class="lux-note">No matches.</p>') : '<p class="lux-note">Start typing. Use the arrow keys and Enter to open.</p>'; out.querySelectorAll('[data-hit]').forEach(li => li.onclick = () => { d.close(); open(hs[+li.dataset.hit]); }); };
    inp.addEventListener('input', () => { hs = find(inp.value, false); sel = 0; draw(); });
    inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, hs.length - 1); draw(); e.preventDefault(); } if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); } if (e.key === 'Enter' && hs[sel]) { e.preventDefault(); d.close(); open(hs[sel]); } });
    draw(); inp.focus();
  }

  /* ---------- keyboard shortcuts ---------- */
  function keysDlg() {
    const k = (a, b) => `<li><span class="sp">${b}</span>${a.split('+').map(x => `<span class="lux-kbd">${x}</span>`).join(' + ')}</li>`;
    dlg('lux-keys', 'Keyboard shortcuts', `<ul class="lux-list">${k('Ctrl+K', 'Find anything')}${$i('hd-ai') ? k('Ctrl+J', 'Ask Claude') : ''}${k('F2', 'Scan a barcode')}${k('Alt+N', 'Notifications and to-do')}${k('Alt+D', 'Colours and display')}${k('?', 'This list')}${k('Esc', 'Close a window')}</ul>
      <p class="lux-note">A USB or Bluetooth barcode scanner works anywhere: scan into a box to fill it, or scan with no box selected to jump straight to the matching record. On a Mac, use Cmd in place of Ctrl.</p>`);
  }

  /* ---------- header buttons ---------- */
  const ICON = {
    find: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    scan: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M8 8v8M11 8v8M14 8v8M17 8v8"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    paint: '<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a6 6 0 0 0 6-6c0-4.4-4.5-8.2-10-8.2Z"/>',
    keys: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'
  };
  const btn = (id, ic, tip, txt) => `<button type="button" class="hb" id="${id}" title="${h(tip)}" aria-label="${h(tip)}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[ic]}</svg>${txt ? `<span>${h(txt)}</span>` : ''}${id === 'hd-bell' ? '<b class="lux-cnt" id="lux-bell-n" hidden></b>' : ''}</button>`;
  function mount() {
    const brand = document.querySelector('.top .brand'); if (!brand) return;
    let tools = brand.querySelector('.tools'); if (!tools) { tools = document.createElement('div'); tools.className = 'tools'; brand.insertBefore(tools, brand.querySelector('select,#sync') || null); }
    let html = '';
    if (!$i('hd-search')) html += btn('hd-search', 'find', 'Find anything (Ctrl+K)', 'Find');
    if (!$i('hd-scan')) html += btn('hd-scan', 'scan', 'Scan a barcode (F2)');
    if (!$i('hd-bell')) html += btn('hd-bell', 'bell', 'Notifications and to-do (Alt+N)');
    if (!$i('hd-display')) html += btn('hd-display', 'paint', 'Colours, dark mode and text size (Alt+D)');
    if (!$i('hd-keys')) html += btn('hd-keys', 'keys', 'Keyboard shortcuts (?)');
    const anchor = $i('hd-ai'); if (anchor && anchor.parentNode === tools) anchor.insertAdjacentHTML('beforebegin', html); else tools.insertAdjacentHTML('beforeend', html);
    const s = $i('hd-search'); if (s && !act('qk')) s.addEventListener('click', findDlg);
    $i('hd-scan').onclick = () => scanDlg(); $i('hd-bell').onclick = notifyDlg; $i('hd-display').onclick = displayDlg; $i('hd-keys').onclick = keysDlg;
  }
  addEventListener('keydown', e => {
    const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (e.key === 'F2') { e.preventDefault(); scanDlg(); return; }
    if (e.altKey && !e.ctrlKey && e.code === 'KeyN') { e.preventDefault(); notifyDlg(); return; }
    if (e.altKey && !e.ctrlKey && e.code === 'KeyD') { e.preventDefault(); displayDlg(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !act('qk')) { e.preventDefault(); findDlg(); return; }
    if (e.key === '?' && !typing && !document.querySelector('dialog[open]')) { e.preventDefault(); keysDlg(); }
  });

  function boot() {
    mount(); apply(); paintBell(); setTimeout(check, 2500); startWatch();
    /* repaint the bell when the sidebar counts change */
    const side = $i('side') || document.querySelector('nav'); if (side && window.MutationObserver) { let tm; new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(check, 400); }).observe(side, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.LUX = { scan: scanDlg, handle, find, notify: notifyDlg, display: displayDlg, keys: keysDlg, findDlg, gs1, check, todos };
})();
