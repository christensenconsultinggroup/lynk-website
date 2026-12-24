/* ============================================================
   LYNK WEBSITE SETTINGS: edit these lines, then upload again.
   ============================================================ */
const LYNK = {
  // Your Lynk Cloud address (the server in lynk-cloud.zip). Sign in and free trials go here.
  appUrl: 'https://app.YOURDOMAIN.com',
  // Demo addresses people can try without signing up (sample data, kept in their own browser).
  // Leave as they are to send people to a free trial on appUrl instead.
  supplyDemo:   'https://YOUR-SUPPLY-DEMO.ondigitalocean.app',
  booksDemo:    'https://YOUR-BOOKS-DEMO.ondigitalocean.app',
  pharmacyDemo: 'https://YOUR-PHARMACY-APP.ondigitalocean.app',
  clinicDemo:   'https://YOUR-CLINIC-APP.ondigitalocean.app',
  signDemo:     'https://YOUR-SIGN-DEMO.ondigitalocean.app',
  // (If you leave the five demo addresses as they are, "Try it" opens the demos that come with this website, in demo/.)
  // Desktop installers. Leave this as it is to keep installers private: the Windows/Mac/Linux buttons then go to the
  // desktop prices, and buyers get their download link by email (Lynk Cloud: DESKTOP_GITHUB_REPO + DESKTOP_GITHUB_TOKEN).
  // For open downloads instead, paste a PUBLIC release address, e.g. 'https://github.com/YOUR-GITHUB-NAME/lynk-desktop/releases/latest',
  // or upload the installer files into this website's downloads/ folder and write 'downloads/'.
  desktopUrl: 'https://github.com/YOUR-GITHUB-NAME/lynk-desktop/releases/latest',
  // Stripe Payment Links: used while appUrl above is still 'https://app.YOURDOMAIN.com' (no Lynk Cloud server yet).
  // Make each link in Stripe (Product catalogue, then Payment Links) and paste it next to its plan. A plan left empty
  // shows "Ask us" instead. Monthly plans: 'product.plan'. Yearly plans (optional): 'product.plan.year'.
  // Desktop licences: 'product.desktop'. After a customer pays, Stripe emails you; you then set up their account
  // or send their desktop licence key (made with the licence tool on your computer).
  payLinks: {
    'supply.starter': '', 'supply.growth': '', 'supply.pro': '',
    'books.starter': '', 'books.plus': '', 'books.pro': '', 'books.firm': '',
    'pharmacy.essentials': '', 'pharmacy.professional': '',
    'clinic.solo': '', 'clinic.practice': '', 'clinic.group': '',
    'sign.solo': '', 'sign.team': '', 'sign.business': '',
    'supply.desktop': '', 'books.desktop': '', 'pharmacy.desktop': '', 'clinic.desktop': '', 'sign.desktop': ''
  },
  // Where the contact form sends to.
  email: 'hello@lynkhealth.example',
  // Annual billing: how many months are free when paying for a year up front.
  annualFreeMonths: 2
};

/* Prices per month. ca = Canadian dollars, us = US dollars. null = "Let's talk".
   unit = priced per store or provider; no unit = one price for the whole business. */
