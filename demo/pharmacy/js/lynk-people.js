/* Lynk people: one person, wherever they appear.
   The same person often sits in more than one list (a CRM lead who became a customer, a vendor who is also a contact,
   an employee who is also a patient). This finds them by matching email or phone, lets you link them as one person,
   and keeps linked records' contact details (email, phone, address) the same: change it in one list and the others follow.
   Records are never merged or deleted, so invoices, charts and history stay exactly where they were. */
(function () {
  if (window.LPEOPLE) return;
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const has = c => typeof S !== 'undefined' && S[c] && typeof S[c] === 'object';
  const newId = () => (typeof uid === 'function' ? uid() : Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
  const nm = r => r ? (r.name || [r.first || r.firstName || r.fname, r.last || r.lastName || r.lname].filter(Boolean).join(' ') || r.company || r.email || '(no name)') : '';
  const EMAIL = ['email', 'apEmail', 'contactEmail', 'orderEmail'], PHONE = ['mobile', 'cell', 'phone', 'phone1', 'tel', 'sms'];
  const emailOf = r => { for (const k of EMAIL) if (r[k] && /@/.test(r[k])) return String(r[k]).trim().toLowerCase(); return ''; };
  const phoneOf = r => { for (const k of PHONE) { const d = String(r[k] || '').replace(/\D/g, ''); if (d.length >= 7) return d.slice(-10); } return ''; };
  /* contact details that linked records share */
  const SHARED = ['email', 'phone', 'mobile', 'cell', 'address', 'addr', 'street', 'city', 'prov', 'province', 'state', 'postal', 'zip', 'country'];

  function lists() {
    const A = window.LMAIL && LMAIL.AUDS ? LMAIL.AUDS() : [];
    const seen = new Set(); return A.filter(a => has(a.col) && !seen.has(a.col) && seen.add(a.col));
  }
  function everyone() {
    const out = [];
    for (const a of lists()) for (const r of Object.values(S[a.col])) {
      if (!r || r.deleted || r._del) continue;
      out.push({ col: a.col, list: a.n, kind: a.kind, id: r.id, r, name: nm(r), email: emailOf(r), phone: phoneOf(r) });
    }
    return out;
  }
  /* group records: same link id, same email or same phone (union-find) */
  function groups() {
    const P = everyone(), up = P.map((_, i) => i);
    const find = i => up[i] === i ? i : (up[i] = find(up[i]));
    const join = (i, j) => { i = find(i); j = find(j); if (i !== j) up[j] = i; };
    const by = {};
    P.forEach((p, i) => { for (const k of [p.r.pid && 'p:' + p.r.pid, p.email && 'e:' + p.email]) if (k) { if (k in by) join(by[k], i); else by[k] = i; } });
    /* a shared phone (a clinic's front desk, a care home) is not enough on its own: the names must match too */
    const toks = p => new Set(String(p.name).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !/^(inc|ltd|llc|the|and|pharmacy|clinic|corp|co)$/.test(w)));
    const ph = {}; P.forEach((p, i) => { if (p.phone) (ph[p.phone] = ph[p.phone] || []).push(i); });
    for (const ids of Object.values(ph)) for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
      const A = toks(P[ids[a]]), B = toks(P[ids[b]]); let n = 0; for (const w of A) if (B.has(w)) n++;
      if (n >= Math.min(2, A.size, B.size) && n > 0) join(ids[a], ids[b]);
    }
    const G = {}; P.forEach((p, i) => (G[find(i)] = G[find(i)] || []).push(p));
    return Object.values(G).map(m => {
      const pids = new Set(m.map(x => x.r.pid || '')); const linked = m.length > 1 && pids.size === 1 && !pids.has('');
      const cols = new Set(m.map(x => x.col));
      return { m, linked, multi: m.length > 1, dupSameList: cols.size < m.length, name: (m.find(x => x.kind !== 'lead') || m[0]).name };
    }).sort((a, b) => (b.multi - a.multi) || (a.linked - b.linked) || a.name.localeCompare(b.name));
  }
  const saveRaw = (col, r) => { busy = true; try { (window.__lpOrigSave || save)(col, r); } finally { busy = false; } };
  /* link records as one person: same link id, and fill in details one record has and another is missing */
  function link(members) {
    const pid = (members.find(x => x.r.pid) || {}).r?.pid || newId();
    const fill = {};
    for (const k of SHARED) for (const x of members) if (x.r[k] && !fill[k]) fill[k] = x.r[k];
    for (const x of members) {
      const r = { ...S[x.col][x.id], pid };
      for (const k of SHARED) if (!r[k] && fill[k] && (k in r || ['email', 'phone'].includes(k))) r[k] = fill[k];
      saveRaw(x.col, r);
    }
  }
  function unlink(members) { for (const x of members) { const r = { ...S[x.col][x.id] }; delete r.pid; saveRaw(x.col, r); } }

  /* keep linked records' contact details the same */
  let busy = false;
  function wrapSave() {
    if (typeof save !== 'function' || window.__lpOrigSave) return;
    const orig = save; window.__lpOrigSave = orig;
    const wrapped = function (col, o) {
      const before = has(col) && o && o.id ? S[col][o.id] : null;
      const res = orig.apply(this, arguments);
      if (busy || !o || !before || !before.pid) return res;
      try {
        const changed = SHARED.filter(k => k in o && String(o[k] || '') !== String(before[k] || '') && o[k]);
        if (!changed.length) return res;
        const done = [];
        for (const a of lists()) for (const r of Object.values(S[a.col])) {
          if (!r || r.pid !== before.pid || (a.col === col && r.id === o.id)) continue;
          const n = { ...r }; let any = false;
          for (const k of changed) if ((k in r || ['email', 'phone'].includes(k)) && r[k] !== o[k]) { n[k] = o[k]; any = true; }
          if (any) { saveRaw(a.col, n); done.push(a.n); }
        }
        if (done.length && typeof toast === 'function') toast('Also updated in ' + [...new Set(done)].join(', '));
      } catch (e) { }
      return res;
    };
    try { save = wrapped; } catch (e) { window.save = wrapped; }
  }

  /* ---------- the All people window ---------- */
  let dlg, filt = 'multi', q = '';
  function open() {
    wrapSave();
    if (!lists().length) return typeof toast === 'function' && toast('No people yet');
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'lp-dlg'; dlg.className = 'lp-dlg'; dlg.setAttribute('aria-labelledby', 'lp-h');
      dlg.innerHTML = `<div class="lp-top"><h2 id="lp-h">All people</h2><button type="button" class="btn sm" data-lp="close" aria-label="Close">✕</button></div>
        <p class="note">Everyone in ${E(lists().map(a => a.n).join(', '))}, matched by email or phone. <b>Link</b> records that are the same person: their email, phone and address then stay the same in every list. Nothing is merged or deleted, so each list keeps its own history.</p>
        <div class="row lp-bar"><input id="lp-q" type="search" placeholder="Search name, email or phone" aria-label="Search people"><select id="lp-f" aria-label="Show"><option value="multi">In more than one place</option><option value="sugg">Not linked yet</option><option value="linked">Linked</option><option value="all">Everyone</option></select><span class="sp"></span><button type="button" class="btn sm p" data-lp="linksel">Link selected as one person</button></div>
        <div id="lp-body"></div>`;
      document.body.append(dlg);
      dlg.addEventListener('click', e => {
        const b = e.target.closest('[data-lp]'); if (!b) return; const k = b.dataset.lp, G = dlg._G || [];
        if (k === 'close') return dlg.close();
        if (k === 'link') { link(G[+b.dataset.g].m); draw(); return typeof toast === 'function' && toast('Linked as one person'); }
        if (k === 'unlink') { unlink(G[+b.dataset.g].m); draw(); return typeof toast === 'function' && toast('Unlinked'); }
        if (k === 'linksel') {
          const sel = [...dlg.querySelectorAll('[data-lpc]:checked')].flatMap(c => G[+c.dataset.lpc].m);
          if (sel.length < 2) return typeof toast === 'function' && toast('Tick two or more people to link');
          link(sel); draw(); return typeof toast === 'function' && toast('Linked as one person');
        }
      });
      dlg.addEventListener('input', e => { if (e.target.id === 'lp-q') { q = e.target.value.trim().toLowerCase(); draw(); } });
      dlg.addEventListener('change', e => { if (e.target.id === 'lp-f') { filt = e.target.value; draw(); } });
    }
    $('lp-f').value = filt; $('lp-q').value = q; draw(); dlg.showModal();
  }
  function draw() {
    const all = groups(); dlg._G = all;
    const qd = q.replace(/\D/g, '');
    const show = all.map((g, i) => [g, i]).filter(([g]) =>
      (filt === 'all' || (filt === 'multi' && g.multi) || (filt === 'sugg' && g.multi && !g.linked) || (filt === 'linked' && g.linked)) &&
      (!q || g.m.some(x => x.name.toLowerCase().includes(q) || x.email.includes(q) || (qd.length >= 3 && x.phone.includes(qd)))));
    const nMulti = all.filter(g => g.multi).length, nSugg = all.filter(g => g.multi && !g.linked).length;
    $('lp-body').innerHTML = `<p class="note" style="margin:4px 0 8px">${all.length} people · ${nMulti} in more than one place · <b>${nSugg}</b> not linked yet</p>` + (show.length ? `<div class="tw scroll"><table class="lp-t nosort"><thead><tr><th style="width:28px"></th><th>Person</th><th>Email</th><th>Phone</th><th>Appears in</th><th></th></tr></thead><tbody>${show.slice(0, 400).map(([g, i]) => {
      const x = g.m[0], em = [...new Set(g.m.map(y => y.email).filter(Boolean))], ph = [...new Set(g.m.map(y => y.r.mobile || y.r.phone || y.r.cell || '').filter(Boolean))];
      return `<tr><td><input type="checkbox" data-lpc="${i}" aria-label="Select ${E(g.name)}"></td><td><b>${E(g.name)}</b>${g.m.length > 1 && new Set(g.m.map(y => y.name.toLowerCase())).size > 1 ? `<div class="note">also: ${E([...new Set(g.m.map(y => y.name))].filter(n => n !== g.name).join(', '))}</div>` : ''}</td>
        <td>${E(em.join(', ')) || '—'}${em.length > 1 ? ' <span class="lp-w">different</span>' : ''}</td><td>${E(ph.join(', ')) || '—'}</td>
        <td>${g.m.map(y => `<span class="lp-chip">${E(y.list)}</span>`).join(' ')}${g.dupSameList ? ' <span class="lp-w">twice in one list</span>' : ''}</td>
        <td style="text-align:right">${g.linked ? `<span class="lp-ok">Linked</span> <button type="button" class="btn sm" data-lp="unlink" data-g="${i}">Unlink</button>` : g.multi ? `<button type="button" class="btn sm p" data-lp="link" data-g="${i}">Link</button>` : ''}</td></tr>`;
    }).join('')}</tbody></table></div>${show.length > 400 ? `<p class="note">Showing the first 400. Search to narrow it down.</p>` : ''}` : `<p class="note">${filt === 'sugg' ? 'Nobody left to link.' : 'Nobody matches.'}</p>`);
  }

  /* an "All people" button on the pages that list people */
  const PAGES = ['crm', 'mail', 'customers', 'vendors', 'contacts', 'patients', 'clients', 'staff', 'employees'];
  function addButtons() {
    for (const p of PAGES) {
      const sec = $('v-' + p); if (!sec || sec.hidden) continue;
      const head = sec.querySelector('.head'); if (!head || head.querySelector('.lp-btn')) continue;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn lp-btn'; b.textContent = 'All people'; b.title = 'Everyone in every list, matched and linked';
      b.addEventListener('click', open);
      const sp = head.querySelector('.sp'); sp ? sp.after(b) : head.append(b);
    }
  }
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(() => { wrapSave(); addButtons(); }, 60); };
  const start = () => { const main = document.querySelector('main'); if (main) new MutationObserver(later).observe(main, { childList: true, subtree: true }); addEventListener('hashchange', later); later(); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();

  const css = document.createElement('style');
  css.textContent = `.lp-dlg{width:min(1100px,96vw);max-height:90vh;border:0;border-radius:16px;padding:20px 22px;box-shadow:0 20px 60px rgba(0,0,0,.25);background:var(--card,#fff);color:inherit}
.lp-dlg::backdrop{background:rgba(15,23,42,.45)}.lp-top{display:flex;align-items:center;justify-content:space-between}.lp-top h2{margin:0}
.lp-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}.lp-bar input{flex:1;min-width:220px;width:auto}.lp-bar select{width:auto;flex:0 0 auto}.lp-bar .sp{flex:0}
.lp-chip{display:inline-block;padding:2px 8px;border-radius:999px;background:var(--bg2,rgba(13,89,97,.08));font-size:12px;margin:1px 0;white-space:nowrap}
.lp-w{display:inline-block;padding:1px 7px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:11px}.lp-ok{color:#047857;font-weight:600;font-size:13px;margin-right:6px}
@media (max-width:760px){.lp-dlg{width:100vw;max-width:100vw;height:100vh;max-height:100vh;border-radius:0}}`;
  document.head.append(css);
  window.LPEOPLE = { open, groups, link, unlink };
})();
