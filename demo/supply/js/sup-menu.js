/* Supply menu: Vendor credits (Buy), Forecasting (Reports), Credits (Sell) each get their own menu entry.
   Landed costs is removed from Purchase orders. */
(function () {
  if (!document.getElementById('v-forecast')) return;
  if (XTABS.buy) XTABS.buy = XTABS.buy.filter(x => !['vc', 'landed', 'fc'].includes(x.k));
  for (const k of ['vcred', 'forecast']) if (!SUPV.includes(k)) SUPV.push(k);

  /* ---------- Vendor credits ---------- */
  VIEWS.vcred = () => { const b = $('vcred-body'); typeof renderVC === 'function' ? renderVC(b) : b.innerHTML = '<p class="empty">Vendor credits are part of Lynk Books.</p>'; };

  /* ---------- Forecasting ---------- */
  const PER = [['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['quarter', 'Quarterly'], ['year', 'Yearly'], ['custom', 'Custom dates']];
  const F = { per: lsGet('sup.fc-per') || 'month', from: '', to: '', q: '', cus: '', rep: '', by: lsGet('sup.fc-by') || 'qty', item: '' };
  const iso = d => d.toISOString().slice(0, 10);
  const startOf = (d, per) => { d = new Date(d + 'T00:00:00'); if (per === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); if (per === 'month') d.setDate(1); if (per === 'quarter') { d.setDate(1); d.setMonth(Math.floor(d.getMonth() / 3) * 3); } if (per === 'year') { d.setMonth(0, 1); } return iso(d); };
  const step = (k, per) => { const d = new Date(k + 'T00:00:00'); if (per === 'day') d.setDate(d.getDate() + 1); else if (per === 'week') d.setDate(d.getDate() + 7); else if (per === 'month') d.setMonth(d.getMonth() + 1); else if (per === 'quarter') d.setMonth(d.getMonth() + 3); else d.setFullYear(d.getFullYear() + 1); return iso(d); };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const lab = (k, per) => { const d = new Date(k + 'T00:00:00'); return per === 'day' ? `${MON[d.getMonth()]} ${d.getDate()}` : per === 'week' ? `Wk of ${MON[d.getMonth()]} ${d.getDate()}` : per === 'month' ? `${MON[d.getMonth()]} ${d.getFullYear()}` : per === 'quarter' ? `Q${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}` : String(d.getFullYear()); };
  const SPAN = { day: 14, week: 12, month: 12, quarter: 8, year: 5 };
  function range() { if (F.per === 'custom') { const to = F.to || today(), from = F.from || addDays(to, -89); const days = (new Date(to) - new Date(from)) / 864e5; const g = days <= 31 ? 'day' : days <= 120 ? 'week' : days <= 730 ? 'month' : 'quarter'; return { from, to, g }; }
    const g = F.per, to = today(); let k = startOf(to, g); for (let i = 1; i < SPAN[g]; i++) { const d = new Date(k + 'T00:00:00'); if (g === 'day') d.setDate(d.getDate() - 1); else if (g === 'week') d.setDate(d.getDate() - 7); else if (g === 'month') d.setMonth(d.getMonth() - 1); else if (g === 'quarter') d.setMonth(d.getMonth() - 3); else d.setFullYear(d.getFullYear() - 1); k = iso(d); } return { from: k, to, g }; }
  /* every sold line in the range: invoices count, credit notes subtract, void is left out */
  function sold(from, to) { const out = []; for (const i of list('invoices')) { if (i.status === 'void' || !i.date || i.date < from || i.date > to) continue; if (F.cus && i.customerId !== F.cus) continue; if (F.rep && (i.rep || (CUS(i.customerId) || {}).rep || '') !== F.rep) continue; const sg = i.kind === 'credit' ? -1 : 1;
      for (const l of i.lines || []) if (l.itemId) out.push({ inv: i, itemId: l.itemId, qty: sg * Math.abs(num(l.qty)), amt: sg * Math.abs(num(l.qty) * num(l.price) * (1 - num(l.disc) / 100)) }); } return out; }
  function renderForecastView() {
    $('forecast-seg').innerHTML = segHTML('forecast', [['sales', 'Sales by item'], ['sugg', 'What to reorder'], ['fc', 'Demand forecast']]);
    const b = $('forecast-body'), tab = SEG.forecast;
    if (tab === 'sugg') { $('forecast-sub').textContent = 'Items running low, based on stock, open orders and how fast they sell.'; return renderSugg(b); }
    if (tab === 'fc') { $('forecast-sub').textContent = 'Expected demand per item for the coming months, from past invoices.'; return renderForecast(b); }
    $('forecast-sub').textContent = 'Units and sales for every item, taken from your invoices. Credit notes are subtracted.';
    const { from, to, g } = range(), keys = []; for (let k = startOf(from, g); k <= to; k = step(k, g)) keys.push(k); const lines = sold(from, to);
    const by = new Map(), tot = keys.map(() => ({ qty: 0, amt: 0 })), idx = new Map(keys.map((k, i) => [k, i]));
    for (const l of lines) { const it = IT(l.itemId); if (F.q && !matchQ(F.q, it && it.name, it && it.sku, it && it.mfr)) continue; const ki = idx.get(startOf(l.inv.date, g)); if (ki == null) continue;
      let r = by.get(l.itemId); if (!r) by.set(l.itemId, r = { id: l.itemId, c: keys.map(() => ({ qty: 0, amt: 0 })), qty: 0, amt: 0, invs: new Set(), cus: new Set() });
      r.c[ki].qty += l.qty; r.c[ki].amt += l.amt; r.qty += l.qty; r.amt += l.amt; r.invs.add(l.inv.id); r.cus.add(l.inv.customerId); tot[ki].qty += l.qty; tot[ki].amt += l.amt; }
    const rows = [...by.values()].sort((a, c) => F.by === 'qty' ? c.qty - a.qty : c.amt - a.amt), m = F.by === 'qty' ? 'qty' : 'amt', fmt = v => m === 'qty' ? qty(r2(v)) : cur(v);
    const T = { qty: rows.reduce((s, r) => s + r.qty, 0), amt: rows.reduce((s, r) => s + r.amt, 0) }, days = Math.max(1, Math.round((new Date(to) - new Date(from)) / 864e5) + 1), max = Math.max(1, ...tot.map(x => Math.abs(x[m])));
    const half = Math.floor(keys.length / 2), trend = r => { const a = r.c.slice(0, half).reduce((s, x) => s + x[m], 0), z = r.c.slice(half).reduce((s, x) => s + x[m], 0); if (!a && !z) return ''; if (!a) return '<span class="tag o">New</span>'; const p = Math.round((z - a) / Math.abs(a) * 100); return `<span class="${p < 0 ? 'neg' : ''}">${p > 0 ? '▲' : p < 0 ? '▼' : '•'} ${Math.abs(p)}%</span>`; };
    const cs = list('customers').sort((a, c) => a.name.localeCompare(c.name)), reps = [...new Set([...list('customers').map(c => c.rep), ...list('invoices').map(i => i.rep)].filter(Boolean))].sort();
    b.innerHTML = `<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <div class="seg" role="tablist" aria-label="Period" style="margin:0">${PER.map(([k, l]) => `<button type="button" data-fper="${k}" aria-selected="${F.per === k}">${l}</button>`).join('')}</div>
      ${F.per === 'custom' ? `<label class="row" style="gap:6px">From <input type="date" id="fc-from" value="${esc(from)}" style="width:auto"></label><label class="row" style="gap:6px">To <input type="date" id="fc-to" value="${esc(to)}" style="width:auto"></label>` : ''}</div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px"><input type="search" id="fc-q2" placeholder="Search items" value="${esc(F.q)}" style="flex:1 1 200px" aria-label="Search items">
      <select id="fc-cus" style="width:auto" aria-label="Customer">${opts([['', 'All customers'], ...cs.map(c => [c.id, c.name])], F.cus)}</select>
      ${reps.length ? `<select id="fc-rep" style="width:auto" aria-label="Sales rep">${opts([['', 'All sales reps'], ...reps.map(r => [r, r])], F.rep)}</select>` : ''}
      <select id="fc-by" style="width:auto" aria-label="Show">${opts([['qty', 'Show units sold'], ['amt', 'Show sales ($)']], F.by)}</select></div>
      <div class="grid g4" style="margin-bottom:12px">${stat(qty(r2(T.qty)), 'Units sold')}${stat(cur(T.amt), 'Sales (before tax)')}${stat(qty(r2(T.qty / days * (g === 'day' ? 1 : 7))), g === 'day' ? 'Units per day' : 'Units per week')}${stat(rows.length, 'Items sold')}</div>
      <div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">${m === 'qty' ? 'Units sold' : 'Sales'} by ${g === 'day' ? 'day' : g}${F.per === 'custom' ? ` · ${esc(fmtDate(from))} to ${esc(fmtDate(to))}` : ''}</h3>
        <div class="fc-bars" role="img" aria-label="${esc((m === 'qty' ? 'Units sold' : 'Sales') + ' per period: ' + keys.map((k, i) => lab(k, g) + ' ' + fmt(tot[i][m])).join(', '))}">${keys.map((k, i) => `<div class="fc-b" title="${esc(lab(k, g))}: ${esc(fmt(tot[i][m]))}"><span class="fc-v">${tot[i][m] ? esc(fmt(tot[i][m])) : ''}</span><i style="height:${Math.max(tot[i][m] ? 2 : 0, Math.abs(tot[i][m]) / max * 100)}%"></i><span class="fc-l">${esc(lab(k, g))}</span></div>`).join('')}</div></div>
      ${rows.length ? `<div class="tw scroll"><table id="fc-t"><thead><tr><th>Item</th>${keys.map(k => `<th class="r">${esc(lab(k, g))}</th>`).join('')}<th class="r">Total units</th><th class="r">Sales</th><th class="r">Avg price</th><th class="r">Invoices</th><th class="r">Customers</th><th class="r">Trend</th><th class="r">In stock</th></tr></thead><tbody>
        ${rows.map(r => { const it = IT(r.id); return `<tr><td><a href="#" data-a="fcitem" data-id="${r.id}"><b>${esc(iname(it))}</b></a>${it && it.sku ? `<div class="mute">${esc(it.sku)}</div>` : ''}</td>${r.c.map(x => `<td class="r">${x[m] ? fmt(x[m]) : '<span class="mute">·</span>'}</td>`).join('')}<td class="r"><b>${qty(r2(r.qty))}</b></td><td class="r">${cur(r.amt)}</td><td class="r">${r.qty ? cur(r.amt / r.qty) : '—'}</td><td class="r">${r.invs.size}</td><td class="r">${r.cus.size}</td><td class="r">${trend(r)}</td><td class="r">${typeof itemStock === 'function' ? qty(itemStock(r.id).onhand || 0) : ''}</td></tr>`; }).join('')}</tbody>
        <tfoot><tr><th>Total</th>${tot.map(x => `<th class="r">${fmt(x[m])}</th>`).join('')}<th class="r">${qty(r2(T.qty))}</th><th class="r">${cur(T.amt)}</th><th colspan="5"></th></tr></tfoot></table></div>` : `<p class="empty">No invoiced items in this period${F.q || F.cus || F.rep ? ' with these filters' : ''}.</p>`}
      <p class="note">From invoices dated in the period, before tax and after line discounts. Void invoices are left out; credit notes are subtracted. Choose an item to see each invoice it was sold on.</p>`;
    b.querySelectorAll('[data-fper]').forEach(x => x.onclick = () => { F.per = x.dataset.fper; lsSet('sup.fc-per', F.per); renderForecastView(); });
    for (const [id, k] of [['fc-from', 'from'], ['fc-to', 'to'], ['fc-cus', 'cus'], ['fc-rep', 'rep'], ['fc-by', 'by']]) { const e = $(id); if (e) e.onchange = () => { F[k] = e.value; if (k === 'by') lsSet('sup.fc-by', F.by); renderForecastView(); }; }
    let tm; const qi = $('fc-q2'); qi.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { F.q = qi.value; const p = qi.selectionStart; renderForecastView(); const n = $('fc-q2'); n.focus(); n.setSelectionRange(p, p); }, 250); };
  }
  ACT.fcitem = id => { const { from, to } = range(), ls = sold(from, to).filter(l => l.itemId === id).sort((a, c) => String(c.inv.date).localeCompare(a.inv.date));
    formDlg({ title: iname(IT(id)) + ': sales', wide: true, top: `<p class="note" style="margin-top:0">${esc(fmtDate(from))} to ${esc(fmtDate(to))} · ${qty(r2(ls.reduce((s, l) => s + l.qty, 0)))} units · ${cur(ls.reduce((s, l) => s + l.amt, 0))}</p>`,
      html: tbl(['Date', 'Invoice', 'Customer', 'Units', 'Amount'], ls.map(l => `<tr><td>${esc(fmtDate(l.inv.date))}</td><td><a href="#" data-a="invopen" data-id="${l.inv.id}">${esc(l.inv.no || '')}</a>${l.inv.kind === 'credit' ? ' <span class="tag">Credit note</span>' : ''}</td><td>${esc((CUS(l.inv.customerId) || {}).name || '')}</td><td>${qty(l.qty)}</td><td>${cur(l.amt)}</td></tr>`)), buttons: [] }); };
  VIEWS.forecast = renderForecastView;
  const st = document.createElement('style'); st.textContent = `.fc-bars{display:flex;align-items:flex-end;gap:4px;height:190px;padding-top:18px;overflow-x:auto}.fc-b{flex:1 1 0;min-width:34px;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;position:relative}.fc-b i{display:block;width:70%;max-width:42px;background:var(--brand,#0f766e);border-radius:4px 4px 0 0}.fc-b:hover i{filter:brightness(1.15)}.fc-v{font-size:11px;color:var(--mute,#667);white-space:nowrap;margin-bottom:2px}.fc-l{font-size:11px;color:var(--mute,#667);white-space:nowrap;margin-top:4px;height:16px}@media (max-width:560px){#v-forecast .stat b,#v-supprices .stat b,#v-vcred .stat b{font-size:clamp(17px,5.6vw,26px);overflow-wrap:anywhere}}#fc-t td.r,#fc-t th.r{text-align:right;white-space:nowrap}`; document.head.appendChild(st);
})();
