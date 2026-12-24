/* Lynk Sign: routing, header and connection to storage */
const VIEWS = { home: renderHome, docs: renderDocs, new: renderNew, doc: renderDoc, sign: renderSign, templates: renderTemplates, bulk: renderBulk, verify: renderVerify, contacts: renderContacts, reports: renderReports, setup: renderSetup };
const NAV_OK = { setup: () => can('setup'), new: () => can('send'), bulk: () => can('send') };
const navOk = k => !NAV_OK[k] || NAV_OK[k]();
const route = () => { const h = location.hash.slice(1); if (h === 'doc' && !OPEN) return 'docs'; if (h === 'sign' && !SG) return 'home'; return h in VIEWS && navOk(h) ? h : 'home'; };
function rerender() {
  const v = route(); for (const x of Object.keys(VIEWS)) { const s = $('v-' + x); if (s) s.hidden = x !== v; }
  document.body.classList.toggle('signing', v === 'sign');
  for (const a of document.querySelectorAll('#nav a')) { const k = a.getAttribute('href').slice(1); a.hidden = !navOk(k); (k === v || (v === 'doc' && k === 'docs')) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
  $('cl-name').textContent = S.cfg.name || 'Company'; document.title = `${S.cfg.name || 'Company'} · Lynk Sign`;
  const rs = $('role-sel'); if (document.activeElement !== rs) rs.innerHTML = opts(Object.entries(ROLES), myRole);
  try { VIEWS[v](); } catch (e) { console.error(e); toast('Display error: ' + e.message); }
  if (window.LYNK_CLOUD && list('envelopes').some(x => x.finalPending && !x.final)) { clearTimeout(rerender.fp); rerender.fp = setTimeout(finalizePending, 800); }
  for (const f of AFTER) try { f(v); } catch (e) { console.error(e); }
}
let rq = 0; function soon() { if (!rq) rq = requestAnimationFrame(() => { rq = 0; rerender(); }); }
let lastV = '';
addEventListener('hashchange', () => { setNav(false); const v = route(); if (v !== 'sign' && SG && SG.stage !== 'thanks') SG = null; if (v !== 'new') C.sel = null; rerender(); if (v !== lastV) scrollTo(0, 0); lastV = v; });
$('role-sel').addEventListener('change', e => { myRole = e.target.value; lsSet('sign.role', myRole); toast('Screens set for ' + ROLES[myRole]); soon(); });
function setNav(o) { document.body.classList.toggle('nav-open', o); $('scrim').hidden = !o; $('menu-btn').setAttribute('aria-expanded', String(o)); }
$('menu-btn').addEventListener('click', () => setNav(!document.body.classList.contains('nav-open'))); $('scrim').addEventListener('click', () => setNav(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) setNav(false); });
new ResizeObserver(() => document.documentElement.style.setProperty('--toph', document.querySelector('.top').offsetHeight + 'px')).observe(document.querySelector('.top'));
addEventListener('claude:export', e => e.detail.setRows('#docs-body', list('envelopes').map(x => ({ Document: x.title, Envelope: x.no, Code: x.code, Status: ST[x.status][0], People: x.recipients.map(r => `${r.name} (${r.status})`).join('; '), Updated: new Date(x.updated).toLocaleString() }))));
LSIG.mount({ appName: 'Lynk Sign', after: '#verify' });
rerender();

const setSync = t => $('sync').textContent = t;
(async () => {
  const offline = msg => { setSync('Not saving'); $('banner').textContent = msg; window.supReady = true; };
  const timer = setTimeout(() => { if (!db) offline('Storage is not connected, so changes will be lost on reload. Open this app on claude.ai while signed in to save your documents.'); }, 10000);
  try {
    const use = n => window.claude && claude.use ? claude.use(n).catch(() => null) : Promise.resolve(null);
    const [d, x, u, a] = await Promise.all(['db', 'downloads', 'user', 'assets'].map(use)); dl = x; usr = u; assets = a;
    if (u) { try { ME.id = await u.id(); ME.owner = !!(await u.isOwner()); } catch (e) {} }
    if (!d) { clearTimeout(timer); offline('Storage is not available in this view, so changes will be lost on reload. Open this app on claude.ai while signed in to save your documents.'); soon(); return; }
    db = d; let got = 0; const want = COLS.length + 1;
    const loaded = () => { if (++got !== want) return; clearTimeout(timer); window.supReady = true;
      if (window.claude && window.claude.__demo) { setSync('Demo · this browser'); $('banner').innerHTML = 'Demo version: documents are kept only in this browser and no email is sent. Try it with the sample documents; do not upload real patient or client records. <button type="button" class="btn sm" data-a="demoreset">Reset demo</button>';
        if (!localStorage.getItem('sign.demoSeeded') && !list('envelopes').length) { localStorage.setItem('sign.demoSeeded', '1'); loadSample(); } }
      else { setSync('Saved · live'); $('banner').textContent = ''; }
      expireCheck(); finalizePending(); const me = window.LYNK_CLOUD && LYNK_CLOUD.me; if (me && me.org && !S.cfg.name && can('setup')) saveCfg({ name: me.org.name }); };
    for (const c of COLS) { let first = true; const q = c === 'audit' ? db.collection(c).orderBy('t', 'desc').limit(2000) : db.collection(c);
      q.onSnapshot(sn => { const m = {}; for (const doc of sn.docs) m[doc.id] = doc.data(); S[c] = m; if (first && (!sn.metadata || !sn.metadata.fromCache || sn.docs.length)) { first = false; loaded(); } if (!['envelopes'].includes(c) || !['new', 'sign'].includes(route())) soon(); }, e => { setSync('Sync error'); toast('Could not load ' + c + ': ' + (e.message || e.code || e)); }); }
    let f2 = true; db.doc('config/settings').onSnapshot(sn => { if (sn.exists) S.cfg = { ...S.cfg, ...sn.data() }; if (f2) { f2 = false; loaded(); } soon(); }, () => {}); soon();
  } catch (e) { clearTimeout(timer); offline('Could not connect to storage: ' + (e.message || e)); }
})();
