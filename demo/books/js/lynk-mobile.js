/* Lynk mobile: the same app, made for phones.
   - Installs to the home screen as its own app (manifest + service worker), opens full screen and loads offline
   - Compact header, a bottom tab bar with the four main places for this app plus "More" (the full menu)
   - A "+" button with the actions of the page you are on, plus Find, Scan, Email & texts
   - Lists become easy-to-read cards, forms open full screen, inputs are large enough to tap and do not zoom
   - Tap a phone number to call or text it, an email address to write
   Desktop layout is unchanged. */
(function () {
  if (window.LMOB) return;
  const $ = id => document.getElementById(id);
  const APP = $('v-ship') || $('v-sell') && $('v-inv') ? 'supply' : $('v-firm') ? 'books' : $('v-counter') ? 'pharmacy' : $('v-labs') || $('v-chart') ? 'clinic' : 'sign';
  const NAME = { supply: 'Lynk Supply', books: 'Lynk Books', pharmacy: 'Lynk Pharmacy', clinic: 'Lynk Clinic', sign: 'Lynk Sign' }[APP];
  const I = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/>', sell: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h6M9 16h6"/>', box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4a3.5 3.5 0 0 1 0 7M22 20c0-3-2-5-4.5-5.8"/>', bank: '<path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    bill: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', rx: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h5a2 2 0 0 1 0 4H8V7M11 12l5 6"/>', till: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M7 7V4h10v3M7 12h4"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', inbox: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>', doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    scan: '<path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3M8 8v8M12 8v8M16 8v8"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    dl: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', ai: '<path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'
  };
  const TABS = {
    supply: [['home', 'Home', 'home'], ['sell', 'Sell', 'sell'], ['inv', 'Stock', 'box'], ['customers', 'Customers', 'people']],
    books: [['firm', 'Home', 'home'], ['ar', 'Sales', 'sell'], ['ap', 'Bills', 'bill'], ['bank', 'Bank', 'bank']],
    pharmacy: [['today', 'Today', 'home'], ['workflow', 'Rx', 'rx'], ['counter', 'Till', 'till'], ['patients', 'Patients', 'people']],
    clinic: [['today', 'Today', 'home'], ['schedule', 'Schedule', 'cal'], ['patients', 'Patients', 'people'], ['inbox', 'Inbox', 'inbox']],
    sign: [['home', 'Home', 'home'], ['docs', 'Documents', 'doc'], ['new', 'New', 'pen'], ['contacts', 'Contacts', 'people']]
  }[APP].filter(t => $('v-' + t[0]));
  const phone = window.matchMedia('(max-width: 760px)');
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  /* ---------- installable app ---------- */
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && (location.protocol === 'https:' || /^(localhost|127\.)/.test(location.hostname)) && window.top === window && !window.LYNK_DESKTOP) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
  }
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  function install() {
    if (deferred) { deferred.prompt(); deferred.userChoice.finally(() => { deferred = null; }); return; }
    sheet(`<h3 style="margin:0 0 8px">Put ${NAME} on your home screen</h3>${isIOS ? '<ol style="padding-left:20px;line-height:1.7;margin:0"><li>Tap the <b>Share</b> button in Safari (the square with an arrow)</li><li>Tap <b>Add to Home Screen</b></li><li>Tap <b>Add</b></li></ol>' : '<ol style="padding-left:20px;line-height:1.7;margin:0"><li>Open the browser menu (⋮)</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b></li></ol>'}<p class="note">It opens full screen like any other app and loads even with a weak signal.</p>`, []);
  }

  /* ---------- bottom bar, + button, sheet ---------- */
  function sheet(html, acts) {
    let d = $('lmb-sheet'); if (d) d.remove();
    d = document.createElement('dialog'); d.id = 'lmb-sheet'; d.className = 'lmb-sheet';
    d.innerHTML = `<div class="lmb-grab"></div>${html}${acts.length ? `<div class="lmb-acts">${acts.map((a, i) => `<button type="button" class="lmb-act${a.p ? ' p' : ''}" data-i="${i}">${a.icon ? I(IC[a.icon]) : ''}<span>${a.label}</span></button>`).join('')}</div>` : ''}<button type="button" class="btn lmb-cancel">Close</button>`;
    document.body.append(d); d.showModal();
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.lmb-cancel')) return d.close(); const b = e.target.closest('.lmb-act'); if (!b) return; d.close(); setTimeout(() => acts[+b.dataset.i].run(), 60); });
    d.addEventListener('close', () => d.remove());
  }
  const view = () => (location.hash.slice(1).split(/[/?]/)[0]) || (TABS[0] && TABS[0][0]);
  function pageActions() {
    const vis = x => x && !x.hidden && x.getClientRects().length; const cur = $('v-' + view()); const sec = vis(cur) ? cur : [...document.querySelectorAll('main > section')].find(vis); const out = [], seen = new Set();
    if (sec) for (const b of sec.querySelectorAll('.head button, .head a.btn')) { const t = b.textContent.replace(/\s+/g, ' ').trim(); if (!t || seen.has(t) || b.disabled || b.offsetParent === null) continue; seen.add(t); out.push({ label: t, p: b.classList.contains('p'), icon: /email/i.test(t) ? 'mail' : /^text$/i.test(t) ? 'chat' : /^\+|new/i.test(t) ? 'plus' : /import|export|download/i.test(t) ? 'dl' : null, run: () => b.click() }); }
    out.sort((a, b) => (b.p ? 1 : 0) - (a.p ? 1 : 0));
    return out;
  }
  function plusMenu() {
    const acts = pageActions();
    const g = (id, label, icon) => { const b = $(id); if (b) acts.push({ label, icon, run: () => b.click() }); };
    g('hd-search', 'Find', 'search'); g('hd-scan', 'Scan a barcode', 'scan');
    if ($('v-mail')) acts.push({ label: 'Email & texts', icon: 'mail', run: () => { location.hash = 'mail'; } });
    if (window.LMAIL) acts.push({ label: 'Text a group', icon: 'chat', run: () => LMAIL.bulk({ preset: 'file', ch: 'sms' }) });
    g('hd-ai', 'Ask Claude', 'ai');
    sheet(`<h3 style="margin:0 0 4px">${((($('v-' + view()) && $('v-' + view()).getClientRects().length ? $('v-' + view()) : document.querySelector('main > section:not([hidden])')) || document).querySelector('h1') || {}).textContent || NAME}</h3>`, acts);
  }
  function moreMenu() {
    const acts = [{ label: 'Full menu', icon: 'more', p: true, run: () => { const m = $('menu-btn'); if (m) m.click(); } }];
    for (const [id, label] of [['hd-display', 'Display and dark mode'], ['hd-help', 'Help'], ['hd-todo', 'To-do and messages'], ['hd-ai', 'Ask Claude']]) { const b = $(id); if (b) acts.push({ label, run: () => b.click() }); }
    if (!standalone()) acts.push({ label: 'Install as an app', icon: 'dl', run: install });
    const sels = ['cl-sel', 'store-sel', 'role-sel', 'me-sel'].map($).filter(s => s && s.options && s.options.length > 1);
    const html = sels.length ? `<div class="lmb-sels">${sels.map(s => `<label>${s.getAttribute('aria-label') || ''}<select data-for="${s.id}">${s.innerHTML}</select></label>`).join('')}</div>` : '';
    sheet(`<h3 style="margin:0 0 8px">${NAME}</h3>${html}`, acts);
    const d = $('lmb-sheet'); if (!d) return;
    for (const c of d.querySelectorAll('select[data-for]')) { const o = $(c.dataset.for); c.value = o.value; c.onchange = () => { o.value = c.value; o.dispatchEvent(new Event('change', { bubbles: true })); d.close(); }; }
  }
  function bar() {
    if ($('lmb-bar') || !TABS.length) return;
    const nav = document.createElement('nav'); nav.id = 'lmb-bar'; nav.setAttribute('aria-label', 'Main places');
    nav.innerHTML = TABS.map(([h, n, ic]) => `<a href="#${h}" data-v="${h}">${I(IC[ic])}<span>${n}</span></a>`).join('') + `<button type="button" id="lmb-more">${I(IC.more)}<span>More</span></button>`;
    document.body.append(nav);
    const fab = document.createElement('button'); fab.type = 'button'; fab.id = 'lmb-fab'; fab.setAttribute('aria-label', 'Actions for this page'); fab.innerHTML = I(IC.plus); document.body.append(fab);
    fab.onclick = plusMenu; $('lmb-more').onclick = moreMenu;
    const mark = () => { const v = view(); for (const a of nav.querySelectorAll('a')) a.classList.toggle('on', a.dataset.v === v); };
    window.addEventListener('hashchange', mark); mark();
    if (isIOS && !standalone() && !localStorage.getItem('lmb.tip')) {
      const t = document.createElement('div'); t.className = 'lmb-tip'; t.innerHTML = `<span>Add ${NAME} to your home screen: tap <b>Share</b>, then <b>Add to Home Screen</b>.</span><button type="button" aria-label="Close">×</button>`;
      t.querySelector('button').onclick = () => { localStorage.setItem('lmb.tip', '1'); t.remove(); }; document.body.append(t);
    }
  }

  /* ---------- lists as cards; tap to call, text or email ---------- */
  function cards(root) {
    if (!phone.matches) return;
    for (const t of (root || document).querySelectorAll('main table:not(.stack):not(.lmb-no)')) {
      const th = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim()); if (th.length < 3 || t.closest('.lm-list,.cal,.board,.grid-x,[data-nostack]')) continue;
      t.classList.add('stack', 'lmb-cards');
      for (const tr of t.querySelectorAll('tbody tr')) [...tr.children].forEach((td, i) => { if (!td.hasAttribute('data-l') && th[i]) td.setAttribute('data-l', th[i]); });
    }
    for (const td of (root || document).querySelectorAll('main td:not([data-lmbp])')) {
      td.setAttribute('data-lmbp', '1'); if (td.children.length) continue; const s = td.textContent.trim();
      if (/^\+?[\d\s().-]{10,18}$/.test(s) && s.replace(/\D/g, '').length >= 10) td.innerHTML = `<a href="tel:${s.replace(/[^\d+]/g, '')}">${s}</a> <a class="lmb-sms" href="sms:${s.replace(/[^\d+]/g, '')}" aria-label="Text ${s}">${I(IC.chat)}</a>`;
      else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) td.innerHTML = `<a href="mailto:${s}">${s}</a>`;
    }
  }
  let pend = 0; const mo = new MutationObserver(() => { if (pend) return; pend = requestAnimationFrame(() => { pend = 0; cards(); }); });

  const css = document.createElement('style');
  css.textContent = `
@media (max-width:760px){
  body{padding-bottom:calc(64px + env(safe-area-inset-bottom))}
  .top{padding:8px 12px 6px!important;padding-top:calc(8px + env(safe-area-inset-top))!important}
  .top .brand{flex-wrap:nowrap!important;gap:8px!important;align-items:center}
  .top .brand>div:not(.tools){min-width:0;flex:1}.top .brand>div:not(.tools) b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:16px}.top .brand>div:not(.tools) br,.top .brand>div:not(.tools) small{display:none}
  .top .brand>.sp,#role-sel,#me-sel,#cl-sel,#store-sel,claude-share,.top .status,#hd-display,#hd-help,#hd-keys,#hd-ai,.top .hb kbd,.top .hb span:not(.bc){display:none!important}
  .top .tools{flex-wrap:nowrap!important;gap:6px!important}.top .hb{min-width:40px;height:40px;padding:0 9px}
  #banner{font-size:12.5px!important;padding:6px 12px!important;line-height:1.35}#banner button{padding:2px 8px;font-size:12px}
  main{padding:14px 12px 20px!important}
  .head{flex-wrap:wrap;gap:8px!important}.head h1{font-size:24px!important;margin:0}.head p{font-size:14px}.head>.sp{display:none}.head .btn{padding:8px 12px;font-size:14px}
  input,select,textarea{font-size:16px!important}
  .btn,.seg button,button.tab{min-height:40px}
  .seg{overflow-x:auto;flex-wrap:nowrap!important;scrollbar-width:none}.seg button{white-space:nowrap}
  dialog:not(.lmb-sheet){max-width:100vw!important;width:100vw!important;max-height:100dvh!important;height:100dvh;margin:0!important;border-radius:0!important}
  .lm-dlg{width:100vw!important}
  table.lmb-cards{display:block}table.lmb-cards tbody{display:block}table.lmb-cards tbody tr{display:grid;background:var(--card,#fff);border:1px solid var(--line,#e2e8f0)!important;border-radius:12px;margin:0 0 10px;padding:8px 0}
  table.lmb-cards td:first-child{font-weight:600;font-size:15.5px}
  .tw,.scroll{overflow-x:visible}
  .lmb-sms svg{width:16px;height:16px;vertical-align:-3px}
}
#lmb-bar,#lmb-fab,.lmb-tip{display:none}
@media (max-width:760px){
  #lmb-bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:40;background:var(--card,#fff);border-top:1px solid var(--line,#e2e8f0);padding:4px 2px calc(4px + env(safe-area-inset-bottom));box-shadow:0 -4px 16px rgba(0,0,0,.06)}
  #lmb-bar{height:auto!important;width:auto!important;top:auto!important;flex-direction:row!important;overflow:visible!important}#lmb-bar span{display:block!important;font-size:11px!important;line-height:1.2}
  #lmb-bar a,#lmb-bar button{padding:6px 0!important;min-height:0!important;margin:0!important;border-radius:0!important;flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 0;color:var(--mute,#64748b);text-decoration:none;background:none;border:0;font:inherit;font-size:11px;font-weight:600}
  #lmb-bar .on{color:var(--pr,#0f766e)}#lmb-bar .on svg{stroke-width:2.4}
  #lmb-fab{display:grid;place-items:center;position:fixed;right:16px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:41;width:56px;height:56px;border-radius:50%;border:0;background:var(--prbg,#0f766e);color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.25)}
  #lmb-fab svg{width:26px;height:26px}
  .lmb-tip{display:flex;gap:10px;align-items:center;position:fixed;left:10px;right:10px;bottom:calc(140px + env(safe-area-inset-bottom));z-index:42;background:#0f172a;color:#fff;padding:10px 12px;border-radius:12px;font-size:14px}.lmb-tip button{background:none;border:0;color:#fff;font-size:22px}
  body:has(dialog[open]:not(.lmb-sheet)) #lmb-bar,body:has(dialog[open]:not(.lmb-sheet)) #lmb-fab{display:none}
}
.lmb-sheet{position:fixed;inset:auto 0 0 0;margin:0;width:100%;max-width:100%;border:0;border-radius:18px 18px 0 0;padding:10px 16px calc(16px + env(safe-area-inset-bottom));max-height:85dvh;overflow:auto;background:var(--card,#fff);color:inherit}
.lmb-sheet::backdrop{background:rgba(15,23,42,.45)}.lmb-grab{width:40px;height:5px;border-radius:3px;background:#cbd5e1;margin:0 auto 12px}
.lmb-acts{display:grid;gap:6px;margin:8px 0 12px}.lmb-act{display:flex;align-items:center;gap:12px;width:100%;padding:13px 14px;border:1px solid var(--line,#e2e8f0);border-radius:12px;background:none;font:inherit;font-size:16px;text-align:left;color:inherit}
.lmb-act.p{background:var(--prbg,#0f766e);color:#fff;border-color:transparent}.lmb-cancel{width:100%;min-height:44px}
.lmb-sels{display:grid;gap:8px;margin-bottom:8px}.lmb-sels label{display:grid;gap:4px;font-size:13px;color:var(--mute,#64748b)}.lmb-sels select{width:100%;min-height:44px}`;
  document.head.append(css);

  const start = () => { bar(); cards(); const m = document.querySelector('main'); if (m) mo.observe(m, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  phone.addEventListener && phone.addEventListener('change', () => cards());
  window.LMOB = { install, plusMenu, moreMenu, cards };
})();
