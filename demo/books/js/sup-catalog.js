/* Supply: Supplier prices section (Buy menu) with two tabs:
   1. Price lists: prices you have confirmed with suppliers (supprices, see sup-prices.js)
   2. Supplier catalogue: whole supplier price files (tens of thousands of lines) kept as catalogue lines, NOT inventory items.
      A line becomes an inventory item only when you add it to inventory, a quote or a purchase order.
   Storage: lines are kept in blocks of 1,000. On Lynk Cloud the blocks sync like other records; in the browser demo
   they are kept in this browser's IndexedDB, because the demo's normal storage is too small for big files. */
(function () {
  if (!document.getElementById('v-supprices')) return;
  const XLSX_URL = 'vendor/xlsx.full.min.js';
  const F = ['vsku', 'name', 'mfr', 'gtin', 'pack', 'price', 'cat', 'notes'];
  const FL = { vsku: "Supplier's product code", name: 'Description', mfr: 'Manufacturer / brand', gtin: 'GTIN / UPC / barcode', pack: 'Pack size / unit', price: 'Unit price', cat: 'Category', notes: 'Notes' };
  const GUESS = { vsku: ['supplier code', 'vendor code', 'item code', 'item #', 'item no', 'product code', 'sku', 'part', 'catalog', 'code', 'ref'], name: ['description', 'product name', 'item name', 'name', 'product', 'item', 'desc'], mfr: ['manufacturer', 'brand', 'mfr', 'maker', 'vendor name', 'labeler'], gtin: ['gtin', 'upc', 'ean', 'barcode', 'ndc', 'din'], pack: ['pack', 'uom', 'unit', 'size', 'package'], price: ['net price', 'unit price', 'price', 'cost', 'each', 'amount'], cat: ['category', 'class', 'group', 'department', 'type'], notes: ['note', 'comment', 'remark'] };
  const CHUNK = 1000;
  const demo = () => !!(window.claude && window.claude.__demo);
  let IDB = null, MEM = [], memReady = false; const HAY = new Map();
  const CAT = { tab: 'lists', q: '', sup: '', file: '', only: '', page: 0, sel: new Set() };

  /* ---------- storage ---------- */
  if (!COLS.includes('supcat')) COLS.push('supcat'); S.supcat = S.supcat || {};
  const idbOpen = () => IDB || (IDB = new Promise((res, rej) => { const r = indexedDB.open('lynk-supcat', 1); r.onupgradeneeded = () => r.result.createObjectStore('chunks', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const idbAll = async () => { const d = await idbOpen(); return new Promise((res, rej) => { const q = d.transaction('chunks').objectStore('chunks').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); }); };
  const idbPut = async cs => { const d = await idbOpen(); return new Promise((res, rej) => { const tx = d.transaction('chunks', 'readwrite'), st = tx.objectStore('chunks'); for (const c of cs) st.put(c); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); };
  const idbDel = async ids => { const d = await idbOpen(); return new Promise((res, rej) => { const tx = d.transaction('chunks', 'readwrite'), st = tx.objectStore('chunks'); for (const i of ids) st.delete(i); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); };
  async function loadMem() { if (!demo()) { memReady = true; return; } try { MEM = await idbAll(); } catch (e) { console.warn('catalogue storage', e); } memReady = true; if (route() === 'supprices') soon(); }
  const chunks = () => { const a = demo() ? MEM : list('supcat'); return firm ? a.filter(c => SUP(c.supplierId)) : a; };
  async function putChunks(cs) { if (demo()) { await idbPut(cs); MEM.push(...cs); } else for (const c of cs) save('supcat', c); }
  async function delFile(fid) { const ids = chunks().filter(c => c.fileId === fid).map(c => c.id); if (demo()) { await idbDel(ids); MEM = MEM.filter(c => c.fileId !== fid); } else for (const i of ids) del('supcat', i); for (const i of ids) HAY.delete(i); }

  /* ---------- lines ---------- */
  const line = (c, i) => { const r = c.rows[i] || []; const o = { key: c.id + ':' + i, supplierId: c.supplierId, cur: c.cur, file: c.file, fileId: c.fileId, validTo: c.validTo }; F.forEach((f, j) => o[f] = r[j] ?? ''); o.price = num(o.price); return o; };
  const lineByKey = k => { const [cid, i] = String(k).split(':'); const c = chunks().find(x => x.id === cid); return c ? line(c, +i) : null; };
  const h0 = (c, i) => hay(c)[i];
  const hay = c => { let h = HAY.get(c.id); if (!h) { h = c.rows.map(r => (r[0] + ' ' + r[1] + ' ' + r[2] + ' ' + r[3] + ' ' + r[6]).toLowerCase()); HAY.set(c.id, h); } return h; };
  const linked = () => { const m = new Map(); for (const p of list('supprices')) if (p.catKey && IT(p.itemId)) m.set(p.catKey, p.itemId); return m; };
  const files = () => { const m = new Map(); for (const c of chunks()) { const f = m.get(c.fileId) || { fileId: c.fileId, file: c.file, supplierId: c.supplierId, n: 0, t: c.t, by: c.by, validTo: c.validTo, cur: c.cur }; f.n += c.rows.length; m.set(c.fileId, f); } return [...m.values()].sort((a, b) => b.t - a.t); };

  /* ---------- the section ---------- */
  VIEWS.supprices = renderSupView; if (typeof SUPV !== 'undefined' && !SUPV.includes('supprices')) SUPV.push('supprices');
  const firm = typeof curClient === 'function'; /* Lynk Books: one catalogue per client, shown when a client is open */
  function renderSupView() {
    if (firm && !curClient()) { $('supprices-seg').innerHTML = ''; $('supprices-body').innerHTML = '<p class="empty">Open a client first.</p>'; return; }
    /* one page: confirmed supplier prices on top, the lines of whole supplier files below, one search for both */
    $('supprices-seg').innerHTML = '';
    $('supprices-sub').textContent = 'Every supplier price in one place: prices you have confirmed (purchase orders use these) and whole supplier price files you imported. One search covers both.';
    const host = $('supprices-body'); let pb = $('sp-merged-p'), cb0 = $('sp-merged-c');
    if (!pb || !cb0 || !host.contains(pb)) { host.innerHTML = '<div id="sp-merged-p"></div><div id="sp-merged-c" style="margin-top:22px"></div>'; pb = $('sp-merged-p'); cb0 = $('sp-merged-c'); }
    if (!renderSupView.catOnly) { renderSupPrices(pb); const ss = $('sp-sup'); CAT.sup = ss ? ss.value : ''; } renderSupView.catOnly = false;
    const sq = $('sp-q'); CAT.q = sq ? sq.value : '';
    const b = cb0;
    if (!memReady) { b.innerHTML = '<p class="note">Opening the supplier files…</p>'; return; }
    const fs = files(), total = fs.reduce((s, f) => s + f.n, 0), L = linked();
    const q = CAT.q.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean), per = 50;
    const hits = [];
    for (const c of chunks()) { if (CAT.sup && c.supplierId !== CAT.sup) continue; if (CAT.file && c.fileId !== CAT.file) continue; const h = hay(c);
      for (let i = 0; i < c.rows.length; i++) { if (words.length && !words.every(w => h[i].includes(w))) continue; if (CAT.only === 'new' && L.has(c.id + ':' + i)) continue; if (CAT.only === 'inv' && !L.has(c.id + ':' + i)) continue; hits.push([c, i]); } }
    if (words.length > 1) { const sc = ([c, i]) => (String(c.rows[i][1]).toLowerCase().includes(q) ? 0 : 2) + (words.every(w => new RegExp('(^|[^0-9a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^0-9a-z])').test(h0(c, i))) ? 0 : 1); hits.sort((a, b) => sc(a) - sc(b)); }
    CAT.hits = hits;
    const more = hits.length > (CAT.page + 1) * per, page = hits.slice(CAT.page * per, (CAT.page + 1) * per).map(([c, i]) => line(c, i));
    b.innerHTML = `<h2 style="margin:0 0 4px">From supplier price files</h2><p class="mute" style="margin:0 0 10px">Lines from whole supplier files${CAT.q ? ` matching <b>${esc(CAT.q)}</b>` : ''}. They are not in your inventory until you add, quote or order them.</p><div class="grid g4" style="margin-bottom:12px">${stat(total.toLocaleString(), 'Catalogue lines')}${stat(new Set(fs.map(f => f.supplierId)).size, 'Suppliers')}${stat(fs.length, 'Files imported')}${stat(L.size.toLocaleString(), 'Lines added to inventory')}</div>
      <div class="row" style="margin-bottom:10px;gap:8px;flex-wrap:wrap">
        <select id="cat-sup" style="width:auto" aria-label="Supplier">${opts([['', 'All suppliers'], ...[...new Set(fs.map(f => f.supplierId))].map(id => [id, (SUP(id) || {}).name || 'Removed supplier'])], CAT.sup)}</select>
        <select id="cat-file" style="width:auto" aria-label="File">${opts([['', 'All files'], ...fs.map(f => [f.fileId, f.file])], CAT.file)}</select>
        <select id="cat-only" style="width:auto" aria-label="Show">${opts([['', 'All lines'], ['new', 'Not in inventory yet'], ['inv', 'Already in inventory']], CAT.only)}</select>
        <span class="sp"></span>${total ? '<button class="btn" data-a="catcsv">Export matching lines</button>' : ''}<button class="btn p" data-a="catimport">Import whole supplier file</button></div>
      ${!total ? `<div class="card"><h3 style="margin-top:0">Bring in a supplier's full price file</h3><p>Upload a CSV or Excel file from your supplier, even one with tens of thousands of lines. Nothing is added to your inventory: search the catalogue, then add only the lines you decide to stock, quote or order.</p><ol><li>Choose <b>Import supplier file</b> and pick the supplier.</li><li>Check which column is the code, description, price and so on. They are matched for you.</li><li>Search the catalogue and use <b>Add to inventory</b>, <b>Quote</b> or <b>Order</b> on any line.</li></ol></div>` :
      `<div id="cat-bulk" class="row" style="gap:8px;margin-bottom:8px;${CAT.sel.size ? '' : 'display:none'}"><b>${CAT.sel.size} selected</b><button class="btn sm p" data-a="catbulk">Add selected to inventory</button><button class="btn sm" data-a="catclear">Clear selection</button></div>
      <div class="tw scroll"><table class="nosort lx-no" id="cat-t"><thead><tr><th style="width:30px"><input type="checkbox" id="cat-all" aria-label="Select this page"></th><th>Their code</th><th>Description</th><th>Brand</th><th>Barcode</th><th>Pack</th><th>Price</th><th>Supplier</th><th>Status</th><th></th></tr></thead><tbody>
      ${page.map(l => { const it = L.get(l.key); return `<tr><td><input type="checkbox" data-ck="${l.key}" ${CAT.sel.has(l.key) ? 'checked' : ''} ${it ? 'disabled' : ''} aria-label="Select ${esc(l.name)}"></td><td>${esc(l.vsku)}</td><td><b>${esc(l.name)}</b>${l.cat ? `<div class="mute">${esc(l.cat)}</div>` : ''}${l.notes ? `<div class="mute">${esc(l.notes)}</div>` : ''}</td><td>${esc(l.mfr)}</td><td>${esc(l.gtin)}</td><td>${esc(l.pack)}</td><td><b>${cur(l.price)}</b>${l.cur && l.cur !== (S.cfg.cur || 'CAD') ? ' ' + esc(l.cur) : ''}</td><td>${esc((SUP(l.supplierId) || {}).name || '')}</td>
        <td>${it ? `<a href="#" data-a="itemview" data-id="${it}"><span class="tag o">In inventory</span></a>` : '<span class="mute">Catalogue only</span>'}</td>
        <td><div style="display:flex;gap:4px;justify-content:flex-end">${it ? '' : `<button class="btn sm" data-a="catadd" data-id="${l.key}">Add to inventory</button>`}<button class="btn sm" data-a="catquote" data-id="${l.key}">Quote</button><button class="btn sm" data-a="catpo" data-id="${l.key}">Order</button></div></td></tr>`; }).join('') || `<tr><td colspan="10" class="mute" style="padding:18px">No lines match${q ? ` "${esc(CAT.q)}"` : ''}.</td></tr>`}</tbody></table></div>
      <div class="row" style="margin-top:8px;gap:8px;align-items:center"><span class="mute">${page.length ? `Showing ${(CAT.page * per + 1).toLocaleString()}–${(CAT.page * per + page.length).toLocaleString()}${words.length || CAT.sup || CAT.file || CAT.only ? ` of ${hits.length.toLocaleString()} matching` : ` of ${total.toLocaleString()}`}` : ''}</span><span class="sp"></span><button class="btn sm" data-a="catpg" data-id="-1" ${CAT.page ? '' : 'disabled'}>Previous</button><button class="btn sm" data-a="catpg" data-id="1" ${more ? '' : 'disabled'}>Next</button></div>
      <h3 style="margin-top:22px">Imported files</h3>${tbl(['File', 'Supplier', 'Lines', 'Valid until', 'Imported', ''], fs.map(f => `<tr><td><b>${esc(f.file)}</b></td><td>${esc((SUP(f.supplierId) || {}).name || '')}</td><td>${f.n.toLocaleString()}</td><td>${f.validTo ? esc(fmtDate(f.validTo)) : 'Open'}</td><td>${esc(fmtDate(new Date(f.t).toISOString().slice(0, 10)))} · ${esc(f.by || '')}</td><td><button class="btn sm" data-a="catdelfile" data-id="${f.fileId}">Remove</button></td></tr>`))}
      <p class="note">${demo() ? 'Demo: the catalogue is kept in this browser only.' : 'The catalogue is shared with everyone in your organization.'} Catalogue lines do not count toward your plan's item limit; only lines you add to inventory do.</p>`}`;
    const reCat = () => { renderSupView.catOnly = true; renderSupView(); };
    if (sq && !sq.dataset.catb) { sq.dataset.catb = 1; let tm; sq.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { CAT.page = 0; reCat(); }, 300); }); }
    for (const [id, k] of [['cat-sup', 'sup'], ['cat-file', 'file'], ['cat-only', 'only']]) $(id).onchange = e => { CAT[k] = e.target.value; CAT.page = 0; reCat(); };
    const t = $('cat-t'); if (t) { t.querySelectorAll('[data-ck]').forEach(c => c.onchange = () => { c.checked ? CAT.sel.add(c.dataset.ck) : CAT.sel.delete(c.dataset.ck); const bb = $('cat-bulk'); bb.style.display = CAT.sel.size ? '' : 'none'; bb.querySelector('b').textContent = CAT.sel.size + ' selected'; });
      $('cat-all').onchange = e => { t.querySelectorAll('[data-ck]:not(:disabled)').forEach(c => { c.checked = e.target.checked; c.onchange(); }); }; }
  }
  ACT.catpg = d => { CAT.page = Math.max(0, CAT.page + num(d)); renderSupView.catOnly = true; renderSupView(); $('sp-merged-c').scrollIntoView({ block: 'start' }); };
  ACT.catcsv = () => { const hs = CAT.hits || []; if (!hs.length) return toast('Nothing to export'); saveFile(`supplier-catalogue-${today()}.csv`, toCSV([['Supplier', 'Their code', 'Description', 'Brand', 'Barcode', 'Pack', 'Price', 'Currency', 'Category', 'Notes', 'File'], ...hs.map(([c, i]) => { const l = line(c, i); return [(SUP(l.supplierId) || {}).name || '', l.vsku, l.name, l.mfr, l.gtin, l.pack, l.price, l.cur, l.cat, l.notes, l.file]; })]), `${hs.length.toLocaleString()} lines exported`); };
  ACT.catclear = () => { CAT.sel.clear(); renderSupView(); };
  window.LCAT = { count: sid => memReady ? files().filter(f => f.supplierId === sid).reduce((t, f) => t + f.n, 0) : 0 };
  /* one Import button for both kinds of supplier file */
  const chooser = go => formDlg({ title: 'Import a supplier price file', rows: [[{ id: 'k', label: 'What is in the file?', type: 'select', options: [['prices', 'Prices to compare and order with (CSV, Excel or PDF)'], ['cat', 'A whole supplier catalogue (CSV or Excel, even 50,000+ lines)']] }]],
    html: '<p class="note">Prices become supplier prices: the best price, province prices and purchase orders use them. A whole catalogue is kept as searchable lines on this page; nothing goes into your inventory until you add, quote or order a line.</p>', saveLabel: 'Choose file',
    onSave: v => { setTimeout(() => v.k === 'cat' ? ACT.catimport() : go(), 60); } });
  const wrapImp = () => { for (const k of ['spimport', 'plimport']) { const f = ACT[k]; if (!f || f.merged) continue;
      ACT[k] = k === 'plimport' ? function (kind, ...r) { return kind === 'cus' ? f(kind, ...r) : chooser(() => f(kind, ...r)); } : (...r) => chooser(() => f(...r)); ACT[k].merged = true; } };
  wrapImp(); window.addEventListener('load', wrapImp);
  window.LCAT = { count: sid => memReady ? files().filter(f => f.supplierId === sid).reduce((t, f) => t + f.n, 0) : 0 };
  /* one Import button for both kinds of supplier file */
  const impPrices = ACT.spimport;
  if (impPrices && !impPrices.merged) { ACT.spimport = () => formDlg({ title: 'Import a supplier price file', rows: [[{ id: 'k', label: 'What is in the file?', type: 'select', options: [['prices', 'Prices to compare and order with (CSV, Excel or PDF, up to a few thousand lines)'], ['cat', 'A whole supplier catalogue (CSV or Excel, even 50,000+ lines)']] }]],
    html: '<p class="note">Prices become supplier prices: best price, province prices and purchase orders use them. A whole catalogue is kept as searchable lines; nothing goes into your inventory until you add, quote or order a line.</p>', saveLabel: 'Choose file',
    onSave: v => { setTimeout(() => v.k === 'cat' ? ACT.catimport() : impPrices(), 60); } }); ACT.spimport.merged = true; }
  ACT.catdelfile = async fid => { const f = files().find(x => x.fileId === fid); if (!f) return; if (!await ask(`Remove ${f.file}?`, `${f.n.toLocaleString()} catalogue lines are removed. Items already added to inventory stay.`, { yes: 'Remove' })) return; await delFile(fid); audit('Supplier catalogue removed', `${f.file} (${f.n} lines)`); toast('Removed'); soon(); };

  /* ---------- import ---------- */
  const loadXLSX = () => window.XLSX ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = XLSX_URL; s.onload = res; s.onerror = () => rej(new Error('The Excel reader did not load. Save the file as CSV and try again.')); document.head.appendChild(s); });
  async function readRows(file) { const ext = file.name.split('.').pop().toLowerCase();
    if (['xlsx', 'xls', 'xlsm', 'ods'].includes(ext)) { await loadXLSX(); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); const ws = wb.Sheets[wb.SheetNames[0]]; return XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }); }
    let txt = await file.text(); if (txt.charCodeAt(0) === 0xfeff) txt = txt.slice(1); const first = txt.slice(0, txt.indexOf('\n') > 0 ? txt.indexOf('\n') : 500);
    if (first.split('\t').length > first.split(',').length && first.split('\t').length > 2) return txt.split(/\r?\n/).map(l => l.split('\t'));
    if (first.split(';').length > first.split(',').length + 1) return parseCSV(txt.replace(/;/g, ','));
    return parseCSV(txt); }
  const guess = H => { const used = new Set(), out = {}; const h = H.map(x => String(x || '').toLowerCase().trim());
    for (const f of F) { let best = -1; for (const g of GUESS[f]) { best = h.findIndex((x, i) => !used.has(i) && x === g); if (best >= 0) break; } if (best < 0) for (const g of GUESS[f]) { best = h.findIndex((x, i) => !used.has(i) && x.includes(g)); if (best >= 0) break; } if (best >= 0) { out[f] = best; used.add(best); } else out[f] = -1; } return out; };
  ACT.catimport = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,.txt,.tsv,.xlsx,.xls,.xlsm,.ods'; inp.onchange = async () => { const file = inp.files[0]; if (!file) return; toast('Reading ' + file.name + '…');
    let rows; try { rows = (await readRows(file)).filter(r => r && r.some(c => String(c).trim())); } catch (e) { return toast(e.message || String(e)); }
    if (rows.length < 2) return toast('That file has no rows under the heading');
    let hr = 0; for (let i = 0; i < Math.min(10, rows.length); i++) if (rows[i].filter(c => String(c).trim()).length >= Math.max(2, rows[i].length * 0.5)) { hr = i; break; }
    const H = rows[hr].map((c, i) => String(c || '').trim() || 'Column ' + (i + 1)), data = rows.slice(hr + 1), g = guess(H), colOpts = [['-1', '(not in this file)'], ...H.map((h, i) => [String(i), h])];
    const sups = list('suppliers').sort((a, c) => a.name.localeCompare(c.name)), byName = sups.find(s => file.name.toLowerCase().includes(String(s.name).toLowerCase().split(/\s+/)[0]));
    formDlg({ title: 'Import supplier catalogue', wide: true,
      top: `<p class="note" style="margin-top:0"><b>${esc(file.name)}</b>: ${data.length.toLocaleString()} lines. They are kept as catalogue lines, not inventory items. Check the columns below; they were matched by their headings.</p>`,
      rows: [[{ id: 'sup', label: 'Supplier', type: 'select', options: [['', 'Choose…'], ...sups.map(s => [s.id, s.name]), ['new', '+ New supplier…']], value: byName ? byName.id : '' }, { id: 'newsup', label: 'New supplier name (if new)' }, { id: 'cur', label: 'Currency', value: S.cfg.cur || 'CAD' }, { id: 'validTo', label: 'Prices valid until', type: 'date' }],
        F.slice(0, 4).map(f => ({ id: 'c_' + f, label: FL[f], type: 'select', options: colOpts, value: String(g[f]) })), F.slice(4).map(f => ({ id: 'c_' + f, label: FL[f], type: 'select', options: colOpts, value: String(g[f]) }))],
      html: `<h4 style="margin:12px 0 4px">First lines of the file</h4><div class="tw scroll"><table class="nosort lx-no"><thead><tr>${H.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${data.slice(0, 5).map(r => `<tr>${H.map((_, i) => `<td>${esc(String(r[i] ?? '').slice(0, 60))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
      saveLabel: `Import ${data.length.toLocaleString()} lines`,
      onSave: v => { let sid = v.sup; if (sid === 'new') { if (!v.newsup) return toast('Type the new supplier\'s name'), false; sid = save('suppliers', { id: uid(), name: v.newsup, type: 'dist', qual: 'pending', t: Date.now() }).id; } if (!sid) return toast('Choose the supplier'), false;
        const ci = F.map(f => +v['c_' + f]); if (ci[1] < 0 && ci[0] < 0) return toast('Choose at least the description or the product code column'), false; if (ci[5] < 0) return toast('Choose the price column'), false;
        const clean = x => String(x ?? '').trim(), money = x => { const s = clean(x).replace(/[^0-9.,-]/g, ''); return num(s.includes(',') && !s.includes('.') ? s.replace(',', '.') : s.replace(/,/g, '')); };
        const out = []; for (const r of data) { const row = F.map((f, j) => ci[j] < 0 ? '' : f === 'price' ? money(r[ci[j]]) : clean(r[ci[j]]).slice(0, 300)); if (!row[0] && !row[1]) continue; out.push(row); }
        const fileId = uid(), t = Date.now(), cs = []; for (let i = 0; i < out.length; i += CHUNK) cs.push({ id: fileId + '-' + (i / CHUNK), fileId, file: file.name, supplierId: sid, cur: v.cur, validTo: v.validTo, rows: out.slice(i, i + CHUNK), t, by: userName() });
        putChunks(cs).then(() => { audit('Supplier catalogue imported', `${file.name}: ${out.length} lines from ${(SUP(sid) || {}).name}`); toast(`${out.length.toLocaleString()} catalogue lines imported`); SEG.supprices = 'cat'; CAT.file = ''; CAT.page = 0; soon(); }).catch(e => toast('Could not save the catalogue: ' + (e.message || e)));
      } }); }; inp.click(); };

  /* ---------- from a line to inventory, a quote or a purchase order ---------- */
  function mkItem(l, v) { const it = save('items', { id: uid(), name: v.name || l.name || l.vsku, sku: v.sku || '', mfr: v.mfr || l.mfr, gtin: v.gtin || l.gtin, pack: l.pack, cost: num(v.cost ?? l.price), price: num(v.price), cat: v.cat || 'otc', storage: v.storage || 'room', lotCtl: v.lotCtl !== false, src: 'catalogue', t: Date.now() });
    save('supprices', { id: uid(), supplierId: l.supplierId, itemId: it.id, vsku: l.vsku, price: l.price, cur: l.cur, validFrom: today(), validTo: l.validTo || '', catKey: l.key, notes: 'From catalogue ' + l.file + (l.pack ? ' · pack ' + l.pack : ''), by: userName(), t: Date.now() });
    audit('Item added from supplier catalogue', `${iname(it)} · ${(SUP(l.supplierId) || {}).name || ''} ${l.vsku}`); return it; }
  const itemFor = k => linked().get(k);
  ACT.catadd = (k, el, then) => { const l = lineByKey(k); if (!l) return; const have = itemFor(k); if (have) return then ? then(have) : ACT.itemview(have);
    const mk = num(S.cfg.markup) || 30;
    formDlg({ title: 'Add to inventory', top: `<p class="note" style="margin-top:0">From ${esc((SUP(l.supplierId) || {}).name || '')}'s catalogue (${esc(l.file)}). The supplier's code and price are saved on the item's supplier prices.</p>`,
      rows: [{ id: 'name', label: 'Item name', value: l.name || l.vsku, req: true }, [{ id: 'sku', label: 'Your SKU (optional)', value: '' }, { id: 'mfr', label: 'Manufacturer', value: l.mfr }, { id: 'gtin', label: 'GTIN / barcode', value: l.gtin }],
        [{ id: 'cost', label: 'Cost (supplier price)', type: 'number', value: l.price }, { id: 'price', label: `Your selling price (${mk}% markup)`, type: 'number', value: r2(l.price * (1 + mk / 100)) }, { id: 'storage', label: 'Storage', type: 'select', options: Object.entries(STORE).map(([a, b]) => [a, b[0]]), value: 'room' }],
        { id: 'lotCtl', label: 'Track lots and expiry', type: 'check', value: true }],
      saveLabel: then ? 'Add and continue' : 'Add to inventory',
      onSave: v => { if (!v.name) return toast('Enter a name'), false; const it = mkItem(l, v); toast(iname(it) + ' added to inventory'); if (then) setTimeout(() => then(it.id), 0); } }); };
  ACT.catbulk = async () => { const keys = [...CAT.sel].filter(k => !itemFor(k)); if (!keys.length) return toast('Nothing to add'); const mk = num(S.cfg.markup) || 30;
    if (!await ask(`Add ${keys.length} lines to inventory?`, `Each becomes an item with the supplier's price as its cost and a ${mk}% markup as its selling price. You can edit each item afterwards.`, { yes: 'Add to inventory', safe: true })) return;
    let n = 0; for (const k of keys) { const l = lineByKey(k); if (!l) continue; mkItem(l, { cost: l.price, price: r2(l.price * (1 + mk / 100)) }); n++; } CAT.sel.clear(); toast(`${n} items added to inventory`); soon(); };
  ACT.catquote = k => ACT.catadd(k, null, itemId => { const cs = list('customers').sort((a, b) => a.name.localeCompare(b.name)), drafts = list('quotes').filter(q => ['draft', 'sent'].includes(q.status || 'draft') && !q.soId && !q.invId).sort((a, b) => b.t - a.t).slice(0, 30);
    formDlg({ title: 'Add to a quote', rows: [{ id: 'q', label: 'Quote', type: 'select', options: [['new', 'New quote'], ...drafts.map(q => [q.id, `${q.no} · ${(CUS(q.customerId) || {}).name || ''}`])] }, [{ id: 'cus', label: 'Customer (new quote)', type: 'select', options: [['', 'Choose…'], ...cs.map(c => [c.id, c.name])] }, { id: 'qty', label: 'Quantity', type: 'number', value: 1 }]], saveLabel: 'Add and open quote',
      onSave: v => { const qty = Math.max(1, num(v.qty)); let q; if (v.q === 'new') { if (!v.cus) return toast('Choose the customer'), false; q = save('quotes', { id: uid(), no: nextNo('quotes', 'Q'), customerId: v.cus, date: today(), expires: addDays(today(), 30), disc: 0, status: 'draft', lines: [], by: userName(), t: Date.now() }); } else q = S.quotes[v.q];
        q = save('quotes', { ...q, lines: [...(q.lines || []), { itemId, qty, price: priceFor(itemId, q.customerId) }] }); audit('Catalogue item added to quote', q.no); setTimeout(() => ACT.sqopen(q.id), 0); } }); });
  ACT.catpo = k => ACT.catadd(k, null, itemId => { const l = lineByKey(k), drafts = list('pos').filter(p => p.status === 'draft' && p.supplierId === l.supplierId);
    formDlg({ title: 'Add to a purchase order', top: `<p class="note" style="margin-top:0">Supplier: ${esc((SUP(l.supplierId) || {}).name || '')}. When the order is received, the item comes into stock.</p>`, rows: [[{ id: 'po', label: 'Purchase order', type: 'select', options: [['new', 'New draft purchase order'], ...drafts.map(p => [p.id, p.no + ' · ' + fmtDate(p.date)])] }, { id: 'qty', label: 'Quantity', type: 'number', value: Math.max(1, num((IT(itemId) || {}).roq)) }]], saveLabel: 'Add and open order',
      onSave: v => { const qty = Math.max(1, num(v.qty)); let p = v.po === 'new' ? { id: uid(), no: nextNo('pos', 'PO'), supplierId: l.supplierId, date: today(), whId: (list('whs')[0] || {}).id, lines: [], status: 'draft' } : S.pos[v.po];
        p = save('pos', { ...p, lines: [...(p.lines || []), { itemId, qty, price: l.price, recv: 0 }] }); audit('Catalogue item added to purchase order', p.no); setTimeout(() => ACT.poopen(p.id), 0); } }); });

  /* a small demo catalogue so the tab is not empty in the demo */
  async function demoCat() { if (!demo() || chunks().length || localStorage.getItem('sup.catDemo') || !list('suppliers').length) return; localStorage.setItem('sup.catDemo', '1');
    const s = list('suppliers')[0], forms = ['tablet', 'capsule', 'oral solution', 'cream', 'injection'], names = ['Acetaminophen', 'Ibuprofen', 'Amoxicillin', 'Cetirizine', 'Omeprazole', 'Metformin', 'Atorvastatin', 'Ramipril', 'Salbutamol', 'Hydrocortisone', 'Ondansetron', 'Lidocaine', 'Gauze pad', 'Nitrile glove', 'Syringe', 'Alcohol swab'], rows = [];
    for (let i = 0; i < 400; i++) { const n = names[i % names.length], sup = i % names.length > 11; rows.push([`SC-${10000 + i * 7}`, sup ? `${n} ${['size S', 'size M', 'size L', '2x2 in', '4x4 in', '3 mL', '5 mL'][i % 7]}, box of ${[50, 100, 200][i % 3]}` : `${n} ${[5, 10, 20, 25, 40, 50, 100, 200, 250, 500][i % 10]} mg ${forms[i % 5]}, ${[30, 100, 500][i % 3]}`, ['Maplewood Generics', 'Northern Labs', 'Clearwater Health', 'Pinecrest Pharma'][i % 4], String(60000000000 + i * 13), ['Bottle', 'Box', 'Case of 12', 'Each'][i % 4], r2(2 + (i * 37 % 900) / 10), sup ? 'Medical supplies' : 'Drugs', ''].map(String)); }
    rows.forEach(r => r[5] = num(r[5])); await putChunks([{ id: 'demo-cat-0', fileId: 'demo-cat', file: 'sample-supplier-catalogue.csv', supplierId: s.id, cur: S.cfg.cur || 'CAD', validTo: addDays(today(), 120), rows, t: Date.now(), by: 'Sample' }]); }
  (function boot() { let n = 0; const t = setInterval(async () => { if (++n > 80) return clearInterval(t); if (!window.supReady) return; clearInterval(t); await loadMem(); try { await demoCat(); } catch (e) { console.warn(e); } soon(); }, 250); })();
})();
