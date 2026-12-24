/* Lynk templates: every document as an editable Word (.docx) or Excel (.xlsx) file, as well as PDF.
   - The PDF preview gets "Word" and "Excel" buttons. Invoices, credit notes, estimates, receipts, purchase orders,
     bills, statements and letters come out as real Word tables and Excel rows. Any other PDF (reports, pay stubs,
     CPA templates, tax forms) is converted from its text, line by line.
   - Settings → Templates: download a starter Word or Excel template with {{fields}}, change it in Word or Excel,
     and upload it back. From then on the Word or Excel copy of that kind of document fills your file.
   - Letters (payment reminder, final notice, thank-you, welcome) have wording you can edit in the app.
   Limits: an uploaded PDF cannot be used as a template (PDF is not an editable format); Excel formulas below an
   item row are not re-pointed when rows are added; a {{field}} must sit in one paragraph or cell.
   Same file in Lynk Books and Lynk Supply. */
(function () {
  'use strict';
  if (window.LYNK_TPL) return;
  const APP = /Books/i.test(document.title) ? 'books' : /Supply/i.test(document.title) ? 'supply' : 'other';
  const XLSX_URL = 'vendor/xlsx.full.min.js';
  const PDFJS = 'vendor/pdf.min.js', WORKER = 'vendor/pdf.worker.min.js';
  const C = () => (typeof S !== 'undefined' && S.cfg) || {};
  /* Lynk Pharmacy, Clinic and Sign describe their own documents and letters in window.LYNK_TPL_APP (tpl-app.js) */
  const APPX = () => window.LYNK_TPL_APP || null;
  const say = t => typeof toast === 'function' ? toast(t) : null;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const unx = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
  const slug = t => String(t || '').toLowerCase().replace(/#/g, ' number').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const fname = t => String(t || 'document').replace(/\.pdf$/i, '').replace(/[^\w.-]+/g, '-');
  const load = (url, test) => test() ? Promise.resolve(test()) : new Promise((res, rej) => { const s = document.createElement('script'); s.src = url; s.onload = () => res(test()); s.onerror = () => rej(new Error('Could not load ' + url)); document.head.append(s); });
  const xlsx = () => load(XLSX_URL, () => window.XLSX);
  const pdfjs = () => load(PDFJS, () => window.pdfjsLib).then(p => { if (!p.GlobalWorkerOptions.workerSrc) p.GlobalWorkerOptions.workerSrc = WORKER; return p; });
  const save = (name, blob, msg) => { if (typeof saveFile === 'function') return saveFile(name, blob, msg); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); };
  const b64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const MIME = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

  /* ---------- zip: read (stored or deflated) and write (stored) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zipWrite(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const f of files) {
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, nm = enc.encode(f.name), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + data.length;
    }
    const csz = cen.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csz, true); e.setUint32(16, off, true);
    return [...parts, ...cen, new Uint8Array(e.buffer)];
  }
  async function inflate(u8) {
    if (typeof DecompressionStream !== 'function') throw new Error('This browser cannot open compressed Office files. Use a current Chrome, Edge, Firefox or Safari.');
    const ds = new DecompressionStream('deflate-raw'); const out = new Blob([u8]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(out).arrayBuffer());
  }
  async function zipRead(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('This is not a Word or Excel file');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [], dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u8.subarray(ds, ds + csz);
      out.push({ name, data: meth === 0 ? raw.slice() : meth === 8 ? await inflate(raw) : null });
    }
    return out;
  }
  const txt = u8 => new TextDecoder().decode(u8), enc8 = s => new TextEncoder().encode(s);

  /* ---------- document model ---------- */
  const COLDEF = [['line', '#'], ['item', 'Item'], ['desc', 'Description'], ['code', 'Code'], ['din', 'DIN'], ['upc', 'UPC'], ['hs', 'HS code'], ['lot', 'Lot'], ['exp', 'Expiry'], ['unit', 'Unit'], ['qty', 'Qty'], ['price', 'Unit price'], ['disc', 'Disc %'], ['tax', 'Tax'], ['amount', 'Amount']];
  const LINEKEYS = COLDEF.map(c => c[0]), ROWKEYS = LINEKEYS.filter(k => k !== 'tax' && k !== 'disc');
  const TOTL = [['sub', 'Subtotal', 'subtotal'], ['disc', 'Discount', 'discount'], ['ship', 'Shipping', 'shipping'], ['tax', 'Tax', 'tax'], ['total', 'Total', 'total'], ['paid', 'Paid', 'paid'], ['balance', 'Balance due', 'balance']];
  function company() { const c = C(); return { name: c.name || 'Your company', addr: c.addr || '', phone: c.phone || '', email: c.email || '' }; }
  function bankText() { const p = C().pay || {}; if (p.on === false) return ''; const f = [['bank', 'Bank'], ['holder', 'Account name'], ['transit', 'Transit'], ['inst', 'Institution'], ['account', 'Account'], ['routing', 'Routing (ABA)'], ['swift', 'SWIFT / BIC'], ['iban', 'IBAN'], ['etr', 'Interac e-Transfer']]; const l = f.filter(([k]) => p[k]).map(([k, n]) => `${n}: ${p[k]}`); return l.length ? [(p.title || 'Payment details'), ...l].join('\n') : ''; }
  function norm(o) {
    const items = (o.items || []).map((x, i) => ({ line: String(i + 1), ...x }));
    const cols = o.cols || COLDEF.filter(([k]) => k !== 'line' && items.some(x => String(x[k] ?? '').trim()));
    let totals = o.totals || [];
    if (!Array.isArray(totals)) totals = TOTL.filter(([k]) => totals[k] != null && totals[k] !== '').map(([k, n]) => [n, totals[k]]);
    return { key: o.key || o.kind || 'invoice', title: o.title || 'Document', info: (o.info || []).filter(x => x && x[1] !== '' && x[1] != null), info2: (o.info2 || []).filter(x => x && x[1] !== '' && x[1] != null),
      parties: o.parties || [], cols, items, totals, notes: (o.notes || []).filter(Boolean), pay: o.pay ? bankText() : '', letter: o.letter || null, sign: o.sign ? (C().signName || '') : null, co: o.co || company() };
  }
  /* the {{fields}} a template can use */
  function fields(m) {
    const F = { company: m.co.name, company_address: m.co.addr, company_phone: m.co.phone, company_email: m.co.email, title: m.title, today: typeof fmtDate === 'function' && typeof today === 'function' ? fmtDate(today()) : new Date().toLocaleDateString(), notes: m.notes.join('\n'), bank_details: m.pay || bankText(), body: (m.letter || []).join('\n\n') };
    const kv = [...m.info, ...m.info2]; for (const [k, v] of kv) { const s = slug(k); if (s && F[s] == null) F[s] = String(v ?? ''); }
    if (m.info[0]) F.number = String(m.info[0][1] ?? '');
    const find = re => (kv.find(([k]) => re.test(k)) || [])[1]; F.date = F.date || find(/date/i) || F.today; F.due_date = F.due_date || find(/due|valid|required/i) || ''; F.terms = F.terms || find(/terms/i) || '';
    m.parties.forEach((p, i) => { const s = slug(p[0]); F['party' + (i + 1)] = p[1] || ''; F['party' + (i + 1) + '_address'] = p[2] || ''; if (s) { F[s] = p[1] || ''; F[s + '_address'] = p[2] || ''; } });
    F.bill_to = F.bill_to ?? F.party1 ?? ''; F.bill_to_address = F.bill_to_address ?? F.party1_address ?? ''; F.ship_to = F.ship_to ?? F.party2 ?? ''; F.ship_to_address = F.ship_to_address ?? F.party2_address ?? '';
    for (const [k, n, f] of TOTL) F[f] = String((m.totals.find(t => t[0] === n) || [])[1] ?? '');
    for (const [n, v] of m.totals) { const s = slug(n); if (F[s] == null || F[s] === '') F[s] = String(v ?? ''); }
    F.signature_name = m.sign || C().signName || '';
    return F;
  }
  const FIELD_HELP = [['company, company_address, company_phone, company_email', 'Your details from Settings'], ['title, number, date, due_date, terms', 'The document heading'], ['bill_to, bill_to_address, ship_to, ship_to_address', 'The parties (also supplier, prepared_for, customer…)'], ['subtotal, discount, shipping, tax, total, paid, balance', 'Totals'], ['notes, bank_details, signature_name, today', 'Other'], ['body', 'Letters: the wording set in the app'], ['In the item row: line, item, desc, code, din, upc, hs, lot, exp, unit, qty, price, disc, tax, amount', 'The row is repeated once for every item']];

  /* ---------- Word: build from a model ---------- */
  const W = {
    run: (t, o = {}) => String(t ?? '').split('\n').map((s, i) => `${i ? '<w:r><w:br/></w:r>' : ''}<w:r><w:rPr>${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}${o.c ? `<w:color w:val="${o.c}"/>` : ''}${o.sz ? `<w:sz w:val="${o.sz * 2}"/>` : ''}</w:rPr><w:t xml:space="preserve">${xe(s)}</w:t></w:r>`).join(''),
    p: (t, o = {}) => `<w:p><w:pPr>${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}<w:spacing w:after="${o.after ?? 60}"/></w:pPr>${W.run(t, o)}</w:p>`,
    cell: (content, o = {}) => `<w:tc><w:tcPr><w:tcW w:w="${o.w || 0}" w:type="dxa"/>${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}</w:tcPr>${content || '<w:p/>'}</w:tc>`,
    table: (rows, o = {}) => { const bd = o.border ? `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => `<w:${s} w:val="single" w:sz="4" w:color="${o.bc || 'B7C0C9'}"/>`).join('')}</w:tblBorders>` : '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
      const ws = o.widths || []; return `<w:tbl><w:tblPr><w:tblW w:w="${ws.reduce((a, b) => a + b, 0) || 5000}" w:type="${ws.length ? 'dxa' : 'pct'}"/>${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}${bd}<w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${ws.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`; },
    tr: (cells, head) => `<w:tr>${head ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${cells.join('')}</w:tr>`
  };
  function accent(key) { try { const a = window.LYNK_DOCS && LYNK_DOCS.styleFor(key === 'payment' || key === 'receipt' || key === 'statement' || key === 'bill' || /^l_/.test(key) ? 'invoice' : key).accent; return String(a || '#0A7068').replace('#', '').toUpperCase(); } catch (e) { return '0A7068'; } }
  function docxBody(m) {
    const ac = accent(m.key), out = [], TW = 9600, grey = '5F6872';
    out.push(W.table([W.tr([W.cell(W.p(m.co.name, { b: 1, sz: 14, c: ac, after: 20 }) + W.p([m.co.addr, [m.co.phone, m.co.email].filter(Boolean).join(' · ')].filter(Boolean).join('\n'), { sz: 9, c: grey }), { w: 5600 }),
      W.cell(W.p(m.title.toUpperCase(), { b: 1, sz: 20, c: ac, jc: 'right', after: 40 }) + (m.info.length ? W.p(m.info.map(([k, v]) => `${k} ${v}`).join('\n'), { sz: 9, jc: 'right' }) : ''), { w: 4000 })])], { widths: [5600, 4000] }));
    out.push(W.p('', { after: 120 }));
    if (m.parties.length || m.info2.length) {
      const cells = m.parties.map(p => W.cell(W.p(String(p[0]).toUpperCase(), { b: 1, sz: 8, c: ac, after: 20 }) + W.p(p[1] || '', { b: 1, after: 0 }) + W.p(p[2] || '', { sz: 9, c: grey }), { w: Math.floor(TW / (m.parties.length + (m.info2.length ? 1 : 0))) }));
      if (m.info2.length) cells.push(W.cell(m.info2.map(([k, v]) => W.p(`${k}: ${v}`, { sz: 9, after: 0 })).join(''), { w: Math.floor(TW / (m.parties.length + 1)) }));
      out.push(W.table([W.tr(cells)], { widths: cells.map(() => Math.floor(TW / cells.length)) }), W.p('', { after: 120 }));
    }
    if (m.cols.length) {
      const big = ['item', 'desc'], n = m.cols.length, wb = m.cols.filter(c => big.includes(c[0])).length || 1, small = 1000, wbig = Math.max(1600, Math.floor((TW - small * (n - wb)) / wb));
      const ws = m.cols.map(c => big.includes(c[0]) ? wbig : small), right = k => ['qty', 'price', 'amount', 'disc', 'tax', 'line'].includes(k);
      const rows = [W.tr(m.cols.map((c, i) => W.cell(W.p(c[1], { b: 1, sz: 9, jc: right(c[0]) ? 'right' : 'left', after: 0 }), { w: ws[i], fill: 'E6F0EF' })), true),
        ...m.items.map(x => W.tr(m.cols.map((c, i) => W.cell(W.p(x[c[0]] ?? '', { sz: 9, jc: right(c[0]) ? 'right' : 'left', after: 0 }), { w: ws[i] }))))];
      out.push(W.table(rows, { widths: ws, border: 1 }));
    }
    if (m.totals.length) { out.push(W.p('', { after: 60 })); out.push(W.table(m.totals.map(([k, v]) => { const strong = /^(total|balance)/i.test(k); return W.tr([W.cell(W.p(k, { b: strong, sz: 10, after: 0 }), { w: 2200, fill: strong ? 'E6F0EF' : '' }), W.cell(W.p(v, { b: strong, sz: 10, jc: 'right', after: 0 }), { w: 1800, fill: strong ? 'E6F0EF' : '' })]); }), { widths: [2200, 1800], jc: 'right', border: 1 })); }
    if (m.letter) { out.push(W.p('', { after: 120 })); for (const para of m.letter) out.push(W.p(para, { sz: 11, after: 160 })); }
    if (m.notes.length) { out.push(W.p('NOTES', { b: 1, sz: 8, c: ac, after: 20 })); out.push(W.p(m.notes.join('\n'), { sz: 9, after: 120 })); }
    if (m.pay) out.push(W.p(m.pay, { sz: 9, after: 120 }));
    if (m.sign != null) out.push(W.p('\n\n______________________________\n' + (m.sign || 'Authorized signature'), { sz: 9, c: grey }));
    return out.join('');
  }
  function docxPackage(bodyXml) {
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${bodyXml}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="20"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
    return new Blob(zipWrite([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'word/document.xml', data: doc }, { name: 'word/styles.xml', data: styles }]), { type: MIME.docx });
  }

  /* ---------- Excel: build from a model ---------- */
  async function xlsxFromModel(m) {
    const X = await xlsx(), A = [];
    A.push([m.co.name], [[m.co.addr, m.co.phone, m.co.email].filter(Boolean).join(' · ')], [], [m.title.toUpperCase()]);
    for (const [k, v] of [...m.info, ...m.info2]) A.push([k, v]);
    if (m.parties.length) { A.push([]); A.push(m.parties.map(p => p[0])); A.push(m.parties.map(p => p[1] || '')); const ad = m.parties.map(p => String(p[2] || '').split('\n')); for (let i = 0; i < Math.max(0, ...ad.map(a => a.length)); i++) A.push(ad.map(a => a[i] || '')); }
    if (m.cols.length) { A.push([]); A.push(m.cols.map(c => c[1])); for (const x of m.items) A.push(m.cols.map(c => cellVal(x[c[0]]))); }
    if (m.totals.length) { A.push([]); const off = Math.max(0, m.cols.length - 2); for (const [k, v] of m.totals) A.push([...Array(off).fill(''), k, cellVal(v)]); }
    if (m.letter) { A.push([]); for (const p of m.letter) A.push([p]); }
    if (m.notes.length) { A.push([]); A.push(['Notes']); for (const n of m.notes) A.push([n]); }
    if (m.pay) { A.push([]); for (const l of m.pay.split('\n')) A.push([l]); }
    const ws = X.utils.aoa_to_sheet(A); const n = Math.max(2, m.cols.length, ...A.map(r => r.length));
    ws['!cols'] = Array.from({ length: n }, (_, i) => ({ wch: i === 0 ? 34 : (m.cols[i] && ['item', 'desc'].includes(m.cols[i][0]) ? 34 : 14) }));
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, m.title.slice(0, 31).replace(/[\\/?*[\]:]/g, ' ') || 'Document');
    return new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: MIME.xlsx });
  }
  const cellVal = v => { const s = String(v ?? ''); return /^-?\d+(\.\d+)?$/.test(s.trim()) ? +s : s; };

  /* ---------- any other PDF: rebuild from its text ---------- */
  async function pdfLines(blob) {
    const lib = await pdfjs(), pdf = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise, pages = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const pg = await pdf.getPage(p), tc = await pg.getTextContent(), rows = [];
      for (const it of tc.items) { if (!it.str || !it.str.trim()) continue; const y = it.transform[5], x = it.transform[4]; let r = rows.find(r => Math.abs(r.y - y) < 2.5); if (!r) rows.push(r = { y, its: [] }); r.its.push({ x, w: it.width, s: it.str }); }
      rows.sort((a, b) => b.y - a.y);
      pages.push(rows.map(r => { r.its.sort((a, b) => a.x - b.x); const cells = []; let last = null; for (const t of r.its) { if (last && t.x - (last.x + last.w) < 9) { last.s += (t.x - (last.x + last.w) > 1.5 ? ' ' : '') + t.s; last.w = t.x + t.w - last.x; } else cells.push(last = { ...t }); } return cells.map(c => c.s.trim()); }));
    }
    return pages;
  }
  async function docxFromPdf(blob, title) {
    const pages = await pdfLines(blob), out = [];
    pages.forEach((lines, pi) => {
      if (pi) out.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
      let tbl = [];
      const flush = () => { if (!tbl.length) return; const n = Math.max(...tbl.map(r => r.length)), w = Math.floor(9600 / n); out.push(W.table(tbl.map((r, i) => W.tr(Array.from({ length: n }, (_, k) => W.cell(W.p(r[k] || '', { sz: 9, after: 0, b: i === 0 }), { w })))), { widths: Array(n).fill(w), border: 1 })); out.push(W.p('', { after: 60 })); tbl = []; };
      lines.forEach((cells, i) => { if (cells.length >= 2) tbl.push(cells); else { flush(); out.push(W.p(cells[0] || '', { sz: i === 0 && pi === 0 ? 14 : 10, b: i === 0 && pi === 0 })); } });
      flush();
    });
    return docxPackage(out.join(''));
  }
  async function xlsxFromPdf(blob, title) {
    const X = await xlsx(), pages = await pdfLines(blob), wb = X.utils.book_new();
    pages.forEach((lines, i) => { const ws = X.utils.aoa_to_sheet(lines.map(r => r.map(cellVal))); ws['!cols'] = Array.from({ length: Math.max(1, ...lines.map(r => r.length)) }, (_, k) => ({ wch: k === 0 ? 36 : 16 })); X.utils.book_append_sheet(wb, ws, pages.length > 1 ? 'Page ' + (i + 1) : 'Document'); });
    return new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: MIME.xlsx });
  }

  /* ---------- your own Word or Excel template ---------- */
  const FIELD_RE = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi;
  const hasLineField = s => { let m; FIELD_RE.lastIndex = 0; while ((m = FIELD_RE.exec(s))) if (ROWKEYS.includes(m[1].toLowerCase())) return true; return false; };
  function fillWordXml(xml, F, items) {
    /* a {{field}} that Word split across several runs is joined into the first run of its paragraph */
    xml = xml.replace(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g, p => {
      const ts = [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)]; const all = ts.map(t => t[1]).join('');
      if (!/\{\{/.test(all) || ts.length < 2) return p; let first = true;
      return p.replace(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g, () => { if (first) { first = false; return `<w:t xml:space="preserve">${all}</w:t>`; } return '<w:t></w:t>'; });
    });
    const put = (s, V) => s.replace(FIELD_RE, (m, k) => { const v = V[k.toLowerCase()]; return v == null ? '' : xe(v).replace(/\n/g, '</w:t><w:br/><w:t xml:space="preserve">'); }).replace(/<w:t>([^<]*\s)<\/w:t>|<w:t>(\s[^<]*)<\/w:t>/g, (m, a, b) => `<w:t xml:space="preserve">${a ?? b}</w:t>`);
    xml = xml.replace(/<w:tr\b[^>]*>[\s\S]*?<\/w:tr>/g, tr => hasLineField(tr) ? items.map(x => put(tr, { ...F, ...lineVals(x) })).join('') : tr);
    return put(xml, F);
  }
  const lineVals = x => ({ ...Object.fromEntries(LINEKEYS.map(k => [k, ''])), ...Object.fromEntries(Object.entries(x).map(([k, v]) => [k, String(v ?? '')])) });
  async function fillDocx(u8, m) {
    const files = await zipRead(u8), F = fields(m);
    for (const f of files) if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(f.name) && f.data) f.data = enc8(fillWordXml(txt(f.data), F, m.items));
    return new Blob(zipWrite(files.filter(f => f.data)), { type: MIME.docx });
  }
  const colN = s => s.split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
  const colL = n => { let s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
  async function fillXlsx(u8, m) {
    const files = await zipRead(u8), F = fields(m), ssf = files.find(f => f.name === 'xl/sharedStrings.xml');
    const SS = ssf ? [...txt(ssf.data).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(x => unx([...x[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(t => t[1]).join(''))) : [];
    const cellText = c => { const t = (c.match(/\bt="(\w+)"/) || [])[1]; if (t === 's') { const v = (c.match(/<v>(\d+)<\/v>/) || [])[1]; return v != null ? SS[+v] : null; } if (t === 'str') { const v = (c.match(/<v>([\s\S]*?)<\/v>/) || [])[1]; return v != null ? unx(v) : null; } if (t === 'inlineStr') return unx([...c.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')); return null; };
    const setCell = (c, ref, V) => { const s = cellText(c); if (s == null || !/\{\{/.test(s) || /<f>/.test(c)) return c.replace(/\br="[A-Z]+\d+"/, `r="${ref}"`);
      const val = s.replace(FIELD_RE, (mm, k) => V[k.toLowerCase()] ?? ''); const st = (c.match(/\bs="(\d+)"/) || [])[1];
      return /^-?\d+(\.\d+)?$/.test(val.trim()) ? `<c r="${ref}"${st ? ` s="${st}"` : ''}><v>${val.trim()}</v></c>` : `<c r="${ref}"${st ? ` s="${st}"` : ''} t="inlineStr"><is><t xml:space="preserve">${xe(val)}</t></is></c>`; };
    for (const f of files) {
      if (!/^xl\/worksheets\/sheet\d+\.xml$/.test(f.name) || !f.data) continue;
      let x = txt(f.data); const sd = x.match(/<sheetData>([\s\S]*?)<\/sheetData>/); if (!sd) continue;
      let shift = 0, at = null; const rows = [];
      for (const r of sd[1].matchAll(/<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)) {
        const row = r[0], rn = +(row.match(/\br="(\d+)"/) || [])[1]; const cells = [...row.matchAll(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)].map(c => c[0]);
        const texts = cells.map(cellText).filter(Boolean).join(' ');
        const emit = (n, V) => { const open = row.match(/^<row\b[^>]*?>/)[0].replace(/\br="\d+"/, `r="${n}"`).replace(/\/>$/, '>'); return open + cells.map(c => { const col = (c.match(/\br="([A-Z]+)\d+"/) || [])[1] || 'A'; return setCell(c, col + n, V); }).join('') + '</row>'; };
        if (at == null && hasLineField(texts)) { at = rn; m.items.forEach((it, i) => rows.push(emit(rn + i, { ...F, ...lineVals(it) }))); shift = m.items.length - 1; continue; }
        rows.push(emit(rn + (at != null && rn > at ? shift : 0), F));
      }
      x = x.replace(sd[0], `<sheetData>${rows.join('')}</sheetData>`);
      if (at != null && shift) x = x.replace(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"\/>/g, (mm, a, r1, b, r2) => `<mergeCell ref="${a}${+r1 > at ? +r1 + shift : r1}:${b}${+r2 > at ? +r2 + shift : r2}"/>`).replace(/<dimension ref="[^"]*"\/>/, '');
      f.data = enc8(x);
    }
    return new Blob(zipWrite(files.filter(f => f.data)), { type: MIME.xlsx });
  }

  /* ---------- starter templates with {{fields}} ---------- */
  const KIND_COLS = { payment: ['item', 'amount'], po: ['item', 'code', 'qty', 'price', 'amount'], bill: ['item', 'qty', 'price', 'amount'], statement: ['date', 'item', 'due', 'amount'] };
  function starterModel(k) {
    const K = kindOf(k); if (K.starter) return norm(K.starter()); const cols = (KIND_COLS[k] || ['item', 'desc', 'lot', 'exp', 'qty', 'price', 'disc', 'tax', 'amount']).map(c => COLDEF.find(d => d[0] === c) || [c, c[0].toUpperCase() + c.slice(1)]);
    if (K.letter) return norm({ key: k, title: K.n, co: { name: '{{company}}', addr: '{{company_address}}', phone: '{{company_phone}}', email: '{{company_email}}' }, info: [['Date', '{{date}}']], parties: [['To', '{{customer}}', '{{customer_address}}']], letter: ['{{body}}'], sign: true });
    const it = Object.fromEntries(cols.map(c => [c[0], `{{${c[0]}}}`]));
    return norm({ key: k, title: K.n, co: { name: '{{company}}', addr: '{{company_address}}', phone: '{{company_phone}}', email: '{{company_email}}' },
      info: [['Number', '{{number}}'], ['Date', '{{date}}'], ...(k === 'statement' || k === 'payment' ? [] : [['Due date', '{{due_date}}'], ['Terms', '{{terms}}']])],
      parties: k === 'po' || k === 'bill' ? [['Supplier', '{{supplier}}', '{{supplier_address}}']] : [['Bill to', '{{bill_to}}', '{{bill_to_address}}'], ...(['invoice', 'credit', 'receipt'].includes(k) ? [['Ship to', '{{ship_to}}', '{{ship_to_address}}']] : [])],
      cols, items: [it], totals: k === 'statement' ? [['Total due', '{{total}}']] : k === 'payment' ? [['Amount received', '{{total}}']] : [['Subtotal', '{{subtotal}}'], ['Discount', '{{discount}}'], ['Tax', '{{tax}}'], ['Total', '{{total}}'], ...(['invoice', 'receipt'].includes(k) ? [['Paid', '{{paid}}'], ['Balance due', '{{balance}}']] : [])],
      notes: ['{{notes}}'], pay: false, sign: true });
  }

  /* ---------- letters ---------- */
  const LETTERS = {
    l_reminder: { n: 'Payment reminder', b: 'Dear {contact},\n\nThis is a friendly reminder that {overdue_count} invoice(s) on your account are past due, totalling {overdue}. Your full balance is {balance}.\n\nIf you have already sent payment, thank you, and please disregard this letter. Otherwise, we would appreciate payment at your earliest convenience. Payment details are below.\n\nPlease contact us if you have any questions about your account.\n\nSincerely,\n{me}\n{company}' },
    l_final: { n: 'Final notice', b: 'Dear {contact},\n\nDespite our earlier reminders, {overdue} remains unpaid on your account, with the oldest invoice now {days} days past due.\n\nPlease pay the full amount within 10 days of the date of this letter. If we do not receive payment or hear from you by then, we may place your account on hold.\n\nIf there is a problem with any invoice, please call us right away so we can resolve it.\n\nSincerely,\n{me}\n{company}' },
    l_thanks: { n: 'Thank-you letter', b: 'Dear {contact},\n\nThank you for your recent payment and for your continued business. Your account balance is now {balance}.\n\nWe appreciate working with you and look forward to serving you again.\n\nWarm regards,\n{me}\n{company}' },
    l_welcome: { n: 'Welcome letter', b: 'Dear {contact},\n\nWelcome, and thank you for choosing {company}. Your account number is {account}.\n\nInvoices are due {terms}. You can pay by the methods shown below. If you need anything, reply to any of our emails or call us at {company_phone}.\n\nWe look forward to working with you.\n\nSincerely,\n{me}\n{company}' }
  };
  const LET = () => (APPX() && APPX().letters) || LETTERS;
  const letterText = k => ((C().letters || {})[k]) || LET()[k].b;
  function letterVals(cid) {
    if (APPX() && APPX().letterVals) return APPX().letterVals(cid);
    const c = (typeof CUS === 'function' && CUS(cid)) || {}, td = typeof today === 'function' ? today() : '';
    const inv = (typeof list === 'function' ? list('invoices') : []).filter(i => i.customerId === cid && i.kind !== 'credit' && typeof invOpen === 'function' && invOpen(i) > 0.01);
    const od = inv.filter(i => i.due && i.due < td), money = v => typeof cur === 'function' ? cur(v) : String(v);
    const days = od.length && typeof daysBetween === 'function' ? Math.max(...od.map(i => daysBetween(i.due, td))) : 0;
    const terms = +c.terms ? `within ${+c.terms} days` : 'on receipt';
    return { c, v: { customer: c.name || '', contact: c.contact || c.name || 'Customer', account: c.acct || '', balance: money(inv.reduce((s, i) => s + invOpen(i), 0)), overdue: money(od.reduce((s, i) => s + invOpen(i), 0)), overdue_count: String(od.length), days: String(days), terms, company: C().name || '', company_phone: C().phone || '', me: typeof userName === 'function' ? userName() : '', date: typeof fmtDate === 'function' ? fmtDate(td) : td } };
  }
  function makeLetter(k, cid) {
    const L = LET()[k]; if (!L) return; const { c, v } = letterVals(cid); if (!c.name) return say(APPX() ? 'Choose who the letter is for' : 'Choose a customer');
    const body = letterText(k).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m).split(/\n\s*\n/);
    const model = { key: k, title: L.n, info: [['Date', v.date]], parties: [['To', c.name, c.addr || '']], letter: body, pay: L.pay ?? (APPX() ? false : k !== 'l_thanks'), sign: false };
    const doc = typeof newDoc === 'function' && newDoc(); if (!doc) return;
    let y = pdfHeader(doc, L.n, v.date); y = pdfText(doc, y, `${c.name}\n${c.addr || ''}`, { gap: 0.25 });
    for (const p of body) y = pdfText(doc, y, p, { gap: 0.14 });
    const bt = model.pay ? bankText() : ''; if (bt) y = pdfText(doc, y + 0.1, bt, { size: 9 });
    tag(doc, model); save(`${slug(L.n)}-${slug(c.name)}.pdf`, doc.output('blob'), 'Letter saved');
  }

  /* ---------- tagging: which PDF came from which model ---------- */
  const MODELS = new WeakMap();
  function tag(doc, model) {
    if (!doc || !model || doc.__tpl) return doc; doc.__tpl = 1; const o = doc.output.bind(doc);
    doc.output = function (t, ...a) { const r = o(t, ...a); if (r instanceof Blob) MODELS.set(r, model); return r; };
    return doc;
  }
  function keyFor(o) {
    if (o.key) return o.key; const no = String(((o.info || [])[0] || [])[1] || '');
    if (o.kind === 'invoice' && no && typeof list === 'function' && typeof S !== 'undefined' && S.invoices && list('invoices').some(i => i.no === no && i.sr)) return 'receipt';
    return o.kind || 'invoice';
  }
  function hookBiz() { if (!window.bizDoc || window.bizDoc.__tpl) return; const b = window.bizDoc; window.bizDoc = function (o) { return tag(b(o), { ...o, key: keyFor(o) }); }; window.bizDoc.__tpl = 1; }

  /* ---------- the document kinds ---------- */
  const has = c => typeof S !== 'undefined' && S[c] && Object.keys(S[c]).length;
  const nm = (fn, id) => { try { return (fn(id) || {}).name || ''; } catch (e) { return ''; } };
  function KINDS() {
    const X = APPX(); if (X) return [...X.kinds(), ...Object.entries(LET()).map(([k, l]) => ({ k, n: l.n, g: l.g || 'Letters', letter: 1, pick: X.letterPick, make: id => makeLetter(k, id) }))];
    const B = APP === 'books', L = c => typeof list === 'function' ? list(c) : [];
    const inv = f => L('invoices').filter(f).sort((a, b) => String(b.date).localeCompare(a.date)).map(i => [i.id, `${i.no} · ${nm(CUS, i.customerId)} · ${i.date}`]);
    const out = [
      { k: 'invoice', n: 'Invoice', g: 'Sales', look: 'invoice', pick: () => inv(i => i.kind !== 'credit' && !i.sr), make: id => ACT.invpdf ? ACT.invpdf(id) : invPdf(S.invoices[id]) },
      { k: 'credit', n: 'Credit note', g: 'Sales', look: 'credit', pick: () => inv(i => i.kind === 'credit'), make: id => ACT.invpdf ? ACT.invpdf(id) : invPdf(S.invoices[id]) },
      { k: 'quote', n: B ? 'Estimate' : 'Quote', g: 'Sales', look: 'quote', pick: () => L('quotes').sort((a, b) => String(b.date).localeCompare(a.date)).map(q => [q.id, `${q.no} · ${nm(CUS, q.customerId)}`]), make: id => typeof quotePdf === 'function' && B ? quotePdf(S.quotes[id]) : ACT.sqpdf(id) },
      ...(B ? [{ k: 'receipt', n: 'Sales receipt', g: 'Sales', look: 'invoice', pick: () => inv(i => i.sr), make: id => ACT.invpdf(id) }] : []),
      { k: 'payment', n: 'Payment receipt', g: 'Sales', look: 'invoice', pick: () => L('pays').filter(p => p.kind === 'in').sort((a, b) => String(b.date).localeCompare(a.date)).map(p => [p.id, `${p.no || ''} · ${nm(CUS, p.partyId)} · ${typeof cur === 'function' ? cur(p.amount) : p.amount}`]), make: payDoc },
      { k: 'statement', n: 'Statement of account', g: 'Sales', look: 'statement', pick: () => L('customers').sort((a, b) => String(a.name).localeCompare(b.name)).map(c => [c.id, c.name]), make: stmtDoc },
      { k: 'po', n: 'Purchase order', g: 'Purchases', look: 'po', pick: () => L('pos').sort((a, b) => String(b.date).localeCompare(a.date)).map(p => [p.id, `${p.no} · ${nm(SUP, p.supplierId)}`]), make: id => ACT.popdf ? ACT.popdf(id) : poPdf(S.pos[id]) },
      ...(has('bills') || B ? [{ k: 'bill', n: 'Bill (copy for your records)', g: 'Purchases', look: 'po', pick: () => L('bills').sort((a, b) => String(b.date).localeCompare(a.date)).map(b => [b.id, `${b.no} · ${nm(SUP, b.supplierId)}`]), make: billDoc }] : []),
      ...Object.entries(LETTERS).map(([k, l]) => ({ k, n: l.n, g: 'Letters', letter: 1, pick: () => L('customers').sort((a, b) => String(a.name).localeCompare(b.name)).map(c => [c.id, c.name]), make: id => makeLetter(k, id) }))
    ];
    return out.filter(k => !k.pick || typeof list === 'function');
  }
  const kindOf = k => KINDS().find(x => x.k === k) || { k, n: k };
  /* documents the app drew without the invoice designer get a model here */
  function payDoc(id) {
    const p = S.pays[id]; if (!p) return; const c = CUS(p.partyId) || {};
    const items = (p.alloc || []).map(a => { const d = S.invoices[a.docId] || {}; return { item: `Payment on ${d.no || 'account'}`, amount: cur(a.amount) }; });
    if (!items.length) items.push({ item: 'Payment on account', amount: cur(p.amount) });
    const o = { key: 'payment', kind: 'invoice', title: 'Payment receipt', info: [['Receipt #', p.no || ''], ['Date', fmtDate(p.date)], ['Method', p.method || ''], ['Reference', p.ref || '']], parties: [['Received from', c.name || '', c.addr || '']], items, totals: [['Amount received', cur(p.amount)]], notes: ['Thank you for your payment.'], pay: false, sign: true };
    simpleDoc(o, `receipt-${p.no || p.id}.pdf`);
  }
  function billDoc(id) {
    const b = S.bills[id]; if (!b) return; const s = SUP(b.supplierId) || {}, t = typeof billTot === 'function' ? billTot(b) : { net: 0, tax: 0, total: 0 };
    const o = { key: 'bill', title: b.kind === 'debit' ? 'Debit note' : 'Bill', info: [['Bill #', b.no], ['Vendor invoice', b.ref || ''], ['Date', fmtDate(b.date)], ['Due date', fmtDate(b.due)]], parties: [['Supplier', s.name || '', s.addr || '']],
      items: (b.lines || []).map(l => ({ item: l.desc || (l.itemId && typeof IT === 'function' && IT(l.itemId) ? iname(IT(l.itemId)) : '') || ((typeof ACC === 'function' && ACC(l.acct)) || {}).name || '', qty: String(num(l.qty) || ''), price: cur(l.price), amount: cur(num(l.qty) * num(l.price)) })),
      totals: [['Subtotal', cur(t.net)], ['Tax', cur(t.tax)], ['Total', cur(t.total)], ...(typeof billOpen === 'function' ? [['Balance owing', cur(billOpen(b))]] : [])], notes: [b.memo || ''], pay: false };
    simpleDoc(o, `bill-${b.no}.pdf`);
  }
  const addDaysT = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  function stmtDoc(cid) {
    const c = CUS(cid); if (!c) return; const docs = list('invoices').filter(i => i.customerId === cid && Math.abs(invOpen(i)) > 0.01).sort((a, b) => String(a.date).localeCompare(b.date)), td = today();
    const ag = typeof agingRows === 'function' ? (agingRows('ar').find(x => x.id === cid) || { b: [0, 0, 0, 0, 0] }) : null, od = docs.filter(i => i.due && i.due < td).reduce((s, i) => s + invOpen(i), 0);
    const pays = typeof list === 'function' ? list('pays').filter(p => p.kind === 'in' && p.partyId === cid && p.date >= addDaysT(td, -90)).sort((a, b) => String(b.date).localeCompare(a.date)).slice(0, 8) : [];
    const o = { key: 'statement', title: 'Statement of account', info: [['Statement date', fmtDate(td)], ['Account', c.acct || ''], ['Terms', c.terms ? 'Net ' + c.terms : '']], parties: [['Customer', c.name, c.addr || '']],
      info2: ag ? [['Current', cur(ag.b[0])], ['1–30 days', cur(ag.b[1])], ['31–60 days', cur(ag.b[2])], ['61–90 days', cur(ag.b[3])], ['Over 90', cur(ag.b[4])]] : [],
      extra: pays.length ? [{ heading: 'Payments received in the last 90 days', cols: [{ k: 'date', label: 'Date', w: 0.16 }, { k: 'ref', label: 'Reference', w: 0 }, { k: 'amt', label: 'Amount', w: 0.18, al: 'r' }], rows: pays.map(p => ({ date: fmtDate(p.date), ref: [p.no, p.method, p.ref].filter(Boolean).join(' · '), amt: cur(p.amount || 0) })) }] : undefined,
      cols: [['date', 'Date'], ['item', 'Document'], ['due', 'Due'], ['late', 'Days late'], ['amount', 'Open']],
      items: docs.map(i => ({ date: fmtDate(i.date), item: (i.kind === 'credit' ? 'Credit ' : 'Invoice ') + i.no, due: fmtDate(i.due), late: i.due < td ? String(daysBetween(i.due, td)) : '', amount: cur(invOpen(i)) })),
      totals: [...(od > 0.005 ? [['Overdue', cur(od)]] : []), ['Balance due', cur(docs.reduce((s, i) => s + invOpen(i), 0))]], notes: ['Please include your account number with your payment.'], pay: true };
    simpleDoc(o, `statement-${slug(c.acct || c.name)}-${td}.pdf`);
  }
  /* a PDF in the app's Document formats look, for documents that are not invoices */
  function simpleDoc(o, file) {
    const m = norm(o);
    if (typeof window.bizDoc === 'function') {
      const kind = o.docKind || (m.key === 'statement' ? 'statement' : m.key === 'bill' ? 'po' : 'invoice'), last = m.totals.length - 1;
      const bd = window.bizDoc({ kind, title: m.title, info: m.info, info2: m.info2, parties: m.parties, items: m.items, notes: m.notes, pay: !!o.pay, extra: o.extra,
        table: m.cols.map(([k, n]) => ({ k, label: n, w: ['item', 'desc'].includes(k) ? 0 : k === 'line' ? 0.05 : 0.14, al: /amount|total|qty|price|tax|open|late|paid|balance/i.test(k) ? 'r' : 'l' })),
        totalRows: m.totals.map(([k, v], i) => [k, v, i === last ? 'bal' : '']) });
      if (bd) { tag(bd, o); save(file, bd.output('blob'), 'Saved'); return; }
    }
    const doc = typeof newDoc === 'function' && newDoc(); if (!doc) return;
    let y = pdfHeader(doc, m.title, (m.info.find(x => /date/i.test(x[0])) || [])[1] || '');
    const kv = m.info.filter(x => !/^date$/i.test(x[0])).map(([k, v]) => `${k}: ${v}`).join('   ');
    if (kv) y = pdfText(doc, y, kv, { size: 9, gap: 0.1 });
    for (const p of m.parties) y = pdfText(doc, y, `${p[0]}\n${p[1] || ''}${p[2] ? '\n' + p[2] : ''}`, { gap: 0.15 });
    if (m.cols.length) { const w = m.cols.map(c => ['item', 'desc'].includes(c[0]) ? 3 : 1), tw = w.reduce((a, b) => a + b, 0); y = pdfTable(doc, y, m.cols.map((c, i) => [c[1], w[i] / tw]), m.items.map(x => m.cols.map(c => x[c[0]] ?? ''))); }
    for (const [k, v] of m.totals) y = pdfText(doc, y, `${k}: ${v}`, { bold: /total|balance|amount/i.test(k), gap: 0.02 });
    if (m.notes.length) y = pdfText(doc, y + 0.1, m.notes.join('\n'), { size: 9 });
    if (m.pay) pdfText(doc, y + 0.1, m.pay, { size: 9 });
    tag(doc, o); save(file, doc.output('blob'), 'Saved');
  }

  /* ---------- convert: called by the preview's Word and Excel buttons ---------- */
  async function toFmt(fmt, blob, name, model) {
    const raw = model || MODELS.get(blob), m = raw ? norm(raw) : null, T = m && ((C().tpl || {})[m.key] || {})[fmt];
    if (m && T) return fmt === 'docx' ? await fillDocx(unb64(T.data), m) : await fillXlsx(unb64(T.data), m);
    if (m) return fmt === 'docx' ? docxPackage(docxBody(m)) : await xlsxFromModel(m);
    return fmt === 'docx' ? await docxFromPdf(blob, name) : await xlsxFromPdf(blob, name);
  }
  async function convert(fmt, blob, name) {
    try {
      const raw = MODELS.get(blob), m = raw ? norm(raw) : null, T = m && ((C().tpl || {})[m.key] || {})[fmt];
      let out;
      if (m && T) out = fmt === 'docx' ? await fillDocx(unb64(T.data), m) : await fillXlsx(unb64(T.data), m);
      else if (m) out = fmt === 'docx' ? docxPackage(docxBody(m)) : await xlsxFromModel(m);
      else out = fmt === 'docx' ? await docxFromPdf(blob, name) : await xlsxFromPdf(blob, name);
      dl(fname(name) + '.' + fmt, out); say(`${fmt === 'docx' ? 'Word' : 'Excel'} copy downloaded${T ? ' (your template)' : ''}: open it to edit`);
    } catch (e) { console.error(e); say('Could not make the file: ' + (e.message || e)); }
  }
  const dl = (n, b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
  const usesTpl = (blob, fmt) => { const m = MODELS.get(blob); return !!(m && ((C().tpl || {})[keyFor(m)] || {})[fmt]); };

  /* ---------- Settings → Templates ---------- */
  function page(el) {
    hookBiz();
    const T = C().tpl || {}, ks = KINDS(), groups = [...new Set(ks.map(k => k.g))];
    const fileCell = k => ['docx', 'xlsx'].map(f => { const t = (T[k.k] || {})[f]; return t ? `<div><span class="tag o">${f === 'docx' ? 'Word' : 'Excel'}</span> ${esc(t.name)} <button type="button" class="btn sm" data-tp="rm" data-k="${k.k}" data-f="${f}">Remove</button></div>` : ''; }).join('') || '<span class="mute">Lynk layout</span>';
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Templates</h3>
      <p class="note" style="margin-top:0">Every document can be saved as a PDF, a Word file or an Excel file: open any document and use the <b>Word</b> or <b>Excel</b> button at the top of the preview. To use your own design, download a starter template below, change it in Word or Excel (move things, add your logo, fonts and wording), keep the <code>{{fields}}</code> you want, and upload it back. From then on, the Word or Excel copy of that kind of document fills your file. The PDF keeps the look set in <b>Document formats</b>.</p>
      <details style="margin:6px 0 12px"><summary>Fields you can use</summary><table class="tbl" style="margin-top:8px"><tbody>${FIELD_HELP.map(([f, d]) => `<tr><td><code>${esc(f.split(', ').map(x => /^In the/.test(x) ? x : `{{${x}}}`).join(', '))}</code></td><td>${esc(d)}</td></tr>`).join('')}</tbody></table><p class="note">Put the item fields in one row of a table (Word) or one row of cells (Excel): that row is repeated for every item. A field must be typed in one go, in one cell or paragraph.</p></details>
      ${groups.map(g => `<h4 style="margin:14px 0 6px">${esc(g)}</h4><div class="tw"><table class="tbl"><thead><tr><th>Document</th><th>Look and wording</th><th>Your file</th><th>Download a template</th><th>Make one now</th></tr></thead><tbody>${ks.filter(k => k.g === g).map(k => `<tr>
        <td><b>${esc(k.n)}</b></td>
        <td>${k.letter ? `<button type="button" class="btn sm" data-tp="words" data-k="${k.k}">Edit wording</button>` : `<button type="button" class="btn sm" data-tp="look" data-k="${k.k}" data-l="${k.look || 'invoice'}">Edit layout</button>`}</td>
        <td>${k.noUpload ? '<span class="mute">Word and Excel copies are made from the document</span>' : `${fileCell(k)}<label class="btn sm" style="margin-top:4px;display:inline-block;cursor:pointer">Upload Word or Excel<input type="file" accept=".docx,.xlsx" data-tp="up" data-k="${k.k}" hidden></label>`}</td>
        <td style="white-space:nowrap"><button type="button" class="btn sm" data-tp="tw" data-k="${k.k}">Word</button> <button type="button" class="btn sm" data-tp="tx" data-k="${k.k}">Excel</button></td>
        <td><div class="row" style="gap:6px;flex-wrap:nowrap"><select data-tp-sel="${k.k}" style="max-width:220px" aria-label="Choose a record for ${esc(k.n)}">${(k.pick ? k.pick() : []).slice(0, 300).map(([id, t]) => `<option value="${esc(id)}">${esc(t)}</option>`).join('') || '<option value="">Nothing yet</option>'}</select><button type="button" class="btn sm p" data-tp="make" data-k="${k.k}">Open</button></div></td></tr>`).join('')}</tbody></table></div>`).join('')}
      <p class="note">PDF files cannot be uploaded as templates, because a PDF is not an editable format: the PDF look is set in Document formats. Excel formulas below the item row are not adjusted when rows are added. ${APPX() ? 'Every other document (reports, labels, summaries and so on) also has Word and Excel buttons in its preview, made from the document\'s text.' : "Pay stubs, reports, tax forms and CPA templates also have Word and Excel buttons in their preview, made from the document's text."}</p></div>`;
    el.onclick = async e => {
      const b = e.target.closest('[data-tp]'); if (!b || b.tagName === 'INPUT') return; const k = b.dataset.k, K = kindOf(k);
      if (b.dataset.tp === 'make') { const v = el.querySelector(`[data-tp-sel="${k}"]`).value; if (!v) return say('There is nothing of this kind yet'); return K.make(v); }
      if (b.dataset.tp === 'tw') return dl(`template-${slug(K.n)}.docx`, docxPackage(docxBody(starterModel(k))));
      if (b.dataset.tp === 'tx') return dl(`template-${slug(K.n)}.xlsx`, await xlsxFromModel(starterModel(k)));
      if (b.dataset.tp === 'rm') { const T2 = { ...(C().tpl || {}) }; T2[k] = { ...(T2[k] || {}) }; delete T2[k][b.dataset.f]; saveCfg({ tpl: T2 }); say('Template removed: the Lynk layout is used again'); return page(el); }
      if (b.dataset.tp === 'look') { if (APPX() && APPX().goDocs) return APPX().goDocs(); SEG.setup = 'docs'; if (typeof soon === 'function') soon(); setTimeout(() => { const r = document.querySelector(`input[name=dfk][value="${b.dataset.l}"]`) || document.querySelector(`input[name=dfk][value="invoice"]`); if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); } }, 300); return; }
      if (b.dataset.tp === 'words') return words(k, el);
    };
    el.onchange = async e => {
      const i = e.target.closest('input[data-tp="up"]'); if (!i || !i.files[0]) return; const f = i.files[0], ext = (f.name.match(/\.(docx|xlsx)$/i) || [])[1];
      if (!ext) return say('Upload a Word (.docx) or Excel (.xlsx) file. Older .doc and .xls files: open them and save as .docx or .xlsx first.');
      if (f.size > 1500000) return say('That file is over 1.5 MB: remove large pictures and try again');
      try { const u8 = new Uint8Array(await f.arrayBuffer()), files = await zipRead(u8); const main = files.find(x => x.name === (ext.toLowerCase() === 'docx' ? 'word/document.xml' : 'xl/workbook.xml')); if (!main) throw new Error('This file does not look like a ' + (ext.toLowerCase() === 'docx' ? 'Word' : 'Excel') + ' document');
        const all = files.filter(x => /\.xml$/.test(x.name) && x.data).map(x => txt(x.data)).join(' '); const n = (all.match(/\{\{/g) || []).length;
        const T2 = { ...(C().tpl || {}) }; T2[i.dataset.k] = { ...(T2[i.dataset.k] || {}), [ext.toLowerCase()]: { name: f.name, data: await b64(f), t: Date.now() } }; saveCfg({ tpl: T2 });
        if (typeof audit === 'function') audit('Document template uploaded', `${kindOf(i.dataset.k).n}: ${f.name}`);
        say(n ? `Saved: ${f.name} is now the ${ext.toLowerCase() === 'docx' ? 'Word' : 'Excel'} template for ${kindOf(i.dataset.k).n}` : `Saved, but no {{fields}} were found in ${f.name}: nothing will be filled in`); page(el);
      } catch (err) { say('Could not read that file: ' + (err.message || err)); }
    };
  }
  function words(k, el) {
    const L = LET()[k]; formDlg({ title: 'Wording: ' + L.n, wide: true, html: `<p class="note" style="margin-top:0">${APPX() && APPX().letterHelp ? esc(APPX().letterHelp) : 'Fill-ins: {customer} {contact} {account} {balance} {overdue} {overdue_count} {days} {terms} {company} {company_phone} {me} {date}. A blank line starts a new paragraph. Payment details from Settings are added under the letter (not on the thank-you letter).'}</p><textarea id="f-lw" rows="16" style="width:100%">${esc(letterText(k))}</textarea>`,
      buttons: [{ act: 'reset', label: 'Back to the standard wording' }],
      onAct: a => { if (a === 'reset') { const l = { ...(C().letters || {}) }; delete l[k]; saveCfg({ letters: l }); $('dlg-f').close(); say('Standard wording restored'); } },
      onSave: () => { const l = { ...(C().letters || {}), [k]: $('f-lw').value }; saveCfg({ letters: l }); $('dlg-f').close(); say('Wording saved'); setTimeout(() => page(el), 50); } });
  }

  window.LYNK_TPL = { pdfModel: simpleDoc, toFmt, zipWrite, xlsxFromModel, norm, convert, usesTpl, page, tag, model: norm, KINDS, makeLetter, docxPackage, docxBody, fillDocx, fillXlsx, starterModel, zipRead };
  hookBiz(); setTimeout(hookBiz, 0);
  if (APPX() && APPX().place) APPX().place(page); else if (typeof xtab === 'function') xtab('setup', 'tpl', 'Templates', page);
  if (typeof ACT !== 'undefined' && typeof ACT.statement === 'function') ACT.statement = stmtDoc;
})();