const PRICES = {
  supply: {
    starter: {ca: 39,  us: 29},
    growth:  {ca: 99,  us: 75},
    pro:     {ca: 229, us: 169},
    ent:     {ca: 499, us: 379, from: true}
  },
  books: {
    starter: {ca: 15,  us: 12},
    plus:    {ca: 39,  us: 29},
    pro:     {ca: 69,  us: 52},
    firm:    {ca: 149, us: 112}
  },
  pharmacy: {
    essentials:   {ca: 199, us: 149, unit: 'store'},
    professional: {ca: 279, us: 209, unit: 'store'},
    group:        {ca: 239, us: 179, unit: 'store', min: 3},
    enterprise:   {ca: null, us: null, unit: 'store', min: 10}
  },
  clinic: {
    solo:       {ca: 49, us: 36, unit: 'provider'},
    practice:   {ca: 69, us: 52, unit: 'provider'},
    group:      {ca: 59, us: 45, unit: 'provider', min: 5},
    enterprise: {ca: null, us: null, unit: 'provider', min: 25}
  },
  sign: {
    solo:       {ca: 9,  us: 7},
    team:       {ca: 29, us: 22},
    business:   {ca: 79, us: 59},
    enterprise: {ca: null, us: null}
  },
  addons: {
    crm:          {ca: 29,  us: 22,  per: 'month for 3 users, then $9 per user', monthly: true, name: 'CRM & Marketing (any product)'},
    supply_ai:    {ca: 19,  us: 15,  per: 'month',                     monthly: true,  name: 'Claude assistant (Supply Starter to Pro)'},
    supply_whs:   {ca: 25,  us: 19,  per: 'warehouse / month',         monthly: true,  name: 'Extra warehouse (Supply)'},
    users:        {ca: 15,  us: 12,  per: '5 users / month',           monthly: true,  name: '5 more users (Supply, Books or Sign)'},
    payroll:      {ca: 25,  us: 19,  per: 'month + $4 per employee paid', monthly: true, name: 'Payroll (Books)'},
    claude:       {ca: 39,  us: 29,  per: 'store or provider / month', monthly: true,  name: 'Claude assistant on Essentials or Solo'},
    location:     {ca: 59,  us: 45,  per: 'location / month',          monthly: true,  name: 'Extra clinic location'},
    priority:     {ca: 59,  us: 45,  per: 'location / month',          monthly: true,  name: 'Priority support, evenings and weekends'},
    migration:    {ca: 900, us: 690, per: 'location, one time',        monthly: false, name: 'Data move from your current system'},
    training:     {ca: 600, us: 450, per: 'day, one time',             monthly: false, name: 'On-site training day'}
  }
};

/* Lynk Sign comes free with these plans (the Lynk Cloud server gives the same in lib/plans.js). */
const SIGN_INCLUDED = {
  supply: {pro: 'team', ent: 'business'}, books: {pro: 'team', firm: 'business'},
  pharmacy: {professional: 'team', group: 'team', enterprise: 'business'}, clinic: {practice: 'team', group: 'team', enterprise: 'business'}
};

/* Bundles: any 2 products, any 3 (the buyer picks them), or all four with Lynk Sign Business free.
   Set up matching coupons in Stripe. */
const BUNDLE_OFF = {2: 0.10, 3: 0.20, 4: 0.30};
const THREE_OFF = BUNDLE_OFF[3];
const PAIRS = [['pharmacy', 'clinic', 'e-prescriptions without the fax'], ['supply', 'books', 'every invoice lands in the ledger'], ['pharmacy', 'books', 'sales, payroll and tax in one login'],
  ['clinic', 'books', 'billing and payouts flow into the books'], ['supply', 'pharmacy', 'store reorders reach the warehouse']];
/* the mid plan each product is shown at in bundle examples */
const EXAMPLE = {supply: 'growth', books: 'plus', pharmacy: 'professional', clinic: 'practice', sign: 'team'};

/* Desktop licence: pay once, runs on one computer, records stay on that computer.
   price = one-time per computer = 5 years (60 months) of the matching cloud plan, rounded to the nearest 100. Includes 1 year of updates.
   packs = optional update packs: every new version released during 3, 5 or 10 more years (kept cheap on purpose).
   like = the cloud plan it matches in features. */
const DESKTOP = {
  packs: {3: 0.15, 5: 0.22, 10: 0.35},
  supply:   {ca: 5900,  us: 4500,  like: 'growth'},
  books:    {ca: 2300,  us: 1700,  like: 'plus'},
  pharmacy: {ca: 16700, us: 12500, like: 'professional'},
  clinic:   {ca: 4100,  us: 3100,  like: 'practice'},
  sign:     {ca: 500,   us: 400,   like: 'solo'}
};

