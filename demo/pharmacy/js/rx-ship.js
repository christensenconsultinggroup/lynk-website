/* Delivery details for Lynk Pharmacy: how each delivery goes out (own driver or a courier, with tracking),
   whether fridge items travel in a cooler, which reusable cooler or tote went out, and when it came back.
   Coolers are counted in Settings-like stock (S.cfg.coolers); a cooler not back after 14 days is flagged. */
(function () {
  const METHODS = ['Own driver', 'Canada Post', 'Purolator', 'UPS', 'FedEx', 'DHL Express', 'USPS', 'Local courier', 'Other'];
  const TRACK = { 'UPS': 'https://www.ups.com/track?tracknum=', 'FedEx': 'https://www.fedex.com/fedextrack/?trknbr=', 'Purolator': 'https://www.purolator.com/en/shipping/tracker?pin=', 'Canada Post': 'https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=', 'DHL Express': 'https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id=', 'USPS': 'https://tools.usps.com/go/TrackConfirmAction?tLabels=' };
  const PACK = [['bag', 'Sealed pharmacy bag'], ['cooler', 'Cooler with ice packs (2–8 °C)'], ['tote', 'Reusable tote'], ['box', 'Courier box']];
  const FRIDGE = /insulin|vaccin|adalimumab|etanercept|semaglutide|liraglutide|dulaglutide|tirzepatide|filgrastim|epoetin|darbepoetin|teriparatide|denosumab|latanoprost|enoxaparin|dalteparin|ustekinumab|secukinumab|dupilumab|omalizumab|interferon|glucagon|carboprost|oxytocin|lorazepam inj/i;
  const E = s => esc(s); const url = (m, n) => n && TRACK[m] ? TRACK[m] + encodeURIComponent(n) : '';
  const fridge = r => { const d = D(r.drugId) || {}; const f = d.fridge === true ? 'yes' : d.fridge === false ? 'no' : d.fridge; return f === 'yes' || (f !== 'no' && FRIDGE.test(dname(d) || d.name || '')); };
  const coolers = () => num(S.cfg.coolers != null ? S.cfg.coolers : 10);
  const out = () => { const seen = new Set(), o = []; for (const r of list('rxs')) { const d = r.delivery; if (!d || !d.reuse || d.back) continue; const k = (d.reuse + '|' + (d.outAt || 0)); if (seen.has(k)) continue; seen.add(k); o.push(r); } return o; };

  /* the patient's other ready deliveries go out together */
  const sameTrip = r => list('rxs').filter(x => x.patientId === r.patientId && x.status === 'ready' && x.delivery && x.delivery.status !== 'out' && x.delivery.status !== 'delivered' && rxStore(x) === rxStore(r));

  ACT.outdeliv = id => { const r = S.rxs[id]; if (!r) return; const grp = sameTrip(r); if (!grp.some(x => x.id === id)) grp.unshift(r); const cold = grp.some(fridge); const last = lsGet('rx.method') || 'Own driver';
    formDlg({ title: `Out for delivery · ${pname(P(r.patientId))}`, noWhy: true, saveLabel: 'Send out',
      top: `<p class="note" style="margin-top:0">${grp.length} prescription${grp.length === 1 ? '' : 's'} in this delivery: ${grp.map(x => E(rxNo(x) + ' ' + dname(D(x.drugId)))).join(', ')}${cold ? '<br><span class="tag w">Fridge item</span> Pack in a cooler with ice packs and deliver the same day.' : ''}</p>`,
      rows: [[{ id: 'method', label: 'How it goes', type: 'select', options: METHODS.map(x => [x, x]), value: last }, { id: 'driver', label: 'Driver or courier name', value: lsGet('rx.driver') || '' }, { id: 'track', label: 'Tracking number (courier)', value: '' }],
        [{ id: 'pack', label: 'Packed in', type: 'select', options: PACK, value: cold ? 'cooler' : 'bag' }, { id: 'reuse', label: 'Cooler or tote ID (if it must come back)', value: '', ph: 'e.g. C-07' }, { id: 'packs', label: 'Ice packs', type: 'number', value: cold ? 2 : '' }],
        { id: 'sig', label: 'Signature required at the door', type: 'check', value: grp.some(x => !!(D(x.drugId) || {}).ctrl) }],
      html: (window.LYNK_INT && LYNK_INT.on && LYNK_INT.on.has('easypost')) ? `<div class="card" style="margin-top:10px"><div class="row" style="gap:8px"><b>Courier label</b><span class="note">Rates from your own carrier accounts connected in EasyPost.</span><span class="sp"></span><button type="button" class="btn sm" data-fa="eprates">Get rates</button></div><div id="rx-ep"></div></div>` : '',
      onAct: async (a, v, btn) => { const P0 = P(r.patientId) || {}, st = store(rxStore(r)) || {};
        if (a === 'eprates') { const sa = String(st.addr || '').split(',').map(x => x.trim()); const cityProv = (sa[1] || '').match(/^(.*?)\s+([A-Z]{2})$/) || [0, sa[1] || '', ''];
          $('rx-ep').innerHTML = `<div class="grid g4" style="margin-top:8px"><div><label for="ep-st">Street</label><input id="ep-st" value="${E(P0.address || '')}"></div><div><label for="ep-city">City</label><input id="ep-city" value="${E(cityProv[1])}"></div><div><label for="ep-pr">Province / state</label><input id="ep-pr" value="${E(cityProv[2] || S.cfg.prov || '')}"></div><div><label for="ep-pc">Postal code</label><input id="ep-pc" value="${E(P0.postal || '')}"></div></div><div class="row" style="gap:8px;margin-top:8px"><button type="button" class="btn sm p" data-fa="epquote">Get rates for this address</button></div><div id="ep-list"></div>`; return; }
        if (a === 'epquote') { const to = ['ep-st', 'ep-city', 'ep-pr', 'ep-pc'].map(k => $(k).value.trim()); if (to.some(x => !x)) return toast('Fill in the full address');
          const box = v.pack === 'cooler' ? { kg: 2.5, l: 30, w: 25, h: 25 } : v.pack === 'box' ? { kg: 1, l: 30, w: 20, h: 15 } : { kg: 0.5, l: 25, w: 20, h: 8 };
          btn.disabled = true; try { const q = await LYNK_INT.run('easypost', 'orates', { to: [...to, 'CA'].join(', '), name: pname(P0), phone: P0.phone, ref: 'Rx ' + rxNo(r), boxes: [box] }); r.__ep = q;
            $('ep-list').innerHTML = q.rates.length ? `<table class="stack" style="margin-top:8px"><tbody>${q.rates.slice(0, 8).map((x, k) => `<tr><td><label class="ck" style="margin:0"><input type="radio" name="ep-r" value="${k}" ${k ? '' : 'checked'}> ${E(x.carrier)} ${E(x.service)}${x.days ? ' · ' + x.days + ' day(s)' : ''}</label></td><td class="num"><b>${E(x.rate)} ${E(x.currency)}</b></td></tr>`).join('')}</tbody></table><button type="button" class="btn sm p" data-fa="epbuy" style="margin-top:6px">Buy this label</button>` : '<p class="neg">No rates for that address.</p>'; }
          catch (e) { $('ep-list').innerHTML = `<p class="neg">${E(e.message)}</p>`; } finally { btn.disabled = false; } return; }
        if (a === 'epbuy') { const q = r.__ep, x = q && q.rates[+((document.querySelector('[name="ep-r"]:checked') || {}).value || 0)]; if (!x) return;
          btn.disabled = true; try { const o = await LYNK_INT.run('easypost', 'obuy', { order: q.order, carrier: x.carrier, service: x.service }); const bx = o.boxes[0] || {};
            const m = METHODS.find(k => k.toLowerCase() === String(x.carrier).toLowerCase()) || 'Other'; $('f-method').value = m; $('f-track').value = bx.tracking || ''; $('f-driver').value = x.carrier + ' ' + x.service;
            r.__label = bx.label; $('ep-list').innerHTML = `<p><span class="tag">Label bought</span> ${E(x.carrier)} ${E(bx.tracking || '')} · ${E(o.cost)} ${bx.label ? `· <a href="${E(bx.label)}" target="_blank" rel="noopener">Open label</a>` : ''}</p><p class="note">Now press Send out.</p>`;
            if (typeof audit === 'function') audit('Courier label bought', `Rx ${rxNo(r)}: ${x.carrier} ${bx.tracking || ''}`); if (bx.label) window.open(bx.label, '_blank', 'noopener'); }
          catch (e) { toast(e.message); } finally { btn.disabled = false; } } },
      onSave: v => { if (v.pack === 'cooler' && !v.reuse && !confirm('No cooler ID entered: send anyway? (It will not be tracked for return.)')) return false;
        lsSet('rx.driver', v.driver); lsSet('rx.method', v.method); const at = Date.now();
        for (const x of grp) save('rxs', stamp({ ...S.rxs[x.id], delivery: { ...S.rxs[x.id].delivery, status: 'out', driver: v.driver, method: v.method, track: v.track, pack: v.pack, reuse: v.reuse, packs: num(v.packs), sig: !!v.sig, cold: grp.some(fridge), label: r.__label || '', outAt: at } }, `Out for delivery: ${v.method}${v.driver ? ' · ' + v.driver : ''}${v.track ? ' · ' + v.track : ''}${v.reuse ? ' · cooler ' + v.reuse : ''}`));
        if (typeof audit === 'function') audit('Delivery sent', `${pname(P(r.patientId))}: ${grp.length} Rx, ${v.method}`); toast('Out for delivery'); } }); };

  const oldDelivered = ACT.delivered; ACT.delivered = id => { const r = S.rxs[id]; if (!r) return; oldDelivered(id); const d = r.delivery || {};
    const b = $('f-b'); if (!b) return; const grid = b.querySelector('.grid') || b;
    if (d.cold) grid.insertAdjacentHTML('afterend', `<label class="ck"><input type="checkbox" id="f-coldok"> Fridge items handed over cold (cooler still cold, ice packs not melted)</label>`);
    if (d.reuse) grid.insertAdjacentHTML('afterend', `<label class="ck"><input type="checkbox" id="f-backnow"> Cooler / tote ${E(d.reuse)} came back with the driver</label>`);
    const fd = FD, save0 = fd.onSave; fd.onSave = v => { const res = save0(v); if (res === false) return false; const x = S.rxs[id]; const d2 = { ...x.delivery, coldOk: d.cold ? !!v.coldok : undefined, back: v.backnow ? Date.now() : x.delivery.back };
      for (const y of list('rxs')) if (y.delivery && y.delivery.outAt === d.outAt && y.patientId === r.patientId) save('rxs', { ...y, delivery: { ...y.delivery, ...(y.id === id ? d2 : { coldOk: d2.coldOk, back: d2.back }) } });
      if (d.cold && !v.coldok) toast('Fridge item not confirmed cold: check with the pharmacist before use'); return res; }; };

  ACT.coolerback = id => { const r = S.rxs[id]; if (!r) return; const d = r.delivery; for (const y of list('rxs')) if (y.delivery && y.delivery.outAt === d.outAt && y.delivery.reuse === d.reuse) save('rxs', { ...y, delivery: { ...y.delivery, back: Date.now() } });
    if (typeof audit === 'function') audit('Cooler returned', `${d.reuse} from ${pname(P(r.patientId))}`); toast(`Cooler ${d.reuse} back in stock`); soon(); };
  ACT.coolerset = () => formDlg({ title: 'Coolers and totes', noWhy: true, rows: [{ id: 'n', label: 'How many reusable coolers and totes the pharmacy owns', type: 'number', value: coolers() }], onSave: v => { saveCfg({ coolers: num(v.n) }); soon(); } });
  ACT.drugfridge = id => { const d = D(id); if (!d) return; save('drugs', { ...d, fridge: fridge({ drugId: id }) ? 'no' : 'yes' }); toast(fridge({ drugId: id }) ? 'Marked as a fridge item' : 'Marked as room temperature'); soon(); };

  /* deliveries tab: method, tracking link and a cooler section */
  const base = VIEWS.counter; VIEWS.counter = function () { base.apply(this, arguments); if ((SEG.ct || '') !== 'delivery') return; const host = document.querySelector('#v-counter .tw') || null; if (!host) return;
    for (const tr of host.querySelectorAll('tbody tr')) { const btn = tr.querySelector('[data-id]'); const rx = btn && S.rxs[btn.dataset.id]; if (!rx || !rx.delivery) continue; const d = rx.delivery, c = tr.children[4]; if (!c) continue;
      const u = url(d.method, d.track); c.insertAdjacentHTML('beforeend', `${d.method && d.status === 'out' ? `<br><small class="mute">${E(d.method)}${d.track ? ' · ' + (u ? `<a href="${E(u)}" target="_blank" rel="noopener">${E(d.track)}</a>` : E(d.track)) : ''}</small>` : ''}${fridge(rx) ? ' <span class="tag w">Fridge</span>' : ''}${d.reuse && !d.back ? ` <span class="tag">Cooler ${E(d.reuse)}</span>` : ''}`); }
    const O = out(), late = O.filter(r => Date.now() - (r.delivery.outAt || 0) > 14 * 864e5);
    host.insertAdjacentHTML('afterend', `<div class="card" style="margin-top:14px"><div class="row" style="gap:8px;flex-wrap:wrap"><b>Coolers and totes</b><span class="note">${coolers() - O.length} on the shelf · ${O.length} out${late.length ? ` · <span class="neg">${late.length} out more than 14 days</span>` : ''}</span><span class="sp"></span><button class="btn sm" data-a="coolerset">Set how many we own</button></div>
      ${O.length ? `<div class="tw scroll" style="margin-top:8px"><table class="stack"><thead><tr><th>Cooler</th><th>Patient</th><th>Sent</th><th></th></tr></thead><tbody>${O.map(r => `<tr><td><b>${E(r.delivery.reuse)}</b></td><td>${E(pname(P(r.patientId)))}<br><small class="mute">${E((P(r.patientId) || {}).phone || '')}</small></td><td>${E(new Date(r.delivery.outAt).toLocaleDateString())}</td><td><button class="btn sm p" data-a="coolerback" data-id="${E(r.id)}">Came back</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="note" style="margin:6px 0 0">All coolers are in.</p>'}</div>`); };
  window.RXSHIP = { fridge, out, TRACK };
})();
