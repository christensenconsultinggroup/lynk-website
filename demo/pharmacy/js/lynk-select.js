/* Tick boxes and "Select all" on every list (invoices, items, quotes, credits, bills, orders, customers, patients…), in every Lynk app.
   A bar appears when anything is ticked: Select all, Clear, Export CSV, PDF list, and for documents: PDF of each, packing slips,
   change currency; for items: Quote to a customer or lead.
   Ticks are kept while the list redraws (search, sort). Same file in every Lynk app. */
(function () {
  'use strict';
  if (window.LSEL) return;
  const gS = () => { try { return S; } catch (e) { return null; } };
  const A = () => { try { return ACT; } catch (e) { return window.ACT || {}; } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = t => typeof toast === 'function' ? toast(t) : null;
  const SEL = new Map(); /* table key -> Set of ids */
  const ITEMC = ['items', 'drugs', 'products'];
  const BILLC = ['invoices', 'quotes', 'sos', 'pos', 'bills', 'sales', 'orders', 'claims', 'cpay', 'credits', 'rcpts', 'fbills'];
  function collOf(id) { const S0 = gS(); if (!S0 || !id) return ''; for (const k of Object.keys(S0)) { const v = S0[k]; if (v && typeof v === 'object' && !Array.isArray(v) && v[id] && typeof v[id] === 'object') return k; } return ''; }
  const rowId = tr => { if (tr.dataset.id) return tr.dataset.id; const e = tr.querySelector('[data-id]'); return e ? e.dataset.id : ''; };
  const keyOf = (t, i) => (location.hash || '#') + '|' + i + '|' + [...t.querySelectorAll('thead th')].map(th => th.textContent.trim()).join(',').slice(0, 80);
  function eligible(t) { if (t.dataset.lsel || t.closest('dialog,.lx-no,.lsel-no,#lts-card,.dfx') || !t.tHead || !t.tBodies[0]) return false;
    const rows = [...t.tBodies[0].rows].filter(r => !r.querySelector('td.empty'));
    if (!rows.length || rows.some(r => r.querySelector('input[type=checkbox]'))) return false;
    const ids = rows.map(rowId).filter(Boolean); if (ids.length < rows.length * 0.6) return false;
    return !!collOf(ids[0]); }
  let idx = 0;
  function enhance(t) { if (!eligible(t)) return; t.dataset.lsel = '1'; const i = idx++, key = keyOf(t, [...document.querySelectorAll('main table')].indexOf(t)); t.dataset.lselKey = key;
    const set = SEL.get(key) || new Set(); SEL.set(key, set);
    const rows = [...t.tBodies[0].rows].filter(r => !r.querySelector('td.empty'));
    const th = document.createElement('th'); th.className = 'lsel-c'; th.innerHTML = `<input type="checkbox" class="lsel-all" aria-label="Select all shown">`; t.tHead.rows[0].insertBefore(th, t.tHead.rows[0].cells[0] || null);
    for (const r of [...t.tBodies[0].rows]) { const td = document.createElement('td'); td.className = 'lsel-c';
      const id = rowId(r); if (id && !r.querySelector('td.empty')) { td.innerHTML = `<input type="checkbox" class="lsel-ck" data-sid="${esc(id)}" aria-label="Select this row"${set.has(id) ? ' checked' : ''}>`; if (set.has(id)) r.classList.add('lsel-on'); }
      else { const e = r.querySelector('td.empty'); if (e) { e.colSpan = (e.colSpan || 1) + 1; continue; } }
      r.insertBefore(td, r.cells[0] || null); }
    const wrap = t.closest('.tw') || t; const bar = document.createElement('div'); bar.className = 'lsel-bar'; bar.hidden = true; wrap.parentNode.insertBefore(bar, wrap);
    const coll = collOf(rows.map(rowId).find(Boolean));
    const draw = () => { const n = set.size, all = rows.filter(r => rowId(r)).length, shown = rows.filter(r => rowId(r) && !r.hidden && r.offsetParent !== null);
      const head = th.querySelector('input'); head.checked = shown.length > 0 && shown.every(r => set.has(rowId(r))); head.indeterminate = !head.checked && shown.some(r => set.has(rowId(r)));
      bar.hidden = !n; if (!n) return;
      const isItem = ITEMC.includes(coll), isBill = BILLC.includes(coll) || (window.LXL && LXL.billColls().includes(coll));
      const pdfBtn = rows.some(r => r.querySelector('[data-a*="pdf" i]'));
      const slips = window.LPS && [...set].some(id => LPS.can(coll, (gS()[coll] || {})[id]));
      bar.innerHTML = `<b>${n} selected</b>${n < all ? `<button type="button" class="btn sm" data-ls="all">Select all ${all}</button>` : ''}<button type="button" class="btn sm" data-ls="none">Clear</button>
        <span class="lsel-sp"></span><button type="button" class="btn sm" data-ls="csv">Export CSV</button><button type="button" class="btn sm" data-ls="pdf">PDF list</button>
        ${isBill && pdfBtn ? '<button type="button" class="btn sm" data-ls="each">PDF of each</button>' : ''}${slips ? '<button type="button" class="btn sm" data-ls="slip">Packing slips</button>' : ''}
        ${isBill && window.LXL ? '<button type="button" class="btn sm" data-ls="cur">Change currency</button>' : ''}${isItem && A().spbulkq ? '<button type="button" class="btn sm p" data-ls="quote">Quote to a customer or lead</button>' : ''}`; };
    t.addEventListener('change', e => { const c = e.target; if (c.classList.contains('lsel-ck')) { c.checked ? set.add(c.dataset.sid) : set.delete(c.dataset.sid); c.closest('tr').classList.toggle('lsel-on', c.checked); draw(); }
      else if (c.classList.contains('lsel-all')) { for (const r of rows) { const id = rowId(r); if (!id || r.hidden || r.offsetParent === null) continue; c.checked ? set.add(id) : set.delete(id); const k = r.querySelector('.lsel-ck'); if (k) k.checked = c.checked; r.classList.toggle('lsel-on', c.checked); } draw(); } });
    th.addEventListener('click', e => e.stopPropagation(), true);
    t.querySelectorAll('td.lsel-c').forEach(td => td.addEventListener('click', e => e.stopPropagation()));
    bar.addEventListener('click', e => { const b = e.target.closest('[data-ls]'); if (!b) return; const a = b.dataset.ls, ids = rows.map(rowId).filter(id => set.has(id)), chosen = rows.filter(r => set.has(rowId(r)));
      if (a === 'all' || a === 'none') { for (const r of rows) { const id = rowId(r); if (!id) continue; a === 'all' ? set.add(id) : set.delete(id); const k = r.querySelector('.lsel-ck'); if (k) k.checked = a === 'all'; r.classList.toggle('lsel-on', a === 'all'); } draw(); return; }
      const txt = c => { if (!c) return ''; const x = c.cloneNode(true); x.querySelectorAll('button,select,input,.lsel-c').forEach(e => e.remove()); x.querySelectorAll('br,div,p').forEach(e => e.before(' · ')); return x.textContent.replace(/\s+/g, ' ').replace(/^( · )+|( · )+$/g, '').trim(); };
      const heads0 = [...t.tHead.rows[0].cells].slice(1).map(c => c.textContent.trim()), cells = r => [...r.cells].slice(1).map(txt), all0 = chosen.map(cells);
      const keep = heads0.map((h, j) => all0.some(v => v[j])), heads = heads0;
      const hd = (() => { let el = t; while (el && el !== document.body) { el = el.parentElement; const h = el && [...el.querySelectorAll('h1,h2,h3')].find(x => x.offsetParent && !t.contains(x)); if (h) return h; } return null; })(), name = (hd || {}).textContent || 'list', fn = String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'list';
      if (a === 'csv') { const q = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; const lines = [heads.filter((h, j) => keep[j]).map(q).join(','), ...chosen.map(r => cells(r).filter((v, j) => keep[j]).map(q).join(','))];
        saveFile(`${fn}-selected.csv`, new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' }), `${chosen.length} rows exported`); }
      else if (a === 'pdf') { const d = newDoc(); if (!d) return; const hs = heads.filter((h, j) => keep[j]), w = 1 / Math.max(1, hs.length); let y = pdfHeader(d, String(name).trim() + ` · ${chosen.length} selected`, fmtDate(today()));
        pdfTable(d, y, hs.map(h => [h || ' ', w]), chosen.map(r => cells(r).filter((v, j) => keep[j]))); saveFile(`${fn}-selected.pdf`, d.output('blob'), 'PDF saved'); }
      else if (a === 'each') { let k = 0; for (const r of chosen) { const pb = r.querySelector('[data-a*="pdf" i]'); if (pb) { setTimeout(() => pb.click(), 250 * k++); } } if (!k) say('These rows have no PDF button'); }
      else if (a === 'slip') { let k = 0; for (const id of ids) if (LPS.can(coll, gS()[coll][id])) setTimeout(() => LPS.make(id), 250 * k++); }
      else if (a === 'quote') A().spbulkq(ids);
      else if (a === 'cur') { formDlg({ title: `Change currency · ${ids.length} document${ids.length > 1 ? 's' : ''}`, top: '<p class="note" style="margin-top:0">The amounts stay as typed; only the currency symbol and code change.</p>',
          rows: [[{ id: 'lsc', label: 'Currency', type: 'select', options: LXL.CURS.map(c => [c[0], c[0] + ' · ' + c[1]]), value: LXL.home() }]], saveLabel: 'Change',
          onSave: v => { for (const id of ids) { const r0 = gS()[coll][id]; if (r0) save(coll, { ...r0, cur: v.lsc }); } if (typeof audit === 'function') audit('Currency changed on several documents', `${ids.length} · ${v.lsc}`); say(`${ids.length} updated`); if (typeof render === 'function') try { render(); } catch (e) { } } }); } });
    draw(); }
  function scan() { const m = document.querySelector('main'); if (!m) return; m.querySelectorAll('table').forEach(enhance); }
  let tm = 0; new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(scan, 60); }).observe(document.documentElement, { childList: true, subtree: true });
  const css = document.createElement('style'); css.textContent = `.lsel-c{width:30px;text-align:center!important;padding-left:6px!important;padding-right:2px!important}.lsel-c input{width:16px;height:16px;margin:0;cursor:pointer}
    tr.lsel-on>td{background:color-mix(in srgb,var(--ac,#0d7a73) 9%,transparent)}
    .lsel-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 10px;margin:6px 0;border:1px solid var(--line,#dde3e9);border-radius:10px;background:var(--card,#fff);position:sticky;top:0;z-index:3;box-shadow:0 2px 8px rgba(0,0,0,.06)}
    .lsel-bar .lsel-sp{flex:1}@media print{.lsel-bar,.lsel-c{display:none!important}}`; document.head.append(css);
  window.LSEL = { scan, SEL };
})();
