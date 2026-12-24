/* On-screen preview for every PDF the app makes (invoices, purchase orders, reports, labels, letters…).
   Any PDF that used to download straight away now opens in a preview first, drawn page by page with pdf.js,
   with Download and Print buttons. Several PDFs made together open as tabs in the same preview.
   LPV.embed(el, make) draws a document inside a page or dialog: make() is the function that normally saves the PDF.
   Same file in every Lynk app. */
(function () {
  'use strict';
  if (window.LPV) return;
  const PDFJS = 'vendor/pdf.min.js', WORKER = 'vendor/pdf.worker.min.js';
  let libP = null, dlg = null, docs = [], cur = 0, capture = null, origSave = null;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = t => typeof toast === 'function' ? toast(t) : null;
  const lib = () => window.pdfjsLib ? Promise.resolve(window.pdfjsLib) : libP || (libP = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = PDFJS;
    s.onload = () => { try { if (!pdfjsLib.GlobalWorkerOptions.workerSrc) pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER; res(pdfjsLib); } catch (e) { rej(e); } };
    s.onerror = () => { libP = null; rej(new Error('pdf.js did not load')); }; document.head.append(s);
  }));
  const toBlob = d => d instanceof Blob ? d : d instanceof ArrayBuffer || ArrayBuffer.isView(d) ? new Blob([d], { type: 'application/pdf' }) : null;
  const nice = n => String(n || 'Document').replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ');

  /* draw a PDF blob into an element as page images */
  async function draw(el, blob, width) {
    el.innerHTML = '<p class="lpv-wait">Preparing the preview…</p>';
    try {
      const L = await lib(), pdf = await L.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
      el.innerHTML = '';
      const w = Math.max(320, Math.min(width || el.clientWidth || 820, 1000));
      for (let p = 1; p <= Math.min(pdf.numPages, 60); p++) {
        const page = await pdf.getPage(p), v0 = page.getViewport({ scale: 1 }), sc = w / v0.width, ratio = Math.min(2, window.devicePixelRatio || 1);
        const vp = page.getViewport({ scale: sc * ratio }), c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height; c.style.width = w + 'px'; c.className = 'lpv-page'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${p} of ${pdf.numPages}`);
        el.append(c); await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      }
      if (pdf.numPages > 60) el.insertAdjacentHTML('beforeend', `<p class="lpv-wait">Showing the first 60 of ${pdf.numPages} pages. Download to see them all.</p>`);
    } catch (e) {
      /* fall back to the browser's own viewer */
      const u = URL.createObjectURL(blob); el.innerHTML = `<iframe class="lpv-frame" src="${u}" title="Document preview"></iframe><p class="lpv-wait">If nothing shows above, use Download.</p>`;
    }
  }

  function tabs() { return docs.length < 2 ? '' : `<div class="lpv-tabs" role="tablist">${docs.map((d, i) => `<button type="button" role="tab" aria-selected="${i === cur}" data-lpv-tab="${i}">${esc(nice(d.name))}</button>`).join('')}</div>`; }
  function render() {
    const d = docs[cur]; if (!d) return;
    dlg.querySelector('.lpv-h').textContent = nice(d.name);
    dlg.querySelector('.lpv-tabwrap').innerHTML = tabs();
    draw(dlg.querySelector('.lpv-body'), d.blob, Math.min(window.innerWidth - 120, 860));
  }
  function open(name, blob, ok, orig) {
    docs.push({ name, blob, ok, orig }); cur = docs.length - 1;
    if (!dlg) {
      const me = dlg = document.createElement('dialog'); dlg.className = 'lpv-dlg'; dlg.setAttribute('aria-labelledby', 'lpv-h');
      dlg.innerHTML = `<div class="lpv-top"><h2 class="lpv-h" id="lpv-h"></h2><span style="flex:1"></span>
        <button type="button" class="btn" data-lpv="print">Print</button>${window.LYNK_TPL ? '<button type="button" class="btn" data-lpv="docx" title="Download an editable Word copy">Word</button><button type="button" class="btn" data-lpv="xlsx" title="Download an editable Excel copy">Excel</button>' : ''}<button type="button" class="btn" data-lpv="email" title="Email this PDF">Email</button><button type="button" class="btn p" data-lpv="dl">Download PDF</button><button type="button" class="btn" data-lpv="close">Close</button></div>
        <div class="lpv-tabwrap"></div><div class="lpv-body"></div>`;
      document.body.append(dlg);
      dlg.addEventListener('click', e => {
        const t = e.target.closest('[data-lpv-tab]'); if (t) { cur = +t.dataset.lpvTab; render(); return; }
        const b = e.target.closest('[data-lpv]'); if (!b) return; const d = docs[cur];
        if (b.dataset.lpv === 'close') { dlg = null; docs = []; cur = 0; me.close(); return; }
        if (b.dataset.lpv === 'dl' && d) d.orig ? d.orig(d.name, d.blob, d.ok) : dlBlob(d.name, d.blob);
        if (b.dataset.lpv === 'print' && d) print(d);
        if (b.dataset.lpv === 'email' && d) emailDoc(d);
        if ((b.dataset.lpv === 'docx' || b.dataset.lpv === 'xlsx') && d && window.LYNK_TPL) LYNK_TPL.convert(b.dataset.lpv, d.blob, d.name);
      });
      me.addEventListener('close', () => { for (const t of me.querySelectorAll('[popover]')) document.body.append(t); me.remove(); if (dlg === me) { dlg = null; docs = []; cur = 0; } });
      dlg.showModal();
    }
    render();
  }
  /* Email: on phones and some computers the system share sheet attaches the PDF directly. Otherwise the PDF is downloaded
     and a new message opens in the user's email program, ready for the file to be attached (a web page cannot attach files
     to an email or send email by itself). */
  async function emailDoc(d) {
    const nm = /\.pdf$/i.test(d.name) ? d.name : d.name + '.pdf', title = nm.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ');
    if (window.LMAIL) { try { if (dlg && dlg.open) dlg.close(); } catch (e) { } return LMAIL.compose({ files: [{ name: nm, blob: d.blob }] }); }
    const co = (typeof S !== 'undefined' && S.cfg && S.cfg.name) || '';
    try { const f = new File([d.blob], nm, { type: 'application/pdf' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title, text: `${title}${co ? ' from ' + co : ''}` }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    dlBlob(nm, d.blob);
    const body = `Hello,\n\nPlease find ${title} attached.\n\nThank you,\n${co}`;
    setTimeout(() => { location.href = `mailto:?subject=${encodeURIComponent(title + (co ? ' · ' + co : ''))}&body=${encodeURIComponent(body)}`; }, 400);
    if (typeof toast === 'function') toast(`${nm} downloaded: attach it to the email that just opened`);
  }
  function dlBlob(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  /* print the drawn pages: only the preview is printed */
  function print() {
    const pages = dlg && dlg.querySelectorAll('.lpv-body canvas'); if (!pages || !pages.length) return say('The preview is still loading');
    const box = document.createElement('div'); box.id = 'lpv-print';
    for (const c of pages) { const i = new Image(); i.src = c.toDataURL('image/png'); box.append(i); }
    document.body.append(box); document.body.classList.add('lpv-printing');
    const done = () => { document.body.classList.remove('lpv-printing'); box.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); setTimeout(() => { try { window.print(); } catch (e) { say('Printing is blocked here: use Download and print the file'); } setTimeout(done, 1500); }, 150);
  }

  /* hook every PDF save */
  function hook() {
    const orig = window.saveFile;
    if (typeof orig === 'function' && !orig._lpv) {
      const w = async function (name, data, ok) {
        const blob = /\.pdf$/i.test(String(name)) ? toBlob(data) : null;
        if (blob && capture) { capture(blob, name); return true; }
        if (blob && !window.LPV_OFF) { open(name, blob, ok, (n, b, k) => orig.call(this, n, b, k)); return true; }
        return orig.apply(this, arguments);
      };
      w._lpv = true; window.saveFile = w; origSave = orig;
    }
    const J = window.jspdf && window.jspdf.jsPDF;
    if (J && J.API && !J.API._lpv) {
      const os = J.API.save;
      J.API.save = function (name, o) { const n = name || 'document.pdf'; const b = this.output('blob'); if (capture) { capture(b, n); return this; } if (window.LPV_OFF) return os.call(this, name, o); open(n, b, null, origSave ? (nn, bb, kk) => origSave(nn, bb, kk) : null); return this; };
      J.API._lpv = true;
    }
  }
  hook(); document.addEventListener('DOMContentLoaded', hook); window.addEventListener('load', hook); setTimeout(hook, 1500); setTimeout(hook, 5000);
  /* jsPDF may load after this file: hook it when it appears */
  let tries = 0; const iv = setInterval(() => { hook(); if ((window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API._lpv) || ++tries > 40) clearInterval(iv); }, 500);

  /* run a function that saves a PDF and get the PDF back instead */
  function grab(make) {
    return new Promise(res => {
      let got = null; capture = (b, n) => { if (!got) got = { blob: b, name: n }; };
      Promise.resolve().then(() => make()).catch(() => null).then(() => setTimeout(() => { capture = null; res(got); }, 30));
    });
  }
  async function embed(el, make, width) {
    if (typeof el === 'string') el = document.getElementById(el); if (!el) return;
    el.classList.add('lpv-inline'); el.innerHTML = '<p class="lpv-wait">Preparing the preview…</p>';
    const g = await grab(make); if (!g) { el.innerHTML = ''; return; }
    draw(el, g.blob, width || Math.min(el.clientWidth || 760, 860));
  }
  window.LPV = { open: (name, data) => { const b = toBlob(data); if (b) open(name || 'document.pdf', b); }, embed, grab, draw };

  const css = document.createElement('style');
  css.textContent = `.lpv-dlg{width:min(980px,96vw);max-height:94vh;padding:0;border:0;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.3);display:flex;flex-direction:column}
.lpv-dlg:not([open]){display:none}.lpv-dlg::backdrop{background:rgba(16,24,32,.55)}
.lpv-top{display:flex;gap:8px;align-items:center;padding:14px 18px;border-bottom:1px solid #e3e8ec;position:sticky;top:0;background:#fff;z-index:1}.lpv-h{margin:0;font-size:1.15rem;text-transform:capitalize}
.lpv-tabs{display:flex;gap:4px;flex-wrap:wrap;padding:8px 18px 0}.lpv-tabs button{border:1px solid #d5dde4;background:#fff;border-radius:8px;padding:5px 10px;cursor:pointer;font:inherit;font-size:13px;text-transform:capitalize}.lpv-tabs button[aria-selected=true]{background:#0A7068;color:#fff;border-color:#0A7068}
.lpv-body{overflow:auto;padding:18px;background:#eef1f4;display:flex;flex-direction:column;align-items:center;gap:14px;min-height:300px}
.lpv-page{background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15);max-width:100%;height:auto}.lpv-wait{color:#5f6b78;margin:20px}.lpv-frame{width:100%;height:70vh;border:0;background:#fff}
.lpv-inline{display:flex;flex-direction:column;align-items:center;gap:10px;background:#eef1f4;border-radius:10px;padding:12px;margin:10px 0;max-height:70vh;overflow:auto}
#lpv-print{display:none}
@media print{body.lpv-printing>*:not(#lpv-print){display:none!important}body.lpv-printing #lpv-print{display:block!important}#lpv-print img{width:100%;page-break-after:always;display:block}}`;
  document.head.append(css);
})();
