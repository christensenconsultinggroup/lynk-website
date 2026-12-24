/* Column tools for wide tables: show/hide columns, drag to resize, a slider to scroll sideways,
   and a first column that stays in place. Choices are remembered in this browser per table.
   Usage: LCT.enhance('table-id', 'storage-key', { lock: ['Item'] }) after the table is drawn. */
(function () {
  const KEY = k => 'lct.' + k;
  const load = k => { try { return JSON.parse(localStorage.getItem(KEY(k))) || {}; } catch (e) { return {}; } };
  const store = (k, v) => { try { localStorage.setItem(KEY(k), JSON.stringify(v)); } catch (e) { } };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const label = th => (th.dataset.lct || th.textContent || '').replace(/[▲▼↑↓⇅]/g, '').trim();

  function css() {
    if (document.getElementById('lct-css')) return;
    const st = document.createElement('style'); st.id = 'lct-css';
    st.textContent = `.lct-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 6px}
.lct-bar details{position:relative}.lct-bar summary{list-style:none;cursor:pointer}.lct-bar summary::-webkit-details-marker{display:none}
.lct-menu{position:absolute;z-index:30;top:calc(100% + 4px);left:0;background:var(--card,#fff);border:1px solid var(--line,#d6dde3);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);padding:8px 10px;min-width:220px;max-height:340px;overflow:auto}
.lct-menu label{display:flex;gap:8px;align-items:center;padding:3px 0;font-weight:500;white-space:nowrap}
.lct-menu input{width:16px;height:16px;min-height:0;margin:0;padding:0}
.lct-menu .lct-act{display:flex;gap:6px;margin-top:6px;border-top:1px solid var(--line,#e3e8ec);padding-top:6px}
.lct-slide{flex:1 1 220px;display:flex;align-items:center;gap:8px;min-width:180px}.lct-slide input{flex:1;width:auto;min-height:0;padding:0;accent-color:var(--brand,#0f766e)}
.lct-slide span{font-size:.85em;color:var(--mute,#6b7680);white-space:nowrap}
table.lct th{position:relative}.lct-h{position:absolute;top:0;right:-3px;width:7px;height:100%;cursor:col-resize;z-index:3;touch-action:none}
.lct-h:hover,.lct-h.on{background:color-mix(in srgb,var(--brand,#0f766e) 35%,transparent)}
table.lct th:first-child,table.lct td:first-child{position:sticky;left:0;z-index:2;background:var(--card,#fff);box-shadow:1px 0 0 var(--line,#e3e8ec)}
table.lct thead th:first-child{z-index:4;background:var(--head,var(--bg2,#f6f8fa))}`;
    document.head.appendChild(st);
  }

  function enhance(id, key, opt) {
    opt = opt || {}; const t = document.getElementById(id); if (!t) return; css(); t.classList.add('lct');
    const wrap = t.closest('.tw') || t.parentElement; wrap.style.overflowX = 'auto'; const ths = [...t.querySelectorAll('thead tr:first-child th')];
    const names = ths.map(label), lock = new Set([names[0], ...(opt.lock || [])]), S = Object.assign({ hide: [], w: {} }, load(key));
    const sid = 'lct-st-' + id;
    const apply = () => { let st = document.getElementById(sid); if (!st) { st = document.createElement('style'); st.id = sid; document.head.appendChild(st); }
      st.textContent = names.map((n, i) => { const sel = `#${id} tr>*:nth-child(${i + 1})`, w = S.w[n];
        if (S.hide.includes(n) && !lock.has(n)) return `${sel}{display:none}`;
        return w ? `${sel}{width:${w}px;min-width:${w}px;max-width:${w}px;overflow:hidden;text-overflow:ellipsis}` : ''; }).join('');
      setTimeout(slide, 0); };
    /* toolbar */
    const old = wrap.previousElementSibling; if (old && old.classList.contains('lct-bar')) old.remove();
    const bar = document.createElement('div'); bar.className = 'lct-bar no-print';
    const shown = () => names.filter(n => !S.hide.includes(n) || lock.has(n)).length;
    bar.innerHTML = `<details><summary class="btn sm">Columns (${shown()} of ${names.length}) ▾</summary><div class="lct-menu">${names.map((n, i) => n ? `<label><input type="checkbox" data-n="${i}"${!S.hide.includes(n) || lock.has(n) ? ' checked' : ''}${lock.has(n) ? ' disabled' : ''}> ${esc(n)}</label>` : '').join('')}
      <div class="lct-act"><button type="button" class="btn sm" data-x="all">Show all</button><button type="button" class="btn sm" data-x="w">Reset widths</button></div></div></details>
      <div class="lct-slide"><span>◀ Scroll</span><input type="range" min="0" max="100" value="0" aria-label="Scroll the table sideways"><span>▶</span></div>`;
    wrap.parentNode.insertBefore(bar, wrap);
    const rng = bar.querySelector('input[type=range]'), sl = bar.querySelector('.lct-slide'), sum = bar.querySelector('summary');
    function slide() { const max = wrap.scrollWidth - wrap.clientWidth; sl.style.visibility = max > 4 ? '' : 'hidden'; rng.max = Math.max(1, max); rng.value = wrap.scrollLeft; }
    rng.oninput = () => { wrap.scrollLeft = +rng.value; };
    wrap.addEventListener('scroll', () => { rng.value = wrap.scrollLeft; }, { passive: true });
    window.addEventListener('resize', slide);
    bar.querySelectorAll('.lct-menu input[data-n]').forEach(c => c.onchange = () => { const n = names[+c.dataset.n]; S.hide = S.hide.filter(x => x !== n); if (!c.checked) S.hide.push(n); store(key, S); sum.textContent = `Columns (${shown()} of ${names.length}) ▾`; apply(); });
    bar.querySelector('[data-x=all]').onclick = () => { S.hide = []; store(key, S); bar.querySelectorAll('.lct-menu input[data-n]').forEach(c => c.checked = true); sum.textContent = `Columns (${shown()} of ${names.length}) ▾`; apply(); };
    bar.querySelector('[data-x=w]').onclick = () => { S.w = {}; store(key, S); apply(); };
    document.addEventListener('click', e => { const d = bar.querySelector('details'); if (d && d.open && !d.contains(e.target)) d.open = false; });
    /* drag to resize */
    ths.forEach((th, i) => { if (!names[i] && i === ths.length - 1) return; const h = document.createElement('span'); h.className = 'lct-h'; h.title = 'Drag to resize; double-click to reset'; th.appendChild(h);
      h.addEventListener('click', e => e.stopPropagation());
      h.addEventListener('dblclick', e => { e.stopPropagation(); delete S.w[names[i]]; store(key, S); apply(); });
      h.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const x0 = e.clientX, w0 = th.getBoundingClientRect().width; h.classList.add('on'); h.setPointerCapture(e.pointerId);
        const mv = ev => { S.w[names[i]] = Math.max(40, Math.round(w0 + ev.clientX - x0)); apply(); };
        const up = () => { h.classList.remove('on'); h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); store(key, S); };
        h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); }); });
    apply();
  }
  window.LCT = { enhance };
})();
