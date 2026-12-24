/* Export paperwork from an invoice (Lynk Supply and Lynk Books, same file).
   One dialog collects what customs needs (destination, importer tax ID, Incoterm, reason, transport, filing numbers),
   checks the items (HS code, origin, weight) and produces:
     - Commercial invoice (PDF) and packing list (PDF): accepted by customs in most countries
     - Customs data sheet (CSV): every value a customs broker or customs portal asks for, one row per line
     - Canada exporters: CERS data sheet (CSV) in the order the CBSA CERS portal asks for it
     - US exporters: AES / EEI data sheet (CSV) for ACE AESDirect
     - USMCA / CUSMA certification of origin (PDF) for CA–US–MX shipments
     - CETA (Canada–EU) or CUKTCA (Canada–UK) origin statement printed on the commercial invoice
   Thresholds and rules shown here are general guidance, not legal advice: check every filing with your customs broker. */
(function () {
  const E = s => esc(s);
  const CO = { CA: 'Canada', US: 'United States', MX: 'Mexico', GB: 'United Kingdom', IE: 'Ireland', DE: 'Germany', FR: 'France', NL: 'Netherlands', BE: 'Belgium', IT: 'Italy', ES: 'Spain', PT: 'Portugal', AT: 'Austria', DK: 'Denmark', SE: 'Sweden', FI: 'Finland', PL: 'Poland', CZ: 'Czechia', GR: 'Greece', CH: 'Switzerland', NO: 'Norway', AU: 'Australia', NZ: 'New Zealand', JP: 'Japan', KR: 'South Korea', CN: 'China', HK: 'Hong Kong', SG: 'Singapore', IN: 'India', AE: 'United Arab Emirates', SA: 'Saudi Arabia', IL: 'Israel', BR: 'Brazil', CL: 'Chile', CO: 'Colombia', PE: 'Peru', ZA: 'South Africa', PH: 'Philippines', MY: 'Malaysia', TH: 'Thailand', VN: 'Vietnam' };
  const EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ');
  const INCO = ['EXW', 'FCA', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP', 'FAS', 'FOB', 'CFR', 'CIF'];
  const REASON = [['sale', 'Sale'], ['sample', 'Sample (no charge)'], ['return', 'Return or replacement'], ['repair', 'Repair'], ['gift', 'Gift'], ['temporary', 'Temporary export']];
  const MODE = [['courier', 'Courier'], ['air', 'Air'], ['road', 'Road (truck)'], ['ocean', 'Ocean'], ['rail', 'Rail'], ['mail', 'Postal']];
  const iso = x => { x = String(x || '').trim().toUpperCase(); return x === 'UK' ? 'GB' : x === 'USA' ? 'US' : x.slice(0, 2); };
  const home = () => iso(S.cfg.country || (S.cfg.region === 'US' ? 'US' : 'CA'));
  const NA = ['CA', 'US', 'MX'];
  const hsOk = h => /^\d{6,10}$/.test(String(h || '').replace(/\D/g, '')) && String(h).replace(/\D/g, '').length >= 6;
  const hsFmt = h => { const d = String(h || '').replace(/\D/g, ''); return d.length > 6 ? d.slice(0, 4) + '.' + d.slice(4, 6) + '.' + d.slice(6) : d.length === 6 ? d.slice(0, 4) + '.' + d.slice(4) : d; };

  function lines(i) { const pk = i.pkg || {}, boxes = (pk.boxes || []).filter(b => !b.ret); const gross = boxes.reduce((s, b) => s + num(b.kg), 0);
    const L = (i.lines || []).filter(l => !l.dep && num(l.qty) > 0).map(l => { const it = (l.itemId && IT(l.itemId)) || {}; const name = it.name ? (typeof iname === 'function' ? iname(it) : it.name) : (l.desc || 'Goods');
      return { it, name, sku: it.sku || '', hs: it.hs || '', hsDest: it.hsDest || '', origin: iso(it.origin || ''), crit: it.criterion || '', eccn: it.eccn || '', mfr: it.mfr || '', din: it.din || '', ndc: it.ndc || '', qty: num(l.qty), uom: it.uom || 'each', price: num(l.price), value: r2(num(l.qty) * num(l.price)), kg: num(it.kg) ? r2(num(it.kg) * num(l.qty)) : 0, lot: l.lot || ((l.lotId && typeof LOT === 'function' && LOT(l.lotId)) || {}).no || '', ctl: !!it.sched, cold: ['cold', 'frz'].includes(it.storage) }; });
    const tot = L.reduce((s, x) => s + x.value, 0) || 1, known = L.reduce((s, x) => s + x.kg, 0), boxTare = boxes.reduce((s, b) => s + num((LSHIP.types().find(t => t.k === b.t) || {}).kg), 0);
    const net = Math.max(0, gross - boxTare), left = Math.max(0, net - known), unk = L.filter(x => !x.kg), uv = unk.reduce((s, x) => s + x.value, 0) || 1; for (const x of unk) x.kg = r2(left * x.value / uv); for (const x of L) x.kgEst = unk.includes(x);
    return { L, boxes, gross: r2(gross), net: r2(L.reduce((s, x) => s + x.kg, 0)), value: r2(L.reduce((s, x) => s + x.value, 0)) }; }

  /* what this lane usually needs (guidance only) */
  function guide(from, to, value, X) { const g = [], cur0 = (S.cfg.cur || S.cfg.currency || (from === 'US' ? 'USD' : 'CAD')).toUpperCase();
    if (from === 'CA') { if (to === 'US') g.push('Canada → US: an export declaration (CERS) is generally not needed for goods for use in the US, unless the goods are controlled, need a permit, or are prohibited. Check your goods.');
      else g.push(`Canada → ${CO[to] || to}: report the export in CERS (or through your broker) when the shipment is worth CAD 2,000 or more, or whenever a permit or licence is needed. Put the proof-of-report number on the carrier's paperwork.`); }
    if (from === 'US') { if (to === 'CA') g.push('US → Canada: Electronic Export Information (EEI) is generally not needed unless a licence is required or the goods are controlled.');
      else g.push(`US → ${CO[to] || to}: file EEI in ACE AESDirect when any Schedule B line is worth more than USD 2,500, or whenever a licence is needed; quote the ITN (or exemption, e.g. NOEEI 30.37(a)) on the airway bill.`); }
    if (NA.includes(from) && NA.includes(to) && from !== to) g.push('USMCA / CUSMA: duty-free treatment needs a certification of origin with the nine data elements; it can be on the commercial invoice. Items need an origin criterion (A–D).');
    if (from === 'CA' && EU.includes(to)) g.push('CETA (Canada–EU): for preferential duty, print the origin statement on the invoice with your business number (over EUR 6,000 the exporter must be identified by BN).');
    if (from === 'CA' && to === 'GB') g.push('Canada–UK (CUKTCA): the CETA-style origin statement applies; the UK importer needs a GB EORI number.');
    if (EU.includes(to) || to === 'GB') g.push('The importer needs an EORI number, and customs uses the 10-digit commodity code. Import VAT is charged at the border unless the importer accounts for it.');
    if (to === 'AU') g.push('Australia: a full import declaration (through a broker) is needed when the goods are worth more than AUD 1,000.');
    if (X.L.some(x => x.ctl)) g.push('Controlled substances: you need an export permit from your regulator (Health Canada Office of Controlled Substances, DEA in the US) and the importer needs an import permit before shipping.');
    if (X.L.length && X.L.every(x => x.din || x.ndc || x.it.cat === 'rx')) g.push('Medicines: many countries need an import licence or registration for the importer. Ask the consignee for it before shipping.');
    if (X.boxes.some(b => b.kind === 'frozen')) g.push('Dry ice is a dangerous good (UN1845): mark each box with the net weight of dry ice and declare it to the carrier.');
    return g; }

  function issues(X, from, to, ex) { const p = [];
    const noHs = X.L.filter(x => !hsOk(x.hs)), noO = X.L.filter(x => !x.origin), noKg = X.L.filter(x => !x.kg);
    if (noHs.length) p.push(`${noHs.length} item(s) need a 6–10 digit HS code: ${noHs.slice(0, 4).map(x => x.name).join(', ')}${noHs.length > 4 ? '…' : ''}`);
    if (noO.length) p.push(`${noO.length} item(s) need a country of origin`);
    if (noKg.length && !X.gross) p.push('Add box weights under Packages, or unit weights on the items');
    if ((EU.includes(to) || to === 'GB') && !ex.taxId) p.push("Enter the importer's EORI number");
    if (NA.includes(from) && NA.includes(to) && ex.usmca && X.L.some(x => !x.crit)) p.push('USMCA: some items have no origin criterion (A–D)');
    if (from === 'US' && to !== 'CA' && X.L.some(x => !x.eccn)) p.push('Add an export control class (ECCN or EAR99) to each item for EEI');
    return p; }

  ACT.invexport = id => { const i = S.invoices[id]; if (!i) return; const c = CUS(i.customerId) || {}; const ex = i.exp || {}; const from = home();
    const to0 = iso(ex.to || c.country || ''); const X = lines(i);
    const draw = () => { const v = fv(), to = iso(v.to), x = { ...ex, ...v }; const g = guide(from, to, X.value, X), p = issues(X, from, to, x);
      $('ex-chk').innerHTML = `${p.length ? `<div class="card" style="border-color:#e6b800"><b>To fix before you print</b>${p.map(t => `<div class="note">• ${E(t)}</div>`).join('')}</div>` : '<p class="note"><span class="tag">Ready</span> Every item has an HS code, origin and weight.</p>'}
        <div class="card" style="margin-top:8px"><b>${E(CO[from] || from)} → ${E(CO[to] || to || '?')}</b> · ${X.L.length} line(s) · value ${cur(X.value)} · gross ${X.gross} kg · net ${X.net} kg${g.map(t => `<div class="note" style="margin-top:4px">• ${E(t)}</div>`).join('')}<div class="note" style="margin-top:6px"><i>General guidance, not legal advice. Check classifications, values and filings with a licensed customs broker.</i></div></div>`;
      $('ex-usm').style.display = NA.includes(from) && NA.includes(to) && from !== to ? '' : 'none'; $('ex-ceta').style.display = from === 'CA' && (EU.includes(to) || to === 'GB') ? '' : 'none'; };
    const keep = v => { const o = { to: iso(v.to), taxId: v.taxId, inco: v.inco, place: v.place, cur: v.cur, reason: v.reason, mode: v.mode, port: v.port, filing: v.filing, permit: v.permit, usmca: !!v.usmca, ceta: !!v.ceta, blanket: v.blanket, notes: v.xnotes };
      save('invoices', { ...S.invoices[id], exp: o }); if (c.id && (v.taxId !== (c.taxId || '') || (!c.country && o.to))) save('customers', { ...c, taxId: v.taxId, country: c.country || o.to }); return o; };
    formDlg({ title: `Export papers · ${i.no} · ${c.name || ''}`, wide: true, noWhy: true, saveLabel: 'Save details',
      rows: [[{ id: 'to', label: 'Destination country (2 letters)', value: to0, list: 'ex-co' }, { id: 'taxId', label: 'Importer tax ID / EORI', value: ex.taxId || c.taxId || '' }, { id: 'inco', label: 'Incoterm', type: 'select', options: INCO.map(x => [x, x]), value: ex.inco || 'DAP' }, { id: 'place', label: 'Incoterm place', value: ex.place || '', ph: 'e.g. Buffalo NY' }],
        [{ id: 'cur', label: 'Currency', value: ex.cur || S.cfg.cur || S.cfg.currency || (from === 'US' ? 'USD' : 'CAD') }, { id: 'reason', label: 'Reason for export', type: 'select', options: REASON, value: ex.reason || 'sale' }, { id: 'mode', label: 'Transport', type: 'select', options: MODE, value: ex.mode || 'courier' }, { id: 'port', label: 'Port of exit (optional)', value: ex.port || '' }],
        [{ id: 'filing', label: from === 'US' ? 'ITN or EEI exemption' : 'CERS proof of report no. (or exemption)', value: ex.filing || (i.pkg && i.pkg.eel) || '' }, { id: 'permit', label: 'Permit or licence numbers', value: ex.permit || '' }, { id: 'blanket', label: 'USMCA blanket period (optional)', value: ex.blanket || '', ph: 'e.g. 2027-01-01 to 2027-12-31' }]],
      html: `<datalist id="ex-co">${Object.entries(CO).map(([k, v]) => `<option value="${k}">${E(v)}</option>`).join('')}</datalist>
        <div class="row" style="gap:18px;flex-wrap:wrap;margin:6px 0"><label class="ck" id="ex-usm"><input type="checkbox" id="f-usmca" ${ex.usmca !== false ? 'checked' : ''}> Claim USMCA / CUSMA preference</label><label class="ck" id="ex-ceta"><input type="checkbox" id="f-ceta" ${ex.ceta !== false ? 'checked' : ''}> Print the CETA / CUKTCA origin statement</label></div>
        <label for="f-xnotes">Notes for customs (optional)</label><textarea id="f-xnotes" rows="2">${E(ex.notes || '')}</textarea><div id="ex-chk" style="margin-top:10px"></div>`,
      buttons: [{ act: 'ci', label: 'Commercial invoice', cls: 'p' }, { act: 'pl', label: 'Packing list' }, { act: 'csv', label: 'Customs data (CSV)' }, ...(from === 'CA' ? [{ act: 'cers', label: 'CERS sheet' }] : []), ...(from === 'US' ? [{ act: 'eei', label: 'AES / EEI sheet' }] : []), { act: 'usmca', label: 'USMCA certificate' }],
      after: () => { draw(); for (const k of ['f-to', 'f-taxId', 'f-usmca']) { const e = $(k); if (e) e.addEventListener('input', draw); if (e) e.addEventListener('change', draw); } },
      onAct: (a, v) => { const o = keep(v), to = o.to; if (!to) return toast('Enter the destination country');
        if (a === 'usmca' && !(NA.includes(from) && NA.includes(to) && from !== to)) return toast('USMCA applies only between Canada, the US and Mexico');
        ({ ci: ciPdf, pl: plPdf, csv: dataCsv, cers: cersCsv2, eei: eeiCsv, usmca: usmcaPdf2 })[a](S.invoices[id], o); audit('Export document created', `${i.no}: ${a}`); },
      onSave: v => { keep(v); toast('Export details saved'); } }); };

  const party = c => [c.name || '', c.addr || '', [c.taxId ? 'Tax ID / EORI ' + c.taxId : '', c.phone || '', c.email || ''].filter(Boolean).join(' · ')].filter(Boolean).join('\n');
  function ciPdf(i, o) { const c = CUS(i.customerId) || {}, X = lines(i), from = home(), pk = i.pkg || {};
    const stmt = o.ceta && from === 'CA' && (EU.includes(o.to) || o.to === 'GB') ? `The exporter of the products covered by this document (customs or competent governmental authority authorisation No. ${S.cfg.bn || '…'}) declares that, except where otherwise clearly indicated, these products are of Canadian preferential origin.` : '';
    const usm = o.usmca && NA.includes(from) && NA.includes(o.to) && from !== o.to ? 'USMCA/CUSMA: I certify that the goods described in this document qualify as originating and the information is true and accurate (origin criterion per line). Certifier: exporter.' : '';
    const d = bizDoc({ kind: 'invoice', title: 'Commercial invoice', info: [['Invoice #', i.no], ['Date', fmtDate(pk.date || i.date)], ['Incoterm', `${o.inco || ''} ${o.place || ''}`.trim()], ['Currency', o.cur]],
      info2: [['Reason for export', (REASON.find(r => r[0] === o.reason) || [0, ''])[1]], ['Customer PO', i.cpo || ''], ['Carrier', pk.carrier || ''], ['Tracking / AWB', pk.track || ''], [from === 'US' ? 'ITN / exemption' : 'Export filing', o.filing || ''], ['Permits', o.permit || '']],
      parties: [['Exporter', S.cfg.name || '', [S.cfg.addr || '', S.cfg.bn ? 'Business no. ' + S.cfg.bn : '', S.cfg.phone || ''].filter(Boolean).join('\n')], ['Consignee / importer', c.name || '', party({ ...c, name: '', taxId: o.taxId })]],
      table: [{ k: 'item', label: 'Description', w: 0 }, { k: 'hs', label: 'HS code', w: 0.11 }, { k: 'o', label: 'Origin', w: 0.07 }, { k: 'qty', label: 'Qty', w: 0.07, al: 'r' }, { k: 'kg', label: 'Net kg', w: 0.08, al: 'r' }, { k: 'price', label: 'Unit value', w: 0.11, al: 'r' }, { k: 'amount', label: 'Value', w: 0.12, al: 'r' }],
      items: X.L.map(x => ({ item: x.name + (x.lot ? ' · lot ' + x.lot : '') + (usm && x.crit ? ' · USMCA ' + x.crit : ''), hs: hsFmt(o.to && x.hsDest && o.to !== from ? x.hsDest : x.hs), o: x.origin, qty: qty(x.qty) + ' ' + x.uom, kg: x.kg || '', price: cur(x.price), amount: cur(x.value) })),
      totalRows: [['Total value', `${cur(X.value)} ${o.cur}`], ['Packages', String(X.boxes.length)], ['Gross weight', X.gross + ' kg'], ['Net weight', X.net + ' kg']],
      notes: [`Destination: ${CO[o.to] || o.to}`, usm, stmt, o.notes || '', 'I declare that the information on this invoice is true and correct.'].filter(Boolean), sign: true, signBlank: false, signLabel: 'Exporter: authorized signature' });
    if (d) return saveFile(`commercial-invoice-${i.no}.pdf`, d.output('blob'), 'Commercial invoice saved'); }
  function plPdf(i, o) { const c = CUS(i.customerId) || {}, X = lines(i), pk = i.pkg || {};
    const d = bizDoc({ kind: 'report', title: 'Packing list', info: [['Invoice #', i.no], ['Date', fmtDate(pk.date || i.date)], ['Packages', String(X.boxes.length)], ['Gross weight', X.gross + ' kg']],
      parties: [['Shipper', S.cfg.name || '', S.cfg.addr || ''], ['Consignee', c.name || '', c.addr || '']],
      table: [{ k: 'n', label: 'Box', w: 0.07 }, { k: 'type', label: 'Packaging', w: 0 }, { k: 'dim', label: 'L × W × H cm', w: 0.17 }, { k: 'kg', label: 'Gross kg', w: 0.1, al: 'r' }, { k: 'id', label: 'Logger / label', w: 0.2 }],
      items: X.boxes.map((b, k) => ({ n: `${k + 1} / ${X.boxes.length}`, type: b.name + (b.kind === 'frozen' ? ' · dry ice UN1845' : ['cold'].includes(b.kind) ? ' · keep 2–8 °C' : ''), dim: [b.l, b.w, b.h].join(' × '), kg: r2(b.kg), id: b.logger || b.track || '' })),
      extra: [{ heading: 'Contents', cols: [{ k: 'item', label: 'Description', w: 0 }, { k: 'lot', label: 'Lot', w: 0.14 }, { k: 'qty', label: 'Qty', w: 0.1, al: 'r' }, { k: 'kg', label: 'Net kg', w: 0.1, al: 'r' }], rows: X.L.map(x => ({ item: x.name, lot: x.lot, qty: qty(x.qty) + ' ' + x.uom, kg: x.kg || '' })) }],
      notes: [pk.carrier ? `Carrier: ${pk.carrier} ${pk.service || ''} · ${pk.track || ''}` : '', X.L.some(x => x.cold) ? 'Temperature-sensitive goods: keep refrigerated 2–8 °C unless marked otherwise.' : ''].filter(Boolean) });
    if (d) return saveFile(`packing-list-${i.no}.pdf`, d.output('blob'), 'Packing list saved'); }
  function dataCsv(i, o) { const c = CUS(i.customerId) || {}, X = lines(i), from = home();
    const rows = [['Invoice', 'Date', 'Exporter', 'Exporter business no.', 'Exporter address', 'Importer', 'Importer tax ID / EORI', 'Importer address', 'Country of export', 'Destination country', 'Incoterm', 'Incoterm place', 'Currency', 'Reason', 'Transport', 'Port of exit', 'Line', 'Description', 'SKU', 'HS code (6+)', 'Destination tariff code', 'Country of origin', 'USMCA criterion', 'Export control', 'Quantity', 'Unit', 'Unit value', 'Line value', 'Net weight kg', 'Lot', 'Packages', 'Gross weight kg', 'Carrier', 'Tracking', 'Export filing no.', 'Permits']];
    X.L.forEach((x, k) => rows.push([i.no, i.date, S.cfg.name || '', S.cfg.bn || '', S.cfg.addr || '', c.name || '', o.taxId || '', c.addr || '', from, o.to, o.inco, o.place, o.cur, o.reason, o.mode, o.port, k + 1, x.name, x.sku, hsFmt(x.hs), x.hsDest, x.origin, x.crit, x.eccn, x.qty, x.uom, x.price, x.value, x.kg, x.lot, X.boxes.length, X.gross, (i.pkg || {}).carrier || '', (i.pkg || {}).track || '', o.filing, o.permit]));
    return saveFile(`customs-data-${i.no}.csv`, toCSV(rows), 'Customs data saved: send it to your broker or copy it into the customs portal'); }
  /* CERS (Canada): the portal is filled in on screen; this sheet lists each commodity line with what CERS asks for */
  function cersCsv2(i, o) { const c = CUS(i.customerId) || {}, X = lines(i);
    const rows = [['Exporter name', 'Exporter business number (RM account)', 'Consignee name', 'Consignee address', 'Country of final destination', 'Mode of transport', 'Port of exit', 'Exporter reference (invoice)', 'Export type', 'Permit / licence number', 'Line', 'HS code (export, 8 digits)', 'Description', 'Country of origin', 'Province of origin', 'Quantity', 'Unit of measure', 'Value for duty (CAD)', 'Weight (kg)']];
    X.L.forEach((x, k) => rows.push([S.cfg.name || '', S.cfg.bn || '', c.name || '', c.addr || '', o.to, o.mode, o.port, i.no, o.reason === 'sale' ? 'Permanent export (sale)' : o.reason, o.permit, k + 1, String(x.hs || '').replace(/\D/g, '').slice(0, 8), x.name, x.origin, x.origin === 'CA' ? (S.cfg.prov || '') : '', x.qty, x.uom, x.value, x.kg]));
    return saveFile(`cers-${i.no}.csv`, toCSV(rows), 'CERS sheet saved: enter these lines in CERS (or send to your broker), then put the proof of report number on this invoice'); }
  function eeiCsv(i, o) { const c = CUS(i.customerId) || {}, X = lines(i);
    const rows = [['USPPI name', 'USPPI EIN', 'Ultimate consignee', 'Consignee type', 'Consignee address', 'Country of ultimate destination', 'Shipment reference', 'Mode of transport', 'Port of export', 'Line', 'Export information code', 'Schedule B / HTS (10 digits)', 'Commodity description', 'Domestic (D) or foreign (F) origin', 'Quantity 1', 'Unit 1', 'Shipping weight (kg)', 'Value (USD)', 'ECCN / EAR99', 'Licence code', 'Licence number']];
    X.L.forEach((x, k) => rows.push([S.cfg.name || '', S.cfg.bn || '', c.name || '', 'O (other)', c.addr || '', o.to, i.no, o.mode, o.port, k + 1, 'OS', String(x.hs || '').replace(/\D/g, '').slice(0, 10), x.name, x.origin === 'US' ? 'D' : 'F', x.qty, x.uom, x.kg, x.value, x.eccn || 'EAR99', o.permit ? '' : 'C33', o.permit || '']));
    return saveFile(`eei-${i.no}.csv`, toCSV(rows), 'EEI sheet saved: file it in ACE AESDirect (or give it to your forwarder) and put the ITN on this invoice'); }
  function usmcaPdf2(i, o) { const c = CUS(i.customerId) || {}, X = lines(i);
    const d = bizDoc({ kind: 'report', title: 'USMCA / CUSMA certification of origin', info: [['Invoice #', i.no], ['Date', fmtDate(today())], ['Blanket period', o.blanket || 'Single shipment']],
      parties: [['1–2. Certifier and exporter', S.cfg.name || '', [S.cfg.addr || '', S.cfg.bn ? 'Tax ID ' + S.cfg.bn : '', S.cfg.phone || '', S.cfg.email || ''].filter(Boolean).join('\n')], ['4. Importer', c.name || '', party({ ...c, name: '', taxId: o.taxId })]],
      table: [{ k: 'd', label: '5. Description', w: 0 }, { k: 'hs', label: '6. HS (6 digits)', w: 0.14 }, { k: 'cr', label: '7. Origin criterion', w: 0.14 }, { k: 'p', label: '3. Producer', w: 0.2 }],
      items: X.L.map(x => ({ d: x.name, hs: String(x.hs || '').replace(/\D/g, '').slice(0, 6), cr: x.crit || '—', p: x.mfr || 'Available on request' })),
      notes: ['8. I certify that the goods described in this document qualify as originating and the information contained in this document is true and accurate. I assume responsibility for proving such representations and agree to maintain and present upon request or to make available during a verification visit, documentation necessary to support this certification.', '9. Authorized signature, name, title, date below.'], sign: true, signLabel: 'Certifier: signature, name, title, date' });
    if (d) return saveFile(`usmca-${i.no}.pdf`, d.output('blob'), 'USMCA certification saved'); }

  /* entry points: Packages dialog button and a column on the packages page */
  const prev = ACT.invship; ACT.invship = id => { prev(id); const f = $('f-f'), i = S.invoices[id]; if (!f || !i) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Export papers';
    b.onclick = e => { e.preventDefault(); e.stopPropagation(); $('f-form').requestSubmit(); setTimeout(() => ACT.invexport(id), 60); }; f.insertBefore(b, f.querySelector('[type=submit]')); };
  window.LCUSTOMS = { lines, guide, issues, CO };
})();
