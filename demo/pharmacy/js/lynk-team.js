/* Lynk time-off year view (shared by Supply, Books, Pharmacy and Clinic).
   LTEAM.year(el, A) draws 12 monthly calendars of who is off, a balance table with each person's own allowance,
   and lets managers add, edit and approve time off by clicking a day.
   Adapter A: { key, people(): [{id, name, role}], offs(): [{id, pid, kind:'vac'|'sick'|'pers'|'other', label, from, to, days, status:'approved'|'requested'|'declined', note}],
     allow(p) → {vac, sick, pers} | null, setAllow(pid, {vac, sick, pers}) (optional), edit(off) (optional), add(date, pid) or create({pid, kind, from, to, status, note}),
     holidays() → [{date, name}] (optional), canEdit() (optional), unit: 'days' } */
(function () {
  'use strict';
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0'), Y = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const P = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const addD = (s, n) => { const d = P(s); d.setDate(d.getDate() + n); return Y(d); };
  const TODAY = () => Y(new Date());
  const KIND = { vac: 'Vacation', sick: 'Sick', pers: 'Personal', other: 'Other leave' };
  const COL = { vac: 'var(--lt-vac)', sick: 'var(--lt-sick)', pers: 'var(--lt-pers)', other: 'var(--lt-other)' };
  const workdays = (f, t) => { let n = 0; for (let d = f; d <= t; d = addD(d, 1)) { const w = P(d).getDay(); if (w && w !== 6) n++; if (n > 400) break; } return n; };
  const st = () => { try { return JSON.parse(localStorage.getItem('lynk.team.view') || '{}'); } catch (e) { return {}; } };
  const setSt = v => { try { localStorage.setItem('lynk.team.view', JSON.stringify({ ...st(), ...v })); } catch (e) { } };
  let host = null, AD = null;

  function css() {
    if (document.getElementById('lt-css')) return; const s = document.createElement('style'); s.id = 'lt-css';
    s.textContent = `.lt{--lt-vac:light-dark(#257de0,#338ced);--lt-sick:light-dark(#f47230,#e76624);--lt-pers:light-dark(#00b894,#00a888);--lt-other:light-dark(#f2a600,#d28e05)}
.lt-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.lt-bar .sp{flex:1}.lt-bar select{width:auto;min-height:38px}.lt-yr{font-size:18px;min-width:56px;text-align:center}
.lt-leg{display:flex;gap:14px;flex-wrap:wrap;font-size:13px;color:var(--mute);margin-bottom:10px}.lt-leg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px}.lt-leg .rq{background:repeating-linear-gradient(135deg,var(--mute) 0 2px,transparent 2px 5px);border:1px solid var(--mute)}
.lt-months{display:grid;grid-template-columns:repeat(auto-fill,minmax(232px,1fr));gap:12px}.lt-m{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px}
.lt-m h4{margin:0 0 6px;font-size:14px;display:flex;justify-content:space-between}.lt-m h4 small{font-weight:400;color:var(--mute)}
.lt-g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}.lt-dn{font-size:10px;color:var(--mute);text-align:center}
.lt-d{position:relative;border:0;background:none;padding:0;height:30px;border-radius:6px;font-size:12px;font-variant-numeric:tabular-nums;color:var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:3px;min-height:0}
.lt-d:hover{background:var(--prsoft)}.lt-d.we{color:var(--mute)}.lt-d.td{outline:2px solid var(--pr);outline-offset:-2px}.lt-d.off{background:light-dark(#f1f4f8,#1d232c)}.lt-d.hol{font-weight:700;text-decoration:underline dotted}
.lt-d .b{position:absolute;left:3px;right:3px;bottom:3px;height:5px;display:flex;gap:1px;border-radius:2px;overflow:hidden}.lt-d .b span{flex:1}.lt-d .b .rq{opacity:.55;background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.7) 0 2px,transparent 2px 4px)!important}
.lt-d .n{position:absolute;top:1px;right:2px;font-size:9px;font-weight:700;color:var(--mute)}
.lt-tb{width:100%;border-collapse:collapse;font-size:14px;margin-top:16px}.lt-tb th,.lt-tb td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:left}.lt-tb .num{text-align:right;font-variant-numeric:tabular-nums}.lt-tb .neg{color:var(--ac);font-weight:700}
.lt-dlg{border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--ink);max-width:560px;width:94vw;padding:20px}.lt-dlg::backdrop{background:rgba(0,0,0,.35)}.lt-dlg ul{list-style:none;padding:0;margin:8px 0}.lt-dlg li{display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)}.lt-dlg li span{flex:1}
.lt-row{display:flex;gap:8px;align-items:center;margin-top:12px}.lt-row .sp{flex:1}.lt-f{display:grid;grid-template-columns:1fr 1fr;gap:10px}.lt-f>div.w{grid-column:1/-1}
@media print{.lt-bar button,.lt-bar select{display:none}.lt-months{grid-template-columns:repeat(3,1fr)}}`;
    document.head.appendChild(s);
  }
  const canEdit = () => !AD.canEdit || AD.canEdit();
  function data(yr) {
    const V = st(), who = V.who || '', showReq = V.req !== false;
    const offs = AD.offs().filter(o => o.status !== 'declined' && (showReq || o.status === 'approved') && (!who || o.pid === who) && o.to >= yr + '-01-01' && o.from <= yr + '-12-31');
    const day = {}; for (const o of offs) for (let d = o.from < yr + '-01-01' ? yr + '-01-01' : o.from; d <= o.to && d <= yr + '-12-31'; d = addD(d, 1)) (day[d] = day[d] || []).push(o);
    return { offs, day, who };
  }
  function balances(yr) {
    const t = TODAY(), out = [];
    for (const p of AD.people()) { const a = AD.allow ? AD.allow(p) : null; const r = { p, a, used: { vac: 0, sick: 0, pers: 0, other: 0 }, booked: { vac: 0, sick: 0, pers: 0, other: 0 }, pend: 0 };
      for (const o of AD.offs()) { if (o.pid !== p.id || String(o.from).slice(0, 4) !== String(yr)) continue; const k = KIND[o.kind] ? o.kind : 'other', d = +o.days || workdays(o.from, o.to);
        if (o.status === 'approved') (o.from <= t ? r.used : r.booked)[k] += d; else if (o.status === 'requested') r.pend += d; }
      out.push(r); }
    return out;
  }
  const fmt = n => (+n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
  function render() {
    if (!host || !document.body.contains(host)) return; const V = st(); const yr = V.yr || +TODAY().slice(0, 4);
    const { day, who } = data(yr); const hol = {}; for (const h of (AD.holidays ? AD.holidays() : [])) if (h && h.date) hol[h.date] = h.name || 'Holiday';
    const people = AD.people(); const t = TODAY();
    let h = `<div class="lt"><div class="lt-bar"><button class="btn sm" data-lt="yr" data-v="-1" aria-label="Previous year">‹</button><b class="lt-yr">${yr}</b><button class="btn sm" data-lt="yr" data-v="1" aria-label="Next year">›</button>
      <select data-lt="who" aria-label="Show one person"><option value="">Everyone</option>${people.map(p => `<option value="${E(p.id)}" ${who === p.id ? 'selected' : ''}>${E(p.name)}</option>`).join('')}</select>
      <label class="ck" style="margin:0;display:flex;gap:6px;align-items:center;font-weight:500;color:var(--ink)"><input type="checkbox" data-lt="req" ${V.req !== false ? 'checked' : ''} style="width:auto;min-height:0"> Show requests</label>
      <span class="sp"></span><button class="btn sm" data-lt="print">Print</button>${canEdit() && (AD.add || AD.create) ? '<button class="btn sm p" data-lt="add">+ Time off</button>' : ''}</div>
      <div class="lt-leg">${Object.entries(KIND).map(([k, l]) => `<span><i style="background:${COL[k]}"></i>${l}</span>`).join('')}<span><i class="rq"></i>Requested, not approved yet</span><span>Click a day to see who is off${canEdit() ? ' or add time off' : ''}.</span></div><div class="lt-months">`;
    for (let m = 0; m < 12; m++) {
      const f = new Date(yr, m, 1), last = new Date(yr, m + 1, 0).getDate(), lead = (f.getDay() + 6) % 7; let cells = '', offDays = 0;
      for (let i = 0; i < lead; i++) cells += '<span></span>';
      for (let d = 1; d <= last; d++) { const ds = `${yr}-${pad(m + 1)}-${pad(d)}`, w = new Date(yr, m, d).getDay(), xs = day[ds] || []; if (xs.length) offDays++;
        const kinds = []; for (const o of xs) { const k = (KIND[o.kind] ? o.kind : 'other') + (o.status === 'requested' ? '|rq' : ''); if (!kinds.includes(k)) kinds.push(k); }
        const tip = xs.map(o => `${(people.find(p => p.id === o.pid) || {}).name || o.pid}: ${o.label || KIND[o.kind] || 'Off'}${o.status === 'requested' ? ' (requested)' : ''}`).concat(hol[ds] ? [hol[ds]] : []).join('\n');
        cells += `<button type="button" class="lt-d${w === 0 || w === 6 ? ' we' : ''}${ds === t ? ' td' : ''}${xs.length ? ' off' : ''}${hol[ds] ? ' hol' : ''}" data-lt="day" data-v="${ds}" title="${E(tip || P(ds).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}" aria-label="${E(P(ds).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) + (tip ? ': ' + tip.replace(/\n/g, ', ') : ''))}">${d}${xs.length > 1 ? `<span class="n">${xs.length}</span>` : ''}${kinds.length ? `<span class="b">${kinds.slice(0, 4).map(k => { const [kk, rq] = k.split('|'); return `<span class="${rq ? 'rq' : ''}" style="background:${COL[kk]}"></span>`; }).join('')}</span>` : ''}</button>`; }
      h += `<div class="lt-m"><h4>${f.toLocaleDateString(undefined, { month: 'long' })}<small>${offDays ? offDays + ' day' + (offDays > 1 ? 's' : '') + ' with someone off' : ''}</small></h4><div class="lt-g">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span class="lt-dn">${x}</span>`).join('')}${cells}</div></div>`;
    }
    h += '</div>';
    const B = balances(yr).filter(r => !who || r.p.id === who); const hasA = B.some(r => r.a);
    h += `<div class="scroll"><table class="lt-tb"><caption style="text-align:left;font-weight:600;padding:4px 0">Balances for ${yr}${AD.unitNote ? ` <span class="note" style="font-weight:400">${E(AD.unitNote)}</span>` : ''}</caption><thead><tr><th>Employee</th>${hasA ? '<th class="num">Vacation allowance</th>' : ''}<th class="num">Vacation used</th><th class="num">Booked ahead</th>${hasA ? '<th class="num">Vacation left</th><th class="num">Sick allowance</th>' : ''}<th class="num">Sick used</th>${hasA ? '<th class="num">Sick left</th><th class="num">Personal left</th>' : ''}<th class="num">Waiting approval</th><th></th></tr></thead><tbody>
      ${B.map(r => { const vl = r.a ? r.a.vac - r.used.vac - r.booked.vac : 0, sl = r.a ? r.a.sick - r.used.sick - r.booked.sick : 0, pl = r.a ? (r.a.pers || 0) - r.used.pers - r.booked.pers : 0;
        return `<tr><td><b>${E(r.p.name)}</b>${r.p.role ? `<div class="note">${E(r.p.role)}</div>` : ''}</td>${hasA ? `<td class="num">${r.a ? fmt(r.a.vac) : '—'}</td>` : ''}<td class="num">${fmt(r.used.vac)}</td><td class="num">${fmt(r.booked.vac)}</td>${hasA ? `<td class="num ${vl < 0 ? 'neg' : ''}">${r.a ? fmt(vl) : '—'}</td><td class="num">${r.a ? fmt(r.a.sick) : '—'}</td>` : ''}<td class="num">${fmt(r.used.sick)}</td>${hasA ? `<td class="num ${sl < 0 ? 'neg' : ''}">${r.a ? fmt(sl) : '—'}</td><td class="num ${pl < 0 ? 'neg' : ''}">${r.a ? fmt(pl) : '—'}</td>` : ''}<td class="num">${r.pend ? fmt(r.pend) : ''}</td>
          <td style="white-space:nowrap">${canEdit() && (AD.setAllow || AD.editAllow) ? `<button class="btn sm" data-lt="allow" data-v="${E(r.p.id)}">Set allowance</button>` : ''}</td></tr>`; }).join('') || `<tr><td colspan="9">No employees yet.</td></tr>`}</tbody></table></div>`;
    host.innerHTML = h + '</div>';
  }
  function dlg(html, ready) { const d = document.createElement('dialog'); d.className = 'lt-dlg'; d.innerHTML = html; document.body.appendChild(d); d.addEventListener('close', () => { for (const x of d.querySelectorAll('[popover], #toast')) document.body.appendChild(x); d.remove(); }); d.showModal(); ready && ready(d); return d; }
  function dayDlg(ds) {
    const people = AD.people(), xs = data(+ds.slice(0, 4)).day[ds] || [];
    dlg(`<h2 style="margin-top:0">${E(P(ds).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}</h2>
      ${xs.length ? `<ul>${xs.map((o, i) => `<li><i style="width:10px;height:10px;border-radius:3px;background:${COL[KIND[o.kind] ? o.kind : 'other']}"></i><span><b>${E((people.find(p => p.id === o.pid) || {}).name || o.pid)}</b> · ${E(o.label || KIND[o.kind])}${o.status === 'requested' ? ' · <em>requested</em>' : ''}<br><small class="note">${E(P(o.from).toLocaleDateString())}${o.to !== o.from ? ' to ' + E(P(o.to).toLocaleDateString()) : ''}${o.note ? ' · ' + E(o.note) : ''}</small></span>${canEdit() && AD.edit ? `<button class="btn sm" data-i="${i}">Edit</button>` : ''}</li>`).join('')}</ul>` : '<p>Nobody is off.</p>'}
      <p class="note">${people.length - new Set(xs.filter(o => o.status === 'approved').map(o => o.pid)).size} of ${people.length} people working.</p>
      <div class="lt-row">${canEdit() && (AD.add || AD.create) ? '<button class="btn p" data-add>+ Time off on this day</button>' : ''}<span class="sp"></span><button class="btn" data-x>Close</button></div>`, d => {
      d.querySelector('[data-x]').onclick = () => d.close();
      d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { d.close(); AD.edit(xs[+b.dataset.i]); });
      const a = d.querySelector('[data-add]'); if (a) a.onclick = () => { d.close(); addOff(ds); };
    });
  }
  function addOff(ds) {
    const who = st().who || '';
    if (AD.add) return AD.add(ds || TODAY(), who);
    const people = AD.people(); ds = ds || TODAY();
    dlg(`<form method="dialog"><h2 style="margin-top:0">Time off</h2><div class="lt-f"><div class="w"><label for="lt-p">Employee</label><select id="lt-p">${people.map(p => `<option value="${E(p.id)}" ${p.id === who ? 'selected' : ''}>${E(p.name)}</option>`).join('')}</select></div>
      <div><label for="lt-k">Type</label><select id="lt-k">${Object.entries(KIND).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div><div><label for="lt-s">Status</label><select id="lt-s"><option value="approved">Approved</option><option value="requested">Requested</option></select></div>
      <div><label for="lt-f">First day</label><input id="lt-f" type="date" value="${ds}"></div><div><label for="lt-t">Last day</label><input id="lt-t" type="date" value="${ds}"></div>
      <div class="w"><label for="lt-n">Note</label><input id="lt-n"></div></div><p class="note">Weekends are skipped.</p><div class="lt-row"><span class="sp"></span><button class="btn" value="cancel">Cancel</button><button class="btn p" id="lt-ok">Save</button></div></form>`, d => {
      d.querySelector('#lt-ok').onclick = ev => { ev.preventDefault(); const v = id => d.querySelector('#' + id).value; if (!v('lt-p') || !v('lt-f') || v('lt-t') < v('lt-f')) return alert('Check the employee and dates');
        AD.create({ pid: v('lt-p'), kind: v('lt-k'), status: v('lt-s'), from: v('lt-f'), to: v('lt-t'), note: v('lt-n') }); d.close(); render(); };
    });
  }
  function allowDlg(pid) {
    if (AD.editAllow) return AD.editAllow(pid);
    const p = AD.people().find(x => x.id === pid), a = (AD.allow && AD.allow(p)) || { vac: 10, sick: 5, pers: 0 };
    dlg(`<form method="dialog"><h2 style="margin-top:0">${E(p.name)} · yearly allowance</h2><div class="lt-f"><div><label for="lt-av">Vacation days a year</label><input id="lt-av" type="number" step="0.5" min="0" value="${a.vac}"></div><div><label for="lt-as">Sick days a year</label><input id="lt-as" type="number" step="0.5" min="0" value="${a.sick}"></div><div><label for="lt-ap">Personal days a year</label><input id="lt-ap" type="number" step="0.5" min="0" value="${a.pers || 0}"></div></div>
      <p class="note">Set any number for this person. Check that it meets the minimum in your province, state or country.</p><div class="lt-row"><span class="sp"></span><button class="btn" value="cancel">Cancel</button><button class="btn p" id="lt-aok">Save</button></div></form>`, d => {
      d.querySelector('#lt-aok').onclick = ev => { ev.preventDefault(); AD.setAllow(pid, { vac: +d.querySelector('#lt-av').value || 0, sick: +d.querySelector('#lt-as').value || 0, pers: +d.querySelector('#lt-ap').value || 0 }); d.close(); render(); };
    });
  }
  function onClick(e) {
    const b = e.target.closest('[data-lt]'); if (!b || !host.contains(b) || b.tagName === 'SELECT' || b.type === 'checkbox') return; const k = b.dataset.lt, v = b.dataset.v;
    if (k === 'yr') { setSt({ yr: (st().yr || +TODAY().slice(0, 4)) + +v }); render(); }
    else if (k === 'day') dayDlg(v); else if (k === 'add') addOff(); else if (k === 'allow') allowDlg(v); else if (k === 'print') window.print();
  }
  function onChange(e) { const k = e.target.dataset.lt; if (k === 'who') { setSt({ who: e.target.value }); render(); } else if (k === 'req') { setSt({ req: e.target.checked }); render(); } }
  window.LTEAM = { css, year(el, A) { css(); host = el; AD = A; if (!el._lt) { el._lt = 1; el.addEventListener('click', onClick); el.addEventListener('change', onChange); } render(); }, refresh: render, workdays, KIND };
})();
