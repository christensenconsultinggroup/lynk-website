/* Lynk export: download any list, report or record as PDF, Word (.docx), Excel (.xlsx) or text (.txt).
   - Every table in the app gets an "Export" button: the rows you see (after search and filters) in the format you pick.
   - "Export all records…" (from any Export menu, or Settings) downloads whole record types at once: one Excel workbook
     with a sheet per type, one Word or PDF document, a text file, or for invoices, quotes and purchase orders,
     each document as its own PDF in one .zip.
   Same file in every Lynk app. Uses the app's own saveFile, newDoc/pdfHeader/pdfTable (so PDFs follow Document formats) and toast. */
(function () {
  'use strict';
  const XLSX_URL = 'vendor/xlsx.full.min.js';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const xml = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const say = t => (typeof toast === 'function' ? toast(t) : alert(t));
  const company = () => ((typeof S !== 'undefined' && S.cfg && S.cfg.name) || 'Lynk');
  const stamp = () => new Date().toISOString().slice(0, 10);
  const slug = t => String(t || 'export').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'export';
  const save = (name, blob, msg) => typeof saveFile === 'function' ? saveFile(name, blob, msg || 'Saved ' + name) : (() => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); })();
  let xp = null; const xlsx = () => window.XLSX ? Promise.resolve(window.XLSX) : xp || (xp = new Promise((res, rej) => { const s = document.createElement('script'); s.src = XLSX_URL; s.onload = () => res(window.XLSX); s.onerror = () => { xp = null; rej(new Error('The Excel library did not load. Check your connection.')); }; document.head.append(s); }));

  /* ---------- a small zip writer (stored, no compression) for .docx and bulk PDFs ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function zip(files) { // files: [{name, data: string|Blob|Uint8Array}]
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const f of files) {
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : f.data;
      const nm = enc.encode(f.name), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + data.length;
    }
    const csz = cen.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csz, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }

  /* ---------- writers: each takes sections [{title, head:[...], rows:[[...]]}] ---------- */
  async function toXlsx(secs, name) {
    const X = await xlsx(), wb = X.utils.book_new(), used = new Set();
    for (const s of secs) { let n = String(s.title || 'Sheet').replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 28) || 'Sheet', k = n, i = 2; while (used.has(k.toLowerCase())) k = n.slice(0, 25) + ' ' + i++; used.add(k.toLowerCase());
      const ws = X.utils.aoa_to_sheet([s.head, ...s.rows.map(r => r.map(v => typeof v === 'string' && /^-?\$?[\d,]+(\.\d+)?$/.test(v.trim()) && v.trim().length < 16 ? Number(v.replace(/[$,]/g, '')) : v))]);
      ws['!cols'] = s.head.map((h, j) => ({ wch: Math.min(50, Math.max(8, String(h).length + 2, ...s.rows.slice(0, 200).map(r => String(r[j] ?? '').length + 1))) })); X.utils.book_append_sheet(wb, ws, k); }
    const out = X.write(wb, { bookType: 'xlsx', type: 'array' }); return save(name + '.xlsx', new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  }
  function toTxt(secs, name) {
    const out = [`${company()} · ${stamp()}`, ''];
    for (const s of secs) { const all = [s.head, ...s.rows].map(r => r.map(v => String(v ?? '').replace(/\s+/g, ' ')));
      const w = s.head.map((_, j) => Math.min(40, Math.max(...all.map(r => (r[j] || '').length))));
      const line = r => r.map((v, j) => (v.length > w[j] ? v.slice(0, w[j] - 1) + '…' : v).padEnd(w[j])).join('  ').trimEnd();
      out.push(s.title, '='.repeat(Math.min(80, s.title.length)), line(all[0]), w.map(n => '-'.repeat(n)).join('  '), ...all.slice(1).map(line), `(${s.rows.length} row${s.rows.length === 1 ? '' : 's'})`, ''); }
    return save(name + '.txt', new Blob([out.join('\r\n')], { type: 'text/plain;charset=utf-8' }));
  }
  async function toDocx(secs, name) {
    const land = secs.some(s => s.head.length > 6);
    const cell = (v, b) => `<w:tc><w:p><w:r>${b ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${xml(v)}</w:t></w:r></w:p></w:tc>`;
    const body = [`<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>${xml(company())}</w:t></w:r></w:p><w:p><w:r><w:t>${xml(stamp())}</w:t></w:r></w:p>`,
      ...secs.map(s => `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${xml(s.title)}</w:t></w:r></w:p>
<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="BFC8D0"/><w:bottom w:val="single" w:sz="4" w:color="BFC8D0"/><w:insideH w:val="single" w:sz="4" w:color="DDE3E9"/></w:tblBorders></w:tblPr>
<w:tr><w:trPr><w:tblHeader/></w:trPr>${s.head.map(h => cell(h, true)).join('')}</w:tr>${s.rows.map(r => `<w:tr>${s.head.map((_, j) => cell(r[j], false)).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`)].join('');
    const sect = land ? '<w:sectPr><w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr>' : '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1008" w:right="1008" w:bottom="1008" w:left="1008" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr>';
    const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const blob = await zip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'word/styles.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="${land ? 17 : 19}"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr><w:rPr><w:b/><w:color w:val="0D7A73"/><w:sz w:val="28"/></w:rPr></w:style><w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>` },
      { name: 'word/document.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}${sect}</w:body></w:document>` }]);
    return save(name + '.docx', new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
  }
  function toPdf(secs, name) {
    if (!window.jspdf) return say('The PDF library did not load. Check your connection and reload.');
    const wide = secs.some(s => s.head.length > 6);
    let doc = typeof newDoc === 'function' ? newDoc('report') : new jspdf.jsPDF({ unit: 'in', format: 'letter', orientation: wide ? 'landscape' : 'portrait' });
    if (!doc) return;
    const own = typeof pdfHeader === 'function' && typeof pdfTable === 'function' && pdfTable.length >= 4 && !String(pdfTable).includes('headerMatch');
    secs.forEach((s, i) => {
      if (i) doc.addPage();
      const ws = s.head.map((h, j) => Math.max(String(h).length, ...s.rows.slice(0, 100).map(r => Math.min(40, String(r[j] ?? '').length))) + 2), tot = ws.reduce((a, b) => a + b, 0);
      const cols = s.head.map((h, j) => [h, ws[j] / tot]);
      if (own) { const y = pdfHeader(doc, s.title, `${s.rows.length} row${s.rows.length === 1 ? '' : 's'} · ${stamp()}`); pdfTable(doc, y, cols, s.rows.map(r => s.head.map((_, j) => String(r[j] ?? '')))); return; }
      const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), m = 0.5, tw = W - 2 * m; let y = 0.7;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(s.title, m, y); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(`${company()} · ${stamp()}`, W - m, y, { align: 'right' }); y += 0.35;
      const row = (r, b) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(8); let x = m; const cells = r.map((v, j) => doc.splitTextToSize(String(v ?? ''), cols[j][1] * tw - 0.06)); const h = Math.max(1, ...cells.map(c => c.length)) * 0.14;
        if (y + h > H - 0.5) { doc.addPage(); y = 0.6; } cells.forEach((c, j) => { doc.text(c, x, y); x += cols[j][1] * tw; }); y += h + 0.04; if (b) { doc.setDrawColor(150); doc.line(m, y - 0.08, W - m, y - 0.08); y += 0.04; } };
      row(s.head, true); s.rows.forEach(r => row(s.head.map((_, j) => r[j]), false));
    });
    return save(name + '.pdf', doc.output('blob'));
  }
  const WRITE = { pdf: toPdf, docx: toDocx, xlsx: toXlsx, txt: toTxt };
  const run = async (fmt, secs, name) => { try { if (!secs.length || !secs.some(s => s.rows.length)) return say('Nothing to export'); await WRITE[fmt](secs, name); } catch (e) { console.error(e); say(e.message || 'Could not export'); } };

  /* ---------- tables on screen ---------- */
  function tableData(t) {
    const hr = t.tHead ? t.tHead.rows[t.tHead.rows.length - 1] : t.rows[0]; if (!hr) return null;
    const txt = c => { const x = c.cloneNode(true); x.querySelectorAll('button,select,.lx-bar,svg,input[type=checkbox]').forEach(e => e.remove()); x.querySelectorAll('input').forEach(i => i.replaceWith(document.createTextNode(i.value))); x.querySelectorAll('br,div,p,li').forEach(e => e.insertAdjacentText('beforebegin', ' ')); return x.textContent.replace(/\s+/g, ' ').trim(); };
    const head = [...hr.cells].map(txt), keep = head.map((h, j) => !!h || [...t.tBodies].some(b => [...b.rows].some(r => r.cells[j] && txt(r.cells[j]) && !r.cells[j].querySelector('button'))));
    const rows = [...(t.tBodies.length ? [...t.tBodies].flatMap(b => [...b.rows]) : [...t.rows].slice(1))].filter(r => r !== hr && r.offsetParent !== null && r.cells.length >= Math.min(2, head.length)).map(r => [...r.cells].map(txt));
    return { head: head.filter((_, j) => keep[j]).map((h, j) => h || 'Column ' + (j + 1)), rows: rows.map(r => r.filter((_, j) => keep[j])) };
  }
  const titleFor = t => { const d = t.closest('dialog'); const h = d ? d.querySelector('h2,h3') : null; const card = t.closest('.card'); const ch = card && card.querySelector('h3,h4');
    const page = document.querySelector('section:not([hidden]) h1, .view:not([hidden]) h1, main h1'); const seg = document.querySelector('[aria-selected="true"], .seg .on, .seg button.on');
    return ((h && h.textContent) || (ch && ch.textContent) || [page && page.textContent, seg && seg.textContent].filter(Boolean).join(' · ') || 'Report').replace(/\s+/g, ' ').trim().slice(0, 80); };
  let menu = null;
  function openMenu(btn, fn) {
    closeMenu(); menu = document.createElement('div'); menu.className = 'lx-menu'; menu.setAttribute('role', 'menu');
    menu.innerHTML = [['pdf', 'PDF'], ['docx', 'Word (.docx)'], ['xlsx', 'Excel (.xlsx)'], ['txt', 'Text (.txt)']].map(([k, n]) => `<button type="button" role="menuitem" data-f="${k}">${n}</button>`).join('') + (bulkTypes().length ? '<hr><button type="button" role="menuitem" data-f="bulk">Export all records…</button>' : '');
    (btn.closest('dialog') || document.body).append(menu); const r = btn.getBoundingClientRect(), inDlg = !!btn.closest('dialog');
    menu.style.top = (r.bottom + (inDlg ? 0 : scrollY) + 4) + 'px'; menu.style.left = Math.max(8, Math.min(r.left, innerWidth - 200)) + 'px'; if (inDlg) menu.style.position = 'fixed';
    menu.onclick = e => { const f = e.target.dataset && e.target.dataset.f; if (!f) return; closeMenu(); f === 'bulk' ? window.lynkBulkExport() : fn(f); };
    menu.querySelector('button').focus();
    setTimeout(() => document.addEventListener('click', closeMenu, { once: true }), 0);
  }
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  function addBars(root) {
    for (const t of root.querySelectorAll('table')) {
      if (t.dataset.lx || t.closest('.lx-no, .dfm, #lynk-desk, .cal, .lx-menu') || t.rows.length < 2) continue;
      if (![...t.rows].some(r => r.cells.length > 1 && !(r.parentElement && r.parentElement.tagName === 'THEAD'))) continue; // only an empty-state row so far
      t.dataset.lx = '1';
      const host = t.parentElement && t.parentElement.children.length === 1 && t.parentElement !== document.body && !/^(TD|TH)$/.test(t.parentElement.tagName) ? t.parentElement : t;
      if (host.previousElementSibling && host.previousElementSibling.classList.contains('lx-bar')) continue;
      const bar = document.createElement('div'); bar.className = 'lx-bar';
      bar.innerHTML = '<button type="button" class="lx-btn" aria-haspopup="menu"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14"/></svg> Export</button>';
      bar.querySelector('button').onclick = e => { e.stopPropagation(); openMenu(e.currentTarget, f => { const d = tableData(t); if (!d) return; const ti = titleFor(t); run(f, [{ title: ti, ...d }], `${slug(ti)}-${stamp()}`); }); };
      host.before(bar);
    }
  }
  let pend = 0; new MutationObserver(() => { if (pend) return; pend = requestAnimationFrame(() => { pend = 0; addBars(document.body); }); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- bulk: whole record types ---------- */
  const NICE = { items: 'Items and catalogue', lots: 'Lots', customers: 'Customers', vendors: 'Vendors', suppliers: 'Suppliers', invoices: 'Invoices', bills: 'Bills', pos: 'Purchase orders', sos: 'Sales orders', quotes: 'Quotes', ships: 'Shipments', moves: 'Stock movements', staff: 'Staff', patients: 'Patients', rxs: 'Prescriptions', drugs: 'Drugs', appts: 'Appointments', envelopes: 'Envelopes', clients: 'Clients', accounts: 'Chart of accounts', journal: 'Journal entries', payments: 'Payments' };
  const SKIP = /^(cfg|audit|aud|log|logs|sigs|tmp|ui|seq|meta|undo|hist|cache|_.*)$/i;
  function bulkTypes() {
    if (typeof S === 'undefined' || !S) return [];
    return Object.keys(S).filter(k => !SKIP.test(k) && S[k] && typeof S[k] === 'object' && !Array.isArray(S[k])).map(k => [k, Object.values(S[k]).filter(v => v && typeof v === 'object' && !Array.isArray(v))]).filter(([, v]) => v.length).map(([k, v]) => ({ k, n: v.length, label: NICE[k] || k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()) }));
  }
  const look = { customerId: k => (S.customers || {})[k], vendorId: k => (S.vendors || {})[k], supplierId: k => (S.vendors || S.suppliers || {})[k], itemId: k => (S.items || {})[k], patientId: k => (S.patients || {})[k], drugId: k => (S.drugs || {})[k], clientId: k => (S.clients || {})[k] };
  function flat(k) {
    const recs = Object.values(S[k]).filter(v => v && typeof v === 'object'), cols = [];
    for (const r of recs.slice(0, 500)) for (const [f, v] of Object.entries(r)) if (!cols.includes(f) && (v == null || ['string', 'number', 'boolean'].includes(typeof v)) && !(typeof v === 'string' && /^data:/.test(v)) && !/^(h|prev|seq|sig|hash|pin|pw|pass|secret|token)$/i.test(f)) cols.push(f);
    const pri = ['no', 'name', 'date', 'status']; cols.sort((a, b) => (pri.indexOf(a) + 1 || 99) - (pri.indexOf(b) + 1 || 99)); const show = cols.filter(c => c !== 'id').slice(0, 40);
    const label = c => c.replace(/Id$/, '').replace(/([A-Z])/g, ' $1').replace(/^./, x => x.toUpperCase());
    const val = (r, c) => { const v = r[c]; if (look[c] && v) { const o = look[c](v); return o ? (o.name || o.no || [o.first, o.last].filter(Boolean).join(' ') || v) : v; } if (typeof v === 'number' && /^(t|at|created|updated|sent|shipped|picked|checked)$/i.test(c) && v > 1e12) return new Date(v).toISOString().slice(0, 16).replace('T', ' '); if (typeof v === 'boolean') return v ? 'Yes' : 'No'; return v ?? ''; };
    const lines = recs.some(r => Array.isArray(r.lines)) ? ' (lines are in the Excel sheet "' + (NICE[k] || k) + ' lines")' : '';
    return { head: show.map(label), rows: recs.map(r => show.map(c => val(r, c))), lines: lines && { head: ['Document', 'Item', 'Qty', 'Price', 'Description'], rows: recs.flatMap(r => (r.lines || []).map(l => [r.no || r.id, l.itemId && look.itemId(l.itemId) ? look.itemId(l.itemId).name : (l.item || l.desc || ''), l.qty ?? '', l.price ?? '', l.desc || l.description || ''])) } };
  }
  const DOCS = () => ({ invoices: window.invPdf && (r => invPdf(r)), quotes: window.sqPdf && (r => sqPdf(r)), pos: window.poPdf && (r => poPdf(r)), ships: window.slipPdf && (r => slipPdf(r)) });
  async function capture(fn) { const orig = window.saveFile; let got = null; window.saveFile = async (name, data) => { got = { name, data }; return true; }; try { await fn(); } catch (e) { console.error(e); } finally { window.saveFile = orig; } return got; }
  window.lynkBulkExport = function () {
    const types = bulkTypes(); if (!types.length) return say('There are no records to export yet');
    const docs = DOCS(), d = document.createElement('dialog'); d.className = 'lx-dlg'; d.setAttribute('aria-labelledby', 'lx-h');
    d.innerHTML = `<form method="dialog"><h2 id="lx-h">Export records</h2><p class="lx-note">Pick what to include and a format. Excel gets one sheet per type; Word, PDF and text get one section per type.</p>
      <div class="lx-row"><button type="button" data-all="1">Select all</button><button type="button" data-all="0">Clear</button></div>
      <div class="lx-types">${types.map(t => `<label><input type="checkbox" value="${esc(t.k)}"${/^(items|customers|invoices|patients|clients|envelopes)$/.test(t.k) ? ' checked' : ''}> ${esc(t.label)} <span>${t.n}</span></label>`).join('')}</div>
      <fieldset><legend>Format</legend>${[['xlsx', 'Excel workbook (.xlsx)'], ['docx', 'Word (.docx)'], ['pdf', 'PDF'], ['txt', 'Text (.txt)'], ...(Object.values(docs).some(Boolean) ? [['zip', 'Each invoice, quote, purchase order or packing slip as its own PDF (.zip)']] : [])].map(([k, n], i) => `<label><input type="radio" name="lxf" value="${k}"${i ? '' : ' checked'}> ${n}</label>`).join('')}</fieldset>
      <p class="lx-note" id="lx-s" role="status"></p><div class="lx-row"><button type="button" class="lx-go">Export</button><button value="x">Close</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener('close', () => d.remove());
    d.querySelectorAll('[data-all]').forEach(b => b.onclick = () => d.querySelectorAll('.lx-types input').forEach(i => i.checked = b.dataset.all === '1'));
    d.querySelector('.lx-go').onclick = async () => {
      const ks = [...d.querySelectorAll('.lx-types input:checked')].map(i => i.value), f = d.querySelector('input[name=lxf]:checked').value, st = d.querySelector('#lx-s');
      if (!ks.length) return st.textContent = 'Pick at least one type';
      const go = d.querySelector('.lx-go'); go.disabled = true;
      try {
        if (f === 'zip') { const files = []; for (const k of ks) { const fn = docs[k]; if (!fn) continue; const recs = Object.values(S[k]); let i = 0; for (const r of recs) { st.textContent = `Making ${NICE[k] || k} ${++i} of ${recs.length}…`; const g = await capture(() => fn(r)); if (g && g.data) files.push({ name: `${k}/${g.name}`, data: g.data }); } }
          if (!files.length) st.textContent = 'None of the chosen types has documents to make. Choose invoices, quotes, purchase orders or shipments.'; else { st.textContent = 'Zipping…'; await save(`${slug(company())}-documents-${stamp()}.zip`, await zip(files), `Saved ${files.length} PDFs in one .zip`); st.textContent = `${files.length} PDFs saved`; } }
        else { const secs = []; for (const k of ks) { const t = types.find(x => x.k === k), x = flat(k); secs.push({ title: t.label, head: x.head, rows: x.rows }); if (x.lines && f === 'xlsx' && x.lines.rows.length) secs.push({ title: t.label + ' lines', ...x.lines }); }
          await run(f, secs, `${slug(company())}-${ks.length === 1 ? slug(ks[0]) : 'records'}-${stamp()}`); st.textContent = 'Done'; }
      } catch (e) { st.textContent = e.message || 'Could not export'; } finally { go.disabled = false; }
    };
  };
  const css = document.createElement('style');
  css.textContent = `.lx-bar{display:flex;justify-content:flex-end;margin:4px 0}.lx-btn{display:inline-flex;align-items:center;gap:5px;font:inherit;font-size:13px;font-weight:600;color:var(--pr,#0d7a73);background:transparent;border:1px solid currentColor;border-radius:8px;padding:3px 10px;cursor:pointer;min-height:30px}
.lx-btn:hover{background:rgba(13,122,115,.08)}.lx-btn:focus-visible,.lx-menu button:focus-visible{outline:3px solid #34d1bf;outline-offset:2px}
.lx-menu{position:absolute;z-index:9999;background:#fff;border:1px solid #cdd5dd;border-radius:10px;box-shadow:0 10px 30px rgba(10,30,50,.18);padding:6px;min-width:190px}.lx-menu button{display:block;width:100%;text-align:left;font:inherit;font-size:14px;border:0;background:none;padding:8px 10px;border-radius:6px;cursor:pointer;color:#14263a}.lx-menu button:hover{background:#eef4f6}.lx-menu hr{border:0;border-top:1px solid #e3e8ed;margin:4px 0}
.lx-dlg{max-width:620px;width:calc(100vw - 32px);border:0;border-radius:16px;padding:22px;color:#14263a;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}.lx-dlg::backdrop{background:rgba(9,40,46,.6)}.lx-dlg h2{margin:0 0 4px}.lx-note{color:#5b6b7a;font-size:14px}
.lx-types{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:4px 12px;max-height:40vh;overflow:auto;border:1px solid #e3e8ed;border-radius:10px;padding:10px;margin:8px 0}.lx-types span{color:#8796a5;font-size:12px}.lx-dlg fieldset{border:0;padding:0;margin:10px 0}.lx-dlg legend{font-weight:700;margin-bottom:4px}.lx-dlg fieldset label{display:block;margin:3px 0}
.lx-row{display:flex;gap:8px;flex-wrap:wrap}.lx-dlg button{font:inherit;font-weight:600;border:1px solid #0d7a73;border-radius:10px;padding:7px 14px;background:#fff;color:#0d7a73;cursor:pointer;min-height:40px}.lx-dlg .lx-go{background:#0d7a73;color:#fff}
@media print{.lx-bar{display:none}}`;
  document.head.append(css);
  window.lynkExport = { run, zip, tableData };
})();