/* ---------- nothing below needs editing ---------- */
const NAMES = {supply: 'Lynk Supply', books: 'Lynk Books', pharmacy: 'Lynk Pharmacy', clinic: 'Lynk Clinic', sign: 'Lynk Sign'};
const TIER_NAMES = {supply: {starter: 'Starter', growth: 'Growth', pro: 'Healthcare Pro', ent: 'Enterprise'}, books: {starter: 'Starter', plus: 'Plus', pro: 'Pro', firm: 'Accountant firm'},
  pharmacy: {essentials: 'Essentials', professional: 'Professional', group: 'Group', enterprise: 'Enterprise'}, clinic: {solo: 'Solo', practice: 'Practice', group: 'Group', enterprise: 'Enterprise'}, sign: {solo: 'Solo', team: 'Team', business: 'Business', enterprise: 'Enterprise'}};
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const ST = {cur: localStorage.getItem('lynk-cur') || (/^en-US/.test(navigator.language) ? 'us' : 'ca'), bill: localStorage.getItem('lynk-bill') || 'month'};
const money = n => { const r = Math.round(n * 100) / 100; return (ST.cur === 'us' ? 'US$' : '$') + r.toLocaleString('en-CA', {minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2}); };
const perMonth = n => ST.bill === 'year' ? n * (12 - LYNK.annualFreeMonths) / 12 : n;
const appReady = () => LYNK.appUrl && !LYNK.appUrl.includes('YOURDOMAIN');
/* paid products only: Sign is free when another plan includes it */
function bestBundle(set) {
  const core = ['supply', 'books', 'pharmacy', 'clinic'], n = set.length;
  if (core.every(i => set.includes(i))) return {k: 'complete', name: 'Lynk Complete', off: BUNDLE_OFF[4]};
  if (n >= 3) return {k: 'three', name: 'Pick 3', off: BUNDLE_OFF[3]};
  if (n === 2) return {k: 'two', name: 'Any 2', off: BUNDLE_OFF[2]};
  return null;
}
const signFree = picks => { let best = null; const o = ['solo', 'team', 'business', 'enterprise']; for (const [p, t] of picks) { const s = (SIGN_INCLUDED[p] || {})[t]; if (s && (!best || o.indexOf(s) > o.indexOf(best))) best = s; } return best; };

