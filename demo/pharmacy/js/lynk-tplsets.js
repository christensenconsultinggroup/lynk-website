/* Saved document templates, in every Lynk app.
   Keep several invoice (receipt, quote, packing slip…) templates, each with its own look and its own payment details,
   for example "Invoice · CAD account" and a duplicate "Invoice · USD account" with the US bank details.
   - Settings > Document formats: "Your saved templates" card (save current look, duplicate, edit, delete, default).
   - Each document window gets a Template drop-down; the choice is saved on the document.
   - With no choice, a template set to a currency is used for documents in that currency, then the default template.
   Load after lynk-docs.js and lynk-locale.js. Same file in every Lynk app. */
(function () {
  'use strict';
  if (window.LTS || !window.LYNK_DOCS) return;
  const gS = () => { try { return S; } catch (e) { return null; } };
  const cfg = () => (gS() && gS().cfg) || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const KINDS = [['all', 'Every billing document'], ['invoice', 'Invoices'], ['receipt', 'Receipts and sales receipts'], ['quote', 'Quotes and estimates'], ['slip', 'Packing slips'], ['credit', 'Credit notes'], ['po', 'Purchase orders'], ['statement', 'Statements']];
  const KN = Object.fromEntries(KINDS);
  const SNAPK = ['docfmt', 'inv', 'invK', 'pay', 'signName', 'signLabel'];
  const PAYF = [['title', 'Heading', 'Wire payment'], ['bank', 'Bank', 'e.g. First Coastal Bank'], ['holder', 'Account name', 'Your legal business name'], ['baddr', 'Bank or business address', ''],
    ['transit', 'Transit (Canada)', '00000'], ['inst', 'Institution (Canada)', '000'], ['account', 'Account number', ''], ['routing', 'Routing / ABA (US)', ''], ['swift', 'SWIFT / BIC', ''], ['iban', 'IBAN', ''], ['etr', 'Interac e-Transfer email', '']];
  const list = () => (cfg().tpls || []).filter(t => t && t.id);
  const put = arr => saveCfg({ tpls: arr });
  const snapNow = () => { const c = cfg(), o = {}; for (const k of SNAPK) if (c[k] !== undefined) o[k] = JSON.parse(JSON.stringify(c[k])); return o; };
  const curs = () => (window.LXL ? LXL.CURS : [['CAD', 'Canadian dollar'], ['USD', 'US dollar'], ['EUR', 'Euro'], ['GBP', 'British pound']]);
  const home = () => (window.LXL ? LXL.home() : String(cfg().cur || 'CAD'));

  /* which kind of template a record takes */
  function docKind(coll, r) { r = r || {}; const k = String(r.kind || r.type || '').toLowerCase();
    if (coll === 'quotes' || /quote|estimate/.test(k)) return 'quote'; if (/credit/.test(k)) return 'credit'; if (/receipt|sale/.test(k) || coll === 'sales') return 'receipt';
    if (coll === 'pos' || (coll === 'orders' && r.supplierId)) return 'po'; if (coll === 'ships') return 'slip'; if (['invoices', 'sos', 'fbills', 'recur', 'claims'].includes(coll)) return 'invoice'; return ''; }
  const fits = (t, kind) => !kind || !t.kinds || !t.kinds.length || t.kinds.includes('all') || t.kinds.includes(kind) || (kind === 'receipt' && t.kinds.includes('invoice'));
  function forDoc(coll, r, kind) { const k = kind || docKind(coll, r), all = list(); if (!all.length) return null;
    if (r && r.tpl) { const t = all.find(x => x.id === r.tpl); if (t && fits(t, k)) return t; if (r.tpl === 'std') return null; }
    const c = String((r && r.cur) || home()).toUpperCase();
    return all.find(t => t.cur && t.cur === c && fits(t, k)) || all.find(t => t.dflt && fits(t, k) && (!t.cur || t.cur === c)) || null; }
  function options(coll, r) { const k = docKind(coll, r); return list().filter(t => fits(t, k)); }

  /* while a PDF is made, the document's template is laid over the settings */
  function current(kindHint) { const f = window.LXL && LXL.curDoc ? LXL.curDoc() : null; if (f) return forDoc(f.coll, f.rec, kindHint === 'slip' || f.coll === 'ships' ? 'slip' : undefined);
    const all = list(); return all.find(t => t.dflt && fits(t, kindHint)) || null; }
  let tmr = 0, FORCE = null;
  function overlay(kindHint) { if (LYNK_DOCS.inPreview()) return; const t = FORCE || current(kindHint); LYNK_DOCS.setOver(t ? t.snap : null); clearTimeout(tmr); tmr = setTimeout(() => LYNK_DOCS.setOver(null), 0); }
  const kindOf = k => ({ slip: 'slip', po: 'po', quote: 'quote', credit: 'credit', statement: 'statement', invoice: 'invoice' }[k] || '');
  if (typeof window.newDoc === 'function') { const nd = window.newDoc; window.newDoc = function (kind) { overlay(kindOf(kind)); return nd.apply(this, arguments); }; }
  if (typeof window.bizDoc === 'function') { const bd = window.bizDoc; window.bizDoc = function (o) { overlay(kindOf(o && o.kind)); return bd.apply(this, arguments); }; }

  /* ---- the edit dialog ---- */
  function editDlg(t, fresh) { t = t || {}; const p = (t.snap && t.snap.pay) || cfg().pay || {};
    const rows = [[{ id: 'tn', label: 'Template name', value: t.name || '', ph: 'e.g. Invoice · USD account' }, { id: 'tk', label: 'Use for', type: 'select', options: KINDS, value: (t.kinds || ['invoice'])[0] }],
      [{ id: 'tc', label: 'Use automatically for documents in', type: 'select', options: [['', 'Any currency (pick it by hand)'], ...curs().map(c => [c[0], c[0] + ' · ' + c[1]])], value: t.cur || '' }, { id: 'td', label: 'Default template', type: 'select', options: [['', 'No'], ['1', 'Yes, when a document has no other template']], value: t.dflt ? '1' : '' }]];
    const pr = PAYF.map(([k, l, ph]) => ({ id: 'tp-' + k, label: l, value: p[k] || '', ph }));
    for (let i = 0; i < pr.length; i += 3) rows.push(pr.slice(i, i + 3));
    formDlg({ title: fresh ? 'New template' : 'Edit template · ' + (t.name || ''), wide: true,
      top: `<p class="note" style="margin-top:0">A template keeps a look (colours, layout, columns, totals) and its own payment details. ${fresh ? 'It starts from the settings on this page.' : ''} Duplicate it to make, for example, a USD invoice with your US bank account.</p><h4 style="margin:4px 0">Template</h4>`,
      rows, html: `<div style="grid-column:1/-1"><label class="ck"><input type="checkbox" id="f-tlook"${fresh ? ' checked disabled' : ''}> <span>${fresh ? 'Look taken from the settings on this page' : 'Replace this template\'s look with the settings on this page now'}</span></label>
        <label for="f-tp-extra">Other payment lines (one per line)</label><textarea id="f-tp-extra" rows="2">${esc(p.extra || '')}</textarea></div>`,
      after: () => { const b = document.getElementById('f-b'), h = document.createElement('h4'); h.textContent = 'Payment details printed on this template'; h.style.cssText = 'grid-column:1/-1;margin:8px 0 0'; const first = document.getElementById('f-tp-title'); const cell = first && first.closest('.grid > *, div'); const row = cell && cell.parentElement; if (row && row.parentElement === b) b.insertBefore(h, row); else if (row) row.parentElement.insertBefore(h, row); },
      saveLabel: 'Save template',
      onSave: v => { const name = (v.tn || '').trim(); if (!name) { toast('Give the template a name'); return false; }
        const pay = { ...(p || {}), on: p.on !== false }; for (const [k] of PAYF) pay[k] = (v['tp-' + k] || '').trim(); pay.extra = (document.getElementById('f-tp-extra').value || '').trim();
        const look = fresh || document.getElementById('f-tlook').checked ? snapNow() : (t.snap || snapNow());
        const nt = { ...t, id: t.id || nid(), name, kinds: [v.tk || 'all'], cur: v.tc || '', dflt: v.td === '1', snap: { ...look, pay } };
        let arr = list().filter(x => x.id !== nt.id); if (nt.dflt) arr = arr.map(x => fits(x, v.tk) && x.dflt && (x.cur || '') === nt.cur ? { ...x, dflt: false } : x);
        arr.push(nt); put(arr); if (typeof audit === 'function') audit('Document template saved', name); toast('Template saved'); redrawCard(); } }); }
  function dup(id) { const t = list().find(x => x.id === id); if (!t) return; const c = JSON.parse(JSON.stringify(t)); c.id = nid(); c.name = t.name + ' (copy)'; c.dflt = false; c.cur = '';
    put([...list(), c]); toast('Duplicated: change its name, currency and bank details'); editDlg(c, false); }
  function del(id) { const t = list().find(x => x.id === id); if (!t) return; const go = () => { put(list().filter(x => x.id !== id)); toast('Template deleted'); redrawCard(); };
    ask('Delete template', `Delete "${t.name}"? Documents that used it go back to your standard settings.`, { yes: 'Delete' }).then(ok => { if (ok) go(); }); }
  function useLook(id) { const t = list().find(x => x.id === id); if (!t) return; const o = {}; for (const k of SNAPK) if (t.snap[k] !== undefined) o[k] = t.snap[k]; saveCfg(o); toast(`"${t.name}" loaded into the settings on this page`); const b = document.querySelector('.dfx') && document.querySelector('.dfx').parentElement; if (b && typeof docFormatsUI === 'function') docFormatsUI(b); }
  /* a PDF sample of a template */
  function sampleOf(id) { const t = list().find(x => x.id === id); if (!t || !LYNK_DOCS.sample) return; const k = (t.kinds || [])[0]; FORCE = t;
    try { const d = LYNK_DOCS.sample(k === 'slip' ? 'slip' : k === 'quote' ? 'quote' : k === 'po' ? 'po' : 'invoice'); if (d) saveFile(`template-${t.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`, d.output('blob'), 'Sample saved'); } finally { FORCE = null; } }

  /* ---- card on the Document formats page ---- */
  function card() { const all = list();
    const pay = t => { const p = (t.snap && t.snap.pay) || {}; return [p.bank, p.account ? '…' + String(p.account).slice(-4) : '', p.iban ? 'IBAN …' + String(p.iban).slice(-4) : '', p.swift].filter(Boolean).join(' · ') || '<span class="note">No payment details</span>'; };
    return `<section class="card lts-card" id="lts-card"><h3 class="dfx-h" style="margin-top:0"><span class="dfx-n">★</span> Your saved templates</h3>
      <p class="note" style="margin-top:0">Save the look on this page as a template with its own bank details, then duplicate it for another currency or bank account. Pick a template in any invoice, receipt, quote or packing slip with its <b>Template</b> drop-down.</p>
      ${all.length ? `<div class="tw lx-no"><table><thead><tr><th>Name</th><th>Use for</th><th>Currency</th><th>Payment details</th><th></th></tr></thead><tbody>${all.map(t => `<tr><td><b>${esc(t.name)}</b>${t.dflt ? ' <span class="tag">Default</span>' : ''}</td><td>${esc(KN[(t.kinds || ['all'])[0]] || '')}</td><td>${esc(t.cur || 'Any')}</td><td>${pay(t)}</td>
        <td><div style="display:flex;flex-wrap:wrap;gap:4px;min-width:160px"><button type="button" class="btn sm" data-lts="edit" data-id="${t.id}">Edit</button><button type="button" class="btn sm" data-lts="dup" data-id="${t.id}">Duplicate</button><button type="button" class="btn sm" data-lts="look" data-id="${t.id}" title="Load its look into this page to change colours, columns and layout">Edit look</button><button type="button" class="btn sm" data-lts="sample" data-id="${t.id}">Sample</button> <button type="button" class="btn sm d" data-lts="del" data-id="${t.id}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>` : '<p class="note">No saved templates yet.</p>'}
      <div class="row" style="gap:8px;margin-top:8px"><button type="button" class="btn p" data-lts="new">Save this look as a template</button></div></section>`; }
  function redrawCard() { const c = document.getElementById('lts-card'); if (c) { c.outerHTML = card(); bind(); } }
  function bind() { const c = document.getElementById('lts-card'); if (!c) return; c.onclick = e => { const b = e.target.closest('[data-lts]'); if (!b) return; const id = b.dataset.id, a = b.dataset.lts;
      if (a === 'new') editDlg({ kinds: ['invoice'] }, true); else if (a === 'edit') editDlg(list().find(x => x.id === id), false); else if (a === 'dup') dup(id); else if (a === 'del') del(id); else if (a === 'look') useLook(id); else if (a === 'sample') sampleOf(id); }; }
  if (typeof window.docFormatsUI === 'function') { const ui = window.docFormatsUI; window.docFormatsUI = function (b) { const r = ui.apply(this, arguments); try { const main = b.querySelector('.dfx-main'); if (main && !main.querySelector('#lts-card')) { main.insertAdjacentHTML('afterbegin', card()); bind(); } } catch (e) { } return r; }; }

  window.LTS = { list, options, forDoc, docKind, editDlg, KN };

  /* ---- packing slips: everything on the order except prices ---- */
  const SLIPC = ['invoices', 'sos', 'sales', 'quotes', 'orders', 'recur'];
  const linesOf = r => (Array.isArray(r.lines) && r.lines) || (Array.isArray(r.items) && r.items) || [];
  const tbl = k => { const S0 = gS(); return (S0 && S0[k]) || {}; };
  function can(coll, r) { if (!r || !SLIPC.includes(coll)) return false; if (coll === 'orders' && r.supplierId) return false; const k = docKind(coll, r); if (k === 'credit' || k === 'po') return false;
    return linesOf(r).some(l => l && (Number(l.qty) || 0) > 0); }
  function party(r) { const S0 = gS() || {}, id = r.customerId || r.custId || r.clientId || r.patientId || r.contactId;
    const c = (id && ((S0.customers || {})[id] || (S0.patients || {})[id] || (S0.contacts || {})[id] || (S0.clients || {})[id])) || {};
    const name = c.name || [c.first, c.last].filter(Boolean).join(' ') || r.custName || r.customerName || r.patientName || r.name || r.to || '';
    return { name, ship: c.shipAddr || c.addr || c.address || r.shipAddr || r.addr || '', bill: c.addr || c.address || '' }; }
  function rowsOf(r) { const S0 = gS() || {}, ef = LYNK_DOCS.expFmt || (e => e);
    const sh = r.shipId && (S0.ships || {})[r.shipId], src = sh && Array.isArray(sh.lines) && sh.lines.length ? sh.lines : linesOf(r);
    return src.filter(l => l && (Number(l.qty) || 0) > 0).map((l, i) => { const iid = l.itemId || l.drugId || l.productId || l.item;
      const it = (iid && ((S0.items || {})[iid] || (S0.drugs || {})[iid] || (S0.products || {})[iid])) || {};
      const lt = l.lotId && (S0.lots || {})[l.lotId] ? S0.lots[l.lotId] : {};
      const nm = [it.name, it.strength, it.form].filter(Boolean).join(' ') || l.name || l.desc || l.description || (typeof l.item === 'string' && !it.name ? l.item : '') || 'Item';
      const q = Number(l.qty) || 0;
      return { line: String(i + 1), item: nm, desc: it.name && l.desc && l.desc !== it.name ? l.desc : '', code: it.sku || it.code || l.code || l.sku || '', din: it.din || l.din || '', upc: it.upc || it.gtin || l.upc || '',
        lot: lt.no || l.lot || l.lotNo || '', exp: ef(lt.exp || l.exp || ''), unit: it.uom || it.unit || l.unit || '', qty: (typeof qty === 'function' ? qty(q) : String(q)), chk: '' }; }); }
  function make(id) { const f = window.LXL && LXL.findDoc(id); if (!f || !can(f.coll, f.rec)) { toast('This document has no items to pack'); return; } const r = f.rec, c = cfg(), pt = party(r), rows = rowsOf(r);
    const no = r.no || r.num || String(r.id).slice(-6), tq = rows.reduce((a, x) => a + (parseFloat(String(x.qty).replace(/[^0-9.-]/g, '')) || 0), 0);
    const all = [{ k: 'line', label: '#', w: 0.04, al: 'r' }, { k: 'item', label: 'Item', w: 0 }, { k: 'code', label: 'Code', w: 0.11 }, { k: 'din', label: 'DIN', w: 0.09 }, { k: 'upc', label: 'UPC / GTIN', w: 0.13 },
      { k: 'lot', label: 'Lot', w: 0.1 }, { k: 'exp', label: 'Expiry', w: 0.09 }, { k: 'unit', label: 'Unit', w: 0.06 }, { k: 'qty', label: 'Qty', w: 0.07, al: 'r' }, { k: 'chk', label: 'Checked', w: 0.08 }];
    const table = all.filter(cc => ['line', 'item', 'qty', 'chk'].includes(cc.k) || rows.some(x => x[cc.k]));
    const title = 'Packing slip', fn = `packing-slip-${String(no).replace(/[^a-z0-9-]+/gi, '')}.pdf`;
    const notes = [`${rows.length} line${rows.length === 1 ? '' : 's'} · total quantity ${tq}`, 'Please check the items against this slip when they arrive and report anything missing or damaged.', ...(r.notes || r.note ? [String(r.notes || r.note)] : [])];
    let d = null;
    if (typeof window.bizDoc === 'function') d = window.bizDoc({ kind: 'slip', title, info: [['Slip #', 'PS-' + no], ['Date', fmtDate(today())], [LTS.KN[docKind(f.coll, r)] ? ({ invoice: 'Invoice', receipt: 'Receipt', quote: 'Quote' }[docKind(f.coll, r)] || 'Order') : 'Order', no], ['Your PO', r.cpo || r.po || r.custPo || '']],
      info2: [['Ship via', r.carrier || r.shipVia || ''], ['Tracking', r.track || r.tracking || '']], parties: [['Ship to', pt.name, pt.ship], ['Ship from', c.name || '', c.addr || '']],
      table, items: rows, notes, sign: true, signBlank: true, signLabel: 'Received by · date and time' });
    if (!d && typeof window.newDoc === 'function') { d = window.newDoc('slip'); if (!d) return; let y = pdfHeader(d, title + ' PS-' + no, fmtDate(today())); y = pdfText(d, y, `Ship to: ${pt.name}\n${pt.ship}`);
      y = pdfTable(d, y, table.map(cc => [cc.label, cc.w || 0.3]), rows.map(x => table.map(cc => x[cc.k] || ''))); pdfText(d, y + 0.1, notes.join('\n'), { size: 9 }); }
    if (d) { saveFile(fn, d.output('blob'), 'Packing slip saved'); if (typeof audit === 'function') audit('Packing slip made', 'PS-' + no); } }
  window.LPS = { can, make, rows: rowsOf };
})();
