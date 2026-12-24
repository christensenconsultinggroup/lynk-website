/* Lynk in-page forms: every window (new invoice, purchase order, customer, vendor, record, preview...)
   opens inside the page in place of the current screen, not as a pop-up over it.
   Close, Cancel, Save or the side menu brings you back to where you were.
   Opt out for one window with <dialog data-modal> (used for the Find box). */
(() => {
  if (window.__lynkInpage) return; window.__lynkInpage = true;
  const P = HTMLDialogElement.prototype, nativeShow = P.showModal, nativeClose = P.close;
  const stack = []; let host = null, saved = null;

  const css = document.createElement('style');
  css.textContent = `
main.has-inpage > :not(#inpage-host){display:none!important}
#inpage-host{display:block}
#inpage-host > dialog.inpage:not(.ip-top){display:none}
dialog.inpage{position:static;display:block;inset:auto;margin:0 0 24px;width:100%;max-width:none;max-height:none;overflow:visible;
  box-shadow:none;border:1px solid var(--line,#dde3ea);border-radius:14px;transform:none}
dialog.inpage .dh{top:var(--inpage-top,0px);border-radius:14px 14px 0 0}
dialog.inpage .db{max-height:none!important;overflow:visible!important}
dialog.inpage .df{position:sticky;bottom:0;background:var(--panel,#fff);z-index:2;border-radius:0 0 14px 14px}
dialog.inpage .dh .x{font-size:0;width:auto;padding:6px 12px;border:1px solid var(--line,#dde3ea);border-radius:9px;background:transparent;cursor:pointer;color:inherit}
dialog.inpage .dh .x::before{content:'\\2190  Back';font-size:14px;font-weight:600}
.inpage-crumb{font-size:13px;color:var(--muted,#5b6b7c);margin:0 0 8px}
`;
  document.head.append(css);

  const mainEl = () => document.querySelector('main');
  const visible = el => !!(el && el.offsetParent !== null && getComputedStyle(el).display !== 'none');
  const topH = () => { const t = document.querySelector('.top, body > header'); if (!t) return 0;
    const cs = getComputedStyle(t); return (cs.position === 'sticky' || cs.position === 'fixed') ? t.offsetHeight : 0; };
  function useInpage(d) {
    if (d.hasAttribute('data-modal') || d.classList.contains('qk')) return false;
    const m = mainEl(); return visible(m);
  }
  function ensureHost(m) {
    if (!host || !host.isConnected || host.parentElement !== m) { host = document.createElement('div'); host.id = 'inpage-host'; m.prepend(host); }
    return host;
  }
  function paint() {
    const m = mainEl(); stack.forEach((d, i) => d.classList.toggle('ip-top', i === stack.length - 1));
    if (!m) return;
    if (stack.length) m.classList.add('has-inpage');
    else { m.classList.remove('has-inpage'); if (saved != null) { const y = saved; saved = null; requestAnimationFrame(() => window.scrollTo(0, y)); } }
  }
  function drop(d) { const i = stack.indexOf(d); if (i < 0) return; stack.splice(i, 1); d.classList.remove('inpage', 'ip-top'); paint(); }

  P.showModal = function () {
    if (!useInpage(this)) return nativeShow.call(this);
    const m = mainEl(); ensureHost(m);
    if (!stack.length) saved = window.scrollY;
    document.documentElement.style.setProperty('--inpage-top', topH() + 'px');
    if (this.parentElement !== host) host.append(this);
    const i = stack.indexOf(this); if (i >= 0) stack.splice(i, 1);
    stack.push(this); this.classList.add('inpage'); this.__inpageAt = Date.now();
    for (const b of this.querySelectorAll('button')) { const t = b.textContent.trim();
      if ((t === '\u00d7' || t === '\u2715' || t === '\u2716') && !b.classList.contains('x') && !b.closest('tr, li, .chip')) { b.textContent = '\u2190 Back'; b.classList.add('btn'); } }
    if (!this.open) this.show();
    if (!this.__inpageBound) { this.__inpageBound = true; this.addEventListener('close', () => { if (!this.open) drop(this); }); }
    paint(); window.scrollTo(0, 0);
  };
  P.close = function (v) { const r = nativeClose.apply(this, arguments); if (!this.open) drop(this); return r; };

  /* In a pop-up, clicking the dark backdrop closed it. In the page there is no backdrop: ignore those clicks. */
  window.addEventListener('click', e => { const t = e.target; if (t && t.tagName === 'DIALOG' && t.classList.contains('inpage')) e.stopPropagation(); }, true);
  /* Esc closes the form shown, as before. */
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !stack.length || e.defaultPrevented) return;
    const d = stack[stack.length - 1]; const ev = new Event('cancel', { cancelable: true }); d.dispatchEvent(ev); if (!ev.defaultPrevented) d.close(); });
  /* Going somewhere else from the side menu leaves the form. */
  const leave = () => { for (const d of stack.slice().reverse()) if (Date.now() - (d.__inpageAt || 0) > 400) d.close(); };
  window.addEventListener('hashchange', leave);
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('nav a[href^="#"], aside a[href^="#"], .side a[href^="#"]');
    if (a && stack.length && !a.closest('dialog')) leave(); }, true);
  window.LYNK_INPAGE = { stack, closeAll: () => { for (const d of stack.slice().reverse()) d.close(); } };
})();