// links: demo, trial, sign in
for (const a of $$('[data-demo]')) {
  const url = LYNK[a.dataset.demo + 'Demo'];
  if (url && !url.includes('YOUR-')) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
  else if (a.dataset.demo) { a.href = 'demo/' + a.dataset.demo + '/'; a.target = '_blank'; a.rel = 'noopener'; }
  else if (appReady()) { a.href = LYNK.appUrl + '/account/#signup'; }
  else { a.setAttribute('aria-disabled', 'true'); a.title = 'Demo link not set yet: add it in assets/site.js'; a.addEventListener('click', e => { e.preventDefault(); alert('The demo address has not been added yet.\n\nOpen assets/site.js and paste the address next to ' + a.dataset.demo + 'Demo.'); }); }
}
// desktop installers (file names come from lynk-desktop/scripts/build.js)
for (const a of $$('[data-desk]')) {
  const base = (LYNK.desktopUrl || '').replace(/\/$/, ''), k = a.dataset.desk, os = a.dataset.os;
  const file = {win: `lynk-${k}-desktop-win-x64.exe`, mac: `lynk-${k}-desktop-mac-universal.dmg`, linux: null}[os];
  if (!base || base.includes('YOUR-')) { a.href = 'pricing.html#desktop'; a.title = 'Buy a desktop licence: the download link comes by email'; continue; }
  if (/github\.com/.test(base)) a.href = file ? base + '/download/' + file : base;
  else a.href = file ? base + '/' + file : base + '/';
}
for (const a of $$('[data-signin-show]')) { if (appReady()) a.href = LYNK.appUrl + '/account/#login'; else a.href = 'index.html#contact'; }
/* No server yet: "Start free trial" opens the free demos instead, and plan buttons use the Stripe Payment Links */
const payLink = k => { const L = LYNK.payLinks || {}; return (ST.bill === 'year' && L[k + '.year']) || L[k] || ''; };
const openNew = a => { a.target = '_blank'; a.rel = 'noopener'; };
for (const a of $$('[data-trial]')) {
  if (appReady()) { a.href = LYNK.appUrl + '/account/#signup'; continue; }
  if (a.closest('.card.price')) continue; // plan cards are set in wireBuy()
  const demoBeside = a.parentElement && a.parentElement.querySelector('[data-demo]');
  if (demoBeside) { a.href = 'pricing.html#' + demoBeside.dataset.demo; a.textContent = 'See prices'; continue; }
  a.href = 'index.html#try'; if (a.textContent.trim()) a.textContent = /free trial/i.test(a.textContent) ? 'Try the free demo' : a.textContent;
}
function wireBuy() {
  if (appReady()) return;
  for (const a of $$('.card.price [data-trial]')) {
    const el = a.closest('.card.price').querySelector('[data-price]'); if (!el) continue;
    const key = el.dataset.price, url = payLink(key), demo = 'demo/' + key.split('.')[0] + '/';
    if (url) { a.href = url; openNew(a); a.textContent = 'Buy now'; }
    else { a.href = 'index.html#contact'; a.removeAttribute('target'); a.textContent = 'Ask us'; }
    let d = a.nextElementSibling; if (!d || !d.matches('.demo-link')) { d = document.createElement('a'); d.className = 'demo-link'; d.textContent = 'or try the free demo'; d.style.cssText = 'display:block;text-align:center;margin-top:8px;font-size:.9em'; a.after(d); }
    d.href = demo; openNew(d);
  }
}
for (const a of $$('[data-signin]')) { if (appReady()) a.href = LYNK.appUrl + '/account/#login'; else a.hidden = true; }
for (const a of $$('[data-mail]')) { a.href = 'mailto:' + LYNK.email; if (!a.children.length) a.textContent = LYNK.email; }
$$('[data-year]').forEach(e => e.textContent = new Date().getFullYear());
$$('[data-free]').forEach(e => e.textContent = LYNK.annualFreeMonths);
$$('[data-three]').forEach(e => e.textContent = Math.round(THREE_OFF * 100) + '%');
$$('[data-off]').forEach(e => e.textContent = Math.round(BUNDLE_OFF[e.dataset.off] * 100) + '%');

// mobile menu
const menu = $('.menu'), nav = $('#nav');
if (menu) { menu.addEventListener('click', () => { nav.classList.toggle('open'); menu.setAttribute('aria-expanded', nav.classList.contains('open')); }); $$('#nav a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open'))); }

