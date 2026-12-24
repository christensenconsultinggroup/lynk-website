/* Currency and dates, in every Lynk app.
   - Billing currency and date format for the whole app (globe button in the top bar).
   - Each billing document (invoice, quote, purchase order, bill, receipt, sale, claim…) can have its own currency,
     and every date on it can be changed: "Currency & dates" button in the document's window.
   core.js asks LXL for money and dates, so lists, screens and PDFs all follow these settings.
   Same file in every Lynk app. */
(function () {
  'use strict';
  if (window.LXL) return;
  const CURS = [['CAD', 'Canadian dollar', '$'], ['USD', 'US dollar', 'US$'], ['GBP', 'British pound', '£'], ['EUR', 'Euro', '€'], ['AUD', 'Australian dollar', 'A$'], ['NZD', 'New Zealand dollar', 'NZ$'],
    ['CHF', 'Swiss franc', 'CHF '], ['DKK', 'Danish krone', 'kr '], ['SEK', 'Swedish krona', 'kr '], ['NOK', 'Norwegian krone', 'kr '], ['PLN', 'Polish złoty', 'zł '], ['CZK', 'Czech koruna', 'Kč '],
    ['HUF', 'Hungarian forint', 'Ft '], ['ILS', 'Israeli shekel', '₪'], ['INR', 'Indian rupee', '₹'], ['CNY', 'Chinese yuan', 'CN¥'], ['JPY', 'Japanese yen', '¥'], ['KRW', 'South Korean won', '₩'],
    ['SGD', 'Singapore dollar', 'S$'], ['HKD', 'Hong Kong dollar', 'HK$'], ['MXN', 'Mexican peso', 'MX$'], ['BRL', 'Brazilian real', 'R$'], ['AED', 'UAE dirham', 'AED '], ['SAR', 'Saudi riyal', 'SAR '],
    ['ZAR', 'South African rand', 'R '], ['BMD', 'Bermudian dollar', 'BD$'], ['JMD', 'Jamaican dollar', 'J$'], ['TTD', 'Trinidad and Tobago dollar', 'TT$'], ['PHP', 'Philippine peso', '₱'], ['NGN', 'Nigerian naira', '₦'], ['KES', 'Kenyan shilling', 'KSh ']];
  const NOCENTS = new Set(['JPY', 'KRW', 'HUF']);
  const DATEF = [['auto', 'Your computer\'s setting'], ['ymd', '2026-12-31 (ISO)'], ['dmy', '31/12/2026'], ['mdy', '12/31/2026'], ['dmon', '31 Dec 2026'], ['mond', 'Dec 31, 2026'], ['long', 'December 31, 2026'], ['dmy.', '31.12.2026']];
  const NUMF = [['en', '1,234.56'], ['eu', '1.234,56'], ['sp', '1 234,56'], ['ch', "1'234.56"]];
  const gS = () => { try { return S; } catch (e) { return null; } };
  const cfg = () => (gS() && gS().cfg) || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let docCur = '';
  const home = () => String(cfg().cur || 'CAD').toUpperCase();
  const active = () => docCur || home();
  const sym = c => { c = String(c || '').toUpperCase(); const r = CURS.find(x => x[0] === c); if (!r) return c ? c + ' ' : '$';
    /* in a dollar country, its own dollar is just "$" */ if (c === home() && /\$$/.test(r[2]) && c !== 'USD') return '$'; if (c === 'USD' && home() === 'USD') return '$'; return r[2]; };
  function num(n, c) { const v = Math.abs(Number(n) || 0), d = NOCENTS.has(String(c).toUpperCase()) ? 0 : 2, f = cfg().numfmt || 'en';
    let s = v.toFixed(d), [a, b] = s.split('.'); const g = { en: ',', eu: '.', sp: '\u202f', ch: "'" }[f] || ','; a = a.replace(/\B(?=(\d{3})+(?!\d))/g, g); return b ? a + (f === 'eu' || f === 'sp' ? ',' : '.') + b : a; }
  function money(n, c) { c = c || active(); return (Number(n) < 0 ? '−' : '') + sym(c) + num(n, c); }
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function date(d) { const f = cfg().datefmt || 'auto', p = x => String(x).padStart(2, '0'), Y = d.getFullYear(), M = d.getMonth(), D = d.getDate();
    switch (f) { case 'ymd': return `${Y}-${p(M + 1)}-${p(D)}`; case 'dmy': return `${p(D)}/${p(M + 1)}/${Y}`; case 'mdy': return `${p(M + 1)}/${p(D)}/${Y}`; case 'dmy.': return `${p(D)}.${p(M + 1)}.${Y}`;
      case 'dmon': return `${D} ${MON[M]} ${Y}`; case 'mond': return `${MON[M]} ${D}, ${Y}`; case 'long': return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
      default: return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); } }

  /* ---- which records are billing documents: any collection whose records carry money and a date ---- */
  const SKIP = new Set(['items', 'customers', 'suppliers', 'patients', 'drugs', 'products', 'emps', 'employees', 'staff', 'accounts', 'audit', 'files', 'signatures', 'docs', 'templates', 'contacts', 'pricelists', 'supprices', 'supcat', 'logs', 'banktx', 'journals', 'ajes', 'cfg', 'uxtodo']);
  const isMap = v => v && typeof v === 'object' && !Array.isArray(v);
  function billColls() { const S = gS(); if (!S) return []; return Object.keys(S).filter(k => { if (SKIP.has(k) || !isMap(S[k])) return false; const r = Object.values(S[k])[0];
    return isMap(r) && ('lines' in r || 'total' in r || 'amount' in r || 'items' in r || 'paid' in r) && Object.keys(r).some(f => /date|due|^at$|^t$|issued|expires/i.test(f)); }); }
  function findDoc(id) { const S = gS(); if (!id || !S) return null; for (const k of billColls()) if (S[k][id]) return { coll: k, rec: S[k][id] }; return null; }
  const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const NAMES = { date: 'Date', due: 'Due date', dueDate: 'Due date', expires: 'Valid until', expected: 'Expected delivery', shipDate: 'Ship date', issued: 'Issued', paidOn: 'Paid on', paidDate: 'Paid on', sent: 'Sent', delivered: 'Delivered', validFrom: 'Valid from', validTo: 'Valid until', svcDate: 'Service date', start: 'Start', end: 'End', from: 'From', to: 'To' };
  const COLL = { invoices: 'Invoice', quotes: 'Quote', pos: 'Purchase order', bills: 'Bill', sos: 'Sales order', rcpts: 'Receipt', sales: 'Sale', claims: 'Claim', orders: 'Order', payments: 'Payment', fbills: 'Firm bill', recur: 'Recurring invoice', cpay: 'Credit', credits: 'Credit', estimates: 'Estimate' };

  /* ---- the document whose window is open decides the currency on screen and in its PDF ---- */
  let last = null;
  document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-a][data-id]'); if (!el || el.dataset.a === 'lxmeta' || el.dataset.a === 'lxslip') return; const f = findDoc(el.dataset.id);
    if (f) { docCur = String(f.rec.cur || '').toUpperCase() === home() ? '' : String(f.rec.cur || '').toUpperCase(); last = { a: el.dataset.a, id: el.dataset.id, t: Date.now() }; }
    else if (!el.closest('dialog')) docCur = ''; }, true);
  addEventListener('hashchange', () => { docCur = ''; });

  /* ---- "Currency & dates" for one document ---- */
  const ACTS = () => { try { return ACT; } catch (e) { return window.ACT || (window.ACT = {}); } };
  function metaDlg(id) { const f = findDoc(id); if (!f) return; const r = f.rec, ds = Object.keys(r).filter(k => isDate(r[k]) || (k in NAMES && (r[k] === '' || r[k] == null) && /due|expires|date/i.test(k)));
    const tKey = !('date' in r) && r.t != null ? 't' : '', tVal = tKey ? new Date(typeof r.t === 'number' ? r.t : String(r.t)) : null;
    if (!ds.includes('date') && !tKey) ds.unshift('date'); if (['invoices', 'bills'].includes(f.coll) && !ds.includes('due')) ds.push('due');
    const tops = window.LTS ? LTS.options(f.coll, r) : [];
    const rows = [[{ id: 'lx-cur', label: 'Currency of this document', type: 'select', options: CURS.map(c => [c[0], c[0] + ' · ' + c[1]]), value: String(r.cur || home()).toUpperCase() },
      ...(tops.length ? [{ id: 'lx-tpl', label: 'Template for its PDF', type: 'select', options: [['', 'Automatic'], ['std', 'Standard settings'], ...tops.map(t => [t.id, t.name])], value: r.tpl || '' }] : [])]];
    const dr = ds.map(k => ({ id: 'lx-d-' + k, label: NAMES[k] || k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()), type: 'date', value: r[k] || '' }));
    if (tKey && tVal && !isNaN(tVal)) dr.unshift({ id: 'lx-t', label: 'Date', type: 'date', value: `${tVal.getFullYear()}-${String(tVal.getMonth() + 1).padStart(2, '0')}-${String(tVal.getDate()).padStart(2, '0')}` });
    for (let i = 0; i < dr.length; i += 3) rows.push(dr.slice(i, i + 3));
    formDlg({ title: `Currency & dates · ${COLL[f.coll] || 'Document'} ${r.no || r.num || ''}`.trim(),
      top: `<p class="note" style="margin-top:0">The amounts stay as entered; choosing a currency changes the symbol and code shown on screen and on the PDF. Totals across documents in different currencies are not converted.</p>`,
      rows, saveLabel: 'Save',
      onSave: v => { const o = { ...r, cur: v['lx-cur'] === home() && !r.cur ? undefined : v['lx-cur'] }; if (o.cur === undefined) delete o.cur; if (tops.length) { if (v['lx-tpl']) o.tpl = v['lx-tpl']; else delete o.tpl; }
        if (tKey && v['lx-t'] && tVal && !isNaN(tVal)) { const [y, m, dd] = v['lx-t'].split('-').map(Number), nd = new Date(tVal); nd.setFullYear(y, m - 1, dd); if (+nd !== +tVal) o.t = typeof r.t === 'number' ? +nd : nd.toISOString(); }
        for (const k of ds) { const nv = v['lx-d-' + k]; if (nv !== undefined && nv !== (r[k] || '')) o[k] = nv; }
        save(f.coll, o); if (typeof audit === 'function') audit('Currency or dates changed', `${COLL[f.coll] || f.coll} ${r.no || ''} · ${o.cur || home()}`);
        docCur = o.cur && o.cur !== home() ? o.cur : ''; const L = last; setTimeout(() => { if (L && L.id === id && ACTS()[L.a]) try { ACTS()[L.a](L.id); } catch (e) { } else if (typeof render === 'function') try { render(); } catch (e) { } }, 0); } }); }
  ACTS().lxmeta = id => metaDlg(id);
  ACTS().lxslip = id => { if (window.LPS) LPS.make(id); };

  /* a "Currency & dates" button in any window showing a billing document */
  function inject(d) { if (!d.open) return; const old = d.querySelector('.lx-meta');
    if (/^Currency & dates/.test(((d.querySelector('h2') || {}).textContent || '').trim())) { if (old) old.remove(); return; } const ids = [...d.querySelectorAll('[data-id]')].map(e => e.dataset.id); const id = (last && (ids.includes(last.id) || Date.now() - last.t < 4000) && findDoc(last.id)) ? last.id : ids.find(i => findDoc(i));
    if (!id) { if (old) old.remove(); return; } const lbl = `${String(findDoc(id).rec.cur || home()).toUpperCase()} · Currency & dates`;
    if (old) { if (old.dataset.id !== id) old.dataset.id = id; if (old.textContent !== lbl) old.textContent = lbl; extras(d, id); return; }
    const h = d.querySelector('.dh'); if (!h) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm lx-meta'; b.dataset.a = 'lxmeta'; b.dataset.id = id;
    const r = findDoc(id).rec; b.textContent = `${String(r.cur || home()).toUpperCase()} · Currency & dates`; b.title = 'Change this document\'s currency and dates'; b.style.cssText = 'margin-left:auto;margin-right:8px';
    const x = h.querySelector('.x'); h.insertBefore(b, x || null); extras(d, id); }
  /* template drop-down (saved templates) and packing slip, next to the Currency & dates button */
  function extras(d, id) { const f = findDoc(id), h = d.querySelector('.dh'), b = d.querySelector('.lx-meta'); if (!f || !h || !b) return;
    const T = window.LTS, opts = T ? T.options(f.coll, f.rec) : [], sel0 = d.querySelector('.lx-tpl');
    if (T && opts.length) { const auto = T.forDoc(f.coll, { ...f.rec, tpl: '' }), v = f.rec.tpl || '';
      const html = `<option value="">Automatic${auto ? ' · ' + esc(auto.name) : ' · standard'}</option><option value="std">Standard settings</option>${opts.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}`;
      let sel = sel0; if (!sel) { sel = document.createElement('select'); sel.className = 'lx-tpl'; sel.title = 'Template used for this document\'s PDF'; sel.setAttribute('aria-label', 'Template'); sel.style.cssText = 'width:auto;max-width:220px;margin-right:6px;padding:4px 8px;font-size:13px;height:auto';
        sel.onchange = () => { const g = findDoc(sel.dataset.id); if (!g) return; const o = { ...g.rec, tpl: sel.value || undefined }; if (!sel.value) delete o.tpl; save(g.coll, o); toast('Template saved on this document'); }; h.insertBefore(sel, b); }
      if (sel.dataset.h !== html) { sel.innerHTML = html; sel.dataset.h = html; } sel.dataset.id = id; if (sel.value !== v) sel.value = v; }
    else if (sel0) sel0.remove();
    const pk = d.querySelector('.lx-slip'), canSlip = window.LPS && LPS.can(f.coll, f.rec);
    if (canSlip && !pk) { const p = document.createElement('button'); p.type = 'button'; p.className = 'btn sm lx-slip'; p.textContent = 'Packing slip'; p.title = 'Packing slip PDF: everything on the order except prices'; p.style.marginRight = '6px'; p.onclick = () => LPS.make(p.dataset.id); h.insertBefore(p, b); }
    if (canSlip) d.querySelector('.lx-slip').dataset.id = id; else if (pk) pk.remove(); }
  new MutationObserver(ms => { for (const m of ms) { const d = m.target.closest ? m.target.closest('dialog') : null; if (d) inject(d); if (m.type === 'attributes' && m.target.tagName === 'DIALOG' && !m.target.open && m.target.id === 'dlg-f' && !document.querySelector('dialog[open]')) { /* keep docCur until next click */ } } })
    .observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });

  /* ---- app-wide settings ---- */
  function settingsDlg() { const c = cfg();
    formDlg({ title: 'Currency & dates', top: `<p class="note" style="margin-top:0">Your billing currency is used for every amount unless a document has its own currency (open the document and use <b>Currency & dates</b>). The date format is used on screens, lists and PDFs. Date boxes where you type still use your browser's calendar.</p>`,
      rows: [[{ id: 'lx-home', label: 'Billing currency', type: 'select', options: CURS.map(x => [x[0], x[0] + ' · ' + x[1]]), value: home() }, { id: 'lx-numf', label: 'Number format', type: 'select', options: NUMF, value: c.numfmt || 'en' }],
        [{ id: 'lx-datef', label: 'Date format', type: 'select', options: DATEF, value: c.datefmt || 'auto' }, { id: 'lx-week', label: 'Week starts on', type: 'select', options: [['sun', 'Sunday'], ['mon', 'Monday']], value: c.weekStart || 'sun' }]],
      html: `<p class="note" id="lx-sample"></p>${docList()}`,
      after: () => { const upd = () => { const save0 = { ...cfg() }; const S = gS(); S.cfg = { ...S.cfg, cur: $('f-lx-home').value, numfmt: $('f-lx-numf').value, datefmt: $('f-lx-datef').value }; const t = `Example: ${money(1234.5, $('f-lx-home').value)} · ${date(new Date(2026, 11, 31))}`; S.cfg = save0; $('lx-sample').textContent = t; };
        ['f-lx-home', 'f-lx-numf', 'f-lx-datef'].forEach(i => $(i).addEventListener('change', upd)); upd(); },
      onSave: v => { saveCfg({ cur: v['lx-home'], numfmt: v['lx-numf'], datefmt: v['lx-datef'], weekStart: v['lx-week'] }); if (typeof audit === 'function') audit('Currency and date settings changed', `${v['lx-home']} · ${v['lx-datef']}`); toast('Saved'); if (typeof render === 'function') try { render(); } catch (e) { } } }); }
  function docList() { const S = gS(); if (!S) return ''; const all = []; for (const k of billColls()) for (const r of Object.values(S[k])) all.push({ k, r, d: r.date || r.at || r.issued || (r.t != null ? (() => { const x = new Date(typeof r.t === 'number' ? r.t : String(r.t)); return isNaN(x) ? '' : x.toISOString().slice(0, 10); })() : '') });
    if (!all.length) return ''; all.sort((a, b) => String(b.d).localeCompare(String(a.d)));
    const row = x => `<tr data-q="${esc(((COLL[x.k] || x.k) + ' ' + (x.r.no || x.r.num || '') + ' ' + (x.r.custName || x.r.name || x.r.patientName || '')).toLowerCase())}"><td>${esc(COLL[x.k] || x.k)}</td><td>${esc(x.r.no || x.r.num || '')}</td><td>${esc(x.d ? fmtDate(String(x.d).slice(0, 10)) : '')}</td><td>${esc(String(x.r.cur || home()).toUpperCase())}</td><td style="white-space:nowrap"><button type="button" class="btn sm" data-a="lxmeta" data-id="${esc(x.r.id)}">Change</button>${window.LPS && LPS.can(x.k, x.r) ? ` <button type="button" class="btn sm" data-a="lxslip" data-id="${esc(x.r.id)}" title="Packing slip: everything except prices">Packing slip</button>` : ''}</td></tr>`;
    return `<div style="grid-column:1/-1"><h3 style="margin:12px 0 4px;font-size:14px">Change one document's currency or dates</h3><input id="lx-dq" placeholder="Search by number, type or name" style="width:100%;margin-bottom:6px" oninput="const q=this.value.toLowerCase();this.nextElementSibling.querySelectorAll('tr[data-q]').forEach(t=>t.hidden=q&&!t.dataset.q.includes(q))">
      <div class="tw lx-no" style="max-height:240px;overflow:auto"><table><thead><tr><th>Type</th><th>No.</th><th>Date</th><th>Currency</th><th></th></tr></thead><tbody>${all.slice(0, 300).map(row).join('')}</tbody></table></div></div>`; }
  ACTS().lxsettings = settingsDlg;
  const GLOBE = '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>';
  function mount() { if (document.getElementById('hd-locale')) return true; const ref = document.getElementById('hd-display'); if (!ref) return false;
    ref.insertAdjacentHTML('afterend', `<button type="button" class="hb" id="hd-locale" title="Currency and dates" aria-label="Currency and dates"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${GLOBE}</svg></button>`);
    document.getElementById('hd-locale').onclick = settingsDlg; return true; }
  let tries = 0; (function tick() { if (!mount() && tries++ < 40) setTimeout(tick, 250); })();
  window.LXL = { curDoc: () => (last && (Date.now() - last.t < 10000 || document.querySelector('dialog[open] .lx-meta[data-id="' + last.id + '"]')) ? findDoc(last.id) : null), billColls, money, date, sym, home, active, CURS, findDoc, setDoc: c => { docCur = c && String(c).toUpperCase() !== home() ? String(c).toUpperCase() : ''; } };
})();
