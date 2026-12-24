/* Lynk hubs: related menu items are combined into one menu entry, with tabs across the top of the page.
   Nothing is removed: every page still works and keeps its own link (bookmarks, Find and the phone menu all still work).
   The menu just shows one entry per hub, and the tabs move between the pages inside it. */
(function () {
  if (window.LHUBS) return;
  const $ = id => document.getElementById(id);
  const APP = $('v-ship') || ($('v-sell') && $('v-inv')) ? 'supply' : $('v-firm') ? 'books' : $('v-counter') ? 'pharmacy' : ($('v-labs') || $('v-chart')) ? 'clinic' : 'sign';
  /* [hub name, [[route, tab label], ...]] – the first route that the person may open stands for the hub in the menu */
  const OUT = ['Outreach', [['crm', 'Leads & pipeline'], ['mail', 'Email & texts']]];
  const HUBS = {
    supply: [
      ['Invoices', [['sell', 'Invoices'], ['ar', 'Payments & who owes']]],
      ['Purchase orders & bills', [['buy', 'Purchase orders'], ['ap', 'Bills & payments']]],
      ['Quality & logs', [['quality', 'Quality'], ['sops', 'SOPs & logs'], ['temps', 'Temperature'], ['recalls', 'Recalls & trace'], ['ctl', 'Controlled substances']]],
      OUT,
      ['Settings', [['setup', 'Setup & documents'], ['data', 'Import data'], ['plan', 'Plan & billing']]],
    ],
    books: [
      ['Tax', [['forms', 'Tax forms'], ['slips', 'Tax slips'], ['slips/efile', 'Electronic filing'], ['returns', 'Tax returns']]],
      ['Employees', [['staff', 'Employees'], ['comm', 'Commissions']]],
      OUT,
      ['Settings', [['setup', 'Client settings & documents'], ['import', 'Import data'], ['plan', 'Plan & billing']]],
    ],
    pharmacy: [
      ['Overview', [['today', 'Today'], ['todo', 'To-do'], ['owner', 'Owner dashboard'], ['reports', 'Reports & insights']]],
      ['Care services', [['care', 'Patient care'], ['programs', 'Programs'], ['services', 'Pharmacist services']]],
      OUT,
    ],
    clinic: [
      ['Today', [['today', 'Today'], ['inbox', 'Inbox & tasks']]],
      ['Patients', [['patients', 'Patients'], ['chart', 'Open chart']]],
      OUT,
    ],
    sign: [
      ['Documents', [['docs', 'Documents'], ['bulk', 'Bulk send']]],
      ['Contacts & outreach', [['contacts', 'Contacts'], ['crm', 'Leads & pipeline'], ['mail', 'Email & texts']]],
    ],
  }[APP] || [];

  const linkFor = r => document.querySelector(`#nav a[href="#${r}"]`);
  const route = () => decodeURIComponent(location.hash.slice(1));
  /* which hub and tab the current page belongs to (the longest matching route wins, so slips/efile beats slips) */
  function where() {
    const h = route(); let best = null;
    for (const hub of HUBS) for (const [r] of hub[1]) if (allowed(r) && (h === r || h.startsWith(r + '/')) && (!best || r.length > best[1].length)) best = [hub, r];
    return best;
  }
  const allowed = r => { const a = linkFor(r); return a ? !a.hidden : !!$('v-' + r.split('/')[0]); };
  let busy = false;
  function syncNav() {
    if (busy) return; busy = true;
    try {
      const at = where();
      for (const hub of HUBS) {
        const ok = hub[1].filter(([r]) => allowed(r));
        let rep = null;
        hub[1].forEach(([r]) => {
          const a = linkFor(r); if (!a) return;
          if (!rep && ok.some(x => x[0] === r)) { rep = a; return; }
          a.classList.add('lh-hide');
        });
        if (!rep) continue;
        rep.classList.remove('lh-hide'); rep.dataset.hub = hub[0];
        const sp = rep.querySelector('span:not(.nb):not(.lh-nb)');
        if (sp && ok.length > 1 && sp.textContent !== hub[0]) { if (!rep.dataset.lhOrig) rep.dataset.lhOrig = sp.textContent; sp.textContent = hub[0]; }
        if (sp && ok.length <= 1 && rep.dataset.lhOrig) sp.textContent = rep.dataset.lhOrig;
        const mine = at && at[0] === hub;
        const curLink = linkFor(route());
        if (mine && (!curLink || curLink === rep || curLink.classList.contains('lh-hide')) && rep.getAttribute('aria-current') !== 'page') rep.setAttribute('aria-current', 'page');
        if (mine) for (const [r] of hub[1]) { const a = linkFor(r); if (a && a !== rep && a.classList.contains('lh-hide') && a.hasAttribute('aria-current')) a.removeAttribute('aria-current'); }
        /* counts on hidden pages (e.g. open quality issues) add up on the hub entry */
        let n = 0; for (const [r] of hub[1]) { const a = linkFor(r); if (!a || a === rep) continue; const b = a.querySelector('.nb'); if (b && !b.hidden && b.textContent.trim()) n += parseInt(b.textContent, 10) || 0; }
        let nb = rep.querySelector('.lh-nb'); const own = rep.querySelector('.nb');
        if (n && !(own && !own.hidden)) { if (!nb) { nb = document.createElement('span'); nb.className = 'nb lh-nb'; rep.append(nb); } if (nb.textContent !== String(n)) nb.textContent = n; nb.hidden = false; }
        else if (nb) nb.hidden = true;
      }
      /* a menu group whose items all moved into hubs elsewhere is hidden */
      for (const g of document.querySelectorAll('#nav .ng')) { const any = [...g.querySelectorAll('a')].some(a => !a.hidden && !a.classList.contains('lh-hide')); g.classList.toggle('lh-empty', !any); }
    } finally { busy = false; }
  }
  function tabs() {
    const at = where();
    for (const t of document.querySelectorAll('.lh-tabs')) if (!at || t.dataset.hub !== at[0][0] || t.parentElement.hidden) t.remove();
    if (!at) return;
    const [hub, cur] = at, ok = hub[1].filter(([r]) => allowed(r));
    if (ok.length < 2) return;
    const sec = $('v-' + route().split('/')[0]) || [...document.querySelectorAll('main > section')].find(s => !s.hidden);
    if (!sec) return;
    let bar = sec.querySelector(':scope > .lh-tabs');
    const html = ok.map(([r, n]) => `<a href="#${r}" role="tab" aria-selected="${r === cur}"${r === cur ? ' aria-current="page"' : ''}>${n}</a>`).join('');
    if (!bar) { bar = document.createElement('nav'); bar.className = 'lh-tabs'; bar.setAttribute('aria-label', hub[0]); sec.prepend(bar); }
    bar.dataset.hub = hub[0];
    if (bar.innerHTML !== html) bar.innerHTML = html;
    if (sec.firstElementChild !== bar) sec.prepend(bar);
  }
  function run() { syncNav(); tabs(); }
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(run, 30); };
  addEventListener('hashchange', later);
  const start = () => {
    const nav = $('nav'); if (nav) new MutationObserver(() => { if (!busy) later(); }).observe(nav, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'aria-current'] });
    const main = document.querySelector('main'); if (main) new MutationObserver(ms => { if (ms.some(m => m.type === 'childList' && [...m.addedNodes].some(n => n.nodeType === 1 && !n.classList.contains('lh-tabs'))) || ms.some(m => m.type === 'attributes')) later(); }).observe(main, { childList: true, subtree: false, attributes: true, attributeFilter: ['hidden'], });
    for (const s of document.querySelectorAll('main > section')) new MutationObserver(later).observe(s, { childList: true });
    run();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();

  const css = document.createElement('style');
  css.textContent = `#nav a.lh-hide,#nav .ng.lh-empty{display:none!important}
.lh-tabs{display:flex;gap:4px;flex-wrap:wrap;margin:0 0 14px;padding:4px;border:1px solid var(--line,#e2e8f0);border-radius:12px;background:var(--card,#fff);width:max-content;max-width:100%}
.lh-tabs a{padding:7px 14px;border-radius:9px;text-decoration:none;color:inherit;font-size:14px;font-weight:500;white-space:nowrap;opacity:.8}
.lh-tabs a:hover{background:var(--bg2,rgba(13,89,97,.07));opacity:1}
.lh-tabs a[aria-selected=true]{background:var(--pr,#0d5961);color:#fff;opacity:1}
.lh-tabs a:focus-visible{outline:2px solid var(--pr,#0d5961);outline-offset:2px}
@media (max-width:760px){.lh-tabs{width:auto;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.lh-tabs a{padding:8px 12px}}
@media print{.lh-tabs{display:none}}`;
  document.head.append(css);
  window.LHUBS = { HUBS, run, APP };
})();
