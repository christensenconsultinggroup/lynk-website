/* Lynk Sign PDF engine: page previews (pdf.js), template documents (jsPDF), and the finished document with every
   signature stamped in place plus a certificate of completion (pdf-lib). */
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => B32[x & 31]).join('');
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async bytes => hex(await crypto.subtle.digest('SHA-256', bytes));
const b64u8 = d => { const s = atob(d.split(',')[1] || d); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const u8b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return 'data:application/pdf;base64,' + btoa(s); };

/* ---------- files: the app's file storage on claude.ai or Lynk Cloud, or this browser in the demo ---------- */
async function putPdf(bytes, name) {
  if (assets) { try { const r = await assets.upload(new File([bytes], name, { type: 'application/pdf' })); return { asset: r.id, name, size: bytes.length }; } catch (e) { toast('Upload failed: ' + (e.message || e.code || e)); return null; } }
  if (bytes.length > 2.5e6) { toast('In the demo, PDFs must be under 2.5 MB'); return null; }
  const f = save('files', { id: uid(), data: u8b64(bytes), name, size: bytes.length, type: 'application/pdf', t: Date.now() });
  return { fid: f.id, name, size: bytes.length };
}
const fileUrl = f => !f ? '' : f.asset ? '/_blob/' + encodeURIComponent(f.asset) : f.fid && S.files[f.fid] ? S.files[f.fid].data : '';
async function getPdf(f) {
  if (!f) return null;
  if (f.fid) { const x = S.files[f.fid]; return x ? b64u8(x.data) : null; }
  const r = await fetch(fileUrl(f)); if (!r.ok) throw new Error('Could not open the file'); return new Uint8Array(await r.arrayBuffer());
}

/* ---------- page previews, cached per file ---------- */
const PAGES = {};
async function pageImages(f) {
  const key = f.fid || f.asset; if (PAGES[key]) return PAGES[key];
  if (!window.pdfjsLib) throw new Error('The PDF viewer did not load. Reload the page.');
  const bytes = await getPdf(f); if (!bytes) throw new Error('The file is missing');
  const pdf = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise, out = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 1.6 }), c = document.createElement('canvas');
    c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    out.push({ url: c.toDataURL('image/jpeg', 0.82), w: vp.width, h: vp.height });
  }
  return PAGES[key] = out;
}

