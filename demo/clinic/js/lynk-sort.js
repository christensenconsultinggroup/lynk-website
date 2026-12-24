/* Lynk sorting: every list in every app can be sorted.
   - Click (or Enter on) any column heading: A–Z / low–high, click again for Z–A / high–low. An arrow shows the order.
   - A "Sort" menu beside each table's Export button lists every column both ways.
   - Understands money ($1,234.50, (12.00) = negative), quantities (12 ea), percentages, dates and document numbers
     (INV-9 comes before INV-10).
   - The choice is remembered per list, and comes back after the list redraws.
   - Totals rows at the bottom stay at the bottom. Lists split into groups by heading rows are left as they are.
   Tables with their own sorting (Pharmacy, Supply stock) keep theirs. */
(function () {
  if (window.LSORT) return;
  const KEY = 'lynk.tsort';
  let SAVED = {}; try { SAVED = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { SAVED = {}; }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(SAVED)); } catch (e) { } };

  const cellText = td => {
    if (!td) return '';
    const ins = td.querySelectorAll('input:not([type=checkbox]):not([type=radio]),select,textarea');
    if (ins.length) return [...ins].map(i => i.tagName === 'SELECT' ? ((i.selectedOptions[0] || {}).textContent || '') : i.value).join(' ').trim();
    if (td.dataset.sortv != null) return td.dataset.sortv;
    const c = td.cloneNode(true); for (const x of c.querySelectorAll('button,.btn,svg,script,style,.lx-bar')) x.remove();
    for (const br of c.querySelectorAll('br')) br.replaceWith(' · ');
    return c.textContent.replace(/\s+/g, ' ').replace(/^ · | · $/g, '').trim();
  };
  const MON = /^(\d{1,2} )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2},? \d{4}|^\d{1,2} (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{4}/i;
  /* [rank, value]: numbers and dates first, then text, then blanks */
  function val(s) {
    const t = String(s).split(' · ')[0].trim();
    if (!t || t === '—' || t === '-' || t === '–') return [2, ''];
    if (/^\d{4}-\d{2}-\d{2}/.test(t)) { const d = Date.parse(t.slice(0, 16)); if (!isNaN(d)) return [0, d]; }
    if (MON.test(t)) { const d = Date.parse(t.replace(/,? (\d{1,2}:\d{2}).*/, ' $1')); if (!isNaN(d)) return [0, d]; }
    const neg = /^\(.*\)$/.test(t);
    const m = t.replace(/^\(|\)$/g, '').match(/^([−-]?)\s?(?:[A-Z]{0,3}\$|€|£|¥|₹)?\s?([−-]?)([\d,]*\.?\d+)(?!\d*[-/]\d)/);
    if (m && !/^[A-Za-z]{4,}/.test(t)) {
      const n = parseFloat(m[3].replace(/,/g, '')) * ((m[1] || m[2]) ? -1 : 1) * (neg ? -1 : 1);
      if (!isNaN(n)) return [0, n];
    }
    return [1, t.toLowerCase()];
  }
  const cmp = (a, b) => a[0] !== b[0] ? a[0] - b[0] : (a[0] === 1 ? String(a[1]).localeCompare(String(b[1]), undefined, { numeric: true, sensitivity: 'base' }) : a[1] - b[1]);

  const heads = tb => { const r = tb.tHead && tb.tHead.rows[tb.tHead.rows.length - 1]; return r ? [...r.cells] : []; };
  const headName = th => cellText(th);
  function tkey(tb) {
    const sec = tb.closest('section[id],dialog');
    const tab = sec && sec.querySelector('.seg [aria-selected=true], .tabs [aria-selected=true], [role=tab][aria-selected=true]');
    return (sec ? (sec.id || (sec.querySelector('h2,h1') || {}).textContent || 'dlg') : 'x') + '|' + (tab ? tab.textContent.trim() : '') + '|' + heads(tb).map(headName).join(',');
  }
  function parts(tb) {
    const b = tb.tBodies[0]; if (!b) return null;
    const n = heads(tb).length, rows = [...b.rows]; let end = rows.length;
    const odd = r => r.cells.length !== n || [...r.cells].some(c => c.colSpan > 1) || r.querySelector('td.empty');
    while (end > 0 && odd(rows[end - 1])) end--;            // totals / notes at the bottom stay put
    const body = rows.slice(0, end);
    if (body.length < 2 || body.some(odd)) return null;      // grouped lists are left alone
    return { b, body, tail: rows.slice(end) };
  }
  function own(tb) {
    return tb.dataset.sort != null || tb.classList.contains('nosort') || tb.classList.contains('keys') || tb.classList.contains('notools') ||
      tb.closest('#le-wrap,.qi-t,.cal,.label,.lblbox,.dfm,#lynk-desk,.lx-menu,.lx-no,[data-nostack],.board') || heads(tb).some(h => h.classList.contains('sorth'));
  }
  function apply(tb, ci, dir) {
    const p = parts(tb); if (!p) return;
    const v = r => val(cellText(r.cells[ci]));
    const idx = new Map(p.body.map((r, i) => [r, i]));
    p.body.sort((x, y) => cmp(v(x), v(y)) * dir || idx.get(x) - idx.get(y));
    for (const r of p.body) p.b.appendChild(r);
    for (const r of p.tail) p.b.appendChild(r);
    heads(tb).forEach((h, i) => { if (h.classList.contains('ls-h')) h.setAttribute('aria-sort', i === ci ? (dir > 0 ? 'ascending' : 'descending') : 'none'); });
    const sel = tb._lsSel; if (sel) sel.value = ci + ':' + dir;
  }
  function choose(tb, ci, dir) { const k = tkey(tb); if (ci < 0) { delete SAVED[k]; keep(); return; } SAVED[k] = [ci, dir]; keep(); apply(tb, ci, dir); }
  function isNumCol(tb, i) { const p = parts(tb); if (!p) return false; const vs = p.body.slice(0, 30).map(r => val(cellText(r.cells[i]))).filter(x => x[0] !== 2); return vs.length && vs.filter(x => x[0] === 0).length >= vs.length * 0.6; }

  /* lists that sort themselves (Supply and Books): add the same Sort menu */
  function enhanceOwn(tb) {
    if (tb._lsSel && tb._lsSel.isConnected) return;
    const host = tb.parentElement && tb.parentElement.children.length === 1 && tb.parentElement !== document.body ? tb.parentElement : tb;
    const bar = host.previousElementSibling && host.previousElementSibling.classList.contains('lx-bar') ? host.previousElementSibling : null;
    if (!bar || bar.querySelector('.ls-sel')) return;
    const k = tb.dataset.sort, hs = heads(tb), cur = (typeof SORT !== 'undefined' && SORT[k]) || null;
    const s = document.createElement('select'); s.className = 'ls-sel'; s.setAttribute('aria-label', 'Sort this list');
    s.innerHTML = '<option value="">Sort…</option>' + hs.map((h, i) => { const n = h.textContent.replace(/[▲▼]/g, '').replace(/\s+/g, ' ').trim(); if (!n) return ''; const num = isNumColAny(tb, i);
      return num ? `<option value="${i}:-1">${esc(n)}: high to low</option><option value="${i}:1">${esc(n)}: low to high</option>` : `<option value="${i}:1">${esc(n)}: A to Z</option><option value="${i}:-1">${esc(n)}: Z to A</option>`; }).join('');
    if (cur && cur.c >= 0) s.value = cur.c + ':' + (cur.d > 0 ? 1 : -1);
    s.addEventListener('change', () => { if (!s.value || typeof SORT === 'undefined') return; const [c, d] = s.value.split(':').map(Number); SORT[k] = { c, d }; if (typeof soon === 'function') soon(); });
    bar.prepend(s); tb._lsSel = s;
  }
  function isNumColAny(tb, i) { const rows = [...tb.tBodies[0].rows].filter(r => r.cells.length > i).slice(0, 30); const vs = rows.map(r => val(cellText(r.cells[i]))).filter(x => x[0] !== 2); return vs.length && vs.filter(x => x[0] === 0).length >= vs.length * 0.6; }
  function enhance(tb) {
    if (own(tb) || !tb.tHead || !parts(tb)) return;
    const hs = heads(tb);
    if (!tb._ls) {
      tb._ls = 1;
      hs.forEach((h, i) => {
        if (!headName(h) || h.querySelector('input,select,button:not(.th)')) return;
        h.classList.add('ls-h'); h.tabIndex = 0; h.setAttribute('aria-sort', 'none'); h.title = 'Sort by ' + headName(h);
        const go = () => { const k = tkey(tb), cur = SAVED[k]; choose(tb, i, cur && cur[0] === i ? -cur[1] : (isNumCol(tb, i) ? -1 : 1)); };
        h.addEventListener('click', e => { if (e.target.closest('a,input,select,button')) return; go(); });
        h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
    }
    /* the Sort menu, beside Export */
    if (!tb._lsSel || !tb._lsSel.isConnected) {
      const host = tb.parentElement && tb.parentElement.children.length === 1 && tb.parentElement !== document.body && !/^(TD|TH)$/.test(tb.parentElement.tagName) ? tb.parentElement : tb;
      const bar = host.previousElementSibling && host.previousElementSibling.classList.contains('lx-bar') ? host.previousElementSibling : null;
      if (bar && !bar.querySelector('.ls-sel')) {
        const s = document.createElement('select'); s.className = 'ls-sel'; s.setAttribute('aria-label', 'Sort this list');
        s.innerHTML = '<option value="">Sort…</option>' + hs.map((h, i) => {
          const n = headName(h); if (!n || !h.classList.contains('ls-h')) return '';
          const num = isNumCol(tb, i);
          return num ? `<option value="${i}:-1">${esc(n)}: high to low</option><option value="${i}:1">${esc(n)}: low to high</option>`
            : `<option value="${i}:1">${esc(n)}: A to Z</option><option value="${i}:-1">${esc(n)}: Z to A</option>`;
        }).join('') + '<option value="-1:1">Original order</option>';
        s.addEventListener('change', () => { if (!s.value) return; const [ci, dir] = s.value.split(':').map(Number); if (ci < 0) { choose(tb, -1); s.value = ''; heads(tb).forEach(h => h.classList.contains('ls-h') && h.setAttribute('aria-sort', 'none')); window.toast && window.toast('Original order comes back next time the list opens'); return; } choose(tb, ci, dir); });
        bar.prepend(s); tb._lsSel = s;
      }
    }
    const k = tkey(tb), sv = SAVED[k];
    if (sv && sv[0] < hs.length && [...tb.tBodies[0].rows].some(r => !r._ls)) { apply(tb, sv[0], sv[1]); for (const r of tb.tBodies[0].rows) r._ls = 1; }
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function scan() {
    if (typeof window.enhanceTables === 'function') return; /* Pharmacy has its own sorter and filters */
    for (const tb of document.querySelectorAll('main table, dialog[open] table')) { if (tb.closest('[hidden]')) continue; try { if (tb.dataset.sort != null && tb.tBodies[0] && tb.tBodies[0].rows.length > 1) enhanceOwn(tb); else enhance(tb); } catch (e) { } } }
  let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 80); }).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => setTimeout(scan, 120));

  const css = document.createElement('style');
  css.textContent = `th.ls-h{cursor:pointer;user-select:none;white-space:nowrap}th.ls-h:hover{color:var(--pr,#0d7a73)}
th.ls-h::after{content:'';display:inline-block;width:0;height:0;margin-left:6px;vertical-align:2px;border:4px solid transparent;border-top-color:currentColor;opacity:.25}
th.ls-h[aria-sort=ascending]::after{border-top-color:transparent;border-bottom-color:currentColor;vertical-align:5px;opacity:.9}
th.ls-h[aria-sort=descending]::after{opacity:.9}
th.ls-h:focus-visible{outline:2px solid var(--pr,#0d7a73);outline-offset:-2px}
.lx-bar{gap:8px;align-items:center}.ls-sel{font:inherit;font-size:13px;padding:3px 8px;border:1px solid var(--line,#cbd5e1);border-radius:8px;background:var(--card,#fff);color:inherit;max-width:240px}
@media print{.ls-sel{display:none}th.ls-h::after{display:none}}`;
  document.head.append(css);

  /* sort an array of document lines (invoice, PO, quote, credit, receipt…) */
  const LINE_SORTS = [['', 'Sort lines…'], ['name:1', 'Item A to Z'], ['name:-1', 'Item Z to A'], ['qty:-1', 'Quantity high to low'], ['qty:1', 'Quantity low to high'], ['price:-1', 'Price high to low'], ['price:1', 'Price low to high'], ['total:-1', 'Line total high to low'], ['total:1', 'Line total low to high']];
  function sortLines(lines, how, nameOf) {
    const [k, d] = String(how).split(':'); const dir = +d || 1;
    const n = x => parseFloat(x) || 0, nm = l => String(nameOf ? nameOf(l) : (l.name || l.desc || l.item || '')).toLowerCase();
    const get = { name: nm, qty: l => n(l.qty), price: l => n(l.price), total: l => n(l.qty) * n(l.price) * (1 - n(l.disc) / 100) }[k];
    if (!get) return lines;
    const blank = l => !(l.itemId || l.name || l.desc || l.item);
    const filled = lines.filter(l => !blank(l)), empty = lines.filter(blank);
    filled.sort((a, b) => { const x = get(a), y = get(b); return (typeof x === 'string' ? x.localeCompare(y, undefined, { numeric: true }) : x - y) * dir; });
    return [...filled, ...empty];
  }
  const lineSortSelect = (id, cur) => `<select id="${id}" class="ls-sel ls-lines" aria-label="Sort lines">${LINE_SORTS.map(([v, t]) => `<option value="${v}"${v === (cur || '') ? ' selected' : ''}>${t}</option>`).join('')}</select>`;

  window.LSORT = { val, cmp, apply: choose, scan, sortLines, lineSortSelect, LINE_SORTS };
})();