// prices
function drawPrices() {
  for (const b of $$('[data-cur]')) b.setAttribute('aria-pressed', String(b.dataset.cur === ST.cur));
  for (const b of $$('[data-bill]')) b.setAttribute('aria-pressed', String(b.dataset.bill === ST.bill));
  for (const el of $$('[data-price]')) {
    const [prod, tier] = el.dataset.price.split('.'), p = PRICES[prod][tier];
    const was = el.parentElement.querySelector('.was');
    if (p[ST.cur] == null) { el.innerHTML = 'Let\'s talk'; if (was) was.textContent = p.min ? p.min + '+ ' + p.unit + 's' : ''; continue; }
    el.innerHTML = `${p.from ? '<small>from </small>' : ''}${money(perMonth(p[ST.cur]))} <small>/${p.unit ? p.unit + '/' : ''}mo</small>`;
    if (was) was.textContent = ST.bill === 'year' ? `${money(p[ST.cur])}/mo paid monthly · billed yearly` : (p.min ? `${p.min} or more ${p.unit}s` : 'Billed monthly · cancel anytime');
  }
  for (const el of $$('[data-addon]')) { const a = PRICES.addons[el.dataset.addon]; el.textContent = money(a[ST.cur]); }
  for (const el of $$('[data-pick3]')) drawPick3(el);
  for (const el of $$('[data-complete]')) {
    const core = ['supply', 'books', 'pharmacy', 'clinic']; let full = 0;
    $('.b-lines', el).innerHTML = core.map(i => { const t = EXAMPLE[i], pr = PRICES[i][t][ST.cur]; full += pr; return `<li><span>${NAMES[i]} ${TIER_NAMES[i][t]}</span><span>${money(perMonth(pr))}</span></li>`; }).join('') + `<li><span>Lynk Sign Business</span><span>Free</span></li>`;
    const now = full * (1 - BUNDLE_OFF[4]);
    $('.b-was', el).textContent = money(perMonth(full)) + '/mo';
    $('.b-now', el).innerHTML = money(perMonth(now)) + '<small>/mo</small>';
    $('.b-save', el).textContent = `Save ${money(perMonth(full - now) * 12)} a year`;
  }
  for (const el of $$('[data-desktop]')) drawDesktop(el);
  if (window.drawCalc) drawCalc();
  wireBuy();
}
/* "Pick 3": three product and plan menus, priced live with the 3-product discount */
function drawPick3(el) {
  const rows = $$('.p3row', el), picks = [];
  for (const r of rows) {
    const ps = $('select[data-k=prod]', r), ts = $('select[data-k=tier]', r), prod = ps.value;
    if (ts.dataset.for !== prod) { ts.innerHTML = Object.keys(PRICES[prod]).filter(t => PRICES[prod][t].ca != null).map(t => `<option value="${t}"${t === EXAMPLE[prod] ? ' selected' : ''}>${TIER_NAMES[prod][t]}</option>`).join(''); ts.dataset.for = prod; }
    picks.push([prod, ts.value]);
  }
  const dup = new Set(picks.map(p => p[0])).size < picks.length, msg = $('.p3msg', el);
  let full = 0;
  $('.b-lines', el).innerHTML = picks.map(([p, t]) => { const pr = PRICES[p][t], m = pr[ST.cur]; full += m; return `<li><span>${NAMES[p]} ${TIER_NAMES[p][t]}${pr.unit ? ' (1 ' + pr.unit + ')' : ''}</span><span>${money(perMonth(m))}</span></li>`; }).join('');
  const sf = signFree(picks), hasSign = picks.some(p => p[0] === 'sign');
  if (sf && !hasSign) $('.b-lines', el).innerHTML += `<li><span>Lynk Sign ${TIER_NAMES.sign[sf]}</span><span>Free</span></li>`;
  const off = dup ? 0 : BUNDLE_OFF[3], now = full * (1 - off);
  msg.textContent = dup ? 'Choose three different products to get the discount.' : '';
  $('.b-was', el).textContent = off ? money(perMonth(full)) + '/mo' : '';
  $('.b-now', el).innerHTML = money(perMonth(now)) + '<small>/mo</small>';
  $('.b-save', el).textContent = off ? `Save ${money(perMonth(full - now) * 12)} a year` : '';
  const a = $('[data-p3calc]', el); if (a) a.href = 'pricing.html?' + picks.map(([p, t]) => p + '=' + t).join('&') + '#calc';
}
for (const el of $$('[data-pick3]')) el.addEventListener('change', () => drawPick3(el));

