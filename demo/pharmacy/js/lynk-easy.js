/* Lynk Easy start: help for people who are brand new to the app. Shared by Supply, Books, Pharmacy, Clinic and Sign.
   Each app sets window.EZ_APP before this file loads (see the end of the app's own config block).
   - Welcome: three questions on first use, then sets up a simpler menu
   - Getting started checklist on the home page; ticks itself off
   - Practice mode: a sample business to try things on; nothing is saved
   - Essentials / Everything menu, plain names with the official term underneath
   - A short tip at the top of each page, help panel for each page, "?" tips on hard fields
   - Helpful empty pages, larger text and buttons, plain error messages, Undo after deletes
   - Search finds pages and actions too (hooked into Ctrl K)
   Preferences live in this browser only (localStorage), per app. */
(function () {
  'use strict';
  const C = window.EZ_APP; if (!C) return;
  const qs = new URLSearchParams(location.search);
  if (qs.get('t') || qs.get('kiosk') || qs.get('guest')) return; /* external signer pages, kiosks */
  const KEY = 'ez:' + C.app;
  const P = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch (e) { return {} } })();
  const put = o => { Object.assign(P, o); try { localStorage.setItem(KEY, JSON.stringify(P)) } catch (e) { } };
  if (P.tips === undefined) P.tips = true;
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $i = id => document.getElementById(id);
  const el = (tag, attrs, html) => { const e = document.createElement(tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; };
  const act = n => (typeof ACT === 'object' && typeof ACT[n] === 'function') ? ACT[n] : null;
  const say = m => { try { toast(m) } catch (e) { } };
  const route = () => { const s = document.querySelector('main > section:not([hidden])'); return s ? s.id.replace(/^v-/, '') : location.hash.slice(1); };
  const pageKey = () => { const cur = document.querySelector('#nav a[aria-current="page"]'); if (cur && cur.getAttribute('href').length > 1) return cur.getAttribute('href').slice(1); const hk = location.hash.slice(1); return hk && (document.querySelector(`#nav a[href="#${CSS.escape(hk)}"]`) || (C.tips && C.tips[hk])) ? hk : route(); };
  const go = x => { if (typeof x === 'function') { x(); return; } if (typeof x === 'string') { if (x[0] === '#') location.hash = x.slice(1); else { const f = act(x); f ? f() : (location.hash = x); } } closeHelp(); };
  const navLinks = () => [...document.querySelectorAll('#nav a[href^="#"]')];
  const navName = k => { const a = document.querySelector(`#nav a[href="#${CSS.escape(k)}"]`); if (!a) return (C.names && C.names[k]) || k; const s = a.querySelector('span'); return (s ? (s.dataset.ezo ? s.firstChild.textContent : s.textContent) : a.textContent).trim(); };
  const ICON = { help: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.5h.01"/></svg>' };

  /* ---------- styles ---------- */
  document.head.appendChild(el('style', {}, `
  .ez-tip{display:flex;gap:12px;align-items:flex-start;background:#eef6ff;border:1px solid #c9def5;color:#173a5e;border-radius:12px;padding:12px 14px;margin:0 0 16px;font-size:14.5px;line-height:1.45}
  .ez-tip b{display:block;font-size:15px;margin-bottom:2px}.ez-tip .ez-sp{flex:1}.ez-tip .ez-acts{display:flex;gap:6px;flex-wrap:wrap;flex:none}
  .ez-tip svg{flex:none;margin-top:2px;color:#2563a8}
  .ez-b{font:inherit;font-size:14px;border:1px solid #b8cde3;background:#fff;color:#173a5e;border-radius:8px;padding:7px 12px;cursor:pointer;min-height:36px}
  .ez-b:hover{background:#f3f8fe}.ez-b.p{background:#0d6efd;border-color:#0d6efd;color:#fff}.ez-b.p:hover{background:#0b5ed7}.ez-b.l{border-color:transparent;background:transparent;text-decoration:underline}
  .ez-ck{background:#fff;border:1px solid #d6dde6;border-radius:14px;padding:16px 18px;margin:0 0 18px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
  .ez-ck h2{margin:0;font-size:19px}.ez-ck .ez-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.ez-ck .ez-sp{flex:1}
  .ez-bar{height:8px;background:#e6ebf1;border-radius:6px;overflow:hidden;margin:10px 0 12px}.ez-bar i{display:block;height:100%;background:#15935a;border-radius:6px}
  .ez-steps{list-style:none;margin:0;padding:0;display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
  .ez-steps li{display:flex;gap:10px;align-items:center;border:1px solid #e1e6ec;border-radius:10px;padding:10px 12px;cursor:pointer;background:#fbfcfd}
  .ez-steps li:hover{border-color:#9fc0e4;background:#f5f9fe}.ez-steps li.done{opacity:.65}.ez-steps li.done .ez-t{text-decoration:line-through}
  .ez-steps .ez-dot{flex:none;width:24px;height:24px;border-radius:50%;border:2px solid #9aa8b6;display:grid;place-items:center;font-size:13px;font-weight:700;color:#fff}
  .ez-steps li.done .ez-dot{background:#15935a;border-color:#15935a}.ez-steps .ez-t{font-weight:600;font-size:14.5px}.ez-steps small{display:block;color:#5b6876;font-size:12.5px;font-weight:400}
  body.ez-ess #nav a.ez-x{display:none!important} body.ez-ess #nav .ez-xg{display:none!important}
  #nav span small.ez-o{display:block;font-size:11px;opacity:.7;font-weight:400;line-height:1.2;margin-top:1px}
  .ez-navsw{display:flex;gap:4px;margin:4px 10px 10px;padding:3px;background:rgba(127,127,127,.12);border-radius:9px}
  .ez-navsw button{flex:1;font:inherit;font-size:12.5px;border:0;background:transparent;color:inherit;padding:6px 4px;border-radius:7px;cursor:pointer}
  .ez-navsw button[aria-pressed="true"]{background:#fff;color:#14263a;font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.12)}
  .ez-q{display:inline-grid;place-items:center;width:18px;height:18px;margin-left:5px;border-radius:50%;border:1px solid #8aa6c4;background:#fff;color:#2563a8;font:700 11px/1 system-ui,sans-serif;cursor:help;vertical-align:middle;padding:0}
  .ez-pop{position:fixed;z-index:2147483000;max-width:320px;background:#14263a;color:#fff;border-radius:10px;padding:10px 12px;font-size:13.5px;line-height:1.45;box-shadow:0 8px 24px rgba(0,0,0,.25)}
  .ez-empty{margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
  td.empty .ez-empty{font-size:14px}
  #ez-help{position:fixed;top:0;right:0;bottom:0;width:min(420px,100vw);background:#fff;color:#14263a;z-index:2147482000;box-shadow:-10px 0 30px rgba(0,0,0,.18);display:flex;flex-direction:column;transform:translateX(105%);transition:transform .18s ease}
  #ez-help.on{transform:none}#ez-help header{display:flex;align-items:center;gap:10px;padding:16px 18px;border-bottom:1px solid #e3e8ee}#ez-help header h2{margin:0;font-size:18px;flex:1}
  #ez-help .ez-in{overflow:auto;padding:16px 18px;display:grid;gap:16px;align-content:start}#ez-help h3{margin:0 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:#5b6876}
  #ez-help ol,#ez-help ul{margin:0;padding-left:20px;display:grid;gap:6px;font-size:14.5px;line-height:1.45}#ez-help .ez-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  #ez-help label.ez-sw{display:flex;align-items:center;gap:10px;font-size:14.5px;padding:4px 0;cursor:pointer}#ez-help label.ez-sw input{width:20px;height:20px}
  #ez-help video{width:100%;border-radius:10px;background:#000}
  #ez-wel{border:0;border-radius:16px;padding:0;width:min(640px,94vw);box-shadow:0 20px 60px rgba(0,0,0,.3);color:#14263a}
  #ez-wel::backdrop{background:rgba(15,30,45,.55)}#ez-wel .ez-wh{padding:22px 24px 6px}#ez-wel h2{margin:0 0 4px;font-size:23px}#ez-wel p{margin:0;color:#4a5766;font-size:15px}
  #ez-wel .ez-wb{padding:10px 24px 6px;display:grid;gap:16px;max-height:62vh;overflow:auto}#ez-wel fieldset{border:0;margin:0;padding:0}#ez-wel legend{font-weight:700;font-size:15.5px;margin-bottom:8px}
  #ez-wel .ez-opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}
  #ez-wel .ez-opts label{display:flex;gap:8px;align-items:center;border:1.5px solid #d3dbe4;border-radius:10px;padding:10px 12px;cursor:pointer;font-size:14.5px;min-height:44px}
  #ez-wel .ez-opts label:has(input:checked){border-color:#0d6efd;background:#eef5ff}#ez-wel .ez-opts input{width:18px;height:18px;flex:none}
  #ez-wel .ez-wf{display:flex;gap:8px;padding:16px 24px 22px;flex-wrap:wrap;align-items:center}#ez-wel .ez-wf .ez-sp{flex:1}
  #ez-wel .ez-b{font-size:15px;padding:10px 16px;min-height:44px}
  #ez-undo{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147482500;background:#14263a;color:#fff;border-radius:12px;padding:10px 12px 10px 16px;display:none;gap:14px;align-items:center;font-size:14.5px;box-shadow:0 10px 30px rgba(0,0,0,.3)}
  #ez-undo.on{display:flex}#ez-undo button{font:inherit;font-weight:700;border:0;border-radius:8px;padding:8px 14px;background:#ffd166;color:#14263a;cursor:pointer;min-height:38px}
  #ez-undo button.x{background:transparent;color:#cfd8e3;font-weight:400;padding:8px}
  #ez-prac{position:sticky;top:0;z-index:50;background:#f59e0b;color:#1f1300;padding:8px 14px;display:none;gap:10px;align-items:center;font-weight:600;font-size:14.5px}
  body.ez-practice #ez-prac{display:flex}#ez-prac .ez-sp{flex:1}#ez-prac button{font:inherit;font-weight:700;border:0;border-radius:8px;padding:6px 12px;background:#1f1300;color:#fff;cursor:pointer}
  body.ez-big{zoom:1.12}
  body.ez-big .btn,body.ez-big button.hb,body.ez-big .seg button,body.ez-big select,body.ez-big input:not([type=checkbox]):not([type=radio]){min-height:44px}
  body.ez-big #nav a{padding-top:10px;padding-bottom:10px}
  @media (pointer:coarse){.btn,.ez-b,.seg button,#nav a{min-height:44px}}
  .ez-hb{display:inline-flex;align-items:center;gap:6px}
  @media (prefers-color-scheme:dark){html[data-theme="dark"] .ez-tip,body.dark .ez-tip{background:#14304d;border-color:#24507c;color:#dbe9f7}}
  `));

  /* ---------- practice mode ---------- */
  let PR = null;
  const prBar = el('div', { id: 'ez-prac', role: 'status' }, `<span>Practice mode: this is a sample ${h(C.noun || 'business')}. Nothing you do here is saved, and your real records are untouched.</span><span class="ez-sp"></span><button type="button" data-ez="prac-off">Leave practice mode</button>`);
  /* a throwaway in-memory database: the app saves and reads as usual, nothing reaches your real records */
  function memDb() {
    const mem = {}, col = c => mem[c] || (mem[c] = {});
    const snap = c => ({ docs: Object.entries(col(c)).map(([id, v]) => ({ id, data: () => v })), metadata: {} });
    const q = c => ({ orderBy: () => q(c), limit: () => q(c), where: () => q(c), onSnapshot: cb => { setTimeout(() => cb(snap(c)), 0); return () => { }; }, get: async () => snap(c) });
    return { __ezmem: true, collection: q, doc: path => { const [c, id] = path.split('/'); return { set: async o => { col(c)[id] = JSON.parse(JSON.stringify(o)); }, delete: async () => { delete col(c)[id]; }, get: async () => ({ exists: !!col(c)[id], data: () => col(c)[id] }), onSnapshot: cb => { setTimeout(() => { const v = col(c)[id]; cb({ exists: !!v, data: () => v }); }, 0); return () => { }; } }; } };
  }
  async function practiceOn() {
    if (C.practice) { closeHelp(); return C.practice(); }
    if (PR) return;
    if (!await ask('Try practice mode?', `You get a sample ${C.noun || 'business'} full of example records to try things on. Nothing you do is saved, and your real records stay as they are. Leave from the orange bar at the top.`, { yes: 'Start practice', safe: true })) return;
    PR = { at: Date.now() };
    try { sessionStorage.setItem('ez:practice', '1'); } catch (e) { }
    for (const k of Object.keys(S)) { if (k === 'cfg') S.cfg = { ...S.cfg }; else if (S[k] && typeof S[k] === 'object' && !Array.isArray(S[k])) S[k] = {}; }
    db = memDb();
    try { const r = C.sample && C.sample(); if (r && r.then) await r; } catch (e) { console.warn('practice sample', e); }
    document.body.classList.add('ez-practice'); closeHelp();
    location.hash = C.home || 'home'; try { soon() } catch (e) { }
    say('Practice mode: try anything');
  }
  async function practiceOff() {
    if (!PR) return;
    if (!await ask('Leave practice mode?', 'Practice changes are thrown away and your real records are loaded again.', { yes: 'Leave practice', safe: true })) return;
    try { sessionStorage.removeItem('ez:practice'); } catch (e) { }
    document.body.classList.remove('ez-practice'); PR = null; say('Loading your real records…');
    setTimeout(() => location.reload(), 300);
  }

  /* ---------- undo after deletes ---------- */
  let UB = null, UT = 0;
  const undoBar = el('div', { id: 'ez-undo', role: 'status', 'aria-live': 'polite' }, '<span id="ez-undo-t"></span><button type="button" data-ez="undo">Undo</button><button type="button" class="x" data-ez="undo-x" aria-label="Dismiss">✕</button>');
  const SKIP_UNDO = new Set(['audit', 'uxtodo', 'logs', 'notifs']);
  if (typeof del === 'function' && typeof save === 'function') {
    const _del = del;
    del = function (col, id) {
      const was = S[col] && S[col][id] ? JSON.parse(JSON.stringify(S[col][id])) : null;
      const r = _del.apply(this, arguments);
      if (was && !SKIP_UNDO.has(col)) {
        if (!UB || Date.now() - UB.at > 1500) UB = { at: Date.now(), items: [] };
        UB.at = Date.now(); UB.items.push([col, was]);
        const n = UB.items.length; $i('ez-undo-t').textContent = n === 1 ? `Deleted ${C.words && C.words[col] || 'a record'}.` : `Deleted ${n} records.`;
        undoBar.classList.add('on'); clearTimeout(UT); UT = setTimeout(() => undoBar.classList.remove('on'), 9000);
      }
      return r;
    };
  }
  function undo() {
    if (!UB) return; const items = UB.items; UB = null; undoBar.classList.remove('on');
    for (const [col, o] of items) { try { save(col, o) } catch (e) { } }
    say(items.length === 1 ? 'Restored' : `Restored ${items.length} records`);
    try { if (typeof audit === 'function') audit('Undo delete', items.length + ' record(s) restored'); } catch (e) { }
  }

  /* ---------- plain error messages ---------- */
  const PLAIN = [
    [/failed to fetch|networkerror|load failed|network request failed|err_internet/i, 'You seem to be offline. Your changes are kept on this computer and sent when the connection comes back.'],
    [/quota|out of space/i, 'This browser is out of storage space. Export or clear old files from Setup, then try again.'],
    [/permission|not allowed|forbidden|403/i, 'Your account is not allowed to do that. Ask the account owner to change your role.'],
    [/401|unauthor|session expired|sign in/i, 'You have been signed out. Sign in again; nothing you saved is lost.'],
    [/timeout|timed out/i, 'That took too long. Check your internet connection and try again.'],
    [/is not a function|undefined|null|cannot read|unexpected token|syntaxerror|typeerror/i, 'Something went wrong on this screen. Your saved records are safe. Try again, or reload the page.']
  ];
  const plain = m => { for (const [re, t] of PLAIN) if (re.test(m)) return t; return null; };
  let lastErr = 0;
  const friendly = m => { if (Date.now() - lastErr < 4000) return; lastErr = Date.now(); say(m); };
  addEventListener('error', e => { if (!e.message || /ResizeObserver|Script error/i.test(e.message)) return; friendly(plain(e.message) || 'Something went wrong on this screen. Your saved records are safe. Try again, or reload the page.'); });
  addEventListener('unhandledrejection', e => { const m = String(e.reason && (e.reason.message || e.reason) || ''); if (!m || /abort/i.test(m)) return; friendly(plain(m) || 'Something did not finish. Your saved records are safe. Try again.'); });
  function watchToast() {
    const t = $i('toast'); if (!t || t.dataset.ez) return; t.dataset.ez = '1'; let busy = false;
    new MutationObserver(() => { if (busy) return; const m = t.textContent || ''; if (!/^(could not|error|failed)/i.test(m) || m.includes(' — ')) return; const p = plain(m); if (!p) return; busy = true; t.textContent = m.replace(/:.*$/, '') + ' — ' + p; busy = false; }).observe(t, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- welcome ---------- */
  const TYPES = C.types || [];
  function welcome(again) {
    if ($i('ez-wel')) return;
    const d = el('dialog', { id: 'ez-wel', 'aria-labelledby': 'ez-wel-h' });
    const opt = (name, v, t, on) => `<label><input type="radio" name="${name}" value="${h(v)}" ${on ? 'checked' : ''}> ${h(t)}</label>`;
    d.innerHTML = `<form method="dialog"><div class="ez-wh"><h2 id="ez-wel-h">Welcome to ${h(C.name)}</h2><p>Three quick questions so we can set things up for you. You can change any of this later from the Help button.</p></div>
      <div class="ez-wb">
        ${TYPES.length ? `<fieldset><legend>${h(C.typeQ || 'What kind of business are you?')}</legend><div class="ez-opts">${TYPES.map((t, i) => opt('ez-type', t[0], t[1], (P.type || TYPES[0][0]) === t[0])).join('')}</div></fieldset>` : ''}
        <fieldset><legend>How many people will use ${h(C.name)}?</legend><div class="ez-opts">${[['1', 'Just me'], ['2', '2 to 5'], ['6', '6 to 20'], ['21', 'More than 20']].map(([v, t]) => opt('ez-staff', v, t, (P.staff || '1') === v)).join('')}</div></fieldset>
        <fieldset><legend>Are you moving from another program?</legend><div class="ez-opts">${[['no', 'No, starting fresh'], ['yes', 'Yes, bring my records over']].map(([v, t]) => opt('ez-move', v, t, (P.moving || 'no') === v)).join('')}</div></fieldset>
        <fieldset><legend>How much do you want to see at first?</legend><div class="ez-opts">${opt('ez-mode', 'ess', 'Just the essentials (recommended)', (P.mode || 'ess') === 'ess')}${opt('ez-mode', 'all', 'Everything', P.mode === 'all')}</div></fieldset>
      </div>
      <div class="ez-wf"><button type="button" class="ez-b l" data-ez="wel-skip">Skip</button><span class="ez-sp"></span>${C.sample || C.practice ? '<button type="button" class="ez-b" data-ez="wel-prac">Try with sample data first</button>' : ''}<button type="submit" class="ez-b p" data-ez="wel-go">Set it up for me</button></div></form>`;
    document.body.appendChild(d);
    const val = n => (d.querySelector(`input[name="${n}"]:checked`) || {}).value;
    const finish = how => {
      const o = { welcomed: Date.now(), type: val('ez-type') || P.type || '', staff: val('ez-staff') || '1', moving: val('ez-move') || 'no', mode: val('ez-mode') || 'ess' };
      if (how === 'skip') { put({ welcomed: Date.now() }); } else put(o);
      d.close(); d.remove(); applyMenu();
      if (how === 'prac') return practiceOn();
      if (how === 'go') { say('All set. Your getting started list is on the ' + navName(C.home || 'home') + ' page.'); if (P.moving === 'yes' && C.import) go(C.import); else location.hash = C.home || 'home'; }
    };
    d.addEventListener('click', e => { const b = e.target.closest('[data-ez]'); if (!b) return; e.preventDefault(); finish(b.dataset.ez === 'wel-skip' ? 'skip' : b.dataset.ez === 'wel-prac' ? 'prac' : 'go'); });
    d.addEventListener('cancel', e => { e.preventDefault(); finish('skip'); });
    d.showModal();
  }

  /* ---------- menu: essentials / everything, plain names ---------- */
  const essList = () => { const t = TYPES.find(x => x[0] === P.type) || TYPES[0]; return new Set([...(t && t[2] || C.ess || []), ...(C.always || [])]); };
  function applyMenu() {
    const nav = $i('nav'); if (!nav) return;
    const ess = P.mode !== 'all';
    document.body.classList.toggle('ez-ess', ess);
    document.body.classList.toggle('ez-big', !!P.big);
    const keep = essList(), cur = route(), hk = location.hash.slice(1);
    for (const a of navLinks()) {
      const k = a.getAttribute('href').slice(1);
      a.classList.toggle('ez-x', !keep.has(k) && k !== cur && k !== hk);
      const pn = C.plain && C.plain[k], s = a.querySelector('span');
      if (pn && s && !s.dataset.ezo) { const off = s.textContent.trim(); if (off !== pn) { s.dataset.ezo = off; s.innerHTML = `${h(pn)}<small class="ez-o">${h(off)}</small>`; a.title = pn + ' (' + off + ')'; } }
    }
    for (const g of nav.querySelectorAll('.ng')) { const ls = [...g.querySelectorAll('a[href^="#"]')]; g.classList.toggle('ez-xg', ls.length > 0 && ls.every(a => a.classList.contains('ez-x'))); }
    let sw = $i('ez-navsw');
    if (!sw) { sw = el('div', { id: 'ez-navsw', class: 'ez-navsw', role: 'group', 'aria-label': 'Menu size' }, '<button type="button" data-ez="m-ess">Essentials</button><button type="button" data-ez="m-all">Everything</button>'); nav.parentNode.insertBefore(sw, nav); }
    sw.children[0].setAttribute('aria-pressed', String(ess)); sw.children[1].setAttribute('aria-pressed', String(!ess));
    sw.title = ess ? `Showing the ${keep.size} pages most people use first. Pick Everything to see all of them.` : 'Showing every page';
  }

  /* ---------- page tip, checklist, help button ---------- */
  const tipFor = k => (C.tips && C.tips[k]) || (typeof HELP === 'object' && HELP[k] && HELP[k][0]) || '';
  const stepsFor = k => (C.help && C.help[k]) || (typeof HELP === 'object' && HELP[k] && HELP[k].slice(1)) || [];
  function stepState() { return (C.steps || []).filter(s => !s.when || s.when(P)).map(s => { let d = false; try { d = !!s.done() } catch (e) { } return { ...s, d }; }); }
  function checklistHTML() {
    if (P.ckHide) return '';
    const st = stepState(); if (!st.length) return '';
    const n = st.filter(s => s.d).length, pct = Math.round(n / st.length * 100);
    if (n === st.length && P.ckDone) return '';
    return `<section class="ez-ck" aria-label="Getting started"><div class="ez-top"><div><h2>${n === st.length ? 'You are all set up 🎉' : 'Getting started'}</h2><small>${n} of ${st.length} done${n < st.length ? ' · pick any step to do it now' : ''}</small></div><span class="ez-sp"></span>
      ${C.sample || C.practice ? '<button type="button" class="ez-b" data-ez="prac">Practice mode</button>' : ''}<button type="button" class="ez-b" data-ez="help">Help</button><button type="button" class="ez-b l" data-ez="${n === st.length ? 'ck-done' : 'ck-hide'}">${n === st.length ? 'Close' : 'Hide this list'}</button></div>
      <div class="ez-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Setup progress"><i style="width:${pct}%"></i></div>
      <ul class="ez-steps">${st.map((s, i) => `<li class="${s.d ? 'done' : ''}" data-ez="step" data-i="${i}" tabindex="0" role="button"><span class="ez-dot" aria-hidden="true">${s.d ? '✓' : ''}</span><span><span class="ez-t">${h(s.t)}</span>${s.sub ? `<small>${h(s.sub)}</small>` : ''}</span></li>`).join('')}</ul></section>`;
  }
  let lastHost = '';
  function renderHost() {
    const main = document.querySelector('main'); if (!main) return;
    let host = $i('ez-host'); if (!host) { host = el('div', { id: 'ez-host' }); main.insertBefore(host, main.firstChild); }
    const k = pageKey(); const tip = P.tips && !(P.seen || {})[k] ? tipFor(k) : '';
    const html = (k === (C.home || 'home') && !document.querySelector('main.has-inpage') ? checklistHTML() : '') + (tip ? `<div class="ez-tip" role="note">${ICON.help}<div class="ez-sp"><b>${h(navName(k))}</b>${h(tip)}</div><div class="ez-acts"><button type="button" class="ez-b" data-ez="help">More help</button><button type="button" class="ez-b l" data-ez="tip-ok" data-k="${h(k)}">Got it</button></div></div>` : '');
    if (html !== lastHost) { host.innerHTML = html; lastHost = html; }
  }
  function addHelpButton() {
    if ($i('ez-hb')) return;
    const b = el('button', { type: 'button', class: 'hb ez-hb', id: 'ez-hb', title: 'Help for this page (F1)', 'aria-label': 'Help' }, ICON.help + '<span>Help</span>');
    b.addEventListener('click', () => openHelp());
    const old = $i('hd-help'); if (old) { old.replaceWith(b); return; }
    const tools = document.querySelector('header.top .tools') || document.querySelector('header.top .brand');
    if (!tools) return;
    const before = tools.querySelector('#role-sel, #sync, select'); before && before.parentNode === tools ? tools.insertBefore(b, before) : tools.appendChild(b);
  }

  /* ---------- help panel ---------- */
  const panel = el('aside', { id: 'ez-help', 'aria-label': 'Help', 'aria-hidden': 'true' });
  let videoOK = null;
  function probeVideo() { if (videoOK !== null || !C.video) return; videoOK = false; const u = '../../videos/' + C.video + '-tour.mp4'; fetch(u, { method: 'HEAD' }).then(r => { videoOK = r.ok && /video/.test(r.headers.get('content-type') || '') ? u : false; }).catch(() => { }); }
  function openHelp() {
    const k = pageKey(), tip = tipFor(k), steps = stepsFor(k), terms = Object.keys(C.glossary || {}).filter(t => (document.querySelector('main > section:not([hidden])') || document.body).textContent.toLowerCase().includes(t.toLowerCase())).slice(0, 8);
    panel.innerHTML = `<header><h2>Help: ${h(navName(k))}</h2><button type="button" class="ez-b" data-ez="help-x" aria-label="Close help">Close</button></header><div class="ez-in">
      ${tip ? `<div><h3>What this page is for</h3><p style="margin:0;font-size:14.5px;line-height:1.5">${h(tip)}</p></div>` : ''}
      ${steps.length ? `<div><h3>How to</h3><ol>${steps.map(s => `<li>${h(s)}</li>`).join('')}</ol></div>` : ''}
      ${terms.length ? `<div><h3>Words on this page</h3><ul>${terms.map(t => `<li><b>${h(t)}</b>: ${h(C.glossary[t])}</li>`).join('')}</ul></div>` : ''}
      ${videoOK ? `<div><h3>Video tour</h3><video src="${h(videoOK)}" controls preload="none" poster="${h(videoOK.replace('-tour.mp4', '-poster.jpg'))}"></video></div>` : ''}
      <div><h3>Get going</h3><div class="ez-grid"><button type="button" class="ez-b" data-ez="ck-show">Getting started list</button>${C.sample || C.practice ? '<button type="button" class="ez-b" data-ez="prac">Practice mode</button>' : ''}<button type="button" class="ez-b" data-ez="find">Search pages &amp; actions</button><button type="button" class="ez-b" data-ez="wel">Welcome questions</button>${(C.extra || []).map((x, i) => `<button type="button" class="ez-b" data-ez="extra" data-i="${i}">${h(x[0])}</button>`).join('')}</div></div>
      <div><h3>Make it easier to use</h3>
        <label class="ez-sw"><input type="checkbox" data-ez="o-ess" ${P.mode !== 'all' ? 'checked' : ''}> Short menu (essentials only)</label>
        <label class="ez-sw"><input type="checkbox" data-ez="o-tips" ${P.tips ? 'checked' : ''}> Show a tip at the top of each page</label>
        <label class="ez-sw"><input type="checkbox" data-ez="o-big" ${P.big ? 'checked' : ''}> Larger text and buttons</label>
        <label class="ez-sw"><input type="checkbox" data-ez="o-q" ${P.noQ ? '' : 'checked'}> "?" explanations beside hard words</label>
      </div>
      <p style="margin:0;font-size:13px;color:#5b6876">Shortcuts: Ctrl K to search pages, actions and records · F1 for this help.</p></div>`;
    panel.classList.add('on'); panel.setAttribute('aria-hidden', 'false'); panel.querySelector('[data-ez="help-x"]').focus();
  }
  function closeHelp() { panel.classList.remove('on'); panel.setAttribute('aria-hidden', 'true'); }

  /* ---------- "?" tips beside hard words ---------- */
  const GL = Object.entries(C.glossary || {}).sort((a, b) => b[0].length - a[0].length);
  let pop = null;
  function showPop(b) {
    hidePop(); pop = el('div', { class: 'ez-pop', role: 'tooltip' }); pop.textContent = b.dataset.tip; document.body.appendChild(pop);
    const r = b.getBoundingClientRect(); const w = pop.offsetWidth; pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left - 10)) + 'px'; pop.style.top = (r.bottom + 8 + pop.offsetHeight > innerHeight ? r.top - pop.offsetHeight - 8 : r.bottom + 8) + 'px';
  }
  function hidePop() { if (pop) { pop.remove(); pop = null; } }
  function markTerms(root) {
    if (P.noQ || !GL.length) return;
    for (const n of root.querySelectorAll('label:not([data-ezq]), th:not([data-ezq]), legend:not([data-ezq])')) {
      n.dataset.ezq = '1'; if (n.closest('#ez-help,#ez-wel,#nav')) continue;
      const t = (n.textContent || '').trim(); if (!t || t.length > 60) continue;
      const hit = GL.find(([w]) => new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z])', 'i').test(t)); if (!hit) continue;
      const b = el('button', { type: 'button', class: 'ez-q', 'aria-label': 'What is ' + hit[0] + '?', 'data-tip': hit[0] + ': ' + hit[1] }, '?');
      b.addEventListener('mouseenter', () => showPop(b)); b.addEventListener('mouseleave', hidePop); b.addEventListener('focus', () => showPop(b)); b.addEventListener('blur', hidePop);
      b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); pop ? hidePop() : showPop(b); });
      n.appendChild(b);
    }
  }

  /* ---------- helpful empty pages ---------- */
  function fixEmpty(sec) {
    for (const e of sec.querySelectorAll('.empty:not([data-eze])')) {
      if (!e.offsetParent) continue; e.dataset.eze = '1'; if (e.querySelector('button,a') || e.closest('dialog:not(.inpage)')) continue;
      const s2 = e.closest('main > section') || sec, add = s2.querySelector('.head .btn.p, .head .btn.pri'), k = pageKey();
      const btns = [];
      if (add) btns.push(`<button type="button" class="btn p" data-ez="add">${h(add.textContent.trim().replace(/^\+\s*/, '+ '))}</button>`);
      if (C.import && C.importFor && C.importFor.includes(k)) btns.push('<button type="button" class="btn" data-ez="imp">Import from a spreadsheet</button>');
      if ((C.sample || C.practice) && !PR) btns.push('<button type="button" class="btn" data-ez="prac">See an example</button>');
      if (!btns.length) continue;
      const box = el('div', { class: 'ez-empty' }, btns.join('')); e.appendChild(box);
    }
  }

  /* ---------- search: pages and actions ---------- */
  window.ezFind = q => {
    q = String(q || '').toLowerCase().trim(); if (q.length < 2) return [];
    const words = q.split(/\s+/), hit = s => words.every(w => s.toLowerCase().includes(w)), out = [];
    for (const a of navLinks()) { const k = a.getAttribute('href').slice(1), s = a.querySelector('span'); const name = (s ? s.textContent : a.textContent).trim(); if (hit(name + ' ' + k + ' ' + (C.plain && C.plain[k] || '') + ' ' + ((C.keys || {})[k] || ''))) out.push({ kind: 'Page', t: navName(k), go: '#' + k }); }
    (C.actions || []).forEach(([t, kw, f]) => { if (hit(t + ' ' + (kw || ''))) out.push({ kind: 'Action', t, go: f }); });
    [['Help for this page', 'help how support', openHelp], ['Practice mode', 'practice training sample example demo try', practiceOn], ['Getting started list', 'getting started setup checklist steps', () => { put({ ckHide: false, ckDone: false }); location.hash = C.home || 'home'; renderHost(); }], ['Larger text and buttons', 'bigger larger font text zoom size', () => { put({ big: !P.big }); applyMenu(); }], ['Show every page in the menu', 'menu everything all pages full', () => { put({ mode: 'all' }); applyMenu(); }]].forEach(([t, kw, f]) => { if (hit(t + ' ' + kw)) out.push({ kind: 'Help', t, go: f }); });
    return out.slice(0, 12).map((x, i) => ({ ...x, col: '', how: 'ezrun', kind: x.kind, r: { id: 'ez' + i, _ez: x }, score: 6 }));
  };
  const EZRUN = {};
  window.ezFindHits = q => { const hs = window.ezFind(q); hs.forEach(x => { EZRUN[x.r.id] = x.go; }); return hs; };
  if (typeof ACT === 'object') ACT.ezrun = id => { const g = EZRUN[id]; if (g) go(g); };

  /* ---------- clicks ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ez]'); if (!b || b.closest('#ez-wel')) return;
    const a = b.dataset.ez;
    if (b.tagName === 'INPUT') return; /* checkboxes handled on change */
    e.preventDefault();
    if (a === 'help') openHelp(); else if (a === 'help-x') closeHelp();
    else if (a === 'prac') practiceOn(); else if (a === 'prac-off') practiceOff();
    else if (a === 'undo') undo(); else if (a === 'undo-x') undoBar.classList.remove('on');
    else if (a === 'tip-ok') { put({ seen: { ...(P.seen || {}), [b.dataset.k]: 1 } }); renderHost(); }
    else if (a === 'ck-hide') { put({ ckHide: true }); renderHost(); say('Hidden. Open it again from Help › Getting started list.'); }
    else if (a === 'ck-done') { put({ ckDone: true }); renderHost(); }
    else if (a === 'ck-show') { put({ ckHide: false, ckDone: false }); closeHelp(); location.hash = C.home || 'home'; lastHost = ''; setTimeout(renderHost, 60); }
    else if (a === 'step') { const s = stepState()[+b.dataset.i]; if (s) go(s.go); }
    else if (a === 'm-ess' || a === 'm-all') { put({ mode: a === 'm-ess' ? 'ess' : 'all' }); applyMenu(); }
    else if (a === 'wel') { closeHelp(); welcome(true); }
    else if (a === 'find') { closeHelp(); const s = $i('hd-search'); if (s) s.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); }
    else if (a === 'extra') { const x = (C.extra || [])[+b.dataset.i]; closeHelp(); x && go(x[1]); }
    else if (a === 'add') { const sec = b.closest('main > section') || document.querySelector('main > section:not([hidden])'); const p = sec && sec.querySelector('.head .btn.p, .head .btn.pri'); p && p.click(); }
    else if (a === 'imp') go(C.import);
  });
  window.addEventListener('keydown', e => { if (e.key === 'F1') { e.preventDefault(); e.stopImmediatePropagation(); panel.classList.contains('on') ? closeHelp() : openHelp(); } }, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && panel.classList.contains('on')) closeHelp();
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.ez-steps li')) { e.preventDefault(); e.target.click(); }
  });
  panel.addEventListener('change', e => {
    const a = e.target.dataset.ez, v = e.target.checked;
    if (a === 'o-ess') put({ mode: v ? 'ess' : 'all' }); else if (a === 'o-tips') put({ tips: v, seen: v ? {} : P.seen }); else if (a === 'o-big') put({ big: v }); else if (a === 'o-q') { put({ noQ: !v }); if (!v) document.querySelectorAll('.ez-q').forEach(x => x.remove()); else document.querySelectorAll('[data-ezq]').forEach(x => delete x.dataset.ezq); }
    applyMenu(); lastHost = ''; renderHost();
  });

  /* ---------- start ---------- */
  function tick() {
    if (!document.querySelector('main')) return;
    addHelpButton(); applyMenu(); renderHost(); watchToast();
    const main = document.querySelector('main'); fixEmpty(main); markTerms(main);
    const f = $i('dlg-f'); if (f && f.open) markTerms(f);
  }
  function start() {
    document.body.append(panel, undoBar); const sh = document.querySelector('.shell') || document.body.firstChild; document.body.insertBefore(prBar, sh);
    probeVideo(); tick(); setInterval(tick, 700);
    addEventListener('hashchange', () => { lastHost = ''; setTimeout(tick, 30); hidePop(); });
    if (!P.welcomed) {
      let tries = 0; const t = setInterval(() => {
        tries++; const busy = [...document.querySelectorAll('dialog')].some(d => d.open) || document.body.classList.contains('kiosk') || document.body.classList.contains('locked');
        const sync = $i('sync'), ready = !sync || !/connecting/i.test(sync.textContent || '');
        if ((!busy && ready && tries > 2) || tries > 40) { clearInterval(t); if (!busy) welcome(); }
      }, 500);
    }
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : setTimeout(start, 0);
  window.ezPrefs = P; window.ezWelcome = welcome; window.ezPractice = practiceOn;
})();
