/* Lynk customizable overview dashboard (shared by Supply, Books, Pharmacy, Clinic and Sign).
   Each app registers its widgets with LDASH.reg([...]) from js/dash-app.js and calls LDASH.mount(element).
   Widget: { k, t: title, d: description, type: 'stat'|'bars'|'line'|'hbar'|'list'|'note', size: 's'|'m'|'l',
             money, pct, go: '#hash' or fn, def: shown by default,
             run(R) → stat: {v, prev?, note?} · bars/line: {series:[{name, values:[]}]} (values per R.buckets)
                      hbar: {rows:[[label, value]]} · list: {items:[{t, d?, lvl?:'high'|'med'|'low', go?}]} }
   R = { from, to, label, buckets:[{f, t, label}], prev:{from, to}, inR(dateOrMs), inP(dateOrMs) }
   Layout is saved in the app settings (shared by everyone in the organization); the period you are looking at is saved on this device. */
(function () {
  'use strict';
  const DEFS = [], byK = {};
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const Y = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const P = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const add = (s, n) => { const d = P(s); d.setDate(d.getDate() + n); return Y(d); };
  const TODAY = () => Y(new Date());
  const ds = v => v == null || v === '' ? '' : typeof v === 'number' ? Y(new Date(v)) : String(v).slice(0, 10);
  const cfg = () => (typeof S !== 'undefined' && S.cfg) || {};
  const curCode = () => cfg().cur || cfg().currency || 'CAD';
  const money = (n, short) => { n = Number(n) || 0; const a = Math.abs(n); let s;
    if (short && a >= 1e6) s = (a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M'; else if (short && a >= 1e4) s = Math.round(a / 1e3) + 'k'; else if (short && a >= 1e3) s = (a / 1e3).toFixed(1) + 'k';
    else s = a.toLocaleString(undefined, { minimumFractionDigits: short ? 0 : 2, maximumFractionDigits: short ? 0 : 2 });
    return (n < 0 ? '−' : '') + ({ USD: '$', CAD: '$', AUD: '$', EUR: '€', GBP: '£' }[curCode()] || '$') + s; };
  const numf = (n, short) => { n = Number(n) || 0; return short && Math.abs(n) >= 1e4 ? Math.round(n / 1e3) + 'k' : n.toLocaleString(undefined, { maximumFractionDigits: 1 }); };
  const fmtV = (w, v, short) => w.pct ? (v == null ? '—' : Math.round(v) + '%') : w.money ? money(v, short) : w.hours ? (v == null ? '—' : (v < 48 ? (+v).toFixed(1) + ' h' : (v / 24).toFixed(1) + ' days')) : numf(v, short);
  const dlabel = (s, o) => P(s).toLocaleDateString(undefined, o || { month: 'short', day: 'numeric' });

  /* ---------- periods ---------- */
  const PERIODS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year'], ['custom', 'Custom']];
  function range(p, off, from, to) {
    const t = P(TODAY()); off = +off || 0; let f, e;
    if (p === 'day') { f = new Date(t); f.setDate(f.getDate() + off); e = new Date(f); }
    else if (p === 'week') { f = new Date(t); f.setDate(f.getDate() - ((f.getDay() + 6) % 7) + off * 7); e = new Date(f); e.setDate(e.getDate() + 6); }
    else if (p === 'quarter') { const q = Math.floor(t.getMonth() / 3) + off; f = new Date(t.getFullYear(), q * 3, 1); e = new Date(f.getFullYear(), f.getMonth() + 3, 0); }
    else if (p === 'year') { f = new Date(t.getFullYear() + off, 0, 1); e = new Date(f.getFullYear(), 11, 31); }
    else if (p === 'custom' && from && to) { f = P(from < to ? from : to); e = P(from < to ? to : from); }
    else { f = new Date(t.getFullYear(), t.getMonth() + off, 1); e = new Date(f.getFullYear(), f.getMonth() + 1, 0); p = p === 'custom' ? 'month' : p; }
    const F = Y(f), T = Y(e), days = Math.round((e - f) / 864e5) + 1;
    const label = p === 'day' ? dlabel(F, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : p === 'month' ? f.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : p === 'year' ? String(f.getFullYear()) : p === 'quarter' ? `Q${Math.floor(f.getMonth() / 3) + 1} ${f.getFullYear()}` : `${dlabel(F)} – ${dlabel(T, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    // buckets for charts: a single day is shown as the 7 days ending on it
    let bf = F, gran; if (days === 1) bf = add(F, -6);
    const bd = Math.round((P(T) - P(bf)) / 864e5) + 1; gran = bd <= 31 ? 'day' : bd <= 190 ? 'week' : 'month';
    const buckets = []; let c = P(bf);
    if (gran === 'week') c.setDate(c.getDate() - ((c.getDay() + 6) % 7)); if (gran === 'month') c = new Date(c.getFullYear(), c.getMonth(), 1);
    while (Y(c) <= T && buckets.length < 400) { const s = new Date(c); let n;
      if (gran === 'day') { n = new Date(c); n.setDate(n.getDate() + 1); } else if (gran === 'week') { n = new Date(c); n.setDate(n.getDate() + 7); } else n = new Date(c.getFullYear(), c.getMonth() + 1, 1);
      const ee = new Date(n); ee.setDate(ee.getDate() - 1); const bs = Y(s) < bf ? bf : Y(s), be = Y(ee) > T ? T : Y(ee);
      buckets.push({ f: bs, t: be, label: gran === 'month' ? s.toLocaleDateString(undefined, { month: 'short' }) + (bd > 370 ? ' ' + String(s.getFullYear()).slice(2) : '') : dlabel(bs), long: gran === 'day' ? dlabel(bs, { weekday: 'short', month: 'short', day: 'numeric' }) : gran === 'week' ? 'Week of ' + dlabel(bs) : s.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) });
      c = n; }
    const pf = add(F, -days), pt = add(F, -1);
    const R = { p, from: F, to: T, label, days, gran, buckets, chartNote: days === 1 ? '7 days to ' + dlabel(F) : '', prev: { from: pf, to: pt } };
    R.inR = v => { const d = ds(v); return !!d && d >= F && d <= T; };
    R.inP = v => { const d = ds(v); return !!d && d >= pf && d <= pt; };
    R.bucketOf = v => { const d = ds(v); if (!d) return -1; for (let i = 0; i < buckets.length; i++) if (d >= buckets[i].f && d <= buckets[i].t) return i; return -1; };
    R.sumBy = (rows, dateFn, valFn) => { const a = buckets.map(() => 0); for (const r of rows) { const i = R.bucketOf(dateFn(r)); if (i >= 0) a[i] += +valFn(r) || 0; } return a; };
    R.top = (rows, keyFn, valFn, n) => { const m = new Map(); for (const r of rows) { const k = keyFn(r); if (!k) continue; m.set(k, (m.get(k) || 0) + (+valFn(r) || 0)); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, n || 8); };
    return R;
  }

  /* ---------- saved state ---------- */
  const APPK = () => (window.LDASH && LDASH.app) || 'app';
  const lsk = () => 'lynk.dash.view.' + APPK();
  const view = () => { try { return JSON.parse(localStorage.getItem(lsk()) || '{}'); } catch (e) { return {}; } };
  const setView = v => { try { localStorage.setItem(lsk(), JSON.stringify({ ...view(), ...v })); } catch (e) { } };
  const layout = () => { const L = cfg().dash && cfg().dash[APPK()]; if (Array.isArray(L) && L.length) return L.filter(x => byK[x.k] || x.k.startsWith('note')); return DEFS.filter(d => d.def !== false).map(d => ({ k: d.k })); };
  const saveLayout = L => { const all = { ...(cfg().dash || {}), [APPK()]: L }; if (typeof saveCfg === 'function') saveCfg({ dash: all }); else { cfg().dash = all; } };

  /* ---------- charts (SVG) ---------- */
  const SER = ['var(--ld-s1)', 'var(--ld-s2)', 'var(--ld-s3)', 'var(--ld-s4)'];
  function niceMax(m) { if (m <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(m))), n = m / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
  function axis(w, max, W, H, L, B) { let g = ''; for (let i = 0; i <= 3; i++) { const v = max * i / 3, y = H - B - (H - B - 8) * i / 3; g += `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" class="ld-grid${i ? '' : ' ld-base'}"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" class="ld-ax">${E(fmtV(w, v, true))}</text>`; } return g; }
  function xlabels(R, W, L, B, H, step) { const n = R.buckets.length, every = Math.max(1, Math.ceil(n / Math.floor((W - L) / 54))); return R.buckets.map((b, i) => i % every ? '' : `<text x="${L + step * i + step / 2}" y="${H - B + 16}" text-anchor="middle" class="ld-ax">${E(b.label)}</text>`).join(''); }
  function bars(w, data, R) {
    const S_ = data.series || [], n = R.buckets.length, W = 640, H = 220, L = 52, B = 24, max = niceMax(Math.max(0, ...S_.flatMap(s => s.values)));
    const step = (W - L) / n, gw = Math.min(56, step - 4), bw = Math.max(2, (gw - (S_.length - 1) * 2) / S_.length);
    let g = axis(w, max, W, H, L, B), hit = '';
    R.buckets.forEach((b, i) => { const x0 = L + step * i + (step - gw) / 2;
      S_.forEach((s, j) => { const v = s.values[i] || 0, h = (H - B - 8) * v / max, x = x0 + j * (bw + 2), y = H - B - h, r = Math.min(4, bw / 2, h);
        if (h > 0) g += `<path d="M${x},${H - B}V${y + r}q0,-${r} ${r},-${r}h${bw - 2 * r}q${r},0 ${r},${r}V${H - B}Z" fill="${SER[j]}" class="ld-mark"/>`; });
      hit += `<rect x="${L + step * i}" y="0" width="${step}" height="${H - B}" class="ld-hit" data-i="${i}"/>`; });
    return `<svg viewBox="0 0 ${W} ${H}" class="ld-svg" role="img" aria-label="${E(w.t)}">${g}${xlabels(R, W, L, B, H, step)}${hit}</svg>`;
  }
  function line(w, data, R) {
    const S_ = data.series || [], n = R.buckets.length, W = 640, H = 220, L = 52, B = 24, max = niceMax(Math.max(0, ...S_.flatMap(s => s.values))), step = (W - L) / n;
    let g = axis(w, max, W, H, L, B), hit = '';
    const X = i => L + step * i + step / 2, Yv = v => H - B - (H - B - 8) * (v || 0) / max;
    S_.forEach((s, j) => { g += `<path d="${s.values.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Yv(v).toFixed(1)).join('')}" fill="none" stroke="${SER[j]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (n <= 31) s.values.forEach((v, i) => { g += `<circle cx="${X(i)}" cy="${Yv(v)}" r="3.5" fill="${SER[j]}" stroke="var(--panel)" stroke-width="2" class="ld-dot" data-i="${i}"/>`; }); });
    g += `<line class="ld-cross" x1="0" x2="0" y1="8" y2="${H - B}" visibility="hidden"/>`;
    R.buckets.forEach((b, i) => { hit += `<rect x="${L + step * i}" y="0" width="${step}" height="${H - B}" class="ld-hit" data-i="${i}" data-x="${X(i)}"/>`; });
    return `<svg viewBox="0 0 ${W} ${H}" class="ld-svg" role="img" aria-label="${E(w.t)}">${g}${xlabels(R, W, L, B, H, step)}${hit}</svg>`;
  }
  function hbar(w, data) {
    const rows = (data.rows || []).filter(r => r[1] > 0); if (!rows.length) return '<p class="ld-empty">Nothing in this period.</p>';
    const max = Math.max(...rows.map(r => r[1]));
    return `<ol class="ld-hb">${rows.map((r, i) => `<li title="${E(r[0])}: ${E(fmtV(w, r[1]))}"><span class="ld-hl">${E(r[0])}</span><span class="ld-ht"><span class="ld-hf" style="width:${Math.max(1.5, r[1] / max * 100)}%"></span></span><b>${E(fmtV(w, r[1], true))}</b></li>`).join('')}</ol>`;
  }
  function table(w, data, R) {
    if (data.series) return `<div class="scroll"><table class="ld-tbl"><thead><tr><th>${E(R.gran === 'month' ? 'Month' : R.gran === 'week' ? 'Week' : 'Day')}</th>${data.series.map(s => `<th class="num">${E(s.name)}</th>`).join('')}</tr></thead><tbody>${R.buckets.map((b, i) => `<tr><td>${E(b.long)}</td>${data.series.map(s => `<td class="num">${E(fmtV(w, s.values[i] || 0))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    if (data.rows) return `<table class="ld-tbl"><tbody>${data.rows.map(r => `<tr><td>${E(r[0])}</td><td class="num">${E(fmtV(w, r[1]))}</td></tr>`).join('') || '<tr><td>Nothing in this period.</td></tr>'}</tbody></table>`;
    return '';
  }
  const LV = { high: ['Urgent', '!'], med: ['Soon', '•'], low: ['FYI', 'i'] };
  function listHTML(w, data) {
    const it = data.items || []; if (!it.length) return `<p class="ld-empty">${E(data.empty || 'Nothing to show. All clear.')}</p>`;
    const more = it.length > 6 ? it.length - 6 : 0;
    return `<ul class="ld-list">${it.slice(0, 6).map((x, i) => `<li>${x.lvl ? `<span class="ld-lv ld-${x.lvl}" title="${LV[x.lvl][0]}"><span aria-hidden="true">${LV[x.lvl][1]}</span> ${LV[x.lvl][0]}</span>` : ''}<span class="ld-lt"><b>${E(x.t)}</b>${x.d ? `<small>${E(x.d)}</small>` : ''}</span>${x.go ? `<button class="btn sm" data-ldgo="${i}">Open</button>` : ''}</li>`).join('')}</ul>${more ? `<p class="ld-more">and ${more} more</p>` : ''}`;
  }
  function statHTML(w, d) {
    const v = d.v; let ch = '';
    if (d.prev != null && v != null && !w.noCompare) { const diff = v - d.prev; const pc = d.prev ? Math.round(diff / Math.abs(d.prev) * 100) : null; const good = w.lowGood ? diff < 0 : diff > 0;
      ch = diff === 0 ? '<span class="ld-ch">Same as the period before</span>' : `<span class="ld-ch ${good ? 'up' : 'down'}"><span aria-hidden="true">${diff > 0 ? '▲' : '▼'}</span> ${pc != null && isFinite(pc) ? Math.abs(pc) + '%' : E(fmtV(w, Math.abs(diff)))} vs the period before</span>`; }
    return `<div class="ld-big">${E(fmtV(w, v))}</div>${ch}${d.note ? `<div class="ld-note">${E(d.note)}</div>` : ''}`;
  }

  /* ---------- render ---------- */
  let host = null, edit = false;
  function itemRange(it, V) { const own = it.p && it.p !== 'dash'; return own ? range(it.p, it.off || 0, it.from, it.to) : range(V.p || 'month', V.off || 0, V.from, V.to); }
  function render() {
    if (!host || !document.body.contains(host)) return;
    const ITEMS = {}, SERS = {};
    const V = view(), L = layout(), GR = range(V.p || 'month', V.off || 0, V.from, V.to);
    let h = `<div class="ld-bar"><div class="ld-pp" role="group" aria-label="Dashboard period">${PERIODS.map(([k, l]) => `<button class="ld-pb${(V.p || 'month') === k ? ' on' : ''}" data-ldp="${k}" aria-pressed="${(V.p || 'month') === k}">${l}</button>`).join('')}</div>
      ${(V.p || 'month') === 'custom' ? `<input type="date" class="ld-d" id="ld-from" value="${E(V.from || GR.from)}" aria-label="From"><input type="date" class="ld-d" id="ld-to" value="${E(V.to || GR.to)}" aria-label="To">` : `<button class="btn sm ld-nav" data-ldo="-1" aria-label="Previous ${E(V.p || 'month')}">‹</button><b class="ld-lab">${E(GR.label)}</b><button class="btn sm ld-nav" data-ldo="1" aria-label="Next ${E(V.p || 'month')}">›</button>${V.off ? '<button class="btn sm" data-ldo="0">Back to today</button>' : ''}`}
      <span class="sp"></span><button class="btn sm${edit ? ' p' : ''}" data-ldedit>${edit ? 'Done' : 'Customize'}</button></div>`;
    if (edit) h += `<div class="ld-editbar"><span>Drag the cards or use the arrows to reorder. Each card can follow the dashboard period or keep its own.</span><span class="sp"></span><button class="btn sm p" data-ldadd>+ Add a card</button><button class="btn sm" data-ldreset>Reset to default</button></div>`;
    h += `<div class="ld-grid${edit ? ' ld-edit' : ''}">`;
    L.forEach((it, idx) => {
      const isNote = it.k.startsWith('note'); const w = isNote ? { k: it.k, t: it.title || 'Team message', type: 'note', size: it.size || 'm' } : byK[it.k]; if (!w) return;
      const size = it.size || w.size || 'm', type = it.view && ['bars', 'line'].includes(w.type) ? it.view : w.type;
      const R = itemRange(it, V); let body = '', data = null;
      try {
        if (isNote) body = `<div class="ld-msg">${E(it.text || 'Write a message for your team: what to focus on today, a reminder, good news.').replace(/\n/g, '<br>')}</div>${it.by ? `<div class="ld-note">${E(it.by)} · ${E(new Date(it.at || Date.now()).toLocaleDateString())}</div>` : ''}`;
        else { data = w.run(R) || {};
          if (it.view === 'table' && (data.series || data.rows)) body = table(w, data, R);
          else if (w.type === 'stat') body = statHTML(w, data);
          else if (w.type === 'hbar') body = hbar(w, data);
          else if (w.type === 'list') body = listHTML(w, data);
          else { const tot = (data.series || []).every(s => s.values.every(v => !v)); body = (data.series || []).length > 1 ? `<div class="ld-leg">${data.series.map((s, j) => `<span><i style="background:${SER[j]}"></i>${E(s.name)}</span>`).join('')}</div>` : ''; body += tot ? '<p class="ld-empty">Nothing in this period.</p>' : type === 'line' ? line(w, data, R) : bars(w, data, R); }
        }
      } catch (e) { body = `<p class="ld-empty">Could not show this card: ${E(e.message)}</p>`; console.warn('dashboard', w.k, e); }
      const own = it.p && it.p !== 'dash';
      const sub = isNote ? '' : (own ? R.label : '') + (R.chartNote && ['bars', 'line'].includes(w.type) && it.view !== 'table' ? (own ? ' · ' : '') + R.chartNote : '') + (w.asOf ? 'Right now' : '');
      const views = ['bars', 'line'].includes(w.type) ? [['', w.type === 'line' ? 'Line' : 'Bars'], [w.type === 'line' ? 'bars' : 'line', w.type === 'line' ? 'Bars' : 'Line'], ['table', 'Table']] : w.type === 'hbar' ? [['', 'Chart'], ['table', 'Table']] : null;
      h += `<article class="ld-card ld-${size} ld-t-${w.type}" data-idx="${idx}" ${edit ? 'draggable="true"' : ''} aria-label="${E(w.t)}">
        <header><div class="ld-hd"><h3>${E(w.t)}</h3>${sub ? `<span class="ld-sub">${E(sub)}</span>` : ''}</div><span class="sp"></span>
        ${views ? `<select class="ld-sel" data-ldview="${idx}" aria-label="Show ${E(w.t)} as">${views.map(([k, l]) => `<option value="${k}" ${(it.view || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>` : ''}
        ${!isNote && !w.asOf ? `<select class="ld-sel" data-ldper="${idx}" aria-label="Period for ${E(w.t)}"><option value="dash">Dashboard period</option>${PERIODS.map(([k, l]) => `<option value="${k}" ${it.p === k ? 'selected' : ''}>${l === 'Day' ? 'Today' : l === 'Custom' ? 'Custom…' : 'This ' + l.toLowerCase()}</option>`).join('')}</select>` : ''}
        ${isNote ? `<button class="btn sm" data-ldnote="${idx}">Edit</button>` : ''}
        ${edit ? `<span class="ld-tools"><button class="btn sm" data-ldmv="${idx}" data-dir="-1" aria-label="Move ${E(w.t)} earlier">↑</button><button class="btn sm" data-ldmv="${idx}" data-dir="1" aria-label="Move ${E(w.t)} later">↓</button><select class="ld-sel" data-ldsize="${idx}" aria-label="Size of ${E(w.t)}">${[['s', 'Small'], ['m', 'Half'], ['l', 'Full width']].map(([k, l]) => `<option value="${k}" ${size === k ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm d" data-ldrm="${idx}" aria-label="Remove ${E(w.t)}">Remove</button></span>` : ''}</header>
        <div class="ld-body">${body}</div>${w.go && !isNote ? `<footer><button class="btn sm ld-open" data-ldopen="${idx}">${E(w.goLabel || 'Open')}</button></footer>` : ''}</article>`;
      if (data && data.items) ITEMS[idx] = data.items;
      if (data && data.series) SERS[idx] = { data, R, w };
    });
    h += '</div>';
    if (!L.length) h += `<div class="card"><p>Your dashboard is empty.</p><button class="btn p" data-ldadd>+ Add a card</button></div>`;
    host.innerHTML = `<div class="ld-root">${h}<div class="ld-tip" role="status" hidden></div></div>`;
    host._items = ITEMS; host._ser = SERS;
  }

  function onClick(e) {
    const b = e.target.closest('button, [data-ldp]'); if (!b || !host.contains(b)) return; const V = view(), L = layout(); const ds_ = b.dataset;
    if (ds_.ldp) { setView({ p: ds_.ldp, off: 0 }); return render(); }
    if (ds_.ldo != null) { setView({ off: ds_.ldo === '0' ? 0 : (V.off || 0) + +ds_.ldo }); return render(); }
    if ('ldedit' in ds_) { edit = !edit; return render(); }
    if ('ldreset' in ds_) { if (!confirm('Put the dashboard back to the standard cards for everyone?')) return; saveLayout([]); const a = { ...(cfg().dash || {}) }; delete a[APPK()]; if (typeof saveCfg === 'function') saveCfg({ dash: a }); return render(); }
    if ('ldadd' in ds_) return addDlg();
    if (ds_.ldmv != null) { const i = +ds_.ldmv, j = i + +ds_.dir; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; saveLayout(L); return render(); }
    if (ds_.ldrm != null) { L.splice(+ds_.ldrm, 1); saveLayout(L); return render(); }
    if (ds_.ldnote != null) return noteDlg(+ds_.ldnote);
    if (ds_.ldopen != null) { const w = byK[L[+ds_.ldopen].k]; return go(w.go); }
    if (ds_.ldgo != null) { const card = b.closest('.ld-card'); const it = (host._items || {})[+card.dataset.idx] || []; const x = it[+ds_.ldgo]; if (x) go(x.go); }
  }
  function go(g) { if (!g) return; if (typeof g === 'function') return g(); if (g[0] === '#') location.hash = g.slice(1); else location.hash = g; }
  function onChange(e) {
    const s = e.target; const L = layout();
    if (s.id === 'ld-from' || s.id === 'ld-to') { setView({ from: (document.getElementById('ld-from') || {}).value, to: (document.getElementById('ld-to') || {}).value }); return render(); }
    if (s.dataset.ldper != null) { const it = L[+s.dataset.ldper]; if (s.value === 'custom') { const f = prompt('Custom period for this card. Start date (YYYY-MM-DD):', it.from || add(TODAY(), -30)); if (!f) return render(); const t = prompt('End date (YYYY-MM-DD):', it.to || TODAY()); if (!t) return render(); Object.assign(it, { p: 'custom', from: f, to: t }); } else { it.p = s.value === 'dash' ? '' : s.value; it.off = 0; } saveLayout(L); return render(); }
    if (s.dataset.ldview != null) { L[+s.dataset.ldview].view = s.value; saveLayout(L); return render(); }
    if (s.dataset.ldsize != null) { L[+s.dataset.ldsize].size = s.value; saveLayout(L); return render(); }
  }
  let dragI = -1;
  function onDrag(e) {
    const c = e.target.closest && e.target.closest('.ld-card'); if (!edit) return;
    if (e.type === 'dragstart' && c) { dragI = +c.dataset.idx; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragI)); } catch (x) { } c.classList.add('ld-dragging'); }
    else if (e.type === 'dragover' && c) { e.preventDefault(); }
    else if (e.type === 'drop' && c && dragI >= 0) { e.preventDefault(); const L = layout(), to = +c.dataset.idx; const [m] = L.splice(dragI, 1); L.splice(to, 0, m); dragI = -1; saveLayout(L); render(); }
    else if (e.type === 'dragend') { dragI = -1; host.querySelectorAll('.ld-dragging').forEach(x => x.classList.remove('ld-dragging')); }
  }
  function onMove(e) {
    const r = e.target.closest && e.target.closest('.ld-hit'); const tip = host.querySelector('.ld-tip'); if (!tip) return;
    host.querySelectorAll('.ld-cross').forEach(x => { if (!r || !x.closest('.ld-card').contains(r)) x.setAttribute('visibility', 'hidden'); });
    if (!r) { tip.hidden = true; return; }
    const card = r.closest('.ld-card'), S_ = (host._ser || {})[+card.dataset.idx]; if (!S_) return; const i = +r.dataset.i, b = S_.R.buckets[i];
    const cr = card.querySelector('.ld-cross'); if (cr && r.dataset.x) { cr.setAttribute('x1', r.dataset.x); cr.setAttribute('x2', r.dataset.x); cr.setAttribute('visibility', 'visible'); }
    tip.innerHTML = `<b>${E(b.long)}</b>${S_.data.series.map((s, j) => `<div><i style="background:${SER[j]}"></i>${S_.data.series.length > 1 ? E(s.name) + ': ' : ''}<b>${E(fmtV(S_.w, s.values[i] || 0))}</b></div>`).join('')}`;
    tip.hidden = false; const hr = host.getBoundingClientRect(), rr = r.getBoundingClientRect();
    let x = rr.left - hr.left + rr.width / 2 + 12, y = e.clientY - hr.top - 10; if (x + 200 > hr.width) x = rr.left - hr.left - 190; tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }

  function dialog(html, onReady) {
    const d = document.createElement('dialog'); d.className = 'ld-dlg'; d.innerHTML = html; document.body.appendChild(d); d.addEventListener('close', () => { for (const x of d.querySelectorAll('[popover], #toast')) document.body.appendChild(x); d.remove(); }); d.showModal(); onReady && onReady(d); return d;
  }
  function addDlg() {
    const L = layout(), have = new Set(L.map(x => x.k)); const groups = {};
    for (const w of DEFS) (groups[w.g || 'Other'] = groups[w.g || 'Other'] || []).push(w);
    const kind = { stat: 'Number', bars: 'Bar chart', line: 'Line chart', hbar: 'Ranking', list: 'List' };
    dialog(`<form method="dialog"><h2>Add cards to the dashboard</h2><p class="ld-note">Tick the cards you want. You can change each card's period and chart type after adding it.</p>
      <div class="ld-pick">${Object.entries(groups).map(([g, ws]) => `<fieldset><legend>${E(g)}</legend>${ws.map(w => `<label class="ld-ck"><input type="checkbox" value="${w.k}" ${have.has(w.k) ? 'checked' : ''}><span><b>${E(w.t)}</b> <span class="ld-kind">${kind[w.type] || ''}</span>${w.d ? `<small>${E(w.d)}</small>` : ''}</span></label>`).join('')}</fieldset>`).join('')}
      <fieldset><legend>Messages</legend><label class="ld-ck"><input type="checkbox" value="note+"><span><b>Team message</b> <span class="ld-kind">Note</span><small>A message everyone sees on the dashboard: today's focus, a reminder or good news.</small></span></label></fieldset></div>
      <div class="ld-row"><span class="sp"></span><button class="btn" value="cancel">Cancel</button><button class="btn p" value="ok" id="ld-addok">Save</button></div></form>`, d => {
      d.querySelector('#ld-addok').onclick = ev => { ev.preventDefault(); const on = [...d.querySelectorAll('input:checked')].map(i => i.value);
        let N = L.filter(x => x.k.startsWith('note') || on.includes(x.k)); for (const k of on) if (k !== 'note+' && !N.some(x => x.k === k)) N.push({ k });
        if (on.includes('note+')) N.unshift({ k: 'note' + Date.now().toString(36), title: 'Team message', text: '', size: 'm' });
        saveLayout(N); d.close(); render(); if (on.includes('note+')) noteDlg(0); };
    });
  }
  function noteDlg(idx) {
    const L = layout(), it = L[idx];
    dialog(`<form method="dialog"><h2>Team message</h2><label for="ld-nt">Title</label><input id="ld-nt" value="${E(it.title || 'Team message')}"><label for="ld-nx" style="margin-top:10px">Message</label><textarea id="ld-nx" rows="5">${E(it.text || '')}</textarea>
      <p class="ld-note">Everyone who opens this dashboard sees it. Do not put patient or client details here.</p><div class="ld-row"><button class="btn d" id="ld-ndel">Remove card</button><span class="sp"></span><button class="btn" value="cancel">Cancel</button><button class="btn p" id="ld-nok">Save</button></div></form>`, d => {
      d.querySelector('#ld-nok').onclick = ev => { ev.preventDefault(); Object.assign(it, { title: d.querySelector('#ld-nt').value.trim() || 'Team message', text: d.querySelector('#ld-nx').value, by: typeof userName === 'function' ? userName() : '', at: Date.now() }); saveLayout(L); d.close(); render(); };
      d.querySelector('#ld-ndel').onclick = ev => { ev.preventDefault(); L.splice(idx, 1); saveLayout(L); d.close(); render(); };
    });
  }

  function css() {
    if (document.getElementById('ld-css')) return; const st = document.createElement('style'); st.id = 'ld-css';
    st.textContent = `.ld-root{--ld-s1:light-dark(#257de0,#338ced);--ld-s2:light-dark(#f47230,#e76624);--ld-s3:light-dark(#00b894,#00a888);--ld-s4:light-dark(#f2a600,#d28e05);position:relative;margin-bottom:18px}
.ld-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}.ld-bar .sp,.ld-editbar .sp,.ld-card header .sp,.ld-row .sp{flex:1}
.ld-pp{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--panel)}
.ld-pb{border:0;background:none;padding:7px 12px;min-height:38px;font-size:14px;font-weight:500;color:var(--mute)}.ld-pb+.ld-pb{border-left:1px solid var(--line)}.ld-pb.on{background:var(--prsoft);color:var(--pr);font-weight:600}
.ld-lab{font-size:15px;min-width:110px;text-align:center}.ld-nav{min-width:38px;font-size:18px;padding:2px 8px}.ld-d{width:auto;min-height:38px;padding:5px 8px}
.ld-editbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--prsoft);border-radius:10px;padding:8px 12px;margin-bottom:12px;font-size:14px}
.ld-grid{display:grid;grid-template-columns:repeat(12,1fr);gap:14px}.ld-card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:8px}
.ld-s{grid-column:span 3}.ld-m{grid-column:span 6}.ld-l{grid-column:span 12}
@media(max-width:1000px){.ld-s{grid-column:span 6}.ld-m,.ld-l{grid-column:span 12}}@media(max-width:560px){.ld-s{grid-column:span 12}}
.ld-card header{display:flex;align-items:flex-start;gap:6px;flex-wrap:wrap}.ld-hd{display:flex;flex-direction:column}.ld-card h3{font-size:15px;margin:0}.ld-sub{font-size:12px;color:var(--mute)}
.ld-sel{width:auto;min-height:32px;padding:3px 6px;font-size:13px;border-radius:7px}.ld-tools{display:flex;gap:4px;flex-wrap:wrap;width:100%;justify-content:flex-end}
.ld-edit .ld-card{outline:2px dashed var(--line);outline-offset:2px;cursor:grab}.ld-dragging{opacity:.5}
.ld-big{font-family:"Inter Tight",Inter,sans-serif;font-size:30px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}
.ld-ch{font-size:13px;color:var(--mute)}.ld-ch.up{color:var(--ok)}.ld-ch.down{color:var(--ac)}.ld-note{font-size:12px;color:var(--mute)}
.ld-svg{width:100%;height:auto;display:block;overflow:visible}.ld-grid line.ld-grid,.ld-svg .ld-grid{stroke:var(--line);stroke-width:1}.ld-svg .ld-base{stroke:var(--mute);stroke-opacity:.5}
.ld-ax{font-size:11px;fill:var(--mute);font-variant-numeric:tabular-nums}.ld-hit{fill:transparent}.ld-hit:hover{fill:var(--ink);fill-opacity:.04}.ld-cross{stroke:var(--mute);stroke-dasharray:3 3}
.ld-leg{display:flex;gap:14px;font-size:13px;color:var(--mute)}.ld-leg i,.ld-tip i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.ld-tip{position:absolute;z-index:5;background:var(--panel);border:1px solid var(--line);border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.14);padding:7px 10px;font-size:13px;pointer-events:none;min-width:140px}
.ld-hb{list-style:none;margin:0;padding:0;display:grid;gap:7px}.ld-hb li{display:grid;grid-template-columns:minmax(80px,38%) 1fr auto;align-items:center;gap:8px;font-size:13px}
.ld-hl{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ld-ht{height:12px}.ld-hf{display:block;height:12px;background:var(--ld-s1);border-radius:0 4px 4px 0}.ld-hb b{font-variant-numeric:tabular-nums}
.ld-list{list-style:none;margin:0;padding:0}.ld-list li{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid var(--line)}.ld-list li:first-child{border-top:0}
.ld-lt{flex:1;display:flex;flex-direction:column;font-size:14px}.ld-lt small{color:var(--mute);font-size:12px}
.ld-lv{font-size:11px;font-weight:700;border-radius:99px;padding:2px 7px;white-space:nowrap}.ld-high{background:var(--acsoft);color:var(--ac)}.ld-med{background:var(--warnsoft);color:var(--warn)}.ld-low{background:var(--prsoft);color:var(--pr)}
.ld-empty{color:var(--mute);font-size:14px;margin:6px 0}.ld-more{font-size:12px;color:var(--mute);margin:4px 0 0}.ld-msg{font-size:15px;white-space:normal}
.ld-card footer{margin-top:auto}.ld-tbl{width:100%;border-collapse:collapse;font-size:13px}.ld-tbl td,.ld-tbl th{padding:4px 6px;border-bottom:1px solid var(--line);text-align:left}.ld-tbl .num{text-align:right;font-variant-numeric:tabular-nums}
.ld-dlg{border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--ink);max-width:720px;width:94vw;padding:20px}.ld-dlg::backdrop{background:rgba(0,0,0,.35)}
.ld-pick{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;max-height:60vh;overflow:auto;margin:10px 0}.ld-pick fieldset{border:1px solid var(--line);border-radius:10px;padding:8px 10px}.ld-pick legend{font-weight:600;font-size:13px;color:var(--mute)}
.ld-ck{display:flex;gap:8px;align-items:flex-start;font-size:14px;color:var(--ink);font-weight:400;padding:4px 0}.ld-ck input{width:auto;min-height:0;margin-top:4px}.ld-ck small{display:block;color:var(--mute);font-size:12px}.ld-kind{font-size:11px;color:var(--mute);border:1px solid var(--line);border-radius:99px;padding:0 6px}
.ld-row{display:flex;gap:8px;align-items:center;margin-top:12px}
@media print{.ld-bar button,.ld-sel,.ld-card footer{display:none}}`;
    document.head.appendChild(st);
  }

  const LDASH = window.LDASH = window.LDASH || {};
  Object.assign(LDASH, {
    reg(list) { for (const w of list) { if (byK[w.k]) DEFS.splice(DEFS.indexOf(byK[w.k]), 1); DEFS.push(w); byK[w.k] = w; } },
    mount(el) { css(); host = el; if (!el._ld) { el._ld = 1; el.addEventListener('click', onClick); el.addEventListener('change', onChange); el.addEventListener('mousemove', onMove); el.addEventListener('mouseleave', () => { const t = el.querySelector('.ld-tip'); if (t) t.hidden = true; });
      for (const ev of ['dragstart', 'dragover', 'drop', 'dragend']) el.addEventListener(ev, onDrag); } render(); },
    refresh: render, range, money, defs: () => DEFS.slice(), ds, add, today: TODAY,
    // helpers for widget authors
    stat(rows, dateFn, valFn, R) { let v = 0, p = 0; for (const r of rows) { const d = dateFn(r), x = +valFn(r) || 0; if (R.inR(d)) v += x; else if (R.inP(d)) p += x; } return { v, prev: p }; },
    count(rows, dateFn, R) { return LDASH.stat(rows, dateFn, () => 1, R); }
  });
})();
