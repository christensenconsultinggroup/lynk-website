/* Lynk labels: sticker sheets (Avery and A4), thermal label printers and plain paper with cut lines.
   Shared by Supply, Books, Pharmacy, Clinic and Sign.
   LLBL.open({title, sources:[{k, label, rows()→[{id, title, lines[], small, barcode, band, search}], from?}], source, ids, qty})
   opens the label maker; LLBL.pdf(labels, stockKey, opts) draws the PDF (opened in the app's preview to print or save).
   Sheet sizes follow the manufacturers' published layouts; print at 100% ("actual size"), never "fit to page". */
(function () {
  'use strict';
  const PAT = '11011001100 11001101100 11001100110 10010011000 10010001100 10001001100 10011001000 10011000100 10001100100 11001001000 11001000100 11000100100 10110011100 10011011100 10011001110 10111001100 10011101100 10011100110 11001110010 11001011100 11001001110 11011100100 11001110100 11101101110 11101001100 11100101100 11100100110 11101100100 11100110100 11100110010 11011011000 11011000110 11000110110 10100011000 10001011000 10001000110 10110001000 10001101000 10001100010 11010001000 11000101000 11000100010 10110111000 10110001110 10001101110 10111011000 10111000110 10001110110 11101110110 11010001110 11000101110 11011101000 11011100010 11011101110 11101011000 11101000110 11100010110 11101101000 11101100010 11100011010 11101111010 11001000010 11110001010 10100110000 10100001100 10010110000 10010000110 10000101100 10000100110 10110010000 10110000100 10011010000 10011000010 10000110100 10000110010 11000010010 11001010000 11110111010 11000010100 10001111010 10100111100 10010111100 10010011110 10111100100 10011110100 10011110010 11110100100 11110010100 11110010010 11011011110 11011110110 11110110110 10101111000 10100011110 10001011110 10111101000 10111100010 11110101000 11110100010 10111011110 10111101110 11101011110 11110101110 11010000100 11010010000 11010011100 1100011101011'.split(' ');
  const mm = n => n / 25.4;
  const STOCK = {
    // US Letter sticker sheets
    av5160: { g: 'Sticker sheets · US Letter', name: 'Avery 5160 / 8160 · 30 per sheet · 1" × 2⅝" (address)', page: 'letter', cols: 3, rows: 10, w: 2.625, h: 1, left: 0.1875, top: 0.5, gx: 0.125, gy: 0 },
    av5161: { g: 'Sticker sheets · US Letter', name: 'Avery 5161 / 8161 · 20 per sheet · 1" × 4"', page: 'letter', cols: 2, rows: 10, w: 4, h: 1, left: 0.15625, top: 0.5, gx: 0.1875, gy: 0 },
    av5163: { g: 'Sticker sheets · US Letter', name: 'Avery 5163 / 8163 · 10 per sheet · 2" × 4" (shipping)', page: 'letter', cols: 2, rows: 5, w: 4, h: 2, left: 0.15625, top: 0.5, gx: 0.1875, gy: 0 },
    av5164: { g: 'Sticker sheets · US Letter', name: 'Avery 5164 / 8164 · 6 per sheet · 3⅓" × 4"', page: 'letter', cols: 2, rows: 3, w: 4, h: 3.333, left: 0.15625, top: 0.5, gx: 0.1875, gy: 0 },
    av5167: { g: 'Sticker sheets · US Letter', name: 'Avery 5167 / 8167 · 80 per sheet · ½" × 1¾" (small)', page: 'letter', cols: 4, rows: 20, w: 1.75, h: 0.5, left: 0.28125, top: 0.5, gx: 0.3125, gy: 0 },
    av5168: { g: 'Sticker sheets · US Letter', name: 'Avery 5168 · 4 per sheet · 3½" × 5"', page: 'letter', cols: 2, rows: 2, w: 3.5, h: 5, left: 0.5, top: 0.5, gx: 0.5, gy: 0 },
    av5126: { g: 'Sticker sheets · US Letter', name: 'Avery 5126 / 8126 · 2 per sheet · 5½" × 8½" (shipping)', page: 'letter', cols: 1, rows: 2, w: 8.5, h: 5.5, left: 0, top: 0, gx: 0, gy: 0 },
    av5165: { g: 'Sticker sheets · US Letter', name: 'Avery 5165 / 8165 · full sheet 8½" × 11"', page: 'letter', cols: 1, rows: 1, w: 8.5, h: 11, left: 0, top: 0, gx: 0, gy: 0 },
    // A4 sticker sheets
    l7160: { g: 'Sticker sheets · A4', name: 'Avery L7160 · 21 per sheet · 63.5 × 38.1 mm', page: 'a4', cols: 3, rows: 7, w: mm(63.5), h: mm(38.1), left: mm(7.2), top: mm(15.1), gx: mm(2.5), gy: 0 },
    l7163: { g: 'Sticker sheets · A4', name: 'Avery L7163 · 14 per sheet · 99.1 × 38.1 mm', page: 'a4', cols: 2, rows: 7, w: mm(99.1), h: mm(38.1), left: mm(4.6), top: mm(15.1), gx: mm(2.5), gy: 0 },
    l7165: { g: 'Sticker sheets · A4', name: 'Avery L7165 · 8 per sheet · 99.1 × 67.7 mm', page: 'a4', cols: 2, rows: 4, w: mm(99.1), h: mm(67.7), left: mm(4.6), top: mm(13.1), gx: mm(2.5), gy: 0 },
    l7651: { g: 'Sticker sheets · A4', name: 'Avery L7651 · 65 per sheet · 38.1 × 21.2 mm', page: 'a4', cols: 5, rows: 13, w: mm(38.1), h: mm(21.2), left: mm(4.7), top: mm(10.7), gx: mm(2.5), gy: 0 },
    l7168: { g: 'Sticker sheets · A4', name: 'Avery L7168 · 2 per sheet · 199.6 × 143.5 mm (shipping)', page: 'a4', cols: 1, rows: 2, w: mm(199.6), h: mm(143.5), left: mm(5.2), top: mm(5), gx: 0, gy: 0 },
    // Thermal / roll printers (Zebra, Rollo, DYMO, Brother): one label per page
    t4x6: { g: 'Label printer rolls (thermal)', name: '4" × 6" shipping (Zebra, Rollo, DYMO 4XL)', roll: true, w: 4, h: 6 },
    t4x3: { g: 'Label printer rolls (thermal)', name: '4" × 3"', roll: true, w: 4, h: 3 },
    t4x2: { g: 'Label printer rolls (thermal)', name: '4" × 2"', roll: true, w: 4, h: 2 },
    t3x1: { g: 'Label printer rolls (thermal)', name: '3" × 1"', roll: true, w: 3, h: 1 },
    t225: { g: 'Label printer rolls (thermal)', name: '2¼" × 1¼" (DYMO 30334)', roll: true, w: 2.25, h: 1.25 },
    t2x1: { g: 'Label printer rolls (thermal)', name: '2" × 1" (barcode / shelf)', roll: true, w: 2, h: 1 },
    t1125: { g: 'Label printer rolls (thermal)', name: '1⅛" × 3½" (DYMO 30252 address)', roll: true, w: 3.5, h: 1.125 },
    dk62: { g: 'Label printer rolls (thermal)', name: 'Brother DK 62 × 29 mm', roll: true, w: mm(62), h: mm(29) },
    dk100: { g: 'Label printer rolls (thermal)', name: 'Brother DK 62 × 100 mm', roll: true, w: mm(62), h: mm(100) },
    t100150: { g: 'Label printer rolls (thermal)', name: '100 × 150 mm shipping', roll: true, w: mm(100), h: mm(150) },
    // Plain paper with cut lines
    p1: { g: 'Plain paper (cut along the lines)', name: 'Letter · 1 per page', page: 'letter', plain: true, cols: 1, rows: 1 },
    p2: { g: 'Plain paper (cut along the lines)', name: 'Letter · 2 per page (half-sheet shipping)', page: 'letter', plain: true, cols: 1, rows: 2 },
    p8: { g: 'Plain paper (cut along the lines)', name: 'Letter · 8 per page (2 × 4)', page: 'letter', plain: true, cols: 2, rows: 4 },
    p14: { g: 'Plain paper (cut along the lines)', name: 'Letter · 14 per page (2 × 7)', page: 'letter', plain: true, cols: 2, rows: 7 },
    p24: { g: 'Plain paper (cut along the lines)', name: 'Letter · 24 per page (3 × 8)', page: 'letter', plain: true, cols: 3, rows: 8 },
    pa8: { g: 'Plain paper (cut along the lines)', name: 'A4 · 8 per page (2 × 4)', page: 'a4', plain: true, cols: 2, rows: 4 },
    pa21: { g: 'Plain paper (cut along the lines)', name: 'A4 · 21 per page (3 × 7)', page: 'a4', plain: true, cols: 3, rows: 7 }
  };
  const PAGE = { letter: [8.5, 11], a4: [8.27, 11.69] };
  function geo(k) { const s = STOCK[k] || STOCK.av5160; if (s.roll) return { ...s, pw: s.w, ph: s.h, per: 1, left: 0, top: 0, gx: 0, gy: 0, cols: 1, rows: 1 };
    const [pw, ph] = PAGE[s.page]; if (s.plain) { const m = 0.4, w = (pw - 2 * m) / s.cols, h = (ph - 2 * m) / s.rows; return { ...s, pw, ph, w, h, left: m, top: m, gx: 0, gy: 0, per: s.cols * s.rows }; }
    return { ...s, pw, ph, per: s.cols * s.rows }; }

  /* Code 128: set C for long even runs of digits (GTIN), set B otherwise */
  function bits(txt) {
    const s = String(txt).replace(/[^\x20-\x7e]/g, ''); if (!s) return '';
    const allNum = /^\d+$/.test(s) && s.length % 2 === 0 && s.length >= 4; const v = [];
    if (allNum) { v.push(105); for (let i = 0; i < s.length; i += 2) v.push(+s.slice(i, i + 2)); } else { v.push(104); for (const c of s) v.push(c.charCodeAt(0) - 32); }
    let sum = v[0]; for (let i = 1; i < v.length; i++) sum += v[i] * i; v.push(sum % 103, 106); return v.map(x => PAT[x]).join('');
  }
  function barPDF(doc, txt, x, y, w, h) { const b = bits(txt); if (!b) return; const m = Math.min(w / (b.length + 20), 0.02), bw = m * b.length, x0 = x + (w - bw) / 2; doc.setFillColor(0, 0, 0);
    for (let i = 0; i < b.length;) { let j = i; while (j < b.length && b[j] === b[i]) j++; if (b[i] === '1') doc.rect(x0 + i * m, y, (j - i) * m, h, 'F'); i = j; } }
  function barSVG(txt, h) { const b = bits(txt); if (!b) return ''; let d = '', x = 0; for (let i = 0; i < b.length;) { let j = i; while (j < b.length && b[j] === b[i]) j++; if (b[i] === '1') d += `M${i} 0h${j - i}v${h}h-${j - i}z`; i = j; } return `<svg viewBox="0 0 ${b.length} ${h}" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true"><path d="${d}" fill="#000"/></svg>`; }

  /* Lay out one label inside a box (inches). Returns draw instructions so the PDF and the on-screen preview match. */
  function layout(L, w, h, o) {
    const p = Math.min(0.08, Math.max(0.04, h * 0.06)), out = []; let y = p, bottom = h - p;
    const band = L.band && h >= 0.75 ? L.band : '', bc = o.barcode !== false && L.barcode && h >= 0.7 && w >= 1.4 ? String(L.barcode) : '';
    if (band) { const bh = Math.min(0.42, Math.max(0.18, h * 0.12)); out.push({ t: 'band', x: 0, y: 0, w, h: bh, text: band, pt: Math.min(16, bh * 72 * 0.55) }); y = bh + p; }
    if (bc) { const bh = Math.min(0.9, Math.max(0.3, h * 0.24)), th = Math.min(0.16, bh * 0.3); out.push({ t: 'bar', x: p, y: bottom - bh, w: w - 2 * p, h: bh - th, text: bc, pt: th * 72 * 0.85 }); bottom -= bh + p * 0.6; }
    const lines = (L.lines || []).filter(Boolean), rows = [];
    if (L.small && o.from !== false) rows.push({ s: String(L.small), k: 'small' });
    if (L.title) rows.push({ s: String(L.title), k: 'title' }); for (const s of lines) rows.push({ s: String(s), k: 'line' });
    const avail = Math.max(0.1, bottom - y), weight = rows.reduce((a, r) => a + (r.k === 'title' ? 1.35 : r.k === 'small' ? 0.75 : 1), 0) || 1;
    let unit = Math.min(avail / weight / 1.18, h * 0.22, 0.25);
    for (const r of rows) { const lh = unit * (r.k === 'title' ? 1.35 : r.k === 'small' ? 0.75 : 1); r.pt = Math.max(4.5, lh * 72); r.lh = lh * 1.18; }
    for (const r of rows) { out.push({ t: 'text', x: p, y: y + r.lh * 0.82, w: w - 2 * p, text: r.s, pt: r.pt, bold: r.k === 'title', mute: r.k === 'small' }); y += r.lh; }
    return out;
  }
  function fitText(doc, s, maxW, pt) { doc.setFontSize(pt); let size = pt; while (size > 4.5 && doc.getTextWidth(s) > maxW) { size -= 0.5; doc.setFontSize(size); } if (doc.getTextWidth(s) > maxW) { while (s.length > 1 && doc.getTextWidth(s + '…') > maxW) s = s.slice(0, -1); s += '…'; } return s; }
  function draw(doc, L, X, Y, w, h, o) {
    for (const d of layout(L, w, h, o)) {
      if (d.t === 'band') { doc.setFillColor(0, 0, 0); doc.rect(X + d.x, Y + d.y, d.w, d.h, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); const s = fitText(doc, d.text, d.w - 0.1, d.pt); doc.text(s, X + d.w / 2, Y + d.y + d.h * 0.68, { align: 'center' }); doc.setTextColor(0, 0, 0); }
      else if (d.t === 'bar') { barPDF(doc, d.text, X + d.x, Y + d.y, d.w, d.h); doc.setFont('courier', 'normal'); const s = fitText(doc, d.text, d.w, Math.max(5, d.pt)); doc.text(s, X + d.x + d.w / 2, Y + d.y + d.h + d.pt / 72, { align: 'center' }); }
      else { doc.setFont('helvetica', d.bold ? 'bold' : 'normal'); doc.setTextColor(d.mute ? 90 : 0); const s = fitText(doc, d.text, d.w, d.pt); doc.text(s, X + d.x, Y + d.y); doc.setTextColor(0); }
    }
  }
  function pdf(labels, key, o) {
    o = o || {}; if (!window.jspdf) { if (typeof toast === 'function') toast('The PDF library did not load. Check your connection and reload.'); return null; }
    const G = geo(key), doc = new jspdf.jsPDF({ unit: 'in', format: [G.pw, G.ph], orientation: G.pw > G.ph ? 'landscape' : 'portrait' });
    let slot = G.roll ? 0 : Math.max(0, Math.min(G.per - 1, (+o.start || 1) - 1)), first = true;
    const border = o.border ?? !!G.plain;
    for (const L of labels) {
      if (G.roll) { if (!first) doc.addPage([G.pw, G.ph], G.pw > G.ph ? 'landscape' : 'portrait'); first = false; draw(doc, L, 0, 0, G.w, G.h, o); continue; }
      if (slot >= G.per) { doc.addPage(); slot = 0; }
      const c = slot % G.cols, r = Math.floor(slot / G.cols), X = G.left + c * (G.w + G.gx), Y = G.top + r * (G.h + G.gy);
      if (border) { doc.setDrawColor(150); doc.setLineWidth(0.005); if (G.plain) doc.setLineDashPattern([0.06, 0.05], 0); doc.rect(X, Y, G.w, G.h); doc.setLineDashPattern([], 0); }
      const inset = G.plain ? 0.08 : 0.02; draw(doc, L, X + inset, Y + inset, G.w - 2 * inset, G.h - 2 * inset, o); slot++; first = false;
    }
    if (first) return null; return doc;
  }
  function previewHTML(L, key, o) {
    const G = geo(key), sc = Math.min(260 / G.w, 170 / G.h, 110), W = G.w * sc, H = G.h * sc;
    const items = layout(L, G.w, G.h, o).map(d => d.t === 'band' ? `<div style="position:absolute;left:0;top:0;width:${d.w * sc}px;height:${d.h * sc}px;background:#000;color:#fff;font:700 ${d.pt * sc / 72}px/1 system-ui;display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap">${E(d.text)}</div>`
      : d.t === 'bar' ? `<div style="position:absolute;left:${d.x * sc}px;top:${d.y * sc}px;width:${d.w * sc}px;height:${d.h * sc}px">${barSVG(d.text, 40)}</div><div style="position:absolute;left:${d.x * sc}px;top:${(d.y + d.h) * sc}px;width:${d.w * sc}px;text-align:center;font:${Math.max(6, d.pt * sc / 72)}px/1 ui-monospace,monospace;color:#000">${E(d.text)}</div>`
      : `<div style="position:absolute;left:${d.x * sc}px;top:${(d.y - d.pt / 72 * 0.85) * sc}px;width:${d.w * sc}px;font:${d.bold ? 700 : 400} ${Math.max(5, d.pt * sc / 72)}px/1.1 Helvetica,Arial,sans-serif;color:${d.mute ? '#555' : '#000'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${E(d.text)}</div>`).join('');
    return `<div class="ll-prev" style="width:${W}px;height:${H}px">${items}</div><div class="note" style="margin-top:4px">${E((STOCK[key] || {}).name || '')}</div>`;
  }
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function css() { if (document.getElementById('ll-css')) return; const s = document.createElement('style'); s.id = 'll-css';
    s.textContent = `.ll-dlg{border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--ink);width:min(980px,96vw);max-height:92vh;padding:0}.ll-dlg::backdrop{background:rgba(0,0,0,.35)}.ll-in{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(280px,1fr);gap:18px;padding:20px}@media(max-width:760px){.ll-in{grid-template-columns:1fr}}
.ll-list{border:1px solid var(--line);border-radius:10px;max-height:46vh;overflow:auto}.ll-list label{display:flex;gap:10px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--line);margin:0;font-weight:400;color:var(--ink)}.ll-list label:last-child{border-bottom:0}.ll-list input[type=checkbox]{width:auto;min-height:0}.ll-list input[type=number]{width:64px;min-height:32px;padding:2px 6px}.ll-list .t{flex:1;min-width:0}.ll-list .t small{display:block;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ll-prev{position:relative;background:#fff;border:1px solid #bbb;border-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,.15);overflow:hidden}.ll-sheet{display:grid;gap:2px;background:light-dark(#f1f4f8,#1d232c);padding:6px;border-radius:6px;width:max-content;max-width:100%}.ll-sheet span{background:#fff;border:1px solid #ccc;border-radius:2px;cursor:pointer}.ll-sheet span.used{background:repeating-linear-gradient(135deg,#ddd 0 3px,#fff 3px 6px)}.ll-sheet span.st{background:var(--pr)}
.ll-f{display:grid;gap:10px}.ll-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.ll-row .sp{flex:1}.ll-ft{display:flex;gap:8px;padding:14px 20px;border-top:1px solid var(--line);align-items:center}.ll-ft .sp{flex:1}`; document.head.appendChild(s); }
  const pref = (k, v) => { try { const all = JSON.parse(localStorage.getItem('lynk.labels') || '{}'); if (v === undefined) return all[k]; all[k] = v; localStorage.setItem('lynk.labels', JSON.stringify(all)); } catch (e) { return undefined; } };

  function open(cfg) {
    css(); const srcs = cfg.sources.filter(Boolean); let src = srcs.find(s => s.k === cfg.source) || srcs[0];
    const sel = new Map();  let q = '';
    const d = document.createElement('dialog'); d.className = 'll-dlg'; d.setAttribute('aria-label', cfg.title || 'Print labels'); document.body.appendChild(d);
    d.addEventListener('close', () => { for (const x of d.querySelectorAll('[popover], #toast')) document.body.appendChild(x); d.remove(); });
    const st = () => pref('stock:' + src.k) || src.stock || 'av5160';
    const opts = () => ({ barcode: d.querySelector('#ll-bc') ? d.querySelector('#ll-bc').checked : true, from: d.querySelector('#ll-from') ? d.querySelector('#ll-from').checked : true, border: d.querySelector('#ll-bd') ? d.querySelector('#ll-bd').checked : undefined, start: +(d.querySelector('#ll-start') || {}).value || 1 });
    let rowsCache = null; const rows = () => rowsCache || (rowsCache = src.rows() || []); (cfg.ids || []).forEach(id => { const r = rows().find(x => x.id === id); sel.set(id, +cfg.qty || (r && r.qty) || 1); });
    const chosen = () => { const out = []; for (const r of rows()) { const n = sel.get(r.id); if (n) for (let i = 0; i < n; i++) out.push(r.boxes ? { ...r, lines: [...(r.lines || []), `Box ${i + 1} of ${n}`] } : r); } return out; };
    function sheetPick() { const G = geo(st()); if (G.roll || G.per > 80 || G.per < 2) return ''; const s = +(d.querySelector('#ll-start') || {}).value || 1;
      return `<div><label>Start at label (for a partly used sheet)</label><div class="ll-sheet" style="grid-template-columns:repeat(${G.cols},${Math.max(10, Math.min(46, 180 / G.cols))}px)">${Array.from({ length: G.per }, (_, i) => `<span data-start="${i + 1}" class="${i + 1 < s ? 'used' : i + 1 === s ? 'st' : ''}" style="height:${Math.max(6, Math.min(30, 150 / G.rows))}px" title="Start at label ${i + 1}"></span>`).join('')}</div><input type="hidden" id="ll-start" value="${s}"></div>`; }
    function side() { const first = chosen()[0] || rows()[0]; const k = st(); const G = geo(k); const n = chosen().length;
      d.querySelector('#ll-side').innerHTML = `<div class="ll-f"><div><label for="ll-stock">Label stock</label><select id="ll-stock">${[...new Set(Object.values(STOCK).map(s => s.g))].map(g => `<optgroup label="${E(g)}">${Object.entries(STOCK).filter(([, s]) => s.g === g).map(([kk, s]) => `<option value="${kk}" ${kk === k ? 'selected' : ''}>${E(s.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div class="ll-row"><label class="ck" style="margin:0"><input type="checkbox" id="ll-bc" ${pref('bc') === false ? '' : 'checked'}> Barcodes</label>${src.from ? `<label class="ck" style="margin:0"><input type="checkbox" id="ll-from" ${pref('from') === false ? '' : 'checked'}> Return address</label>` : ''}<label class="ck" style="margin:0"><input type="checkbox" id="ll-bd" ${(pref('bd') ?? !!G.plain) ? 'checked' : ''}> Outline</label></div>
        ${sheetPick()}<div><label>Preview</label>${first ? previewHTML(first, k, opts()) : '<p class="note">Choose what to print.</p>'}</div>
        <p class="note">${n} label${n === 1 ? '' : 's'}${G.roll ? '' : ` · ${Math.ceil((n + ((+(d.querySelector('#ll-start') || {}).value || 1) - 1)) / G.per) || 0} sheet${n > G.per ? 's' : ''}`}. Print at 100% (actual size), not "fit to page".${G.roll ? ' Set the printer to the same label size.' : ''}</p></div>`;
    }
    function list() { const rs = rows().filter(r => !q || (r.search || [r.title, ...(r.lines || [])].join(' ')).toLowerCase().includes(q));
      d.querySelector('#ll-list').innerHTML = rs.slice(0, 400).map(r => `<label><input type="checkbox" data-id="${E(r.id)}" ${sel.get(r.id) ? 'checked' : ''}><span class="t"><b>${E(r.title || '')}</b><small>${E((r.lines || []).filter(Boolean).join(' · '))}</small></span><input type="number" min="1" max="999" data-q="${E(r.id)}" value="${sel.get(r.id) || r.qty || 1}" aria-label="How many labels for ${E(r.title)}"></label>`).join('') || '<p class="note" style="padding:10px">Nothing to show.</p>';
      d.querySelector('#ll-count').textContent = `${[...sel.values()].filter(Boolean).length} chosen`; }
    function paint() {
      d.innerHTML = `<div class="ll-in"><div><h2 style="margin:0 0 10px">${E(cfg.title || 'Print labels')}</h2>
        <div class="ll-row" style="margin-bottom:8px">${srcs.length > 1 ? `<select id="ll-src" aria-label="What to print" style="width:auto">${srcs.map(s => `<option value="${s.k}" ${s === src ? 'selected' : ''}>${E(s.label)}</option>`).join('')}</select>` : `<b>${E(src.label)}</b>`}<input id="ll-q" type="search" placeholder="Search" aria-label="Search" style="flex:1;min-width:140px" value="${E(q)}"></div>
        <div class="ll-row" style="margin-bottom:8px"><button class="btn sm" data-all>Select all shown</button><button class="btn sm" data-none>Clear</button><span class="note" id="ll-count"></span></div><div class="ll-list" id="ll-list"></div>${src.note ? `<p class="note">${E(src.note)}</p>` : ''}</div><div id="ll-side"></div></div>
        <div class="ll-ft"><button class="btn" data-x>Close</button><span class="sp"></span><button class="btn p" data-go>Print / save PDF</button></div>`;
      list(); side();
    }
    d.addEventListener('input', e => { if (e.target.id === 'll-q') { q = e.target.value.toLowerCase(); list(); } if (e.target.dataset.q) { const v = Math.max(1, Math.min(999, +e.target.value || 1)); sel.set(e.target.dataset.q, v); const cb = e.target.parentElement.querySelector('input[type=checkbox]'); if (cb) cb.checked = true; list(); side(); } });
    d.addEventListener('change', e => { const t = e.target;
      if (t.id === 'll-src') { src = srcs.find(s => s.k === t.value); rowsCache = null; sel.clear(); q = ''; paint(); }
      else if (t.id === 'll-stock') { pref('stock:' + src.k, t.value); side(); }
      else if (t.id === 'll-bc') { pref('bc', t.checked); side(); } else if (t.id === 'll-from') { pref('from', t.checked); side(); } else if (t.id === 'll-bd') { pref('bd', t.checked); side(); }
      else if (t.dataset.id) { if (t.checked) sel.set(t.dataset.id, +(t.parentElement.querySelector('[data-q]') || {}).value || 1); else sel.delete(t.dataset.id); d.querySelector('#ll-count').textContent = `${[...sel.values()].filter(Boolean).length} chosen`; side(); } });
    d.addEventListener('click', e => { const t = e.target;
      if (t.closest('[data-x]')) d.close();
      else if (t.closest('[data-all]')) { d.querySelectorAll('#ll-list input[type=checkbox]').forEach(c => { sel.set(c.dataset.id, +(c.parentElement.querySelector('[data-q]') || {}).value || 1); c.checked = true; }); d.querySelector('#ll-count').textContent = `${sel.size} chosen`; side(); }
      else if (t.closest('[data-none]')) { sel.clear(); list(); side(); }
      else if (t.dataset.start) { d.querySelector('#ll-start').value = t.dataset.start; side(); }
      else if (t.closest('[data-go]')) { const ls = chosen(); if (!ls.length) { alert('Tick at least one label to print.'); return; } const doc = pdf(ls, st(), opts()); if (!doc) return;
        const fn = `labels-${src.k}-${new Date().toISOString().slice(0, 10)}.pdf`; if (typeof saveFile === 'function') saveFile(fn, doc.output('blob'), `${ls.length} label${ls.length === 1 ? '' : 's'} ready`); else doc.save(fn);
        if (typeof audit === 'function') try { audit('Labels printed', `${ls.length} × ${src.label}`); } catch (x) { } } });
    paint(); d.showModal(); return d;
  }
  // Helpers adapters use to build address lines
  const addrLines = (...xs) => xs.flatMap(x => String(x || '').split(/\n|;\s*/)).map(s => s.trim()).filter(Boolean);
  window.LLBL = { open, pdf, layout, STOCK, bits, barSVG, addrLines, geo };
})();
