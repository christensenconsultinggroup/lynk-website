/* Connected apps (Lynk Cloud only): use the platforms your organization connected under Account → Integrations.
   - Shopify, Clover, Square: bring in orders and sales, and products by SKU; send stock levels to Shopify.
   - Stripe: a "Pay now" link on each invoice email, and payments received are matched to invoices by number.
   - EasyPost: compare carrier rates and buy a shipping label from the Ship dialog.
   - Webhooks: activity in the app is sent to Zapier, Make, n8n or your own system.
   Same file in every Lynk app. Without Lynk Cloud (demo or desktop) it does nothing. */
(function () {
  'use strict';
  const APP = (window.LYNK_CLOUD && window.LYNK_CLOUD.app) || '';
  const say = t => typeof toast === 'function' ? toast(t) : alert(t);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const has = (c) => typeof window[c] === 'function' || (typeof list === 'function' && (() => { try { return Array.isArray(list(c)); } catch { return false; } })());
  const L = c => { try { return typeof list === 'function' ? list(c) : Object.values((S || {})[c] || {}); } catch { return []; } };
  const api = async (path, body) => { const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', credentials: 'include', headers: { 'X-Lynk': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Could not reach Lynk Cloud'); return j; };
  const I = window.LYNK_INT = { on: new Set(), ready: false, run: (p, op, body) => api(`integrations/${p}/${op}`, body || {}).then(j => j.data), emit: (event, data) => I.on.has('webhooks') ? api('integrations/emit', { event, app: APP, data }).catch(() => {}) : Promise.resolve() };
  const today = () => new Date().toISOString().slice(0, 10);
  const norm = s => String(s || '').trim().toLowerCase();

  /* ---------- match outside records to Lynk items and customers ---------- */
  const findItem = l => { const its = L('items'); const sku = norm(l.sku), g = norm(l.gtin); return its.find(i => sku && [i.sku, i.code, i.din, i.ndc, i.gtin, i.upc].some(x => norm(x) === sku)) || its.find(i => g && [i.gtin, i.upc, i.din].some(x => norm(x) === g)) || its.find(i => norm(i.name) === norm(l.name)); };
  function findCustomer(c) { const cs = L('customers'); let x = cs.find(k => c.email && norm(k.email) === norm(c.email)) || cs.find(k => norm(k.name) === norm(c.name)); if (!x && typeof save === 'function') x = save('customers', { id: uid(), name: c.name || 'Online customer', email: c.email || '', addr: c.addr || '', type: 'other', terms: 0, src: 'Imported' }); return x; }
  const seen = ext => L('sos').some(s => s.ext === ext) || L('invoices').some(i => i.ext === ext);

  /* Supply: online orders become sales orders */
  function ordersToSOs(orders) { let made = 0, skipped = 0, miss = new Set();
    for (const o of orders) { if (seen(o.ext)) { skipped++; continue; }
      const lines = o.lines.map(l => { const it = findItem(l); if (!it) miss.add(l.sku || l.name); return it ? { itemId: it.id, qty: l.qty, price: l.price, alloc: [] } : null; }).filter(Boolean);
      if (!lines.length) continue; const c = findCustomer(o.customer);
      save('invoices', { id: uid(), no: nextNo('invoices', 'INV'), kind: 'invoice', ext: o.ext, customerId: c && c.id, cpo: o.no, date: o.date, due: o.date, status: 'draft', src: o.ext.split(':')[0][0].toUpperCase() + o.ext.split(':')[0].slice(1), lines: lines.map(l => ({ itemId: l.itemId, qty: l.qty, price: l.price })), memo: o.shipping ? 'Shipping charged online: ' + o.shipping : '' }); made++; }
    return `${made} order${made === 1 ? '' : 's'} added as draft invoices (Sell → Invoices)${skipped ? `, ${skipped} already here` : ''}${miss.size ? `. No matching item for: ${[...miss].slice(0, 8).join(', ')} (add the SKU to the item)` : ''}`; }
  /* Books (and Supply's books): sales become paid invoices, one per order */
  function salesToInvoices(orders, src) { if (!has('invoices') || typeof save !== 'function') return 'This app has no invoices to add sales to'; let made = 0, skipped = 0;
    for (const o of orders) { if (seen(o.ext)) { skipped++; continue; } const c = findCustomer(o.customer || { name: src + ' sales' });
      const lines = o.lines.length ? o.lines.map(l => { const it = findItem(l); return { itemId: it ? it.id : '', desc: l.name, qty: l.qty, price: l.price, taxCode: '' }; }) : [{ desc: `${src} sale ${o.no}`, qty: 1, price: o.total }];
      const inv = save('invoices', { id: uid(), no: nextNo('invoices', 'INV'), ext: o.ext, customerId: c && c.id, date: o.date, due: o.date, status: 'sent', kind: 'invoice', src, ref: o.no, lines });
      if (o.paid) save('pays', { id: uid(), no: nextNo('pays', 'RC'), kind: 'in', partyId: c && c.id, date: o.date, amount: o.total, method: src, ref: o.no, bank: (L('pays').find(p => p.bank) || {}).bank || '', alloc: [{ docId: inv.id, amount: o.total }] }); made++; }
    return `${made} sale${made === 1 ? '' : 's'} added as invoices${skipped ? `, ${skipped} already here` : ''}`; }
  function productsToItems(ps) { if (!has('items')) return 'This app keeps its own drug list; products were not imported'; let made = 0, upd = 0;
    for (const p of ps) { const it = findItem(p); if (it) { if (p.price && !it.price) { save('items', { ...it, price: p.price }); upd++; } continue; } save('items', { id: uid(), name: p.name, sku: p.sku, gtin: p.gtin, price: p.price, cost: 0, cat: Object.keys(window.CATS || { otc: 1 })[0], src: 'Imported' }); made++; }
    return `${made} new item${made === 1 ? '' : 's'}, ${upd} updated`; }
  function stripePayments(ps) { if (!has('invoices')) return 'No invoices here'; let n = 0, none = 0;
    for (const p of ps) { if (L('pays').some(x => x.ext === p.ext)) continue; const inv = L('invoices').find(i => i.no === p.ref || i.stripeLink === p.link); if (!inv) { none++; continue; }
      save('pays', { id: uid(), no: nextNo('pays', 'RC'), ext: p.ext, kind: 'in', partyId: inv.customerId, date: p.date, amount: p.amount, method: 'Stripe', ref: p.ext.split(':')[1], bank: (L('pays').find(x => x.bank) || {}).bank || '', alloc: [{ docId: inv.id, amount: p.amount }] }); n++; }
    if (typeof audit === 'function' && n) audit('Stripe payments recorded', String(n)); return `${n} payment${n === 1 ? '' : 's'} recorded${none ? `, ${none} not matched to an invoice` : ''}`; }

  /* ---------- the Connected apps panel ---------- */
  function actions() { const a = [], on = p => I.on.has(p);
    for (const p of ['shopify', 'clover', 'square']) { if (!on(p)) continue; const N = { shopify: 'Shopify', clover: 'Clover', square: 'Square' }[p];
      if (APP === 'supply' && p === 'shopify') a.push([`Bring in ${N} orders (last 30 days) as draft invoices`, async () => ordersToSOs(await I.run(p, 'orders', { days: 30 }))]);
      if (has('invoices') && (APP === 'books' || p !== 'shopify')) a.push([`Bring in ${N} sales (last 30 days) as paid invoices`, async () => salesToInvoices(await I.run(p, 'orders', { days: 30 }), N)]);
      if (has('items')) a.push([`Bring in ${N} products by SKU`, async () => productsToItems(await I.run(p, 'products', {}))]); }
    if (on('shopify') && APP === 'supply' && typeof itemStock === 'function') a.push(['Send stock levels to Shopify (by SKU)', async () => { const lv = L('items').filter(i => i.sku).map(i => ({ sku: i.sku, qty: itemStock(i.id).avail })); if (!lv.length) return 'Add SKUs to your items first'; const r = await I.run('shopify', 'stock', { levels: lv }); return `${r.updated} updated in Shopify${r.notFound.length ? `; not in Shopify: ${r.notFound.slice(0, 8).join(', ')}` : ''}`; }]);
    if (on('stripe') && has('invoices')) a.push(['Record payments received in Stripe (last 30 days)', async () => stripePayments(await I.run('stripe', 'payments', { days: 30 }))]);
    if (on('stripe')) a.push(['Make a one-off Stripe payment link', async () => { const amt = prompt('Amount to charge'); if (!amt) return ''; const ref = prompt('What it is for (invoice or reference)') || 'Payment'; const r = await I.run('stripe', 'paylink', { amount: Number(amt), ref, currency: (S.cfg && S.cfg.cur) || 'cad' }); try { await navigator.clipboard.writeText(r.url); } catch { } return 'Link copied: ' + r.url; }]);
    return a; }
  function panel() {
    const d = document.createElement('dialog'); d.className = 'li-dlg'; d.setAttribute('aria-labelledby', 'li-h'); const a = actions();
    d.innerHTML = `<form method="dialog"><h2 id="li-h">Connected apps</h2><p class="li-n">${I.on.size ? 'Connected: ' + [...I.on].map(p => ({ shopify: 'Shopify', stripe: 'Stripe', clover: 'Clover', square: 'Square', easypost: 'EasyPost', webhooks: 'Webhooks' }[p])).join(', ') + '.' : 'Nothing is connected yet.'} An owner or admin connects platforms under <a href="/account/#integrations">Account → Integrations</a>.</p>
      ${a.length ? `<div class="li-a">${a.map((x, i) => `<button type="button" data-i="${i}">${esc(x[0])}</button>`).join('')}</div>` : ''}${I.on.has('easypost') && APP === 'supply' ? '<p class="li-n">EasyPost: use <b>Get rates and buy a label</b> in the Ship dialog.</p>' : ''}${I.on.has('webhooks') ? '<p class="li-n">Webhooks: activity in this app is being sent to your connected addresses.</p>' : ''}
      <p class="li-n" id="li-s" role="status"></p><div class="li-r"><button value="x">Close</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener('close', () => { d.querySelectorAll('[popover]').forEach(x => document.body.append(x)); d.remove(); });
    d.querySelectorAll('[data-i]').forEach(b => b.onclick = async () => { const st = d.querySelector('#li-s'); b.disabled = true; st.textContent = 'Working…'; try { st.textContent = await a[+b.dataset.i][1]() || ''; } catch (e) { st.textContent = e.message; } finally { b.disabled = false; } });
  }

  /* ---------- EasyPost in the Ship dialog ---------- */
  function shipHook(root) { if (!I.on.has('easypost')) return; const tr = root.querySelector('#f-track'), ca = root.querySelector('#f-carrier'); if (!tr || !ca || root.querySelector('.li-ship')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm li-ship'; b.textContent = 'Get rates and buy a label'; tr.parentElement.append(b);
    b.onclick = async () => { const t = (root.querySelector('h2,h3') || {}).textContent || ''; const name = t.split(' to ').slice(1).join(' to ').trim(); const c = L('customers').find(x => x.name === name) || {};
      const to = prompt('Ship to (street, city, province or state, postal code, country)', c.addr ? c.addr + (/,\s*(CA|US)$/i.test(c.addr) ? '' : ', ' + (c.country || 'CA')) : ''); if (!to) return;
      const w = prompt('Package weight in kilograms', '1'); if (!w) return; b.disabled = true; b.textContent = 'Getting rates…';
      try { const r = await I.run('easypost', 'rates', { to, name, weightOz: Number(w) * 35.274 }); if (!r.rates.length) throw new Error('No rates for that address');
        const pick = prompt(r.rates.slice(0, 8).map((x, i) => `${i + 1}. ${x.carrier} ${x.service}: ${x.rate} ${x.currency}${x.days ? ' · ' + x.days + ' days' : ''}`).join('\n') + '\n\nType the number to buy that label', '1'); if (!pick) return;
        const rate = r.rates[Number(pick) - 1]; if (!rate) throw new Error('No such option'); const l = await I.run('easypost', 'buy', { shipment: r.shipment, rate: rate.id });
        tr.value = l.tracking; ca.value = l.carrier; tr.dispatchEvent(new Event('input', { bubbles: true })); if (l.label) window.open(l.label, '_blank', 'noopener'); say(`Label bought (${l.cost}). Tracking ${l.tracking}`);
        if (typeof audit === 'function') audit('Shipping label bought', `${l.carrier} ${l.tracking}`); } catch (e) { say(e.message); } finally { b.disabled = false; b.textContent = 'Get rates and buy a label'; } }; }

  /* ---------- Stripe link on invoice emails ---------- */
  function wrapMail() { if (typeof ACT === 'undefined' || !ACT.mail || ACT.mail.__li) return; const orig = ACT.mail;
    ACT.mail = async key => { const [kind, id] = String(key).split(':'); const inv = kind === 'inv' && S.invoices && S.invoices[id];
      if (inv && I.on.has('stripe') && inv.kind !== 'credit' && !inv.stripeLink && typeof invOpen === 'function' && invOpen(inv) >= 0.5) { try { const r = await I.run('stripe', 'paylink', { ref: inv.no, amount: invOpen(inv), currency: (S.cfg && S.cfg.cur) || 'cad', description: `Invoice ${inv.no} from ${(S.cfg && S.cfg.name) || ''}` }); save('invoices', { ...S.invoices[id], stripeLink: r.url }); } catch (e) { say('Stripe link not made: ' + e.message); } }
      return orig(key); }; ACT.mail.__li = true; }

  /* ---------- webhooks from the activity log ---------- */
  const EV = [[/shipped|shipment/i, 'order.shipped'], [/payment|receipt recorded|paid/i, 'payment.received'], [/invoice/i, 'invoice.saved'], [/order/i, 'order.saved'], [/envelope.*(complet|signed)|completed/i, 'envelope.completed'], [/signed|sign-off/i, 'document.signed'], [/prescription|rx/i, 'prescription.saved'], [/appointment|booked/i, 'appointment.saved'], [/customer|patient|client/i, 'contact.saved']];
  function wrapAudit() { if (typeof audit !== 'function' || audit.__li) return; const orig = audit;
    window.audit = function (action, detail, ...r) { const out = orig.apply(this, [action, detail, ...r]); try { if (I.on.has('webhooks')) { const ev = (EV.find(([re]) => re.test(String(action))) || [0, 'activity.logged'])[1]; I.emit(ev, { action: String(action), detail: typeof detail === 'string' ? detail : '', by: typeof userName === 'function' ? userName() : '' }); } } catch { } return out; }; window.audit.__li = true; }

  async function boot() {
    if (!window.LYNK_CLOUD) return;
    try { const j = await api('integrations'); for (const p of j.providers) if (p.connected) I.on.add(p.id); } catch { return; }
    I.ready = true; wrapMail(); wrapAudit();
    if (!I.on.size) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'li-pill'; b.textContent = 'Connected apps'; b.onclick = panel; document.body.append(b);
    new MutationObserver(() => { for (const d of document.querySelectorAll('dialog[open]')) shipHook(d); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  }
  const css = document.createElement('style');
  css.textContent = `.li-pill{position:fixed;right:12px;bottom:48px;z-index:9998;background:#0d7a73;color:#fff;border:0;padding:7px 12px;border-radius:999px;font:600 12.5px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.15);cursor:pointer}
.li-dlg{max-width:560px;width:calc(100vw - 32px);border:0;border-radius:16px;padding:22px;color:#14263a;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}.li-dlg::backdrop{background:rgba(9,40,46,.6)}.li-dlg h2{margin:0 0 6px}.li-n{color:#4b5866;font-size:14px}
.li-a{display:grid;gap:8px;margin:12px 0}.li-dlg button{font:inherit;font-weight:600;text-align:left;border:1px solid #0d7a73;border-radius:10px;padding:9px 14px;background:#fff;color:#0d7a73;cursor:pointer;min-height:42px}.li-r{display:flex;justify-content:flex-end}`;
  document.head.append(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 1500)); else setTimeout(boot, 1500);
})();