/* desktop licence table: one-time price, optional updates, and the 3- and 5-year cost next to the matching cloud plan */
/* buying a desktop licence happens on Lynk Cloud's download page (Stripe checkout, then the download link) */
const buyUrl = p => appReady() ? LYNK.appUrl.replace(/\/$/, '') + '/download/?buy=' + p : (payLink(p + '.desktop') || 'index.html#contact');
for (const a of $$('[data-buydesk]')) { a.href = buyUrl(a.dataset.buydesk); if (!appReady() && /^https?:/.test(a.href) && !a.href.startsWith(location.origin)) openNew(a); }
const pack = (once, y) => Math.round(once * DESKTOP.packs[y] / 10) * 10;
function drawDesktop(el) {
  $('tbody', el).innerHTML = ['supply', 'books', 'pharmacy', 'clinic', 'sign'].map(p => {
    const d = DESKTOP[p], once = d[ST.cur], cloud5 = PRICES[p][d.like][ST.cur] * 60;
    return `<tr><th scope="row">${NAMES[p]} Desktop<small>like ${TIER_NAMES[p][d.like]}, per computer</small></th><td><b>${money(once)}</b><small>once · 1 year of updates</small></td><td>${money(pack(once, 3))}</td><td>${money(pack(once, 5))}</td><td>${money(pack(once, 10))}</td><td>${money(cloud5)}<small>5 years of cloud</small></td><td><a class="btn t sm" href="${buyUrl(p)}"${/^https/.test(buyUrl(p)) && !appReady() ? ' target="_blank" rel="noopener"' : ''}>${appReady() || payLink(p + '.desktop') ? 'Buy' : 'Ask us'}</a></td></tr>`;
  }).join('');
}

for (const b of $$('[data-cur]')) b.addEventListener('click', () => { ST.cur = b.dataset.cur; localStorage.setItem('lynk-cur', ST.cur); drawPrices(); });
for (const b of $$('[data-bill]')) b.addEventListener('click', () => { ST.bill = b.dataset.bill; localStorage.setItem('lynk-bill', ST.bill); drawPrices(); });

// pricing page: product tabs
for (const tabs of $$('.ptabs')) {
  const btns = $$('button', tabs);
  const pick = b => { for (const x of btns) { const on = x === b; x.setAttribute('aria-selected', String(on)); document.getElementById(x.getAttribute('aria-controls')).hidden = !on; } };
  for (const b of btns) b.addEventListener('click', () => { pick(b); history.replaceState(null, '', '#' + b.dataset.p); });
  const h = location.hash.slice(1), first = btns.find(b => b.dataset.p === h); if (first) pick(first);
}

// video players with chapters
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
for (const pl of $$('[data-player]')) {
  const v = $('video', pl), list = $('ol', pl), ch = JSON.parse(pl.dataset.player);
  list.innerHTML = ch.map(([t, label]) => `<li><button type="button" data-t="${t}"><time>${fmt(t)}</time><span>${label}</span></button></li>`).join('');
  for (const b of $$('button', list)) b.addEventListener('click', () => { v.currentTime = +b.dataset.t; v.play().catch(() => {}); });
  v.addEventListener('timeupdate', () => { let cur = null; for (const b of $$('button', list)) if (v.currentTime >= +b.dataset.t - .05) cur = b; for (const b of $$('button', list)) b.setAttribute('aria-current', String(b === cur)); });
}
// video tabs (home page)
for (const tabs of $$('.vtabs')) {
  const btns = $$('button', tabs);
  for (const b of btns) b.addEventListener('click', () => {
    for (const x of btns) { const on = x === b; x.setAttribute('aria-selected', String(on)); const panel = document.getElementById(x.getAttribute('aria-controls')); panel.hidden = !on; if (!on) $('video', panel).pause(); }
  });
}

// contact form
const cf = $('#contact-form');
if (cf) cf.addEventListener('submit', e => {
  e.preventDefault(); const g = id => document.getElementById(id).value.trim();
  const want = $$('input[name=c-prod]:checked').map(x => x.value).join(', ') || 'Not sure yet';
  const body = `Name: ${g('c-name')}\nOrganization: ${g('c-org')}\nEmail: ${g('c-email')}\nPhone: ${g('c-phone')}\nInterested in: ${want}\nSize (stores, providers, warehouses): ${g('c-size')}\n\n${g('c-msg')}`;
  location.href = `mailto:${LYNK.email}?subject=${encodeURIComponent('Lynk demo request: ' + g('c-org'))}&body=${encodeURIComponent(body)}`;
});

