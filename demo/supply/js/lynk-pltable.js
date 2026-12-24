/* Lynk price list tables: read a table out of a PDF (rows rebuilt from where each word sits on the page),
   Canadian province codes, and the column names used when importing supplier and customer price lists. */
(function () {
  if (window.LPLT) return;
  const PROV = [['ON', 'Ontario'], ['QC', 'Quebec'], ['BC', 'British Columbia'], ['AB', 'Alberta'], ['SK', 'Saskatchewan'], ['MB', 'Manitoba'], ['NS', 'Nova Scotia'], ['NB', 'New Brunswick'], ['PE', 'Prince Edward Island'], ['NL', 'Newfoundland and Labrador'], ['NT', 'Northwest Territories'], ['NU', 'Nunavut'], ['YT', 'Yukon']];
  const ALIAS = { PEI: 'PE', 'P.E.I.': 'PE', PEI_: 'PE', NFLD: 'NL', NF: 'NL', NFL: 'NL', LAB: 'NL', YK: 'YT', YUK: 'YT', NWT: 'NT', PQ: 'QC', QUE: 'QC', ONT: 'ON', ALTA: 'AB', SASK: 'SK', MAN: 'MB' };
  /* "Ontario", "ON", "Ont." -> "ON"; a heading such as "NT/NU/YK" -> ["NT","NU","YT"] */
  function provCode(s) { s = String(s || '').trim(); if (!s) return ''; const u = s.toUpperCase().replace(/[.\s]/g, ''); if (PROV.some(p => p[0] === u)) return u; if (ALIAS[u]) return ALIAS[u]; const f = PROV.find(p => p[1].toUpperCase().replace(/\s/g, '') === u); return f ? f[0] : ''; }
  function provCodes(head) { const parts = String(head || '').split(/[\/,&+]| and /i).map(x => provCode(x)).filter(Boolean); return parts.length && parts.length === String(head).split(/[\/,&+]| and /i).filter(x => x.trim()).length ? [...new Set(parts)] : []; }

  /* PDF -> rows of cells [{x, x2, s}], top to bottom, page after page */
  async function pdfRows(doc) { const out = [];
    for (let p = 1; p <= doc.numPages; p++) { const pg = await doc.getPage(p), tc = await pg.getTextContent(); const its = [];
      for (const it of tc.items) { const s = String(it.str || ''); if (!s.trim()) continue; const h = Math.abs(it.transform[3]) || Math.abs(it.height) || 8; its.push({ x: it.transform[4], x2: it.transform[4] + (it.width || s.length * h * 0.5), y: it.transform[5], h, s: s.trim() }); }
      its.sort((a, b) => b.y - a.y || a.x - b.x); const rows = [];
      for (const it of its) { const r = rows.find(r => Math.abs(r.y - it.y) <= Math.min(r.h, it.h) * 0.45); if (r) r.c.push(it); else rows.push({ y: it.y, h: it.h, c: [it] }); }
      rows.sort((a, b) => b.y - a.y);
      for (const r of rows) { r.c.sort((a, b) => a.x - b.x); const cells = []; for (const it of r.c) { const l = cells[cells.length - 1]; if (l && it.x - l.x2 < it.h * 0.12) { l.s += (it.x - l.x2 > it.h * 0.1 ? ' ' : '') + it.s; l.x2 = Math.max(l.x2, it.x2); } else cells.push({ x: it.x, x2: it.x2, s: it.s }); } out.push(cells); } }
    return out; }

  const HEADWORDS = /^(#|no\.?|item|code|sku|din|upc|gtin|ean|ndc|npn|barcode|description|desc|product|brand|name|generic|strength|pack|size|unit|uom|taxable|tax|price|cost|net|list|msrp|each|category|manufacturer|mfr|form)\b/i;
  const isHead = c => HEADWORDS.test(c.s) || provCodes(c.s).length > 0 || /\b(code|name|size|price|#)\b/i.test(c.s);
  /* rows -> {head: [...names], data: [[...]]}: the heading row is the first row whose cells are mostly headings */
  function table(rows) { let hi = -1, best = 0;
    for (let i = 0; i < Math.min(rows.length, 40); i++) { const r = rows[i]; if (r.length < 3) continue; const n = r.filter(isHead).length; if (n >= 3 && n / r.length >= 0.6 && n > best) { best = n; hi = i; } }
    if (hi < 0) { const w = Math.max(...rows.map(r => r.length)); hi = rows.findIndex(r => r.length === w); }
    const H = rows[hi], cen = H.map(c => (c.x + c.x2) / 2), hkey = H.map(c => c.s).join('|');
    /* split cells into words (a PDF often writes several cells as one piece of text), placed by their share of the width */
    const words = c => { if (!/\s/.test(c.s)) return [c]; const cw = (c.x2 - c.x) / Math.max(1, c.s.length), out = []; const re = /\S+/g; let m; while ((m = re.exec(c.s))) out.push({ x: c.x + m.index * cw, x2: c.x + (m.index + m[0].length) * cw, s: m[0] }); return out; };
    const body = rows.slice(hi + 1).filter(r => r.map(c => c.s).join('|') !== hkey).map(r => r.filter(c => !/^[-–—\s$]*$/.test(c.s)).flatMap(words));
    /* column edges sit in the widest empty strip between two headings */
    const iv = body.flat().map(t => [t.x, t.x2]).sort((a, b) => a[0] - b[0]), cov = []; for (const v of iv) { const l = cov[cov.length - 1]; if (l && v[0] <= l[1]) l[1] = Math.max(l[1], v[1]); else cov.push([...v]); }
    const edge = (a, b) => { let best = null, bl = 0, cur = a; for (const [s0, s1] of cov) { if (s1 <= a) continue; if (s0 >= b) break; if (s0 > cur && s0 - cur > bl) { bl = s0 - cur; best = (cur + s0) / 2; } cur = Math.max(cur, s1); } if (b - cur > bl) { bl = b - cur; best = (cur + b) / 2; } return bl > 0.3 && best != null ? best : (a + b) / 2; };
    const cuts = cen.slice(0, -1).map((c, i) => edge(c, cen[i + 1])), data = [];
    for (const r of body) { const row = H.map(() => ''); for (const t of r) { const m = (t.x + t.x2) / 2; let j = cuts.findIndex(c => m < c); if (j < 0) j = cuts.length; row[j] = row[j] ? row[j] + ' ' + t.s : t.s; }
      for (let j = 0; j < row.length; j++) row[j] = row[j].replace(/(\d)[-–—]+(?=\s|$)/g, '$1').replace(/(^|\s)[-–—$]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
      if (row.filter(x => x).length >= 2) data.push(row); }
    /* a wrapped cell: a line with nothing in the number columns continues the line above */
    const numCol = H.map((_, j) => { const v = data.map(r => r[j]).filter(Boolean); return v.length >= 3 && v.filter(x => /^-?[\d.,]+$/.test(x)).length / v.length >= 0.8; });
    if (numCol.some(Boolean)) for (let i = data.length - 1; i > 0; i--) { const r = data[i]; if (r.some((v, j) => v && numCol[j])) continue; const p = data[i - 1]; r.forEach((v, j) => { if (v) p[j] = p[j] ? p[j] + ' ' + v : v; }); data.splice(i, 1); }
    /* text that ran past its cell: in a column whose values start with a number, leading words go back to the column before */
    for (let j = 1; j < H.length; j++) { const vals = data.map(r => r[j]).filter(Boolean); if (vals.length < 3 || vals.filter(v => /^[\d.]/.test(v)).length / vals.length < 0.7) continue;
      for (const r of data) { const v = r[j]; if (!v || /^[\d.]/.test(v)) continue; const w = v.split(' '), k = w.findIndex(x => /^[\d.]/.test(x)); const back = k < 0 ? w : w.slice(0, k); r[j - 1] = (r[j - 1] ? r[j - 1] + ' ' : '') + back.join(' '); r[j] = k < 0 ? '' : w.slice(k).join(' '); } }
    /* code columns (DIN, UPC, item numbers): words that spilled in go back to the column before, or on to a text column after */
    const codeCol = H.map((_, j) => { const v = data.map(r => r[j]).filter(Boolean); return v.length >= 3 && v.filter(x => x.split(' ').some(w => /^\d{4,}$/.test(w))).length / v.length >= 0.7; });
    const numC = H.map((_, j) => { const v = data.map(r => r[j]).filter(Boolean); return v.length >= 3 && v.filter(x => /^-?[\d.,]+$/.test(x)).length / v.length >= 0.8; });
    for (let j = 0; j < H.length; j++) { if (!codeCol[j]) continue; for (const r of data) { const w = (r[j] || '').split(' '); if (w.length < 2) continue; const k = w.findIndex(x => /^\d{4,}$/.test(x)); if (k < 0) continue;
      const before = w.slice(0, k), after = w.slice(k + 1), fwd = j + 1 < H.length && !codeCol[j + 1] && !numC[j + 1] && j > 0 && codeCol[j - 1] !== undefined && (codeCol[j - 1] || numC[j - 1]);
      if (before.length && j > 0) r[j - 1] = (r[j - 1] ? r[j - 1] + ' ' : '') + before.join(' ');
      if (after.length) { if (fwd || j === 0) r[j + 1] = after.join(' ') + (r[j + 1] ? ' ' + r[j + 1] : ''); else if (j > 0) r[j - 1] = (r[j - 1] ? r[j - 1] + ' ' : '') + after.join(' '); }
      r[j] = w[k]; } }
    return { head: H.map(c => c.s), data }; }

  const PDF_URL = 'vendor/pdf.min.js', WORKER = 'vendor/pdf.worker.min.js';
  const XLSX_URL = 'vendor/xlsx.full.min.js';
  const load = (src, ok) => ok() ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load the file reader. Check your internet connection, or save the file as CSV.')); document.head.appendChild(s); });
  /* any file -> {head, data}: CSV, TSV, Excel or a PDF with a table */
  async function readFile(file) { const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'pdf') { await load(PDF_URL, () => window.pdfjsLib); try { pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER; } catch (e) { }
      let doc; try { doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; } catch (e) { doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), disableWorker: true }).promise; }
      const rows = await pdfRows(doc); if (!rows.length) throw new Error('No text was found in that PDF. If it is a scanned image, ask the supplier for a CSV or Excel copy.'); return table(rows); }
    let rows; if (['xlsx', 'xls', 'xlsm', 'ods'].includes(ext)) { await load(XLSX_URL, () => window.XLSX); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' }); }
    else { let t = await file.text(); if (t.charCodeAt(0) === 0xfeff) t = t.slice(1); const f = t.slice(0, 500).split(/\r?\n/)[0]; rows = f.split('\t').length > f.split(',').length ? t.split(/\r?\n/).map(l => l.split('\t')) : parseCSV(f.split(';').length > f.split(',').length + 1 ? t.replace(/;/g, ',') : t); }
    rows = rows.filter(r => r && r.some(c => String(c).trim())); const cells = rows.map(r => r.map((s, i) => ({ x: i * 10, x2: i * 10 + 9, s: String(s ?? '').trim() })));
    let hi = cells.findIndex(r => r.filter(c => c.s && isHead(c)).length >= 2); if (hi < 0) hi = 0; return { head: rows[hi].map((c, i) => String(c || '').trim() || 'Column ' + (i + 1)), data: rows.slice(hi + 1).map(r => rows[hi].map((_, i) => String(r[i] ?? '').trim())) }; }

  /* the fields a price list line can have, and the headings that point to them */
  const FIELDS = [['code', "Supplier's product code", ['item #', 'item no', 'item code', 'product code', 'supplier code', 'vendor code', 'code', 'sku', 'part', 'ref', '#']], ['brand', 'Brand / product name', ['brand name', 'brand', 'product name', 'trade name', 'product', 'item name', 'name']],
    ['desc', 'Description', ['description', 'desc', 'item description']], ['generic', 'Generic name', ['generic name', 'generic', 'molecule', 'ingredient']], ['upc', 'UPC / barcode', ['upc code', 'upc', 'gtin', 'ean', 'barcode']], ['din', 'DIN', ['din', 'din #', 'drug identification', 'npn', 'ndc']],
    ['strength', 'Strength', ['strength', 'str', 'dose']], ['pack', 'Pack size', ['pack size', 'pack', 'size', 'qty/pack', 'case']], ['unit', 'Unit / form', ['unit', 'uom', 'form', 'dosage form']], ['tax', 'Taxable (Y/N)', ['taxable', 'tax', 'gst', 'hst']],
    ['price', 'Price (one price for all provinces)', ['net price', 'unit price', 'price', 'cost', 'list price', 'each', 'amount']], ['mfr', 'Manufacturer', ['manufacturer', 'mfr', 'labeler', 'maker']], ['cat', 'Category', ['category', 'class', 'group', 'department']]];
  /* heading -> field or province codes */
  function guess(H) { const h = H.map(x => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim()), used = new Set(), map = {}, prov = {};
    h.forEach((x, i) => { const pc = provCodes(H[i]); if (pc.length) { pc.forEach(p => prov[p] = i); used.add(i); } });
    for (const [k, , g] of FIELDS) { map[k] = -1; for (const w of g) { const at = h.findIndex((x, i) => !used.has(i) && x === w); if (at >= 0) { map[k] = at; used.add(at); break; } } }
    for (const [k, , g] of FIELDS) { if (map[k] >= 0) continue; for (const w of g) { if (w.length < 3) continue; const at = h.findIndex((x, i) => !used.has(i) && (x.startsWith(w + ' ') || x === w)); if (at >= 0) { map[k] = at; used.add(at); break; } } }
    for (const [k, , g] of FIELDS) { if (map[k] >= 0) continue; for (const w of g) { if (w.length < 3) continue; const at = h.findIndex((x, i) => !used.has(i) && x.includes(w)); if (at >= 0) { map[k] = at; used.add(at); break; } } }
    if (map.code < 0) { const at = h.findIndex((x, i) => !used.has(i) && /(#|\bno\.?|\bnumber)$/.test(x)); if (at >= 0) map.code = at; }
    return { map, prov }; }
  const money = x => { let s = String(x ?? '').trim(); if (!s || /^n\/?a$/i.test(s)) return null; if (/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(s.replace(/[^0-9.,]/g, ''))) s = s.replace(/\./g, '').replace(',', '.'); const m = s.replace(/,(?=\d{3}\b)/g, '').match(/-?\d+(?:\.\d+)?/); if (!m) return null; const n = parseFloat(m[0]); return isFinite(n) ? n : null; };
  const yes = x => /^(y|yes|true|1|x|taxable|t)$/i.test(String(x || '').trim());
  const digits = x => String(x || '').replace(/\D/g, '');
  /* a DIN is 8 digits; files often drop the leading zeros */
  const din = x => { const d = digits(x); return d ? d.padStart(8, '0') : ''; };

  window.LPLT = { PROV, provCode, provCodes, pdfRows, table, readFile, FIELDS, guess, money, yes, din, digits };
})();
