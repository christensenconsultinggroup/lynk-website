/* Lynk Desktop licence. Does nothing in a web browser: it only runs inside the Lynk Desktop app, which provides
   window.LYNK_DESKTOP (computer code, version, activation and backups). The licence key is signed by Lynk and names
   this one computer, so a copied key does not open the app on another computer.
   This is a check inside the app, not copy protection: a determined technical person could change the app's code. */
(function () {
  const D = window.LYNK_DESKTOP; if (!D) return;
  /* the save status says where records go */
  const syncText = () => { const el = document.getElementById('sync'); if (!el) return; const fix = () => { if (/^Saved/.test(el.textContent) && el.textContent !== 'Saved on this computer') el.textContent = 'Saved on this computer'; }; fix(); new MutationObserver(fix).observe(el, { childList: true, characterData: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncText); else syncText();
  const PUB = { kty: 'EC', crv: 'P-256', x: 'J-EeIj8bj39CZmfoGDUF6a8EoNSGD6pCnzix1Nu5JWA', y: 'X8l_oKfJxaFZe-w4uzkuMxVJM_fXyl5Hxl8IeRFNTbM' };
  const NAMES = { supply: 'Lynk Supply', books: 'Lynk Books', pharmacy: 'Lynk Pharmacy', clinic: 'Lynk Clinic', sign: 'Lynk Sign' };
  const K = 'lynk-desktop-key', name = NAMES[D.product] || 'Lynk';
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  async function check(str) {
    const p = String(str || '').trim().split('.');
    if (p.length !== 3 || p[0] !== 'LYNK1') throw new Error('This is not a Lynk licence key');
    const key = await crypto.subtle.importKey('jwk', PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    if (!await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64u(p[2]), new TextEncoder().encode(p[0] + '.' + p[1]))) throw new Error('This licence key is not valid');
    const L = JSON.parse(new TextDecoder().decode(b64u(p[1])));
    if (L.type !== 'desktop') throw new Error('This is a cloud licence key, not a desktop one');
    if (L.product !== D.product) throw new Error(`This key is for ${NAMES[L.product] || L.product}, not ${name}`);
    if (L.device !== D.device) throw new Error('This key belongs to another computer. Activate this computer with your order code.');
    return L;
  }
  const newer = L => L.upd && D.built && D.built > L.upd; /* this version came out after the updates period ended */

  /* ---------- the activation screen and the licence panel ---------- */
  let dlg = null;
  function shell(html, locked) {
    if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'lynk-desk'; dlg.setAttribute('aria-labelledby', 'ld-h');
      const st = document.createElement('style'); st.textContent = `#lynk-desk{max-width:560px;width:calc(100vw - 32px);border:0;border-radius:16px;padding:24px;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#14263a;box-shadow:0 24px 70px rgba(10,30,50,.35)}
#lynk-desk::backdrop{background:rgba(9,40,46,.85)}#lynk-desk h2{margin:0 0 6px;font-size:22px}#lynk-desk .mu{color:#5b6b7a}#lynk-desk label{display:block;font-weight:600;margin:14px 0 4px}
#lynk-desk input,#lynk-desk textarea{width:100%;box-sizing:border-box;font:inherit;border:1px solid #c7d2dc;border-radius:10px;padding:10px 12px}#lynk-desk .cc{font:700 20px ui-monospace,Menlo,Consolas,monospace;background:#e6f4f2;border-radius:10px;padding:8px 12px;display:inline-block;letter-spacing:.04em}
#lynk-desk .r{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}#lynk-desk button{font:inherit;font-weight:600;border:1px solid #0d7a73;border-radius:10px;padding:9px 16px;min-height:42px;background:#fff;color:#0d7a73;cursor:pointer}
#lynk-desk button.p{background:#0d7a73;color:#fff}#lynk-desk button:focus-visible,#lynk-desk input:focus-visible,#lynk-desk textarea:focus-visible{outline:3px solid #34d1bf;outline-offset:2px}#lynk-desk .er{color:#b42318;font-weight:600;min-height:1.5em;margin:8px 0 0}
#lynk-desk dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 14px;margin:12px 0}#lynk-desk dt{color:#5b6b7a}#lynk-desk dd{margin:0}#lynk-desk details{margin-top:12px}#lynk-desk .sc{list-style:none;padding:0;margin:12px 0;max-height:52vh;overflow:auto}#lynk-desk .sc li{border:1px solid #dde5ec;border-radius:10px;padding:10px 12px;margin:6px 0}#lynk-desk .st{display:inline-block;font-size:13px;font-weight:700;border-radius:8px;padding:1px 8px;margin-right:6px}#lynk-desk .on{background:#dcf2e4;color:#17663a}#lynk-desk .off{background:#fde0e0;color:#8f1d1d}#lynk-desk .unknown{background:#eef1f4;color:#4b5866}#lynk-desk .fx{font-size:14px;color:#3d4f61;margin-top:4px}`;
      document.head.append(st); document.body.append(dlg);
      dlg.addEventListener('cancel', e => { if (dlg.dataset.locked === '1') e.preventDefault(); }); }
    dlg.dataset.locked = locked ? '1' : ''; dlg.innerHTML = html; if (!dlg.open) dlg.showModal();
    return q => dlg.querySelector(q);
  }
  function gate(msg) {
    const $ = shell(`<h2 id="ld-h">Activate ${h(name)} on this computer</h2>
      <p class="mu">Enter the order code from your purchase email (it starts with LD-). This computer needs the internet once to activate. After that the app works offline and your records stay on this computer.</p>
      <label for="ld-c">Order code</label><input id="ld-c" autocomplete="off" spellcheck="false" placeholder="LD-XXXXX-XXXXX">
      <p class="er" id="ld-e" role="alert">${h(msg || '')}</p>
      <div class="r"><button class="p" id="ld-go">Activate</button><button id="ld-buy" type="button">Buy a licence</button></div>
      <details><summary>No internet on this computer?</summary><p class="mu">Send this computer code and your order code to Lynk. We will send back a licence key to paste below.</p><span class="cc">${h(D.device)}</span>
        <label for="ld-k">Licence key</label><textarea id="ld-k" rows="3" placeholder="LYNK1…"></textarea><div class="r"><button id="ld-key" type="button">Use this key</button></div></details>`, true);
    const err = t => { $('#ld-e').textContent = t; };
    $('#ld-go').onclick = async () => { const code = $('#ld-c').value.trim(); if (!code) return err('Enter your order code');
      $('#ld-go').disabled = true; $('#ld-go').textContent = 'Activating…';
      try { const r = await D.activate(code); await apply(r.key, true); } catch (e) { err(e.message || 'Could not activate'); } finally { $('#ld-go').disabled = false; $('#ld-go').textContent = 'Activate'; } };
    $('#ld-key').onclick = async () => { try { await apply($('#ld-k').value, true); } catch (e) { err(e.message); } };
    $('#ld-buy').onclick = () => D.open(D.server + '/download/?buy=' + D.product);
    setTimeout(() => $('#ld-c').focus(), 50);
  }
  function stale(L) {
    const $ = shell(`<h2 id="ld-h">Updates ended on ${h(L.upd)}</h2><p class="mu">This version of ${h(name)} came out on ${h(D.built)}, after your included updates ended. Your licence keeps working with versions released up to ${h(L.upd)}. Your records are safe.</p>
      <div class="r"><button class="p" id="ld-ren">Buy an update pack (3, 5 or 10 years)</button><button id="ld-ref">I bought one: refresh my licence</button>${D.releases ? '<button id="ld-old">Get an earlier version</button>' : ''}</div><p class="er" id="ld-e" role="alert"></p>`, true);
    $('#ld-ren').onclick = () => D.open(D.server + '/download/?buy=' + D.product + '&renew=' + encodeURIComponent(L.order || ''));
    $('#ld-ref').onclick = async () => { try { const r = await D.activate(L.order); await apply(r.key, true); } catch (e) { $('#ld-e').textContent = e.message; } };
    if (D.releases) $('#ld-old').onclick = () => D.open(D.releases);
  }
  window.lynkDesktopPanel = function () {
    const L = window.LYNK_DESKTOP_LIC; if (!L) return gate();
    const $ = shell(`<h2 id="ld-h">${h(name)} licence</h2>
      <dl><dt>Licensed to</dt><dd>${h(L.org || '')}</dd><dt>Order code</dt><dd>${h(L.order || '')}</dd><dt>This computer</dt><dd>${h(D.device)}</dd><dt>Version</dt><dd>${h(D.version)} (${h(D.built)})</dd><dt>Updates until</dt><dd>${h(L.upd || '')}</dd><dt>Records saved in</dt><dd>${h(D.dataDir || 'this computer')}</dd></dl>
      <div class="r"><button class="p" id="ld-bk">Back up now</button><button id="ld-bf">Open backups folder</button><button id="ld-ref">Refresh licence</button><button id="ld-sec">Security check</button><button id="ld-mv">Move to another computer</button><button id="ld-x">Close</button></div>
      <p class="er" id="ld-e" role="status"></p>`, false);
    $('#ld-x').onclick = () => dlg.close();
    $('#ld-bk').onclick = async () => { try { const f = await D.backupNow(); $('#ld-e').textContent = 'Backed up to ' + f; } catch (e) { $('#ld-e').textContent = e.message; } };
    $('#ld-bf').onclick = () => D.openBackups();
    $('#ld-sec').onclick = () => window.lynkSecurityCheck();
    $('#ld-ref').onclick = async () => { try { const r = await D.activate(L.order); await apply(r.key); $('#ld-e').textContent = 'Licence refreshed. Updates until ' + window.LYNK_DESKTOP_LIC.upd; } catch (e) { $('#ld-e').textContent = e.message; } };
    $('#ld-mv').onclick = async () => {
      if (!confirm(`Release the licence from this computer? ${name} will stop opening here until it is activated again. Back up first and copy the backup to the new computer.`)) return;
      try { await D.backupNow(); await D.release(L.order); localStorage.removeItem(K); window.LYNK_DESKTOP_LIC = null; gate('Licence released. Activate it on the new computer with the same order code.'); } catch (e) { $('#ld-e').textContent = e.message; } };
  };
  /* device security check: firewall, disk encryption, Secure Boot / firmware protection, antivirus, app files */
  window.lynkSecurityCheck = async function (auto) {
    if (!D.securityCheck) return;
    let r; try { r = await D.securityCheck(); } catch (e) { if (!auto) alert(e.message); return; }
    localStorage.setItem('lynk-desktop-seccheck', String(Date.now()));
    if (auto && !r.problems) return;
    const L = { on: 'On', off: 'Off', unknown: 'Check' };
    const $ = shell(`<h2 id="ld-h">Security check</h2><p class="mu">${r.problems ? `${r.problems} setting${r.problems > 1 ? 's need' : ' needs'} attention on this computer. Health and financial records need an encrypted disk, a firewall and a locked screen.` : 'No problems found on this computer.'} Lynk only reads these settings; it does not change them.</p>
      <ul class="sc">${r.checks.map(c => `<li><span class="st ${c.state}">${L[c.state]}</span><b>${h(c.label)}</b><div>${h(c.detail)}</div>${c.state !== 'on' && c.fix ? `<div class="fx">How: ${h(c.fix)}</div>` : ''}</li>`).join('')}</ul>
      <div class="r"><button class="p" id="ld-x">Close</button><button id="ld-again">Check again</button></div>`, false);
    $('#ld-x').onclick = () => dlg.close();
    $('#ld-again').onclick = () => window.lynkSecurityCheck();
  };
  async function apply(key, fresh) {
    const L = await check(key);
    localStorage.setItem(K, key.trim()); window.LYNK_DESKTOP_LIC = L;
    /* Supply and Books read the plan from their own licence setting */
    if (typeof tSave === 'function' && typeof tCfg === 'function' && tCfg().key !== key.trim()) { try { tSave({ key: key.trim() }); if (typeof licLoad === 'function') await licLoad(); } catch (e) { /* the plan falls back to Starter */ } }
    if (newer(L)) return stale(L);
    if (dlg && dlg.open) dlg.close();
    if (fresh && typeof toast === 'function') toast(`${name} is activated on this computer`);
    if (Date.now() - Number(localStorage.getItem('lynk-desktop-seccheck') || 0) > 30 * 864e5) setTimeout(() => window.lynkSecurityCheck(true), fresh ? 1500 : 8000);
  }
  async function boot() {
    const k = localStorage.getItem(K);
    if (!k) return gate();
    try { await apply(k); } catch (e) { localStorage.removeItem(K); gate(e.message); }
  }
  D.onMenu && D.onMenu(a => { if (a === 'licence') window.lynkDesktopPanel(); if (a === 'security') window.lynkSecurityCheck(); if (a === 'backup') D.backupNow().then(f => typeof toast === 'function' && toast('Backed up to ' + f)).catch(e => alert(e.message)); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
