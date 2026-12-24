/* SOP logs with a calendar, shared by Lynk Pharmacy and Lynk Clinic: cleaning, temperature, pest control,
   calibration and maintenance, security and more. Each kind is data: how often it is due and which areas it covers.
   Entries are kept in the 'soplogs' collection. A kind can instead read another part of the app (Pharmacy's fridge
   log already records temperatures), so nothing is entered twice.
   The app calls renderSopLogs(element) from a tab, and sets SOPLOG_KINDS before this file loads. */
(function () {
  const W = window, KINDS = () => W.SOPLOG_KINDS || {};
  const SL = { tab: 'cal', m: today().slice(0, 7), d: today() };
  const who = () => { try { if (typeof myName === 'function') return myName() || ''; if (typeof meProv === 'function') return (meProv() || {}).name || ''; } catch (e) {} return ''; };
  const store = () => (typeof curStore !== 'undefined' ? curStore : 'main');
  const freqText = f => f === 1 ? 'every day' : f === 7 ? 'every week' : f === 30 ? 'every month' : f === 90 ? 'every 3 months' : f === 365 ? 'every year' : 'every ' + f + ' days';
  const wkend = d => [0, 6].includes(parseYmd(d).getDay());
  const areasOf = k => { const K = KINDS()[k]; return K.areasFn ? K.areasFn() : (((S.cfg.sopAreas || {})[k]) || K.areas); };
  /* every entry of a kind, newest first, as {id,date,time,area,ok,by,detail,notes,rev} */
  function entries(k) {
    const K = KINDS()[k];
    const own = list('soplogs').filter(l => l.kind === k && (l.store || 'main') === store()).map(l => ({ ...l, detail: detailOf(K, l) }));
    const ext = K.src ? K.src() : [];
    return [...own, ...ext].sort((a, c) => String(c.date).localeCompare(a.date) || (c.t || 0) - (a.t || 0));
  }
  function detailOf(K, l) { return (K.f || []).filter(f => f.type !== 'check' && l[f.id] !== '' && l[f.id] != null).map(f => (f.short || '') + l[f.id] + (f.unit || '')).join(' · '); }
  function due(k) {
    const K = KINDS()[k], es = entries(k), out = [];
    for (const a of areasOf(k)) {
      const last = es.find(e => e.area === a);
      let next = last ? addDays(last.date, K.freq) : today();
      if (K.freq === 1 && !K.weekends) while (wkend(next)) next = addDays(next, 1);
      out.push({ area: a, last, next, missed: next < today() });
    }
    return out;
  }
  W.sopMissed = () => Object.keys(KINDS()).reduce((s, k) => s + due(k).filter(x => x.missed && x.last).length + (KINDS()[k].freq === 1 ? due(k).filter(x => x.missed && !x.last).length : 0), 0);
  function day(d) {
    const out = {}, td = today();
    for (const k of Object.keys(KINDS())) {
      const K = KINDS()[k], es = entries(k).filter(e => e.date === d), areas = areasOf(k);
      const all = entries(k), started = all.length ? all[all.length - 1].date : null; /* days before the first entry are not counted as missed */
      const workday = K.weekends || !wkend(d);
      const missed = K.freq === 1 && d < td && workday && started && d >= started ? areas.filter(a => !es.some(e => e.area === a)) : [];
      const dueA = K.freq === 1 ? (d === td && workday ? areas.filter(a => !es.some(e => e.area === a)) : [])
        : due(k).filter(x => (x.next === d && d >= td) || (d === td && x.missed)).map(x => x.area);
      out[k] = { es, bad: es.filter(e => e.ok === false), missed, due: dueA };
    }
    return out;
  }
  const tblH = (head, rows, empty) => rows.length ? `<div class="tw scroll"><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<p class="note">${esc(empty)}</p>`;
  const css = `<style>.sl-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.sl-h{font-size:12px;opacity:.7;text-align:center;padding:2px}.sl-day{min-height:86px;text-align:left;border:1px solid rgba(0,0,0,.14);border-radius:8px;background:transparent;padding:4px;display:flex;flex-direction:column;gap:2px;align-items:flex-start;cursor:pointer;font:inherit;color:inherit}.sl-day .sl-c{font-size:10.5px;line-height:1.5;padding:0 5px;border-radius:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.sl-ok{background:#e3f4ea;color:#0b6b3a}.sl-bad{background:#fde7e7;color:#a11d1d}.sl-due{background:#eef0f3;color:#3b4552}.sl-today{border:2px solid #0a7b6c}.sl-sel{outline:2px solid #0a7b6c;outline-offset:1px}.sl-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.sl-tabs button[aria-selected=true]{background:#0a7b6c;color:#fff;border-color:#0a7b6c}</style>`;

  W.renderSopLogs = function (b) {
    const ks = Object.keys(KINDS());
    if (SL.tab !== 'cal' && !KINDS()[SL.tab]) SL.tab = 'cal';
    const tabs = `<div class="sl-tabs" role="tablist">${[['cal', 'Calendar'], ...ks.map(k => [k, KINDS()[k].label])].map(([k, l]) => `<button type="button" class="btn sm" role="tab" aria-selected="${SL.tab === k}" data-a="sltab" data-id="${k}">${esc(l)}</button>`).join('')}</div>`;
    b.innerHTML = css + tabs + (SL.tab === 'cal' ? calHTML() : kindHTML(SL.tab));
  };
  function calHTML() {
    const [y, m] = SL.m.split('-').map(Number), first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate(), lead = (first.getDay() + 6) % 7, td = today();
    const ymd = n => `${y}-${String(m).padStart(2, '0')}-${String(n).padStart(2, '0')}`, K = KINDS();
    const cell = n => {
      const d = ymd(n), x = day(d);
      const chips = Object.keys(K).map(k => { const o = x[k], s = K[k].short || K[k].label;
        if (o.bad.length) return `<span class="sl-c sl-bad">! ${esc(s)}</span>`;
        if (o.missed.length) return `<span class="sl-c sl-bad">✗ ${esc(s)} ${o.missed.length}</span>`;
        if (o.es.length) return `<span class="sl-c sl-ok">✓ ${esc(s)}${o.es.length > 1 ? ' ' + o.es.length : ''}</span>`;
        if (o.due.length) return `<span class="sl-c sl-due">Due: ${esc(s)}</span>`; return ''; }).join('');
      return `<button type="button" class="sl-day${d === td ? ' sl-today' : ''}${d === SL.d ? ' sl-sel' : ''}" data-a="slday" data-id="${d}" aria-label="${esc(fmtDate(d))}"><b>${n}</b>${chips}</button>`;
    };
    const sel = SL.d, sx = day(sel);
    const rows = Object.keys(K).flatMap(k => [
      ...sx[k].es.map(e => `<tr><td>${esc(K[k].label)}</td><td>${esc(e.area)}</td><td>${esc(e.detail || '')}${e.notes ? `<div class="note">${esc(e.notes)}</div>` : ''}</td><td>${e.ok === false ? '<span class="tag a">Problem</span>' : '<span class="tag o">OK</span>'}</td><td>${esc(e.by || '')}</td><td></td></tr>`),
      ...[...sx[k].missed.map(a => [a, 'Missed']), ...sx[k].due.map(a => [a, 'Due'])].map(([a, s]) => `<tr><td>${esc(K[k].label)}</td><td>${esc(a)}</td><td class="mute">${s === 'Missed' ? 'Not logged' : 'Due'}</td><td><span class="tag${s === 'Missed' ? ' a' : ''}">${s}</span></td><td></td><td>${sel <= td ? `<button class="btn sm" data-a="slnew" data-id="${k}" data-area="${esc(a)}" data-date="${sel}">Log</button>` : ''}</td></tr>`)]);
    return `<div class="row" style="margin-bottom:10px;gap:8px;align-items:center"><button class="btn" data-a="slmon" data-id="-1" aria-label="Previous month">‹</button><h3 style="margin:0;min-width:160px;text-align:center">${esc(first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</h3><button class="btn" data-a="slmon" data-id="1" aria-label="Next month">›</button><button class="btn" data-a="slmon" data-id="0">Today</button><span style="flex:1"></span><button class="btn" data-a="slcsv" data-id="month">Export month (CSV)</button><button class="btn" data-a="slprint">Print month</button></div>
      <div class="sl-grid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="sl-h">${d}</div>`).join('')}${'<div></div>'.repeat(lead)}${[...Array(days)].map((_, i) => cell(i + 1)).join('')}</div>
      <p class="note">✓ logged · ! logged with a problem · ✗ daily log missed · Due: falls due that day. Pick a day to see its entries and log what is missing.</p>
      <h3 style="margin-top:14px">${esc(fmtDate(sel))}</h3>` + tblH(['Log', 'Area', 'Details', 'Result', 'By', ''], rows, 'Nothing logged or due on this day');
  }
  function kindHTML(k) {
    const K = KINDS()[k], es = entries(k), dd = due(k);
    const strip = K.freq === 1 ? `<div class="tw scroll"><table><thead><tr><th>Area</th>${[...Array(14)].map((_, n) => `<th style="font-weight:500">${esc(addDays(today(), n - 13).slice(8))}</th>`).join('')}</tr></thead><tbody>${areasOf(k).map(a => `<tr><td>${esc(a)}</td>${[...Array(14)].map((_, n) => { const d = addDays(today(), n - 13), e = es.find(x => x.area === a && x.date === d); return `<td title="${esc(d)}" style="text-align:center">${e ? (e.ok === false ? '<b style="color:#a11d1d">!</b>' : '✓') : d === today() || (!K.weekends && wkend(d)) ? '·' : '<b style="color:#a11d1d">✗</b>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Last 14 days. ✓ logged · ! problem · · not due yet${K.weekends ? '' : ' or weekend'} · ✗ missed.</p>` : '';
    return `<div class="row" style="margin-bottom:10px;gap:8px">${K.src ? '' : `<button class="btn" data-a="slareas" data-id="${k}">Areas</button>`}<button class="btn" data-a="slcsv" data-id="${k}">Export CSV</button><span style="flex:1"></span><button class="btn p" data-a="slnew" data-id="${k}">+ Log ${esc(K.one)}</button></div>
      <p class="note" style="margin-top:0">Due ${freqText(K.freq)} for each area.${K.note ? ' ' + esc(K.note) : ''}</p>` + strip +
      `<h3>Due</h3>` + tblH(['Area', 'Last done', 'By', 'Next due', ''], dd.map(x => `<tr><td>${esc(x.area)}</td><td>${x.last ? esc(fmtDate(x.last.date)) : '<span class="mute">Never</span>'}</td><td>${esc(x.last ? x.last.by || '' : '')}</td><td>${x.missed ? `<span class="tag a">Overdue · ${esc(fmtDate(x.next))}</span>` : esc(fmtDate(x.next))}</td><td><button class="btn sm" data-a="slnew" data-id="${k}" data-area="${esc(x.area)}">Log</button></td></tr>`), 'No areas set up: press Areas') +
      `<h3 style="margin-top:16px">Entries</h3>` + tblH(['Date', 'Area', 'Details', 'Result', 'By', 'Notes'], es.slice(0, 200).map(e => `<tr><td>${esc(fmtDate(e.date))}${e.time ? ' ' + esc(e.time) : ''}</td><td>${esc(e.area)}</td><td>${esc(e.detail || '')}</td><td>${e.ok === false ? '<span class="tag a">Problem</span>' : '<span class="tag o">OK</span>'}</td><td>${esc(e.by || '')}</td><td>${esc(e.notes || '')}</td></tr>`), 'No entries yet');
  }

  ACT.sltab = k => { SL.tab = k; soon(); };
  ACT.slday = d => { SL.d = d; soon(); };
  ACT.slmon = n => { n = num(n); if (!n) { SL.m = today().slice(0, 7); SL.d = today(); } else { const [y, m] = SL.m.split('-').map(Number), d = new Date(y, m - 1 + n, 1); SL.m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; SL.d = SL.m + '-01'; } soon(); };
  ACT.slnew = (k, el) => {
    const K = KINDS()[k]; if (!K) return; if (K.log) return K.log(el && el.dataset.area, el && el.dataset.date);
    const area = (el && el.dataset && el.dataset.area) || '', d = (el && el.dataset && el.dataset.date) || today();
    formDlg({ title: 'Log ' + K.one, rows: [[{ id: 'area', label: 'Area / equipment', type: 'select', options: areasOf(k), value: area }, { id: 'date', label: 'Date', type: 'date', value: d }, { id: 'time', label: 'Time', value: new Date().toTimeString().slice(0, 5) }], ...(K.f || []),
      [{ id: 'res', label: 'Result', type: 'select', options: [['ok', 'OK: meets the procedure'], ['no', 'Problem found']] }, { id: 'by', label: 'Done by', value: who() }], { id: 'notes', label: 'Notes or corrective action', type: 'textarea' }], saveLabel: 'Save entry',
      onSave: v => {
        if (!v.area) return toast('Pick an area'), false;
        let ok = v.res !== 'no'; if (K.check && K.check(v) === false) ok = false;
        if (!ok && !v.notes) return toast('A problem was found: write the corrective action in Notes'), false;
        const o = { ...v, id: uid(), kind: k, t: Date.now(), ok, store: store() }; delete o.res; save('soplogs', o);
        try { audit(K.label + ' entry', `${v.area}: ${ok ? 'OK' : 'problem'}`); } catch (e) {}
        toast(ok ? 'Saved' : 'Saved with a problem recorded');
      } });
  };
  ACT.slareas = k => { const K = KINDS()[k]; formDlg({ title: K.label + ': areas', top: '<p class="note" style="margin-top:0">One area or piece of equipment per line.</p>', rows: [{ id: 'areas', label: 'Areas', type: 'textarea', value: areasOf(k).join('\n') }], onSave: v => { const a = String(v.areas || '').split('\n').map(x => x.trim()).filter(Boolean); saveCfg({ sopAreas: { ...(S.cfg.sopAreas || {}), [k]: a } }); toast('Saved'); } }); };
  function monthRows() { const [y, m] = SL.m.split('-').map(Number), n = new Date(y, m, 0).getDate(), K = KINDS(), rows = []; for (let i = 1; i <= n; i++) { const d = `${SL.m}-${String(i).padStart(2, '0')}`, x = day(d); for (const k of Object.keys(K)) { x[k].es.forEach(e => rows.push([d, K[k].label, e.area, e.detail || '', e.ok === false ? 'Problem' : 'OK', e.by || '', e.notes || ''])); x[k].missed.forEach(a => rows.push([d, K[k].label, a, 'Not logged', 'Missed', '', ''])); } } return rows; }
  ACT.slcsv = k => { const head = ['Date', 'Log', 'Area', 'Details', 'Result', 'By', 'Notes'];
    const rows = k === 'month' ? monthRows() : entries(k).map(e => [e.date, KINDS()[k].label, e.area, e.detail || '', e.ok === false ? 'Problem' : 'OK', e.by || '', e.notes || '']);
    saveFile(`sop-logs-${k === 'month' ? SL.m : k}.csv`, toCSV([head, ...rows]), 'Exported'); };
  ACT.slprint = () => { const rows = monthRows(), w = W.open('', '_blank'); if (!w) return toast('Allow pop-ups to print');
    w.document.write(`<!doctype html><title>SOP logs ${SL.m}</title><style>body{font:12px system-ui,sans-serif;margin:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:4px 6px;text-align:left}</style><h1>SOP logs · ${esc(SL.m)}</h1><p>${esc((S.cfg && (S.cfg.name || (S.stores && Object.values(S.stores)[0] || {}).name)) || '')} · printed ${esc(fmtDate(today()))}</p><table><thead><tr>${['Date', 'Log', 'Area', 'Details', 'Result', 'By', 'Notes'].map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table><script>print()<\/script>`); w.document.close(); };
  /* sample entries for the demo: two weeks of daily logs (one missed), plus the weekly, monthly and yearly checks */
  W.sopSample = function (names) {
    const K = KINDS(), by = (names && names.length ? names : ['Sample staff']), t0 = Date.now();
    let n = 0; const put = (k, area, d, extra) => save('soplogs', { id: uid(), kind: k, area, date: d, time: '08:' + String(10 + (n++ % 40)).padStart(2, '0'), t: t0 - n, ok: true, by: by[n % by.length], store: 'main', ...extra });
    for (const k of Object.keys(K)) {
      const k0 = K[k]; if (k0.src) continue; const areas = areasOf(k);
      const vals = () => Object.fromEntries((k0.f || []).map(f => [f.id, f.type === 'select' ? f.options[0] : f.type === 'number' ? (f.id === 'cur' ? 5 : f.id === 'min' ? 3.4 : 6.8) : f.id === 'detail' ? 'Checked: no issues' : f.id === 'cert' ? 'WO-' + (2100 + n) : f.id === 'tech' ? 'Sample Pest Services' : f.id === 'agent' ? 'Hospital-grade disinfectant' : '']));
      if (k0.freq === 1) for (let i = 14; i >= 1; i--) { const d = addDays(today(), -i); if (!k0.weekends && [0, 6].includes(parseYmd(d).getDay())) continue; areas.forEach((a, j) => { if (i === 3 && j === 0) return; put(k, a, d, vals()); }); }
      else { const back = k0.freq === 7 ? [3, 10] : k0.freq === 30 ? [24] : [200]; back.forEach(b => areas.forEach(a => put(k, a, addDays(today(), -b), vals()))); }
    }
  };
})();
