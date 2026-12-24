/* Packages, boxes and deposits on invoices (Lynk Supply and Lynk Books, same file).
   Each invoice can carry a package record: carrier, service, tracking and every box shipped (type, size, weight, temperature logger).
   Reusable boxes (insulated shippers, dry-ice shippers, totes) can carry a deposit: it is added to the invoice as a line posted to
   2400 Customer deposits (a liability, not sales), and refunded with a credit note when the box comes back. Returned boxes go back into the box stock. */
(function () {
  const BOXK = { regular: 'Regular cardboard', cold: 'Temperature-controlled 2–8 °C', frozen: 'Frozen / dry ice', insul: 'Insulated 15–25 °C', tote: 'Reusable tote or crate' };
  const BOX0 = [
    { k: 'cs', name: 'Carton, small', kind: 'regular', l: 30, w: 20, h: 15, kg: 0.3 },
    { k: 'cm', name: 'Carton, medium', kind: 'regular', l: 40, w: 30, h: 30, kg: 0.6 },
    { k: 'cl', name: 'Carton, large', kind: 'regular', l: 60, w: 40, h: 40, kg: 1.0 },
    { k: 'c48', name: 'Insulated shipper 48 h (2–8 °C)', kind: 'cold', l: 45, w: 35, h: 35, kg: 3.5, reuse: true, dep: 45, own: 20 },
    { k: 'c96', name: 'Vacuum-panel shipper 96 h (2–8 °C)', kind: 'cold', l: 55, w: 45, h: 45, kg: 6, reuse: true, dep: 120, own: 8 },
    { k: 'dry', name: 'Dry-ice shipper (frozen)', kind: 'frozen', l: 50, w: 40, h: 40, kg: 5, reuse: true, dep: 95, own: 6 },
    { k: 'tote', name: 'Reusable tote', kind: 'tote', l: 60, w: 40, h: 30, kg: 1.5, reuse: true, dep: 15, own: 40 }
  ];
  const CARRIERS = ['Purolator', 'UPS', 'FedEx', 'Canada Post', 'DHL Express', 'USPS', 'Canpar', 'Loomis Express', 'GLS', 'ColdLink Logistics', 'Own truck or courier', 'Customer pickup', 'Other'];
  const TRACK = { 'UPS': 'https://www.ups.com/track?tracknum=', 'FedEx': 'https://www.fedex.com/fedextrack/?trknbr=', 'Purolator': 'https://www.purolator.com/en/shipping/tracker?pin=', 'Canada Post': 'https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=', 'DHL Express': 'https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id=', 'USPS': 'https://tools.usps.com/go/TrackConfirmAction?tLabels=', 'Canpar': 'https://www.canpar.com/en/tracking/track.htm?barcode=', 'Loomis Express': 'https://www.loomisexpress.com/loomship/Track/TrackStatus?wbs=', 'GLS': 'https://gls-group.com/track/' };
  window.trackUrl = (c, n) => n && TRACK[c] ? TRACK[c] + encodeURIComponent(n) : '';
  const types = () => (S.cfg.boxTypes && S.cfg.boxTypes.length ? S.cfg.boxTypes : BOX0);
  const T = k => types().find(t => t.k === k) || {};
  const imp = () => (S.cfg.shipUnits || (S.cfg.region === 'US' ? 'in' : 'cm')) === 'in';
  const dimU = () => imp() ? 'in' : 'cm', wU = () => imp() ? 'lb' : 'kg';
  const toD = v => v == null || v === '' ? '' : (imp() ? Math.round(num(v) / 2.54 * 10) / 10 : r2(num(v))), toW = v => v == null || v === '' ? '' : r2(imp() ? num(v) * 2.20462 : num(v));
  const fromD = v => v === '' ? '' : r2(imp() ? num(v) * 2.54 : num(v)), fromW = v => v === '' ? '' : r2(imp() ? num(v) / 2.20462 : num(v));
  const DEP = '2400';
  function ensureDepAcct() { if (S.accounts && !S.accounts[DEP]) save('accounts', { id: DEP, name: 'Customer deposits', type: 'liability', sub: 'current' }); }
  const allPk = () => list('invoices').filter(i => i.pkg && i.kind !== 'credit' && i.status !== 'void');
  function out() { const o = []; for (const i of allPk()) (i.pkg.boxes || []).forEach((b, n) => { if (b.reuse && !b.ret) o.push({ i, b, n }); }); return o; }
  function pool(k) { const t = T(k); const o = out().filter(x => x.b.t === k).length; let lost = 0; for (const i of allPk()) for (const b of i.pkg.boxes || []) if (b.t === k && b.ret && b.ret.cond === 'lost') lost++; return { own: num(t.own), out: o, lost, avail: num(t.own) - o - lost }; }
  function totals(boxes) { let kg = 0, dimKg = 0, dep = 0; for (const b of boxes) { kg += num(b.kg); dimKg += num(b.l) * num(b.w) * num(b.h) / 5000; if (b.reuse) dep += num(b.dep); } return { n: boxes.length, kg: r2(kg), dimKg: r2(dimKg), bill: r2(Math.max(kg, dimKg)), dep: r2(dep) }; }
  const cold = boxes => boxes.some(b => ['cold', 'frozen'].includes(b.kind));
  const E = s => esc(s);

  /* ---------- package dialog for one invoice ---------- */
  ACT.invship = id => {
    const i = S.invoices[id]; if (!i) return; const c = CUS(i.customerId) || {}, sh = (S.ships || {})[i.shipId] || {};
    const pk = i.pkg || { date: sh.date || i.date || today(), carrier: sh.carrier || '', track: sh.track || '', service: '', boxes: [] };
    let boxes = (pk.boxes || []).map(b => ({ ...b }));
    if (!boxes.length) { const n = Math.max(1, num(sh.boxes)); const k = /2.?8|cold|refriger/i.test(sh.pack || '') ? 'c48' : 'cm'; for (let x = 0; x < n; x++) { const t = T(k).k ? T(k) : types()[0]; boxes.push({ t: t.k, name: t.name, kind: t.kind, l: t.l, w: t.w, h: t.h, kg: t.kg, reuse: !!t.reuse, dep: num(t.dep) }); } }
    const paid = typeof allocTo === 'function' && allocTo(i.id) > 0.01;
    const draw = () => { const el = $('pk-boxes'); if (!el) return; const X = totals(boxes);
      el.innerHTML = `<div class="scroll"><table class="lt-tb" style="margin-top:0"><thead><tr><th>#</th><th>Box</th><th>L × W × H (${dimU()})</th><th>Weight (${wU()})</th><th>Logger / box ID</th><th></th></tr></thead><tbody>${boxes.map((b, n) => `<tr${b.ret ? ' style="opacity:.6"' : ''}><td>${n + 1}</td><td><select data-bx="${n}" data-f="t" aria-label="Box ${n + 1} type" style="min-width:200px" ${b.ret ? 'disabled' : ''}>${types().map(t => `<option value="${t.k}" ${t.k === b.t ? 'selected' : ''}>${E(t.name)}${t.reuse ? ` · deposit ${cur(t.dep)}` : ''}</option>`).join('')}</select>${b.ret ? `<div class="note">Returned ${E(fmtDate(b.ret.date))}</div>` : ''}</td>
        <td style="white-space:nowrap">${['l', 'w', 'h'].map(f => `<input type="number" step="any" min="0" data-bx="${n}" data-f="${f}" value="${toD(b[f])}" style="width:76px" aria-label="Box ${n + 1} ${f}">`).join(' × ')}</td><td><input type="number" step="any" min="0" data-bx="${n}" data-f="kg" value="${toW(b.kg)}" style="width:80px" aria-label="Box ${n + 1} weight"></td><td><input data-bx="${n}" data-f="logger" value="${E(b.logger || '')}" style="width:130px" aria-label="Box ${n + 1} logger or serial"></td><td>${b.ret ? '' : `<button type="button" class="btn sm" data-rm="${n}" aria-label="Remove box ${n + 1}">Remove</button>`}</td></tr>`).join('')}</tbody></table></div>
        <div class="row" style="gap:8px;margin-top:8px"><button type="button" class="btn sm" data-add>+ Add box</button><button type="button" class="btn sm" data-dup>+ Same as last</button><span class="sp"></span><span class="note">${X.n} box${X.n === 1 ? '' : 'es'} · actual ${toW(X.kg)} ${wU()} · dimensional ${toW(X.dimKg)} ${wU()} · <b>billable ${toW(X.bill)} ${wU()}</b>${X.dep ? ` · deposits ${cur(X.dep)}` : ''}${cold(boxes) ? ' · <span class="tag w">Cold chain</span>' : ''}</span></div>
        <p class="note">Dimensional weight uses length × width × height ÷ 5000 (cm/kg), the divisor most couriers use; your carrier contract may differ.</p>`;
      const dp = $('pk-dep'); if (dp) dp.style.display = X.dep && !pk.depAdded ? '' : 'none'; };
    formDlg({ title: `Packages · ${i.no} · ${c.name || ''}`, wide: true, noWhy: true,
      rows: [[{ id: 'carrier', label: 'Carrier', type: 'select', options: CARRIERS.map(x => [x, x]), value: pk.carrier || 'Purolator' }, { id: 'service', label: 'Service', value: pk.service || '', ph: 'e.g. Express 9AM, Ground' }, { id: 'track', label: 'Tracking number', value: pk.track || '' }, { id: 'date', label: 'Ship date', type: 'date', value: pk.date || today() }]],
      html: `<h3 style="margin:14px 0 6px">Boxes</h3><div id="pk-boxes"></div>
        <div id="pk-dep" class="card" style="margin-top:10px;display:none"><label class="ck" style="margin:0"><input type="checkbox" id="f-chargeDep" ${paid || i.status === 'void' ? 'disabled' : 'checked'}> Charge deposits for reusable boxes on this invoice</label><p class="note" style="margin:4px 0 0">${paid ? 'This invoice already has payments: record the deposit on a new invoice instead.' : `Adds a deposit line posted to 2400 Customer deposits (not sales, no tax). When a box comes back, mark it returned under ${document.getElementById('v-ship') ? 'Shipping → Packages & boxes' : 'Receivables → Shipping & boxes'} to refund the deposit with a credit note.`}</p></div>
        ${pk.depAdded ? `<p class="note">Deposits were added to this invoice on ${E(fmtDate(pk.depAdded))}.</p>` : ''}<label for="f-pnotes">Notes</label><textarea id="f-pnotes" rows="2">${E(pk.notes || '')}</textarea>`,
      buttons: [{ act: 'lbl', label: 'Print box labels' }, ...(trackUrl(pk.carrier, pk.track) ? [{ act: 'trk', label: 'Track' }] : [])],
      after: () => { draw(); const host = $('pk-boxes');
        host.addEventListener('change', e => { const n = e.target.dataset.bx, f = e.target.dataset.f; if (n == null) return; const b = boxes[+n];
          if (f === 't') { const t = T(e.target.value); Object.assign(b, { t: t.k, name: t.name, kind: t.kind, l: t.l, w: t.w, h: t.h, kg: t.kg, reuse: !!t.reuse, dep: num(t.dep) }); draw(); }
          else { b[f] = f === 'logger' ? e.target.value : ['l', 'w', 'h'].includes(f) ? fromD(e.target.value) : fromW(e.target.value); draw(); } });
        host.addEventListener('click', e => { const rm = e.target.closest('[data-rm]'); if (rm) { boxes.splice(+rm.dataset.rm, 1); draw(); }
          if (e.target.closest('[data-add]')) { const t = types()[1] || types()[0]; boxes.push({ t: t.k, name: t.name, kind: t.kind, l: t.l, w: t.w, h: t.h, kg: t.kg, reuse: !!t.reuse, dep: num(t.dep) }); draw(); }
          if (e.target.closest('[data-dup]') && boxes.length) { const { ret, logger, ...b } = boxes[boxes.length - 1]; boxes.push({ ...b }); draw(); } }); },
      onAct: (a, v) => { if (a === 'trk') window.open(trackUrl(v.carrier, v.track), '_blank', 'noopener'); if (a === 'lbl' && window.LLBL) { saveIt(v); ACT.invlabels && ACT.invlabels(i.id); } },
      onSave: v => { if (!boxes.length) return toast('Add at least one box'), false; saveIt(v); toast('Packages saved'); } });
    function saveIt(v) {
      const cur0 = S.invoices[i.id]; const P = { ...pk, date: v.date, carrier: v.carrier, service: v.service, track: v.track, notes: v.pnotes, boxes, by: userName(), t: Date.now() };
      let inv = { ...cur0, pkg: P };
      const X = totals(boxes.filter(b => !b.ret));
      if (v.chargeDep && X.dep && !pk.depAdded && !paid && cur0.status !== 'void') { ensureDepAcct(); const by = {};
        for (const b of boxes) if (b.reuse && num(b.dep)) { const k = b.t + '|' + b.dep; (by[k] = by[k] || { name: b.name, dep: num(b.dep), n: 0 }).n++; }
        const lines = Object.values(by).map(g => ({ desc: `Deposit: ${g.name} (refunded when returned)`, qty: g.n, price: g.dep, tax: 0, acct: DEP, dep: true }));
        inv = { ...inv, lines: [...(inv.lines || []), ...lines], pkg: { ...P, depAdded: today() } }; }
      const o = save('invoices', inv); if (typeof postInvoice === 'function') postInvoice(o); Object.assign(pk, o.pkg);
      audit('Packages recorded', `${o.no}: ${boxes.length} box(es), ${P.carrier} ${P.track || ''}`);
    }
  };

  /* ---------- box returns ---------- */
  ACT.boxret = key => { const [id, n] = key.split('|'); const i = S.invoices[id]; if (!i) return; const b = i.pkg.boxes[+n]; const c = CUS(i.customerId) || {};
    const charged = !!i.pkg.depAdded && b.reuse && num(b.dep) > 0;
    formDlg({ title: `Box back from ${c.name || ''}`, noWhy: true, top: `<p class="note" style="margin-top:0">${E(b.name)} · shipped on ${E(i.no)} ${E(fmtDate(i.pkg.date))}${b.logger ? ' · ' + E(b.logger) : ''}</p>`,
      rows: [[{ id: 'date', label: 'Date returned', type: 'date', value: today() }, { id: 'cond', label: 'Condition', type: 'select', options: [['good', 'Good: back into box stock'], ['clean', 'Needs cleaning or new gel packs'], ['damaged', 'Damaged: keep deposit'], ['lost', 'Not coming back (lost): keep deposit']], value: 'good' }],
        ...(charged ? [{ id: 'refund', label: `Refund the ${cur(b.dep)} deposit with a credit note`, type: 'check', value: true }] : [])],
      onSave: v => { const boxes = i.pkg.boxes.map((x, k) => k === +n ? { ...x, ret: { date: v.date, cond: v.cond, by: userName() } } : x); save('invoices', { ...S.invoices[id], pkg: { ...i.pkg, boxes } });
        if (charged && v.refund && !['damaged', 'lost'].includes(v.cond)) { ensureDepAcct(); const cn = save('invoices', { id: uid(), no: nextNo('invoices', 'CN'), kind: 'credit', customerId: i.customerId, date: v.date, due: v.date, refInv: i.id, lines: [{ desc: `Deposit refund: ${b.name} returned (invoice ${i.no})`, qty: 1, price: num(b.dep), tax: 0, acct: DEP, dep: true }], status: 'open' }); postInvoice(cn); toast(`Box returned · credit note ${cn.no} for ${cur(b.dep)} (apply it to an invoice or refund it)`); }
        else toast(v.cond === 'lost' ? 'Marked lost' : 'Box returned to stock');
        audit('Reusable box returned', `${i.no} ${b.name} · ${v.cond}`); } }); };

  ACT.boxtype = k => { const t = k ? { ...T(k) } : { k: 'b' + uid().slice(-5), kind: 'regular' };
    formDlg({ title: k ? t.name : 'New box type', noWhy: true,
      rows: [[{ id: 'name', label: 'Name', value: t.name, req: true }, { id: 'kind', label: 'Kind', type: 'select', options: Object.entries(BOXK), value: t.kind }],
        [{ id: 'l', label: `Length (${dimU()})`, type: 'number', value: toD(t.l) }, { id: 'w', label: `Width (${dimU()})`, type: 'number', value: toD(t.w) }, { id: 'h', label: `Height (${dimU()})`, type: 'number', value: toD(t.h) }, { id: 'kg', label: `Empty weight (${wU()})`, type: 'number', value: toW(t.kg) }],
        [{ id: 'reuse', label: 'Reusable (we want it back)', type: 'check', value: !!t.reuse }, { id: 'dep', label: 'Deposit charged per box', type: 'number', value: t.dep }, { id: 'own', label: 'How many we own', type: 'number', value: t.own }]],
      del: k ? () => saveCfg({ boxTypes: types().filter(x => x.k !== k) }) : null,
      onSave: v => { if (!v.name) return toast('Enter a name'), false; const o = { k: t.k, name: v.name, kind: v.kind, l: fromD(v.l), w: fromD(v.w), h: fromD(v.h), kg: fromW(v.kg), reuse: !!v.reuse, dep: num(v.dep), own: num(v.own) };
        const all = types().some(x => x.k === t.k) ? types().map(x => x.k === t.k ? o : x) : [...types(), o]; saveCfg({ boxTypes: all }); audit('Box type saved', v.name); } }); };
  ACT.shipunits = () => { saveCfg({ shipUnits: imp() ? 'cm' : 'in' }); soon(); };

  /* ---------- Packages & boxes page ---------- */
  function page(el) {
    const O = out(), held = O.filter(x => x.i.pkg.depAdded).reduce((s, x) => s + num(x.b.dep), 0), late = O.filter(x => x.i.pkg.date < addDays(today(), -30));
    const recent = allPk().sort((a, b) => String(b.pkg.date).localeCompare(a.pkg.date)).slice(0, 40);
    const todo = list('invoices').filter(i => i.kind !== 'credit' && !i.pkg && !['void', 'draft'].includes(i.status) && i.date >= addDays(today(), -30)).sort((a, b) => String(b.date).localeCompare(a.date)).slice(0, 15);
    const st = (v, l, cls) => `<div class="stat"><b class="${cls || ''}">${v}</b><span>${l}</span></div>`;
    el.innerHTML = `<div class="stats">${st(O.length, 'Reusable boxes out with customers')}${st(cur(held), 'Deposits held')}${st(late.length, 'Out more than 30 days', late.length ? 'neg' : '')}${st(recent.length, 'Recent packages')}</div>
      <div class="row" style="margin:12px 0;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Box types</h3><span class="sp"></span><button class="btn sm" data-a="shipunits">Show in ${imp() ? 'cm and kg' : 'inches and pounds'}</button><button class="btn sm p" data-a="boxtype">+ Box type</button></div>
      <div class="scroll"><table class="lt-tb"><thead><tr><th>Box</th><th>Kind</th><th>Size (${dimU()})</th><th class="num">Empty (${wU()})</th><th class="num">Deposit</th><th class="num">Own</th><th class="num">Out</th><th class="num">Lost</th><th class="num">On the shelf</th><th></th></tr></thead><tbody>
      ${types().map(t => { const p = pool(t.k); return `<tr><td><b>${E(t.name)}</b></td><td>${E(BOXK[t.kind] || t.kind)}</td><td>${[t.l, t.w, t.h].map(toD).join(' × ')}</td><td class="num">${toW(t.kg)}</td><td class="num">${t.reuse ? cur(t.dep) : '—'}</td><td class="num">${t.reuse ? p.own : '—'}</td><td class="num">${t.reuse ? p.out : '—'}</td><td class="num">${t.reuse && p.lost ? p.lost : ''}</td><td class="num ${t.reuse && p.avail < 3 ? 'neg' : ''}">${t.reuse ? `<b>${p.avail}</b>` : '—'}</td><td><button class="btn sm" data-a="boxtype" data-id="${t.k}">Edit</button></td></tr>`; }).join('')}</tbody></table></div>
      <h3>Reusable boxes out with customers</h3>${O.length ? `<div class="scroll"><table class="lt-tb"><thead><tr><th>Customer</th><th>Invoice</th><th>Box</th><th>Shipped</th><th class="num">Days out</th><th class="num">Deposit</th><th></th></tr></thead><tbody>${O.sort((a, b) => String(a.i.pkg.date).localeCompare(b.i.pkg.date)).map(x => { const d = Math.round((Date.parse(today()) - Date.parse(x.i.pkg.date)) / 864e5); return `<tr><td>${E((CUS(x.i.customerId) || {}).name || '')}</td><td><a href="#" data-a="invship" data-id="${x.i.id}">${E(x.i.no)}</a></td><td>${E(x.b.name)}${x.b.logger ? `<div class="note">${E(x.b.logger)}</div>` : ''}</td><td>${E(fmtDate(x.i.pkg.date))}</td><td class="num ${d > 30 ? 'neg' : ''}">${d}</td><td class="num">${x.i.pkg.depAdded ? cur(x.b.dep) : '<span class="note">not charged</span>'}</td><td><button class="btn sm p" data-a="boxret" data-id="${x.i.id}|${x.n}">Returned</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="note">None out right now.</p>'}
      <h3>Recent packages</h3>${recent.length ? `<div class="scroll"><table class="lt-tb"><thead><tr><th>Invoice</th><th>Customer</th><th>Shipped</th><th>Carrier</th><th>Tracking</th><th class="num">Boxes</th><th class="num">Billable (${wU()})</th><th></th></tr></thead><tbody>${recent.map(i => { const X = totals(i.pkg.boxes || []), u = trackUrl(i.pkg.carrier, i.pkg.track); return `<tr><td>${E(i.no)}</td><td>${E((CUS(i.customerId) || {}).name || '')}</td><td>${E(fmtDate(i.pkg.date))}</td><td>${E(i.pkg.carrier || '')}${i.pkg.service ? `<div class="note">${E(i.pkg.service)}</div>` : ''}</td><td>${u ? `<a href="${E(u)}" target="_blank" rel="noopener">${E(i.pkg.track)}</a>` : E(i.pkg.track || '')}${i.pkg.status ? `<div class="note">${E(String(i.pkg.status).replace(/_/g, ' '))}${i.pkg.eta && i.pkg.status !== 'delivered' ? ' · ETA ' + E(fmtDate(String(i.pkg.eta).slice(0, 10))) : ''}</div>` : ''}</td><td class="num">${X.n}${cold(i.pkg.boxes || []) ? ' <span class="tag w">cold</span>' : ''}</td><td class="num">${toW(X.bill)}</td><td><button class="btn sm" data-a="invship" data-id="${i.id}">Open</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="note">No packages recorded yet.</p>'}
      ${todo.length ? `<h3>Invoices from the last 30 days without packages</h3><div class="scroll"><table class="lt-tb"><tbody>${todo.map(i => `<tr><td>${E(i.no)}</td><td>${E((CUS(i.customerId) || {}).name || '')}</td><td>${E(fmtDate(i.date))}</td><td><button class="btn sm" data-a="invship" data-id="${i.id}">Add packages</button></td></tr>`).join('')}</tbody></table></div>` : ''}`;
  }
  window.LSHIP = { page, types, totals, trackUrl, BOXK };
  if (typeof xtab === 'function') { if (document.getElementById('v-ship')) xtab('ship', 'pack', 'Packages & boxes', page); else xtab('ar', 'pack', 'Shipping & boxes', page); }
})();

/* ---------- Carriers: buy labels, track, void (Lynk Cloud + EasyPost), or a batch-upload file and the carrier's own site ----------
   Live rates and labels need Lynk Cloud with EasyPost connected and your own carrier accounts added in EasyPost.
   Without that (demo, desktop) you get a CSV for the carrier's batch import (UPS WorldShip, FedEx Ship Manager, Purolator E-Ship, Canada Post EST)
   and a link to the carrier's shipping site; tracking numbers you type in still link to the carrier's tracking page. */
(function () {
  const EP = () => !!(window.LYNK_INT && LYNK_INT.on && LYNK_INT.on.has('easypost'));
  const SHIPSITE = { 'UPS': 'https://www.ups.com/ship/guided/origin', 'FedEx': 'https://www.fedex.com/shipping/shipEntryAction.do', 'Purolator': 'https://eshiponline.purolator.com/', 'Canada Post': 'https://www.canadapost-postescanada.ca/information/app/shp/', 'DHL Express': 'https://mydhl.express.dhl/', 'USPS': 'https://cns.usps.com/', 'Canpar': 'https://www.canpar.com/en/ship/ship.htm', 'Loomis Express': 'https://www.loomisexpress.com/' };
  const E = s => esc(s);
  const PROV = 'AB BC MB NB NL NS NT NU ON PE QC SK YT AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
  /* split a one-line address into parts (best effort; the person checks it) */
  function parse(raw, c) { const t = String(raw || '').replace(/\n/g, ', '); const p = t.split(',').map(x => x.trim()).filter(Boolean);
    const pc = (t.match(/[A-Z]\d[A-Z] ?\d[A-Z]\d/i) || t.match(/\b\d{5}(-\d{4})?\b/) || t.match(/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/i) || [''])[0];
    let street = p[0] || '', city = '', st = c.prov || '', country = c.country || (S.cfg.country) || 'CA';
    const rest = p.slice(1).join(' ').replace(pc, '').trim(); const m = rest.match(/^(.*?)\s+([A-Z]{2})\b/);
    if (m && PROV.includes(m[2].toUpperCase())) { city = m[1].trim(); st = m[2].toUpperCase(); } else city = rest.replace(/\b(Canada|USA|United States)\b/i, '').trim();
    if (/^[A-Z]\d[A-Z]/i.test(pc)) country = 'CA'; else if (/^\d{5}/.test(pc) && country === 'CA' && !PROV.slice(0, 13).includes(st)) country = 'US';
    return { street, city, st, zip: pc.toUpperCase(), country: String(country).slice(0, 2).toUpperCase() }; }
  function customsItems(i) { return (i.lines || []).filter(l => !l.dep && num(l.qty) > 0).map(l => { const it = (typeof IT === 'function' && IT(l.itemId)) || {}; const n = typeof iname === 'function' && it.name ? iname(it) : (l.desc || it.name || 'Goods');
    return { desc: String(n).slice(0, 100), qty: num(l.qty), value: r2(num(l.qty) * num(l.price)), kg: num(it.kg || it.weight) * num(l.qty) || 0.1, hs: it.hs || '', origin: it.origin || 'CA', sku: it.sku || '' }; }); }

  ACT.invbuy = id => { const i = S.invoices[id]; if (!i || !i.pkg) return toast('Save the boxes first'); const c = CUS(i.customerId) || {}; const a = parse(c.addr || c.address || '', c);
    const boxes = (i.pkg.boxes || []).filter(b => !b.ret); let rates = null, order = null;
    const intl = () => { const v = fv(); return v.country && v.country !== ((S.cfg.country || 'CA').slice(0, 2).toUpperCase()); };
    const showRates = () => { const el = $('cb-rates'); if (!el) return; el.innerHTML = !rates ? '' : rates.rates.length ? `<div class="scroll"><table class="lt-tb"><thead><tr><th></th><th>Carrier</th><th>Service</th><th class="num">Days</th><th class="num">Price</th></tr></thead><tbody>${rates.rates.map((r, k) => `<tr><td><input type="radio" name="cb-r" value="${k}" ${k === 0 ? 'checked' : ''} aria-label="${E(r.carrier + ' ' + r.service)}"></td><td>${E(r.carrier)}</td><td>${E(r.service)}</td><td class="num">${r.days || ''}</td><td class="num"><b>${E(r.rate)} ${E(r.currency)}</b></td></tr>`).join('')}</tbody></table></div>` : `<p class="neg">No rates came back.</p>${(rates.messages || []).map(m => `<p class="note">${E(m)}</p>`).join('')}`; };
    formDlg({ title: `Buy labels · ${i.no} · ${boxes.length} box${boxes.length === 1 ? '' : 'es'}`, wide: true, noWhy: true, saveLabel: 'Buy labels',
      top: `<p class="note" style="margin-top:0">Rates come from the carrier accounts you connected in EasyPost (your own UPS, FedEx, Purolator, Canada Post… accounts and prices). Check the address: it was split from one line automatically.</p>`,
      rows: [[{ id: 'name', label: 'Ship to', value: c.name || '' }, { id: 'phone', label: 'Phone', value: c.phone || '' }, { id: 'email', label: 'Email', value: c.email || '' }],
        [{ id: 'street', label: 'Street', value: a.street }, { id: 'city', label: 'City', value: a.city }, { id: 'st', label: 'Province / state', value: a.st }, { id: 'zip', label: 'Postal / ZIP', value: a.zip }],
        [{ id: 'country', label: 'Country (2 letters)', value: a.country }, { id: 'format', label: 'Label file', type: 'select', options: [['PDF', 'PDF (office printer or 4×6)'], ['ZPL', 'ZPL (Zebra thermal printer)'], ['PNG', 'PNG image']], value: S.cfg.labelFmt || 'PDF' }, { id: 'eel', label: 'Export filing (EEL/PFC or CERS no.)', value: i.pkg.eel || '', ph: 'e.g. NOEEI 30.37(a) or CERS proof no.' }]],
      html: `<p class="note" id="cb-intl"></p><div id="cb-rates"></div>`,
      buttons: [{ act: 'rates', label: 'Get rates', cls: 'p' }],
      after: () => { const upd = () => { $('cb-intl').textContent = intl() ? `International: customs data is sent from the invoice lines (description, quantity, value, HS code, origin). ${customsItems(i).filter(x => !x.hs).length ? customsItems(i).filter(x => !x.hs).length + ' line(s) have no HS code: add it to the item first.' : 'All lines have HS codes.'}` : ''; }; upd(); $('f-country').addEventListener('input', upd); },
      onAct: async (act, v, btn) => { if (act !== 'rates') return; btn.disabled = true; btn.textContent = 'Getting rates…';
        try { rates = await LYNK_INT.run('easypost', 'orates', { to: [v.street, v.city, v.st, v.zip, v.country].join(', '), name: v.name, phone: v.phone, email: v.email, ref: i.no, format: v.format,
            boxes: boxes.map(b => ({ kg: b.kg, l: b.l, w: b.w, h: b.h, dry: b.kind === 'frozen' ? (b.dry || 2.5) : 0 })),
            customs: intl() ? { type: 'merchandise', signer: userName(), eel: v.eel, items: customsItems(i) } : null }); order = rates.order; showRates(); }
        catch (e) { $('cb-rates').innerHTML = `<p class="neg">${E(e.message)}</p>`; } finally { btn.disabled = false; btn.textContent = 'Get rates'; } },
      onSave: v => { if (!rates || !rates.rates.length) return toast('Get rates first'), false; const k = +((document.querySelector('[name="cb-r"]:checked') || {}).value || 0), r = rates.rates[k];
        (async () => { try { toast('Buying labels…'); const o = await LYNK_INT.run('easypost', 'obuy', { order, carrier: r.carrier, service: r.service });
          const cur0 = S.invoices[i.id]; let n = 0; const bx = cur0.pkg.boxes.map(b => b.ret ? b : { ...b, track: (o.boxes[n] || {}).tracking, label: (o.boxes[n] || {}).label, epShip: (o.boxes[n++] || {}).shipment });
          save('invoices', { ...cur0, pkg: { ...cur0.pkg, carrier: o.carrier, service: o.service, track: (o.boxes[0] || {}).tracking || '', boxes: bx, labels: o.boxes.map(x => x.label).filter(Boolean), forms: o.forms, postage: o.cost, eel: v.eel, bought: Date.now(), status: 'pre_transit' } });
          saveCfg({ labelFmt: v.format }); audit('Shipping labels bought', `${i.no}: ${o.carrier} ${o.service}, ${o.boxes.length} label(s), ${o.cost}`);
          toast(`Labels bought: ${o.carrier} ${o.service} · ${o.cost}`); if (o.boxes[0] && o.boxes[0].label) window.open(o.boxes[0].label, '_blank', 'noopener'); soon(); ACT.invship(i.id); }
          catch (e) { toast(e.message); } })(); } }); };

  ACT.invtrack = async id => { const i = S.invoices[id]; if (!i || !i.pkg || !i.pkg.track) return toast('No tracking number');
    if (!EP()) { const u = trackUrl(i.pkg.carrier, i.pkg.track); return u ? window.open(u, '_blank', 'noopener') : toast('No tracking page for this carrier'); }
    try { const t = await LYNK_INT.run('easypost', 'track', { tracking: i.pkg.track, carrier: i.pkg.carrier }); const cur0 = S.invoices[id];
      save('invoices', { ...cur0, pkg: { ...cur0.pkg, status: t.status, eta: t.eta, events: t.events, signed: t.signed, checked: Date.now() } });
      if (t.status === 'delivered' && cur0.shipId && S.ships && S.ships[cur0.shipId] && !S.ships[cur0.shipId].delivered) save('ships', { ...S.ships[cur0.shipId], delivered: (t.events[0] || {}).at ? t.events[0].at.slice(0, 10) : today() });
      toast(`${i.no}: ${String(t.status || 'unknown').replace(/_/g, ' ')}${t.eta ? ' · expected ' + fmtDate(String(t.eta).slice(0, 10)) : ''}`); soon(); } catch (e) { toast(e.message); } };

  ACT.invvoid = async id => { const i = S.invoices[id]; if (!i || !i.pkg) return; if (!await ask('Void these labels?', 'The carrier refunds unused labels; it can take a few days. Labels already scanned by the carrier cannot be voided.', { yes: 'Void labels' })) return;
    let ok = 0; for (const b of i.pkg.boxes || []) if (b.epShip) { try { await LYNK_INT.run('easypost', 'void', { shipment: b.epShip }); ok++; } catch (e) { toast(e.message); } }
    const cur0 = S.invoices[id]; save('invoices', { ...cur0, pkg: { ...cur0.pkg, track: '', labels: [], status: 'voided', boxes: cur0.pkg.boxes.map(b => ({ ...b, track: '', label: '', epShip: '' })) } }); audit('Shipping labels voided', `${i.no}: ${ok}`); toast(`${ok} label(s) sent for refund`); soon(); };

  /* batch file for the carrier's own software or website (one row per box) */
  ACT.carriercsv = ids => { const inv = (ids ? String(ids).split(',') : list('invoices').filter(i => i.pkg && !i.pkg.track && i.kind !== 'credit' && i.status !== 'void').map(i => i.id)).map(x => S.invoices[x]).filter(i => i && i.pkg);
    if (!inv.length) return toast('No packages waiting for a label'); const H = ['Reference', 'Invoice', 'Company', 'Contact', 'Street', 'City', 'Province/State', 'Postal/ZIP', 'Country', 'Phone', 'Email', 'Carrier', 'Service', 'Package', 'Packages', 'Weight kg', 'Length cm', 'Width cm', 'Height cm', 'Weight lb', 'Length in', 'Width in', 'Height in', 'Declared value', 'Currency', 'Contents', 'Cold chain', 'Dry ice kg'];
    const rows = [H]; for (const i of inv) { const c = CUS(i.customerId) || {}, a = parse(c.addr || c.address || '', c), bx = i.pkg.boxes.filter(b => !b.ret), val = r2(customsItems(i).reduce((s, x) => s + x.value, 0));
      bx.forEach((b, k) => rows.push([i.cpo || i.no, i.no, c.name || '', c.contact || '', a.street, a.city, a.st, a.zip, a.country, c.phone || '', c.email || '', i.pkg.carrier || '', i.pkg.service || '', k + 1, bx.length, r2(b.kg), b.l, b.w, b.h, r2(num(b.kg) * 2.20462), r2(num(b.l) / 2.54), r2(num(b.w) / 2.54), r2(num(b.h) / 2.54), k ? '' : val, S.cfg.cur || 'CAD', customsItems(i).map(x => x.desc).join('; ').slice(0, 100), ['cold', 'frozen'].includes(b.kind) ? 'Yes' : '', b.kind === 'frozen' ? (b.dry || 2.5) : ''])); }
    const csv = rows.map(r => r.map(x => { const s = String(x ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
    saveFile(`carrier-batch-${today()}.csv`, new Blob(['\ufeff' + csv], { type: 'text/csv' }), 'Carrier batch file saved'); audit('Carrier batch file exported', `${inv.length} invoice(s)`);
    toast(`${rows.length - 1} package rows. In the carrier's batch import, map the columns once and save the mapping.`); };

  /* buttons in the Packages dialog */
  const orig = ACT.invship; ACT.invship = id => { orig(id); const i = S.invoices[id]; if (!i) return; const f = $('f-f'); if (!f) return; const pk = i.pkg || {};
    const add = (act, label, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + (cls || ''); b.textContent = label; b.onclick = e => { e.preventDefault(); e.stopPropagation(); fn[act](); }; f.insertBefore(b, f.querySelector('[type=submit]')); };
    const keep = () => { $('f-form').requestSubmit(); };
    const fn = { buy: () => { keep(); setTimeout(() => ACT.invbuy(id), 50); }, csv: () => { keep(); setTimeout(() => ACT.carriercsv(id), 50); }, site: () => window.open(SHIPSITE[fv().carrier] || SHIPSITE.UPS, '_blank', 'noopener'), trk: () => ACT.invtrack(id), void: () => { $('dlg-f').close(); ACT.invvoid(id); } };
    if (EP() && !(pk.labels || []).length) add('buy', 'Get rates & buy labels', 'p');
    if (EP() && pk.track) add('trk', 'Update tracking');
    if (EP() && (pk.labels || []).length && pk.status !== 'delivered') add('void', 'Void labels');
    if (!EP()) { add('csv', 'Carrier batch file'); add('site', "Carrier's website"); }
    const b = $('f-b'); if (b && (pk.labels || []).length) b.insertAdjacentHTML('afterbegin', `<div class="card" style="margin-bottom:10px"><b>Labels bought</b> · ${E(pk.carrier)} ${E(pk.service || '')}${pk.postage ? ' · postage ' + E(cur(pk.postage)) : ''}${pk.status ? ` · <span class="tag">${E(String(pk.status).replace(/_/g, ' '))}</span>` : ''}${pk.eta ? ' · expected ' + E(fmtDate(String(pk.eta).slice(0, 10))) : ''}<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${pk.labels.map((u, k) => `<a class="btn sm" href="${E(u)}" target="_blank" rel="noopener">Label ${k + 1}</a>`).join('')}${(pk.forms || []).map(x => `<a class="btn sm" href="${E(x.url)}" target="_blank" rel="noopener">${E(String(x.type).replace(/_/g, ' '))}</a>`).join('')}</div>${(pk.events || []).length ? `<details style="margin-top:6px"><summary>Tracking history</summary>${pk.events.map(e => `<div class="note">${E(fmtDate(String(e.at).slice(0, 10)))} · ${E(e.msg)}${e.where ? ' · ' + E(e.where) : ''}</div>`).join('')}</details>` : ''}</div>`);
    else if (b && !EP()) b.insertAdjacentHTML('beforeend', `<p class="note">Live rates and label buying need Lynk Cloud with EasyPost connected to your own carrier accounts (Settings → Integrations). Until then, use <b>Carrier batch file</b> to upload these boxes to UPS WorldShip, FedEx Ship Manager, Purolator E-Ship or Canada Post, then type the tracking number here.</p>`); };

  /* bulk export button and tracking column on the packages page */
  const page0 = LSHIP.page; LSHIP.page = el => { page0(el); el.insertAdjacentHTML('afterbegin', `<div class="row" style="gap:8px;margin-bottom:10px;flex-wrap:wrap"><span class="note">${EP() ? 'EasyPost is connected: buy labels from each invoice\'s Packages.' : 'Carriers: not connected (labels are bought on the carrier\'s site or software).'}</span><span class="sp"></span><button class="btn sm" data-a="carriercsv">Carrier batch file (all waiting)</button>${EP() ? '<button class="btn sm" data-a="trackall">Update all tracking</button>' : ''}</div>`); };
  ACT.trackall = async () => { const L = list('invoices').filter(i => i.pkg && i.pkg.track && !['delivered', 'voided'].includes(i.pkg.status)).slice(0, 25); for (const i of L) await ACT.invtrack(i.id); toast(`${L.length} checked`); };
  if (typeof XTABS !== 'undefined') for (const v of ['ship', 'ar']) (XTABS[v] || []).forEach(x => { if (x.k === 'pack') x.fn = el => LSHIP.page(el); });
})();