/* ---------- template documents ---------- */
function fillCo(t) { return String(t).replace(/\{\{company\}\}/g, S.cfg.name || 'The company'); }
/* returns {bytes, fields:[{page,x,y,w,h,type,slot}]} with positions as fractions of the page */
function tplPdf(t, v, slots) {
  const doc = newDoc(); if (!doc) return null;
  const W = 8.5, Hp = 11, M = 0.8; let y = pdfHeader(doc, t.name, 'Prepared ' + fmtDate(today()));
  const need = h => { if (y + h > Hp - 0.8) { doc.addPage(); y = 0.8; } };
  const para = (txt, o = {}) => { doc.setFont('helvetica', o.bold ? 'bold' : o.it ? 'italic' : 'normal'); doc.setFontSize(o.size || 10.5); const L = doc.splitTextToSize(fillCo(txt), W - 2 * M - (o.ind || 0)); for (const l of L) { need(0.2); doc.text(l, M + (o.ind || 0), y); y += (o.size || 10.5) / 62; } y += o.gap ?? 0.1; };
  for (const [k, x] of t.body(v)) {
    if (k === 'h') { y += 0.06; para(x, { bold: true, size: 12, gap: 0.04 }); }
    else if (k === 'p') para(x);
    else if (k === 'n') para(x, { it: true, size: 9 });
    else if (k === 'ul') for (const li of x) { need(0.2); doc.setFont('helvetica', 'normal'); doc.text('•', M + 0.05, y); para(li, { ind: 0.25, gap: 0.04 }); }
    else if (k === 'rt') { /* responsibility table: first row = column names, '# ' rows = section headings, other rows = text | mark | mark */
      const rows = x.map(r => String(r).split('|').map(c => c.trim())), head = rows[0] || [], nc = Math.max(1, head.length - 1), cw = 0.9, tw = W - 2 * M, txw = tw - nc * cw;
      const hdr = () => { need(0.34); doc.setFillColor(232, 238, 240); doc.rect(M, y - 0.16, tw, 0.28, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text(fillCo(head[0] || ''), M + 0.08, y + 0.02); head.slice(1).forEach((c, i) => doc.text(fillCo(c).toUpperCase(), M + txw + i * cw + cw / 2, y + 0.02, { align: 'center' })); y += 0.26; };
      hdr(); doc.setDrawColor(200);
      for (const r of rows.slice(1)) {
        if (r[0].startsWith('#')) { if (y + 0.75 > Hp - 0.8) { doc.addPage(); y = 0.8; hdr(); } y += 0.06; doc.setFont('helvetica', 'bold'); doc.setFontSize(9.8); doc.text(fillCo(r[0].replace(/^#+\s*/, '')), M + 0.08, y + 0.02); y += 0.1; doc.line(M, y, M + tw, y); y += 0.16; continue; }
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.2); const L = doc.splitTextToSize(fillCo(r[0]), txw - 0.2), h = L.length * 0.15 + 0.1;
        if (y + h > Hp - 0.8) { doc.addPage(); y = 0.8; hdr(); doc.setFont('helvetica', 'normal'); doc.setFontSize(9.2); }
        doc.text(L, M + 0.08, y); doc.setFont('helvetica', 'bold'); for (let i = 0; i < nc; i++) if (r[i + 1]) doc.text(r[i + 1], M + txw + i * cw + cw / 2, y, { align: 'center' });
        y += h - 0.04; doc.line(M, y - 0.08, M + tw, y - 0.08); y += 0.06; }
      y += 0.1; }
    else if (k === 'kv') { for (const [a, b] of x) { need(0.24); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(a, M, y); const L = doc.splitTextToSize(String(b || ''), W - 2 * M - 2.3); doc.setFont('helvetica', 'normal'); doc.text(L, M + 2.3, y); y += Math.max(1, L.length) * 0.17 + 0.07; } y += 0.08; }
  }
  /* signature blocks, two per row */
  const fields = []; y += 0.2;
  const blocks = t.roles.map((r, i) => ({ r, i })).filter(b => b.r.kind !== 'cc');
  for (let n = 0; n < blocks.length; n += 2) {
    need(1.35); const pg = doc.internal.getNumberOfPages() - 1;
    blocks.slice(n, n + 2).forEach((b, j) => {
      const x = M + j * 3.55, who = slots && slots[b.i] ? slots[b.i].name : '';
      doc.setDrawColor(150); doc.line(x, y + 0.62, x + 3.1, y + 0.62);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.text(b.r.role + (b.r.kind === 'witness' ? ' (witness)' : b.r.kind === 'approver' ? ' (approval)' : ''), x, y + 0.8);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text('Name: ' + (who || ''), x, y + 0.98); doc.text('Date:', x, y + 1.14);
      fields.push({ page: pg, x: x / W, y: (y + 0.05) / Hp, w: 2.4 / W, h: 0.55 / Hp, type: 'sig', slot: b.i });
      fields.push({ page: pg, x: (x + 0.4) / W, y: (y + 1.03) / Hp, w: 1.6 / W, h: 0.16 / Hp, type: 'date', slot: b.i });
    });
    y += 1.4;
  }
  const n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120); doc.text(`${t.name} · page ${i} of ${n}`, M, Hp - 0.45); doc.setTextColor(0); }
  return { bytes: new Uint8Array(doc.output('arraybuffer')), fields };
}

/* ---------- finishing: stamp fields, page footers and the certificate ---------- */
const ascii = s => String(s == null ? '' : s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/·/g, '-').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
const utc = t => t ? new Date(t).toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : '';
const loc = t => t ? LSIG.fmtWhen(t) : '';
async function finishPdf(env) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const src = await getPdf(env.doc.file), pdf = await PDFDocument.load(src, { ignoreEncryption: true });
  const H = await pdf.embedFont(StandardFonts.Helvetica), HB = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pages = pdf.getPages(), imgCache = {};
  const img = async d => imgCache[d] || (imgCache[d] = await pdf.embedPng(b64u8(d)));
  for (const f of env.fields) {
    const pg = pages[f.page]; if (!pg) continue; const { width: PW, height: PH } = pg.getSize();
    const x = f.x * PW, w = f.w * PW, h = f.h * PH, y = PH - f.y * PH - h, r = env.recipients.find(q => q.id === f.rid);
    if (!r || r.status !== 'signed') continue;
    if (f.type === 'sig' || f.type === 'init') {
      const sg = f.type === 'sig' ? S.signatures[r.sigId] : null, data = sg ? sg.img : f.value;
      if (data) { const im = await img(data), s = Math.min(w / im.width, h / im.height); pg.drawImage(im, { x, y: y + (h - im.height * s) / 2, width: im.width * s, height: im.height * s }); }
      if (f.type === 'sig' && r.code) pg.drawText(ascii(r.code), { x, y: y + h + 2, size: 5.5, font: H, color: rgb(0.05, 0.45, 0.42) });
    } else if (f.type === 'check') { if (f.value) pg.drawText('X', { x: x + w * 0.2, y: y + h * 0.18, size: Math.min(h, w) * 0.85, font: HB }); }
    else { const txt = ascii(f.type === 'date' ? new Date(r.signedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : f.type === 'name' ? r.name : f.value); const size = Math.max(6, Math.min(11, h * 0.72)); pg.drawText(txt, { x: x + 2, y: y + (h - size) / 2 + 1, size, font: H, maxWidth: w - 4 }); }
  }
  pages.forEach((pg, i) => { const { width } = pg.getSize(); pg.drawText(ascii(`Lynk Sign envelope ${env.no} - verification code ${env.code} - page ${i + 1} of ${pages.length}`), { x: 24, y: 12, size: 6.5, font: H, color: rgb(0.35, 0.4, 0.45) }); void width; });
  /* certificate of completion */
  let pg = pdf.addPage([612, 792]), y = 740; const L = 50, R = 562;
  const line = (t, o = {}) => { if (y < 60) { pg = pdf.addPage([612, 792]); y = 750; } pg.drawText(ascii(t), { x: L + (o.x || 0), y, size: o.size || 9, font: o.b ? HB : H, color: o.c || rgb(0.08, 0.15, 0.23), maxWidth: R - L - (o.x || 0) }); y -= (o.size || 9) + (o.gap ?? 4); };
  const rule = () => { pg.drawLine({ start: { x: L, y: y + 4 }, end: { x: R, y: y + 4 }, thickness: 0.6, color: rgb(0.8, 0.84, 0.88) }); y -= 8; };
  line('Certificate of completion', { b: 1, size: 18, gap: 8 });
  line('Lynk Sign', { size: 10, c: rgb(0.05, 0.45, 0.42), gap: 10 }); rule();
  [['Envelope', env.no], ['Verification code', env.code], ['Document', env.title], ['Original file', `${env.doc.file.name} - ${pages.length} page${pages.length > 1 ? 's' : ''}`], ['Original SHA-256', env.doc.sha256], ['Sent by', `${env.sender || ''} (${S.cfg.name})`], ['Created', `${utc(env.createdAt)}  |  ${loc(env.createdAt)}`], ['Sent', `${utc(env.sentAt)}  |  ${loc(env.sentAt)}`], ['Completed', `${utc(env.completedAt)}  |  ${loc(env.completedAt)}`], ['Signing order', env.ordered ? 'In order' : 'Any order']]
    .forEach(([a, b]) => { pg.drawText(ascii(a), { x: L, y, size: 8.5, font: HB }); pg.drawText(ascii(b), { x: L + 110, y, size: 8.5, font: H, maxWidth: R - L - 110 }); y -= 13; });
  y -= 6; line('Signers and recipients', { b: 1, size: 12, gap: 8 }); rule();
  for (const r of env.recipients) {
    if (y < 190) { pg = pdf.addPage([612, 792]); y = 750; }
    const sg = r.sigId ? S.signatures[r.sigId] : null, top = y;
    line(`${r.name}  <${r.email || 'no email'}>`, { b: 1, size: 10, gap: 3 });
    line(`${RKIND[r.kind] || r.kind}${r.title ? ' - ' + r.title : ''}  |  Identity check: ${r.code ? 'email + access code' : r.inPerson ? 'in person, on the sender\'s device' : 'email link'}`, { gap: 3 });
    if (r.sentAt) line(`Sent: ${utc(r.sentAt)}`, { gap: 2 }); if (r.viewedAt) line(`Viewed and agreed to sign electronically: ${utc(r.viewedAt)}`, { gap: 2 });
    if (r.status === 'signed') { line(`${r.kind === 'cc' ? 'Received' : 'Signed'}: ${utc(r.signedAt)}  |  ${loc(r.signedAt)}`, { b: 1, gap: 2 }); if (r.code) line(`Signature verification code: ${r.code}`, { gap: 2, c: rgb(0.05, 0.45, 0.42) }); if (sg) line(`Signature hash: ${sg.hash.slice(0, 40)}...  |  method: ${sg.method}`, { size: 7.5, gap: 2 }); }
    if (sg && sg.img) { const im = await img(sg.img), s = Math.min(150 / im.width, 44 / im.height); pg.drawImage(im, { x: R - im.width * s, y: top - 40, width: im.width * s, height: im.height * s }); }
    y -= 8;
  }
  line('Event history', { b: 1, size: 12, gap: 8 }); rule();
  for (const h of env.hist) line(`${utc(h.t)}   ${h.e}${h.by ? ' - ' + h.by : ''}`, { size: 7.8, gap: 3 });
  y -= 6; line(`History chain: each event is linked to the one before by SHA-256 (last link ${String((env.hist[env.hist.length - 1] || {}).h || '').slice(0, 24)}...).`, { size: 7.5, gap: 3 });
  line('To check this document, open Verify in Lynk Sign and drop in this PDF or enter the verification code. A changed file will not match.', { size: 7.5, gap: 3 });
  line('Electronic signatures are recognized under Canada\'s PIPEDA Part 2 and provincial electronic commerce acts, and the US ESIGN Act and UETA. Some documents need other formalities.', { size: 7.5, gap: 3 });
  pdf.setTitle(ascii(env.title)); pdf.setSubject('Lynk Sign envelope ' + env.no); pdf.setKeywords(['lynk-sign', env.no, env.code]); pdf.setProducer('Lynk Sign'); pdf.setCreator('Lynk Sign');
  pdf.setModificationDate(new Date(env.completedAt)); pdf.setCreationDate(new Date(env.createdAt));
  return new Uint8Array(await pdf.save());
}