// pricing calculator: any mix of products, bundle discount applied automatically
const calc = $('#calc');
if (calc) {
  window.drawCalc = () => {
    const v = id => document.getElementById(id), num = id => Math.max(0, parseInt((v(id) || {}).value || '0', 10));
    const lines = []; let monthly = 0, once = 0, custom = false; const chosen = [];
    for (const prod of ['supply', 'books', 'pharmacy', 'clinic', 'sign']) {
      const tier = v(prod + '-tier').value; if (tier === 'none') { const h = v(prod + '-hint'); if (h) h.textContent = ''; continue; }
      const p = PRICES[prod][tier], qty = p.unit ? Math.max(1, num(prod + '-qty')) : 1, hint = v(prod + '-hint');
      if (v(prod + '-qty')) v(prod + '-qty').disabled = !p.unit;
      if (hint) hint.textContent = p.min && qty < p.min ? `${TIER_NAMES[prod][tier]} starts at ${p.min} ${p.unit}s` : '';
      chosen.push(prod);
      if (p[ST.cur] == null) { custom = true; lines.push([`${NAMES[prod]} ${TIER_NAMES[prod][tier]} × ${qty}`, 'Custom quote']); continue; }
      const m = p[ST.cur] * qty; monthly += m; lines.push([`${NAMES[prod]} ${TIER_NAMES[prod][tier]}${p.unit ? ' × ' + qty + ' ' + p.unit + (qty > 1 ? 's' : '') : ''}`, money(perMonth(m)) + '/mo']);
    }
    const sf = signFree(chosen.map(p => [p, v(p + '-tier').value]));
    if (sf && chosen.includes('sign')) { const o = ['solo', 'team', 'business', 'enterprise'], t = v('sign-tier').value; if (o.indexOf(t) <= o.indexOf(sf)) { const pr = PRICES.sign[t][ST.cur] || 0; monthly -= pr; chosen.splice(chosen.indexOf('sign'), 1); lines.push([`Lynk Sign ${TIER_NAMES.sign[t]}: included with your plan`, '−' + money(perMonth(pr)) + '/mo']); } }
    else if (sf) lines.push([`Lynk Sign ${TIER_NAMES.sign[sf]}`, 'Free']);
    const prodTotal = monthly, b = bestBundle(chosen);
    if (b && prodTotal) { const d = prodTotal * b.off; monthly -= d; lines.push([`${b.name}: ${Math.round(b.off * 100)}% off`, '−' + money(perMonth(d)) + '/mo']); }
    for (const cb of $$('[data-calc-addon]')) {
      if (!cb.checked) continue; const a = PRICES.addons[cb.dataset.calcAddon], qty = num(cb.dataset.calcAddon + '-qty') || 1, amt = a[ST.cur] * qty;
      if (a.monthly) { monthly += amt; lines.push([`${a.name} × ${qty}`, money(perMonth(amt)) + '/mo']); } else { once += amt; lines.push([`${a.name} × ${qty}`, money(amt) + ' once']); }
    }
    const pm = perMonth(monthly);
    $('#t-month').textContent = money(pm);
    $('#t-year').textContent = money(pm * 12) + (ST.bill === 'year' ? ' billed once a year' : ' per year');
    $('#t-once').textContent = once ? money(once) + ' one time' : 'No setup fee';
    $('#t-lines').innerHTML = lines.map(([a, c]) => `<li><span>${a}</span><b>${c}</b></li>`).join('') || '<li><span>Choose a plan to see a price</span></li>';
    $('#t-bundle').textContent = b ? `${b.name} discount applied.` : chosen.length === 1 ? 'Add a second Lynk product to save 10%, or a third to save 20%.' : '';
    $('#t-custom').hidden = !custom;
    $('#t-cur').textContent = ST.cur === 'us' ? 'US dollars' : 'Canadian dollars';
  };
  const q = new URLSearchParams(location.search); for (const [k, t] of q) { const s = document.getElementById(k + '-tier'); if (s && [...s.options].some(o => o.value === t)) s.value = t; }
  calc.addEventListener('input', drawCalc); calc.addEventListener('change', drawCalc);
}
drawPrices();
