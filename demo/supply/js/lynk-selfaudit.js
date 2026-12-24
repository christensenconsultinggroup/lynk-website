/* Inspection readiness: a self-audit checklist for each Lynk app, a register of required documents with uploads and
   review dates, and the history of every self-audit with its findings and follow-up.
   - Checklists follow what inspectors ask for: Health Canada GUI-0069 / GUI-0001, FDA 21 CFR 205 / 211 / DSCSA, EU GDP 2013/C 343/01,
     provincial pharmacy and physician college inspections, NAPRA, CSQM 1 / AICPA peer review, and record-keeping rules.
   - Where the app holds the data, the check runs itself (negative stock, expired stock, counts, temperature logs, narcotic
     reconciliation, missing quality agreements, overdue SOP reviews, unsigned notes…) and suggests the answer.
   - Being ready for an inspection is still your responsibility; this list helps you prepare and does not replace the regulator's own guidance.
   Same file in every Lynk app. */
(function () {
  'use strict';
  const T = document.title || '';
  const APP = typeof narcRec === 'function' ? 'pharmacy' : (typeof S !== 'undefined' && S.envelopes) ? 'sign' : (typeof S !== 'undefined' && S.notes && S.patients) ? 'clinic' : /Books/i.test(T) ? 'books' : 'supply';
  const say = t => typeof toast === 'function' ? toast(t) : alert(t);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = c => { try { return S[c] ? Object.values(S[c]) : []; } catch { return []; } };
  const td = () => new Date().toISOString().slice(0, 10);
  const add = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const ago = n => add(td(), -n);
  const who = () => { try { if (typeof userName === 'function') return userName(); } catch { } try { if (typeof ME !== 'undefined' && ME) return ME.name || ME.email || 'Owner'; } catch { } return 'Staff'; };
  const ID = () => (typeof uid === 'function' ? uid() : Math.random().toString(36).slice(2, 12));
  const n = v => Number(v) || 0;
  const r = (ok, note) => ({ ok, note });
  const cnt = (a, what, max = 6) => a.length ? `${a.length} ${what}: ${a.slice(0, max).join(', ')}${a.length > max ? '…' : ''}` : '';
  const drop = d => { d.querySelectorAll('[popover]').forEach(x => document.body.append(x)); d.remove(); };
  const rec = c => { try { if (!S[c]) S[c] = {}; } catch { } };
  ['selfaudits', 'regdocs', 'files'].forEach(rec);
  const doSave = (c, o) => { rec(c); return save(c, o); };
  const log = (a, d) => { try { audit(a, d); } catch { } };

  /* ---------- auto checks ---------- */
  const A = {
    negStock: () => { if (typeof STK === 'undefined') return null; const bad = Object.entries(STK.lot || {}).filter(([, q]) => q < -0.0001).map(([id]) => (S.lots[id] || {}).no || id); return bad.length ? r(false, cnt(bad, 'lots below zero')) : r(true, 'No lot is below zero'); },
    expiredSellable: () => { if (typeof STK === 'undefined') return null; const bad = L('lots').filter(l => l.exp && l.exp < td() && (STK.lot[l.id] || 0) > 0 && !['quarantine', 'recalled', 'rejected', 'destroyed', 'hold'].includes(l.status)).map(l => l.no); return bad.length ? r(false, cnt(bad, 'expired lots still available to sell; move them to quarantine')) : r(true, 'Expired stock is held'); },
    heldStock: () => { if (typeof STK === 'undefined') return null; const h = L('lots').filter(l => ['quarantine', 'recalled', 'rejected', 'hold'].includes(l.status) && (STK.lot[l.id] || 0) > 0); return r(null, h.length ? `${h.length} lots on hold. Check that they sit in a marked, separate area` : 'No stock on hold'); },
    countsYear: () => { if (typeof STK === 'undefined') return null; const counted = new Set(L('counts').filter(c => c.status === 'posted' && new Date(c.created).toISOString().slice(0, 10) >= ago(365)).flatMap(c => (c.lines || []).map(x => x.itemId))); const miss = L('items').filter(i => (STK.item[i.id] || 0) > 0 && !counted.has(i.id)).map(i => i.name); return miss.length ? r(false, cnt(miss, 'stocked items not counted in 12 months')) : r(true, 'Every stocked item was counted in the last 12 months'); },
    openCounts: () => { const o = L('counts').filter(c => c.status === 'open' && Date.now() - n(c.created) > 7 * 864e5).map(c => c.no); return o.length ? r(false, cnt(o, 'counts open over 7 days')) : r(true, 'No stale counts'); },
    countVar: () => { const v = L('counts').filter(c => c.status === 'posted' && n(c.created) > Date.now() - 90 * 864e5).flatMap(c => (c.lines || []).filter(x => x.counted !== '' && n(x.counted) !== n(x.expected)).map(x => c.no)); return v.length ? r(null, `${v.length} count lines differed from the system in 90 days. Each needs a recorded reason`) : r(true, 'No count differences in 90 days'); },
    custQA: () => { const bad = L('customers').filter(c => ['hospital', 'wholesaler', 'gov'].includes(c.type) && !(c.qaNo || c.qaSigned)).map(c => c.name); return bad.length ? r(false, cnt(bad, 'customers need a quality agreement')) : r(true, 'Every customer that needs one has a quality agreement on file'); },
    supQA: () => { const bad = L('suppliers').filter(s => !(s.qa || s.qaNo)).map(s => s.name); return bad.length ? r(false, cnt(bad, 'suppliers without a quality agreement')) : r(true, 'Every supplier has a quality agreement'); },
    qaReview: () => { const bad = [...L('customers'), ...L('suppliers')].filter(x => x.qaReview && x.qaReview < td()).map(x => x.name); return bad.length ? r(false, cnt(bad, 'agreements past their review date')) : r(true, 'No agreement is past review'); },
    custLic: () => { const bad = L('customers').filter(c => c.licExp && c.licExp < td()).map(c => c.name); return bad.length ? r(false, cnt(bad, 'customer licences expired')) : r(true, 'Customer licences are current'); },
    supLic: () => { const bad = L('suppliers').filter(s => s.gdpExp && s.gdpExp < td()).map(s => s.name); return bad.length ? r(false, cnt(bad, 'supplier GDP/GMP certificates expired')) : r(true, 'Supplier certificates are current'); },
    sopReview: () => { const bad = L('sops').filter(s => s.status === 'effective' && s.review && s.review < td()).map(s => s.no || s.title); return bad.length ? r(false, cnt(bad, 'SOPs past review')) : r(L('sops').length ? true : false, L('sops').length ? 'All effective SOPs are within review' : 'No SOPs recorded yet'); },
    sopTrain: () => { const sops = L('sops').filter(s => s.status === 'effective'), ppl = ((S.cfg || {}).staff || []).map(p => p.name).filter(Boolean); if (!sops.length || !ppl.length) return null; let gap = 0; for (const s of sops) for (const p of ppl) if (!L('training').some(t => t.sopId === s.id && t.person === p && t.ver === s.ver)) gap++; return gap ? r(false, `${gap} person-SOP pairs not trained on the current version`) : r(true, 'Everyone is trained on current SOPs'); },
    selfInsp: () => { const d = [...L('qaudits').filter(q => q.type === 'self').map(q => q.date), ...L('selfaudits').filter(x => x.status === 'closed').map(x => x.closed)].filter(Boolean).sort().pop(); return d && d >= ago(365) ? r(true, 'Last self-inspection ' + d) : r(false, d ? 'Last self-inspection ' + d + ', over a year ago' : 'No self-inspection on record'); },
    capa: () => { const bad = L('qe').filter(q => q.status !== 'closed' && q.due && q.due < td()).map(q => q.no); return bad.length ? r(false, cnt(bad, 'quality events past due')) : r(true, 'No overdue deviations or CAPAs'); },
    devAge: () => { const bad = L('qe').filter(q => q.type === 'dev' && q.status === 'open' && (q.opened || '') && q.opened < ago(30)).map(q => q.no); return bad.length ? r(false, cnt(bad, 'deviations open over 30 days')) : r(true, 'No deviation open over 30 days'); },
    tempLogs: () => { const t = L('temps').filter(x => n(x.t) > Date.now() - 7 * 864e5 || (x.date && x.date >= ago(7))); return t.length ? r(true, `${t.length} temperature readings in the last 7 days`) : r(false, 'No temperature readings in the last 7 days'); },
    excursions: () => { const bad = L('qe').filter(q => /temperature/i.test(q.cat || '') && q.status !== 'closed').map(q => q.no); return bad.length ? r(false, cnt(bad, 'temperature excursions not closed')) : r(true, 'All excursions are closed'); },
    mockRecall: () => { const d = L('recalls').filter(x => x.mock).map(x => x.date).sort().pop(); return d && d >= ago(365) ? r(true, 'Mock recall ' + d) : r(false, 'No mock recall in the last 12 months'); },
    returnsOpen: () => { const bad = L('rmas').filter(x => !['closed', 'done', 'credited', 'destroyed'].includes(x.status) && (x.date || '') < ago(30)).map(x => x.no); return bad.length ? r(false, cnt(bad, 'returns open over 30 days')) : r(true, 'Returns are processed on time'); },
    // pharmacy
    narc: () => { if (typeof narcRec !== 'function') return null; const m = td().slice(0, 7), prev = add(m + '-01', -1).slice(0, 7); const bad = [...narcRec(prev), ...narcRec(m)].filter(x => Math.abs(x.diff) > 0.001).map(x => x.d.name); return bad.length ? r(false, cnt([...new Set(bad)], 'controlled drugs do not reconcile')) : r(true, 'Narcotic and controlled drug records reconcile (this and last month)'); },
    narcCount: () => { const c = L('drugs').filter(d => d.ctrl), miss = c.filter(d => !L('ledger').some(l => l.drugId === d.id && l.type === 'count' && l.t > Date.now() - 30 * 864e5)).map(d => d.name); return !c.length ? null : miss.length ? r(false, cnt(miss, 'controlled drugs not counted in 30 days')) : r(true, 'All controlled drugs counted in 30 days'); },
    phExpired: () => { const bad = L('lots').filter(l => n(l.qty) > 0 && l.exp && l.exp < td() && !l.quar).map(l => (S.drugs[l.drugId] || {}).name || l.lot); return bad.length ? r(false, cnt(bad, 'expired lots still in dispensing stock')) : r(true, 'No expired stock in dispensing inventory'); },
    phFridge: () => { const days = new Set(L('temps').filter(x => x.date >= ago(7)).map(x => x.date)); return days.size >= 5 ? r(true, `Fridge logged on ${days.size} of the last 7 days`) : r(false, `Fridge logged on only ${days.size} of the last 7 days`); },
    phExc: () => { const bad = L('temps').filter(x => x.date >= ago(90) && typeof badTemp === 'function' && badTemp(x) && !x.action); return bad.length ? r(false, `${bad.length} out-of-range readings with no action recorded`) : r(true, 'Every out-of-range reading has an action'); },
    lic: () => { const bad = L('licences').filter(l => l.exp && l.exp < td()).map(l => l.name || l.type || l.no); const soon = L('licences').filter(l => l.exp && l.exp >= td() && l.exp < add(td(), 60)); return bad.length ? r(false, cnt(bad, 'licences or registrations expired')) : r(L('licences').length ? true : false, L('licences').length ? `All current${soon.length ? `; ${soon.length} expire within 60 days` : ''}` : 'No licences recorded'); },
    incidents: () => { const bad = L('incidents').filter(i => !['closed', 'done', 'resolved'].includes(i.stage || i.status) && n(i.t) < Date.now() - 30 * 864e5); return bad.length ? r(false, `${bad.length} incidents open over 30 days`) : r(true, 'Incidents are followed up'); },
    // clinic
    unsigned: () => { const bad = L('notes').filter(x => x.status !== 'signed' && n(x.t || x.created) && n(x.t || x.created) < Date.now() - 7 * 864e5); return bad.length ? r(false, `${bad.length} chart notes unsigned for over 7 days`) : r(true, 'Notes are signed within a week'); },
    labsOpen: () => { const bad = L('labs').filter(l => l.status === 'resulted'); return bad.length ? r(false, `${bad.length} results waiting for a provider to review`) : r(true, 'No results waiting for review'); },
    refsOpen: () => { const bad = L('refs').filter(x => !['done', 'closed', 'seen', 'booked'].includes(x.status) && (x.date || '') < ago(60)); return bad.length ? r(false, `${bad.length} referrals open over 60 days without a booking`) : r(true, 'Referrals are tracked'); },
    // books
    bank: () => { const bad = L('banktx').filter(t => t.status === 'new' && (t.date || '') < ago(30)); return bad.length ? r(false, `${bad.length} bank lines over 30 days old not matched`) : r(true, 'Bank reconciled within 30 days'); },
    lock: () => { const d = (S.cfg || {}).lockDate; return d && d >= ago(120) ? r(true, 'Books locked to ' + d) : r(false, d ? 'Books locked only to ' + d : 'No period lock set'); },
    arOld: () => { if (typeof invOpen !== 'function') return null; const bad = L('invoices').filter(i => invOpen(i) > 0.01 && (i.due || '') < ago(90)); return r(bad.length ? null : true, bad.length ? `${bad.length} invoices over 90 days late. Review for bad debt` : 'No invoice over 90 days late'); },
    // sign
    envStuck: () => { const bad = L('envelopes').filter(e => ['sent', 'out', 'partial'].includes(e.status) && n(e.sent || e.created) < Date.now() - 30 * 864e5); return bad.length ? r(false, `${bad.length} envelopes waiting over 30 days`) : r(true, 'No stale envelopes'); },
    // all apps
    auditTrail: () => { const a = L('audit'); return a.length ? r(true, `${a.length} entries in the activity log`) : r(false, 'Activity log is empty'); },
  };

  /* ---------- checklists: [id, question, where inspectors look, auto check] ---------- */
  const SUPPLY = [
    ['Licences and registrations', [['s-del', 'Establishment / drug licence (DEL, state wholesale licence or WDA) is current and its scope matches what you do', 'GUI-0002 · 21 CFR 205 · EU GDP 1.1', null, 'del'], ['s-ctl', 'Controlled substances licence or DEA registration is current, if you handle them', 'NCR · 21 CFR 1301', null, 'ctl'], ['s-cl', 'Every customer you ship to holds a current licence, verified', 'GUI-0069 s.5 · DSCSA', 'custLic'], ['s-sl', 'Every supplier is licensed and qualified (GDP/GMP certificate on file)', 'GUI-0069 · EU GDP 5.2', 'supLic']]],
    ['Quality system', [['s-qm', 'Quality manual and organization chart are current; a responsible person is named', 'EU GDP 2.2 · GUI-0069', null, 'qm'], ['s-sop', 'All SOPs are approved and within their review date', 'GUI-0069 · ISO 9001 7.5', 'sopReview'], ['s-tr', 'Staff are trained on the current version of each SOP', 'EU GDP 2.4', 'sopTrain'], ['s-si', 'A self-inspection was completed in the last 12 months', 'EU GDP 8 · GUI-0069', 'selfInsp'], ['s-capa', 'No deviation or CAPA is past its due date', 'ICH Q10 · ISO 13485 8.5', 'capa'], ['s-dev', 'Deviations are investigated within 30 days', 'GUI-0069', 'devAge'], ['s-cc', 'Changes to equipment, systems or SOPs went through change control', 'Annex 15 · GUI-0050']]],
    ['Quality agreements', [['s-cqa', 'Quality agreements are signed with customers who need them (hospitals, wholesalers, government)', 'EU GDP 7 · GUI-0069', 'custQA'], ['s-sqa', 'Quality agreements are signed with every supplier and outsourced service (carriers, 3PL)', 'EU GDP 7.2', 'supQA'], ['s-qar', 'No agreement is past its review date', 'EU GDP 7', 'qaReview']]],
    ['Inventory accuracy', [['s-neg', 'No stock is below zero', 'Data integrity', 'negStock'], ['s-cnt', 'Every stocked item was counted in the last 12 months', 'GUI-0069 · ISO 9001', 'countsYear'], ['s-open', 'No count is left open', '', 'openCounts'], ['s-var', 'Every count difference has a recorded reason and approval', 'ALCOA+', 'countVar'], ['s-exp', 'Expired stock is not available to sell', 'EU GDP 5.9', 'expiredSellable'], ['s-hold', 'Quarantined, recalled and returned stock is physically separated and labelled', 'EU GDP 3.2', 'heldStock'], ['s-nr', 'Controlled substances register reconciles to physical stock', 'NCR s.8 · 21 CFR 1304']]],
    ['Storage and temperature', [['s-tl', 'Temperatures are logged for every controlled area', 'GUI-0069 · USP <1079>', 'tempLogs'], ['s-exc', 'Every excursion is investigated and closed', 'GUI-0069 s.4', 'excursions'], ['s-map', 'Warehouse and fridge mapping studies are on file and current', 'GUI-0069 App. · WHO TRS 961', null, 'map'], ['s-cal', 'Thermometers and data loggers are calibrated', 'ISO 17025 certificates', null, 'cal'], ['s-pest', 'Cleaning and pest control records are complete', 'EU GDP 3.2']]],
    ['Recalls and returns', [['s-mr', 'A mock recall was done in the last 12 months', 'GUI-0069 · 21 CFR 7', 'mockRecall'], ['s-ret', 'Returns are assessed and closed within 30 days', 'EU GDP 6.3', 'returnsOpen'], ['s-fm', 'Falsified or suspect product is reported and segregated', 'EU FMD · DSCSA']]],
    ['Records and data integrity', [['s-at', 'The activity log is on and complete', '21 CFR Part 11 · Annex 11', 'auditTrail'], ['s-acc', 'User access was reviewed in the last 6 months; no shared logins', 'Annex 11 s.12'], ['s-bk', 'Backups are taken and a restore was tested', 'Annex 11 s.7'], ['s-val', 'Computer systems are validated (IQ/OQ/PQ) for their use', 'GAMP 5 · GUI-0050', null, 'val']]],
  ];
  const PHARM = [
    ['Licences and staff', [['p-lic', 'Pharmacy licence and staff registrations are current', 'Provincial college · NAPRA', 'lic'], ['p-mgr', 'The designated manager is registered and named on the licence', 'Provincial college'], ['p-pp', 'Policies and procedures manual is reviewed in the last year', 'Provincial college', null, 'pp']]],
    ['Narcotics and controlled drugs', [['p-rec', 'Narcotic and controlled drug records reconcile (purchases, sales, counts)', 'NCR · BOTDR · CDSA', 'narc'], ['p-cnt', 'Physical counts of controlled drugs in the last 30 days', 'NAPRA · college standard', 'narcCount'], ['p-lt', 'Losses and thefts were reported to Health Canada within 10 days', 'NCR s.42', null, 'lt'], ['p-dest', 'Expired narcotics are kept separate until destroyed with a witness', 'Health Canada guidance']]],
    ['Drug storage', [['p-exp', 'No expired stock in dispensing inventory', 'College standard', 'phExpired'], ['p-fr', 'Fridge temperatures logged at least twice daily', 'NVSCG · college standard', 'phFridge'], ['p-ex', 'Out-of-range readings have a recorded action', 'Vaccine storage guidelines', 'phExc'], ['p-cal', 'Fridge thermometers or loggers are calibrated', '', null, 'cal']]],
    ['Dispensing and records', [['p-hc', 'Prescription records and hard copies are filed and retrievable', 'Provincial regulation'], ['p-inc', 'Medication incidents are documented and followed up', 'AIMS / SafetyNET-Rx', 'incidents'], ['p-ref', 'Required references are current', 'College standard'], ['p-cmp', 'Compounding: NAPRA risk assessment and facility requirements met', 'NAPRA non-sterile / sterile', null, 'cmp']]],
    ['Privacy and records', [['p-po', 'A privacy officer is named and the privacy policy is posted', 'PIPEDA · PHIPA / HIA', null, 'priv'], ['p-at', 'The activity log is on; user access is reviewed', 'Privacy acts', 'auditTrail'], ['p-ret', 'Records are kept for the required period', 'Provincial regulation']]],
  ];
  const CLINIC = [
    ['Registration and insurance', [['c-reg', 'Every provider\u2019s registration with their college is current', 'College register', null, 'reg'], ['c-ins', 'Liability protection (e.g. CMPA) is current for each provider', '', null, 'ins'], ['c-pol', 'Clinic policies are reviewed in the last year', 'College standard', null, 'pp']]],
    ['Medical records', [['c-uns', 'Chart notes are signed within 7 days', 'College medical records standard', 'unsigned'], ['c-lab', 'Test results are reviewed and acted on', 'College test results standard', 'labsOpen'], ['c-ref', 'Referrals are tracked until the patient is seen', 'College referral standard', 'refsOpen'], ['c-ret', 'Records are kept for the required period and can be transferred', 'Provincial regulation'], ['c-chart', 'A sample of charts was audited in the last year', 'Peer review / QI']]],
    ['Privacy and consent', [['c-po', 'A privacy officer is named; privacy notice is posted', 'PHIPA / HIA / PIPEDA · HIPAA', null, 'priv'], ['c-con', 'Consent forms are on file for procedures and virtual care', 'CMPA guidance', null, 'consent'], ['c-at', 'The activity log is on; staff access is reviewed', 'Privacy acts', 'auditTrail'], ['c-brc', 'There is a written process for privacy breaches', 'Privacy commissioners', null, 'breach']]],
    ['Infection control and safety', [['c-ipac', 'Infection prevention and control practices are followed', 'Provincial IPAC guidance', null, 'ipac'], ['c-ster', 'Sterilization logs are complete for reusable instruments', 'CSA Z314'], ['c-vax', 'Vaccine fridge is logged twice daily; excursions handled', 'NVSCG'], ['c-em', 'Emergency drugs and equipment are in date and checked monthly', 'College standard']]],
  ];
  const BOOKS = [
    ['Practice quality (for firms)', [['b-qm', 'A quality management system is documented and evaluated yearly', 'CSQM 1 · SQMS 1', null, 'qm'], ['b-ind', 'Independence declarations are signed this year by every staff member', 'CPA Code · CSQM 1', null, 'ind'], ['b-el', 'An engagement letter is on file for every client', 'CSRS 4200 · CAS 210', null, 'el'], ['b-id', 'Client identity and beneficial owners are verified', 'FINTRAC / AML rules', null, 'aml'], ['b-cpd', 'Staff meet their CPD hours', 'Provincial CPA body'], ['b-eqr', 'Files needing review were reviewed before sign-off', 'CSQM 2']]],
    ['Books and records', [['b-bank', 'Bank accounts reconciled within 30 days', 'CRA / IRS record keeping', 'bank'], ['b-lock', 'Filed periods are locked', 'Data integrity', 'lock'], ['b-ar', 'Late receivables reviewed for bad debt', 'ASPE / GAAP', 'arOld'], ['b-ret', 'Records kept 6 years (CRA) / 7 years (IRS) with receipts', 'ITA s.230 · IRC 6001'], ['b-pay', 'Payroll remittances and sales tax returns filed on time', 'CRA / IRS / HMRC']]],
    ['Security', [['b-at', 'The activity log is on; user access is reviewed', 'CPA Code (confidentiality)', 'auditTrail'], ['b-bk', 'Backups are taken and a restore was tested', ''], ['b-ppl', 'Staff who left no longer have access', '']]],
  ];
  const SIGN = [
    ['Signing practice', [['g-id', 'Your rules for checking signer identity are written down', 'PIPEDA Part 2 · ESIGN / UETA · eIDAS', null, 'idp'], ['g-st', 'No envelope is left waiting over 30 days', '', 'envStuck'], ['g-tpl', 'Templates were reviewed by the person responsible this year', '']]],
    ['Records', [['g-ret', 'Signed documents and certificates are kept for the required period', 'Retention policy', null, 'ret'], ['g-at', 'The activity log is on; user access is reviewed', '', 'auditTrail']]],
  ];
  const SETS = { supply: { title: 'GDP / GMP inspection readiness', list: SUPPLY }, pharmacy: { title: 'Pharmacy inspection readiness', list: PHARM }, clinic: { title: 'Clinic inspection readiness', list: CLINIC }, books: { title: 'Practice and records review', list: BOOKS }, sign: { title: 'Signing records review', list: SIGN } };
  const SET = SETS[APP];

  /* documents an inspector asks to see: [key, name, review every N months] */
  const REQ = {
    supply: [['del', 'Establishment / drug licence', 12], ['ctl', 'Controlled substances licence', 12], ['qm', 'Quality manual and organization chart', 24], ['map', 'Temperature mapping studies', 36], ['cal', 'Calibration certificates', 12], ['val', 'Computer system validation report', 24], ['pest', 'Pest control contract and reports', 12], ['ins', 'Insurance certificate', 12], ['bcp', 'Business continuity / emergency plan', 24]],
    pharmacy: [['plic', 'Pharmacy licence', 12], ['pp', 'Policies and procedures manual', 12], ['lt', 'Loss and theft reports', 0], ['cal', 'Fridge logger calibration', 12], ['cmp', 'Compounding risk assessment (NAPRA)', 12], ['priv', 'Privacy policy and officer', 24], ['ins', 'Liability insurance', 12]],
    clinic: [['reg', 'Provider registrations', 12], ['ins', 'Liability protection certificates', 12], ['pp', 'Clinic policies', 12], ['priv', 'Privacy policy and officer', 24], ['consent', 'Consent forms', 24], ['breach', 'Privacy breach procedure', 24], ['ipac', 'IPAC policy and audits', 12]],
    books: [['qm', 'Quality management system (CSQM 1)', 12], ['ind', 'Independence declarations', 12], ['el', 'Engagement letter templates', 24], ['aml', 'Client identification / AML program', 24], ['ins', 'Professional liability insurance', 12]],
    sign: [['idp', 'Signer identity policy', 24], ['ret', 'Records retention policy', 24]],
  }[APP];

  /* in-page question box (pop-ups and prompt() are blocked in some viewers) */
  function askBox(title, body, field, yes) { return new Promise(res => { const d = document.createElement('dialog'); d.className = 'sa-dlg sa-small';
    d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3><p class="sa-n">${esc(body)}</p>${field != null ? `<label>Your full name<input name="v" value="${esc(field)}" required></label>` : ''}<div class="sa-foot"><span class="sa-sp"></span><button value="x" class="sa-b" formnovalidate>Cancel</button><button value="ok" class="sa-b p">${esc(yes)}</button></div></form>`;
    document.body.append(d); d.showModal(); d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? (field != null ? d.querySelector('[name=v]').value.trim() : true) : null; drop(d); res(v); }); }); }
  /* ---------- files ---------- */
  async function upFile(file) {
    if (!file) return null;
    if (typeof putFile === 'function') return putFile(file);
    if (file.size > 1.5e6) { say('In this version files must be under 1.5 MB'); return null; }
    const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); });
    const f = doSave('files', { id: ID(), data, name: file.name, size: file.size, type: file.type, t: Date.now() }); return { fid: f.id, name: file.name, size: file.size, type: file.type };
  }
  const furl = f => !f ? '' : f.asset ? '/_blob/' + encodeURIComponent(f.asset) : f.fid && S.files && S.files[f.fid] ? S.files[f.fid].data : '';
  const flink = f => { const u = furl(f); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener" download="${esc(f.name || 'file')}">${esc(f.name || 'Open')}</a>` : ''; };

  /* ---------- register status ---------- */
  const latest = key => L('regdocs').filter(d => d.key === key).sort((a, b) => String(b.uploaded).localeCompare(a.uploaded))[0];
  function regStatus(key) { const d = latest(key); if (!d) return ['bad', 'Missing']; if (d.review && d.review < td()) return ['bad', 'Review overdue']; if (d.review && d.review < add(td(), 60)) return ['warn', 'Review soon']; return ['ok', 'On file']; }
  const docAuto = key => () => { const [k, t] = regStatus(key), d = latest(key); return r(k === 'ok' ? true : k === 'warn' ? null : false, d ? `${t}: ${d.title}${d.review ? ' · review ' + d.review : ''}` : 'Not in the document register yet'); };
  const items = () => SET.list.flatMap(([sec, its]) => its.map(([id, q, ref, auto, doc]) => ({ sec, id, q, ref, auto, doc })));
  const runAuto = it => { try { const f = it.auto ? A[it.auto] : it.doc ? docAuto(it.doc) : null; return f ? f() : null; } catch (e) { return null; } };
  const due = () => { const last = L('selfaudits').filter(x => x.status === 'closed').map(x => x.closed).sort().pop(); const every = n((S.cfg || {}).saEvery) || 12; return { last, next: last ? add(last, Math.round(every * 30.4)) : td(), every }; };

  /* ---------- UI ---------- */
  let tab = 'check', dlg;
  const cur = () => L('selfaudits').find(x => x.status === 'open');
  function open(t) { if (t) tab = t; if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'sa-dlg'; dlg.setAttribute('aria-labelledby', 'sa-h'); dlg.innerHTML = '<div class="sa-root"></div>'; document.body.append(dlg); dlg.addEventListener('close', () => { drop(dlg); dlg = null; }); dlg.showModal(); } draw(); }
  function draw() {
    const d = due(), a = cur();
    const head = `<div class="sa-top"><h2 id="sa-h">Inspection readiness</h2><span class="sa-sp"></span><button type="button" class="sa-b" data-x="close" aria-label="Close">Close</button></div>
      <p class="sa-n">${esc(SET.title)}. Last self-audit: <b>${d.last || 'never'}</b> · next due <b class="${d.next < td() ? 'sa-bad' : ''}">${d.next}</b> (every <select data-x="every" aria-label="How often" style="width:auto;display:inline-block;padding:2px 6px;min-height:0">${[3, 6, 12].map(m => `<option value="${m}"${m === d.every ? ' selected' : ''}>${m} months</option>`).join('')}</select>)</p>
      <div class="sa-tabs" role="tablist">${[['check', a ? 'Self-audit in progress' : 'Checklist'], ['docs', 'Document register'], ['hist', 'History']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-tab="${k}">${l}</button>`).join('')}</div>`;
    dlg.querySelector('.sa-root').innerHTML = head + `<div class="sa-body">${tab === 'docs' ? docsView() : tab === 'hist' ? histView() : checkView(a)}</div>`;
    wire();
  }
  function checkView(a) {
    const its = items(); const ans = a ? a.answers || {} : {};
    const live = its.map(it => ({ it, au: runAuto(it) }));
    const autoBad = live.filter(x => x.au && x.au.ok === false).length;
    const intro = a ? `<p class="sa-n">Started ${esc(a.started)} by ${esc(a.by)}. Answer each question; checks marked <span class="sa-tag ok">auto</span> are worked out from your records. Attach evidence where you can.</p>`
      : `<div class="sa-card"><p>Right now <b>${autoBad}</b> of the automatic checks need attention. Start a self-audit to answer every question, attach evidence, and keep a signed record for inspectors.</p><button type="button" class="sa-b p" data-x="start">Start a self-audit</button></div>`;
    let html = intro, sec = '';
    for (const { it, au } of live) {
      if (it.sec !== sec) { if (sec) html += '</div>'; sec = it.sec; html += `<h3>${esc(sec)}</h3><div class="sa-list">`; }
      const x = ans[it.id] || {}; const sug = au && au.ok !== null ? (au.ok ? 'yes' : 'no') : '';
      html += `<div class="sa-item${x.a === 'no' ? ' sa-no' : ''}"><div class="sa-q"><b>${esc(it.q)}</b>${it.ref ? `<div class="sa-ref">${esc(it.ref)}</div>` : ''}${au ? `<div class="sa-auto"><span class="sa-tag ${au.ok === true ? 'ok' : au.ok === false ? 'bad' : 'warn'}">auto</span> ${esc(au.note)}</div>` : ''}${x.files && x.files.length ? `<div class="sa-ref">Evidence: ${x.files.map(flink).join(', ')}</div>` : ''}</div>
        ${a ? `<div class="sa-a"><div class="sa-seg" role="radiogroup" aria-label="Answer">${[['yes', 'Yes'], ['no', 'No'], ['na', 'N/A']].map(([v, l]) => `<button type="button" role="radio" aria-checked="${x.a === v}" data-ans="${it.id}:${v}" class="${x.a === v ? 'on ' + v : ''}${!x.a && sug === v ? ' sug' : ''}">${l}</button>`).join('')}</div>
          <input data-note="${it.id}" value="${esc(x.note || '')}" placeholder="${x.a === 'no' ? 'What will be done, by whom, by when' : 'Note (optional)'}" aria-label="Note"><label class="sa-b sm">Attach<input type="file" data-file="${it.id}" hidden></label></div>` : ''}</div>`;
    }
    html += '</div>';
    if (a) { const done = its.filter(it => (ans[it.id] || {}).a).length; html += `<div class="sa-foot"><span>${done} of ${its.length} answered</span><span class="sa-sp"></span><button type="button" class="sa-b" data-x="useauto">Fill unanswered from automatic checks</button><button type="button" class="sa-b" data-x="discard">Discard</button><button type="button" class="sa-b p" data-x="finish"${done < its.length ? ' disabled title="Answer every question first"' : ''}>Finish and sign</button></div>`; }
    return html;
  }
  function docsView() {
    let h = `<p class="sa-n">Keep the documents an inspector asks for in one place. Upload the current version and set when it must be reviewed; old versions stay in the history.</p><table class="sa-t"><thead><tr><th>Document</th><th>Status</th><th>Current version</th><th>Review by</th><th></th></tr></thead><tbody>`;
    const keys = [...REQ, ...[...new Set(L('regdocs').map(d => d.key))].filter(k => !REQ.some(q => q[0] === k)).map(k => [k, (latest(k) || {}).title || k, 12])];
    for (const [k, name] of keys) { const d = latest(k), [c, t] = regStatus(k); h += `<tr><td>${esc(name)}</td><td><span class="sa-tag ${c}">${t}</span></td><td>${d ? `${esc(d.title)}${d.no ? ' · ' + esc(d.no) : ''} ${flink(d.file)}<div class="sa-ref">Uploaded ${esc(d.uploaded)} by ${esc(d.by)}</div>` : ''}</td><td>${d && d.review ? esc(d.review) : ''}</td><td><button type="button" class="sa-b sm" data-up="${esc(k)}" data-name="${esc(name)}">${d ? 'New version' : 'Upload'}</button></td></tr>`; }
    h += `</tbody></table><button type="button" class="sa-b" data-up="other" data-name="">Add another document</button>`;
    if (L('customers').length && typeof docDlg === 'function') {
      const ps = [...L('customers').map(c => ['customer', c]), ...L('suppliers').map(s => ['supplier', s])];
      h += `<h3>Quality agreements with customers and suppliers</h3><p class="sa-n">Upload signed agreements here or on each customer or supplier (Documents). Hospitals, wholesalers and government buyers are flagged when one is missing.</p><table class="sa-t"><thead><tr><th>Name</th><th>Type</th><th>Agreement</th><th>Review by</th><th></th></tr></thead><tbody>` +
        ps.map(([k, x]) => { const has = k === 'customer' ? (x.qaNo || x.qaSigned) : (x.qa || x.qaNo); const need = k === 'supplier' || ['hospital', 'wholesaler', 'gov'].includes(x.type); const st = has ? (x.qaReview && x.qaReview < td() ? ['bad', 'Review overdue'] : ['ok', 'On file']) : need ? ['bad', 'Missing'] : ['', 'Not required']; return `<tr><td>${esc(x.name)}</td><td>${k === 'customer' ? 'Customer' : 'Supplier'}</td><td><span class="sa-tag ${st[0]}">${st[1]}</span>${x.qaNo ? ' ' + esc(x.qaNo) : ''}</td><td>${esc(x.qaReview || '')}</td><td><button type="button" class="sa-b sm" data-qa="${k}:${x.id}">Upload agreement</button></td></tr>`; }).join('') + '</tbody></table>';
    }
    const old = L('regdocs').sort((a, b) => String(b.uploaded).localeCompare(a.uploaded));
    if (old.length) h += `<details><summary>All uploads (${old.length})</summary><table class="sa-t"><tbody>${old.map(d => `<tr><td>${esc(d.title)}</td><td>${esc(d.uploaded)}</td><td>${esc(d.by)}</td><td>${flink(d.file)}</td></tr>`).join('')}</tbody></table></details>`;
    return h;
  }
  function histView() {
    const hs = L('selfaudits').filter(x => x.status === 'closed').sort((a, b) => String(b.closed).localeCompare(a.closed));
    if (!hs.length) return '<p class="sa-n">No self-audits yet. Finished self-audits are kept here with their score, findings and signature.</p>';
    const bars = hs.slice(0, 8).reverse();
    return `<div class="sa-trend" aria-label="Score trend">${bars.map(x => `<div title="${esc(x.closed)}: ${x.score}%"><span style="height:${Math.max(4, x.score)}%" class="${x.score >= 90 ? 'ok' : x.score >= 75 ? 'warn' : 'bad'}"></span><small>${esc(x.closed.slice(2))}</small></div>`).join('')}</div>
      <table class="sa-t"><thead><tr><th>No.</th><th>Finished</th><th>Signed by</th><th>Score</th><th>Findings</th><th></th></tr></thead><tbody>${hs.map(x => { const op = (x.findings || []).filter(f => !f.closed).length; return `<tr><td>${esc(x.no)}</td><td>${esc(x.closed)}</td><td>${esc(x.signedBy)}</td><td><b>${x.score}%</b></td><td>${(x.findings || []).length}${op ? ` <span class="sa-tag bad">${op} open</span>` : (x.findings || []).length ? ' <span class="sa-tag ok">all closed</span>' : ''}</td><td><button type="button" class="sa-b sm" data-view="${x.id}">Open</button> <button type="button" class="sa-b sm" data-pdf="${x.id}">PDF</button> <button type="button" class="sa-b sm" data-docx="${x.id}">Word</button></td></tr>`; }).join('')}</tbody></table>`;
  }
  function viewAudit(id) {
    const x = S.selfaudits[id]; if (!x) return; const its = items();
    dlg.querySelector('.sa-body').innerHTML = `<button type="button" class="sa-b sm" data-tab="hist">← History</button><h3>${esc(x.no)} · ${esc(x.title)}</h3><p class="sa-n">Started ${esc(x.started)} by ${esc(x.by)} · finished and signed ${esc(x.closed)} by ${esc(x.signedBy)} · score ${x.score}%</p>
      <h3>Findings and follow-up</h3>${(x.findings || []).length ? `<table class="sa-t"><thead><tr><th>Finding</th><th>Action</th><th>Status</th><th></th></tr></thead><tbody>${x.findings.map((f, i) => `<tr><td>${esc(f.q)}</td><td>${esc(f.note || '')}${f.capa ? `<div class="sa-ref">CAPA ${esc(f.capa)}</div>` : ''}</td><td>${f.closed ? `<span class="sa-tag ok">Closed ${esc(f.closed)}</span>` : '<span class="sa-tag bad">Open</span>'}</td><td>${f.closed ? '' : `<button type="button" class="sa-b sm" data-fclose="${id}:${i}">Mark done</button>${typeof S.qe === 'object' && !f.capa ? ` <button type="button" class="sa-b sm" data-capa="${id}:${i}">Raise CAPA</button>` : ''}`}</td></tr>`).join('')}</tbody></table>` : '<p class="sa-n">No findings.</p>'}
      <h3>Answers</h3><table class="sa-t"><tbody>${its.map(it => { const a = (x.answers || {})[it.id] || {}; return `<tr><td>${esc(it.q)}</td><td><span class="sa-tag ${a.a === 'yes' ? 'ok' : a.a === 'no' ? 'bad' : ''}">${{ yes: 'Yes', no: 'No', na: 'N/A' }[a.a] || '—'}</span></td><td>${esc(a.note || '')}${a.auto ? `<div class="sa-ref">Auto at the time: ${esc(a.auto.note)}</div>` : ''}${(a.files || []).map(flink).join(' ')}</td></tr>`; }).join('')}</tbody></table>`;
    wire();
  }
  function reportFile(id, fmt) {
    const x = S.selfaudits[id]; if (!x || !window.lynkExport) return false; const A2 = { yes: 'Yes', no: 'No', na: 'N/A' };
    const secs = [{ title: x.title, head: ['', ''], rows: [['Organization', (S.cfg || {}).name || ''], ['Self-audit', x.no], ['Started', `${x.started} by ${x.by}`], ['Signed', `${x.closed} by ${x.signedBy}`], ['Score', `${x.score}% (${x.yes} yes, ${x.nNo} no, ${x.na} not applicable)`], ['Note', 'Internal self-audit; not an inspection or certification by a regulator']] }, { title: 'Findings', head: ['Finding', 'Action', 'Status'], rows: (x.findings || []).map(f => [f.q, f.note || '', f.closed ? 'Closed ' + f.closed : 'Open']) }]
      .concat(SET.list.map(([sec, list]) => ({ title: sec, head: ['Question', 'Answer', 'Notes and records'], rows: list.map(([qid, q, ref]) => { const a = (x.answers || {})[qid] || {}; return [q + (ref ? ' (' + ref + ')' : ''), A2[a.a] || '', [a.note, a.auto ? 'Records showed: ' + a.auto.note : '', (a.files || []).length ? 'Evidence: ' + a.files.map(f => f.name).join(', ') : ''].filter(Boolean).join(' · ')]; }) })));
    if (!secs[1].rows.length) secs[1].rows.push(['None', '', '']);
    window.lynkExport.run(fmt, secs, `self-audit-${x.no}`); return true;
  }
  function report(id) {
    if (reportFile(id, 'pdf')) return;
    const x = S.selfaudits[id]; if (!x) return; const its = items(); const org = esc((S.cfg || {}).name || '');
    const w = window.open('', '_blank'); if (!w) return say('Allow pop-ups to open the report');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(x.no)} self-audit</title><style>body{font:12px/1.45 system-ui,sans-serif;margin:28px;color:#111}h1{font-size:20px;margin:0}h2{font-size:14px;margin:18px 0 6px;border-bottom:1px solid #999}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:4px 6px;vertical-align:top;text-align:left}.n{color:#555}.no{color:#a00;font-weight:600}@media print{button{display:none}}</style></head><body>
      <button onclick="print()">Print or save as PDF</button><h1>${org} · ${esc(x.title)}</h1><p class="n">${esc(x.no)} · started ${esc(x.started)} by ${esc(x.by)} · signed ${esc(x.closed)} by ${esc(x.signedBy)} · score ${x.score}% (${x.yes} yes, ${x.nNo} no, ${x.na} not applicable)</p>
      <h2>Findings</h2>${(x.findings || []).length ? `<table><tr><th>Finding</th><th>Action</th><th>Status</th></tr>${x.findings.map(f => `<tr><td>${esc(f.q)}</td><td>${esc(f.note || '')}</td><td>${f.closed ? 'Closed ' + esc(f.closed) : 'Open'}</td></tr>`).join('')}</table>` : '<p>None.</p>'}
      ${SET.list.map(([sec, list]) => `<h2>${esc(sec)}</h2><table>${list.map(([qid, q, ref]) => { const a = (x.answers || {})[qid] || {}; return `<tr><td style="width:52%">${esc(q)}<div class="n">${esc(ref || '')}</div></td><td style="width:8%" class="${a.a === 'no' ? 'no' : ''}">${{ yes: 'Yes', no: 'No', na: 'N/A' }[a.a] || ''}</td><td>${esc(a.note || '')}${a.auto ? `<div class="n">Records showed: ${esc(a.auto.note)}</div>` : ''}${(a.files || []).length ? `<div class="n">Evidence: ${a.files.map(f => esc(f.name)).join(', ')}</div>` : ''}</td></tr>`; }).join('')}</table>`).join('')}
      <p class="n" style="margin-top:18px">Prepared with Lynk. This is an internal self-audit; it is not an inspection or certification by a regulator.</p></body></html>`);
    w.document.close();
  }
  function uploadDlg(key, name) {
    const f = document.createElement('dialog'); f.className = 'sa-dlg sa-small';
    f.innerHTML = `<form method="dialog"><h3>${name ? 'Upload: ' + esc(name) : 'Add a document'}</h3><label>Title<input name="title" value="${esc(name)}" required></label><label>Number or version<input name="no"></label><div class="sa-2"><label>Issued / signed<input type="date" name="issued" value="${td()}"></label><label>Review or expiry date<input type="date" name="review"></label></div><label>File<input type="file" name="file"></label><div class="sa-foot"><span class="sa-sp"></span><button value="x" class="sa-b" formnovalidate>Cancel</button><button value="ok" class="sa-b p">Save</button></div></form>`;
    document.body.append(f); f.showModal();
    const rv = f.querySelector('[name=review]'), req = REQ.find(q => q[0] === key); if (req && req[2]) rv.value = add(td(), Math.round(req[2] * 30.4));
    f.addEventListener('close', async () => { if (f.returnValue === 'ok') { const g = k => f.querySelector(`[name=${k}]`); const file = g('file').files[0] ? await upFile(g('file').files[0]) : null; if (g('file').files[0] && !file) return drop(f);
      const k = key === 'other' ? 'x-' + ID() : key; doSave('regdocs', { id: ID(), key: k, title: g('title').value || name, no: g('no').value, issued: g('issued').value, review: g('review').value, file, uploaded: td(), by: who() }); log('Inspection document uploaded', g('title').value); say('Saved'); draw(); } drop(f); });
  }
  function wire() {
    const q = s => dlg.querySelectorAll(s);
    q('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
    q('[data-x]').forEach(b => { const k = b.dataset.x; if (k === 'every') { b.onchange = () => { S.cfg.saEvery = +b.value; if (typeof saveCfg === 'function') saveCfg(); draw(); }; return; } b.onclick = () => act(k); });
    q('[data-ans]').forEach(b => b.onclick = () => { const [id, v] = b.dataset.ans.split(':'); setAns(id, { a: v }); });
    q('[data-note]').forEach(i => i.onchange = () => setAns(i.dataset.note, { note: i.value }, true));
    q('[data-file]').forEach(i => i.onchange = async () => { const f = await upFile(i.files[0]); if (!f) return; const a = cur(); const x = (a.answers || {})[i.dataset.file] || {}; setAns(i.dataset.file, { files: [...(x.files || []), f] }); });
    q('[data-up]').forEach(b => b.onclick = () => uploadDlg(b.dataset.up, b.dataset.name));
    q('[data-qa]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.qa.split(':'); dlg.close(); docDlg(k, id, () => open('docs')); setTimeout(() => { const s = document.querySelector('dialog[open] select'); if (s) { s.value = 'qa'; s.dispatchEvent(new Event('change')); } }, 50); });
    q('[data-view]').forEach(b => b.onclick = () => viewAudit(b.dataset.view));
    q('[data-pdf]').forEach(b => b.onclick = () => report(b.dataset.pdf));
    q('[data-docx]').forEach(b => b.onclick = () => reportFile(b.dataset.docx, 'docx') || report(b.dataset.docx));
    q('[data-fclose]').forEach(b => b.onclick = () => { const [id, i] = b.dataset.fclose.split(':'); const x = S.selfaudits[id]; const fs = x.findings.slice(); fs[i] = { ...fs[i], closed: td(), closedBy: who() }; doSave('selfaudits', { ...x, findings: fs }); log('Self-audit finding closed', fs[i].q); viewAudit(id); });
    q('[data-capa]').forEach(b => b.onclick = () => { const [id, i] = b.dataset.capa.split(':'); const x = S.selfaudits[id]; const f = x.findings[i]; const no = typeof nextNo === 'function' ? nextNo('qe', 'QE') : 'QE-' + Date.now();
      doSave('qe', { id: ID(), no, type: 'capa', title: 'Self-audit: ' + f.q, cat: 'Self-inspection', cls: 'minor', status: 'open', opened: td(), due: add(td(), 30), owner: '', desc: f.note || '', actions: [], log: [{ t: Date.now(), who: who(), txt: 'Opened from self-audit ' + x.no }] });
      const fs = x.findings.slice(); fs[i] = { ...f, capa: no }; doSave('selfaudits', { ...x, findings: fs }); log('CAPA raised from self-audit', no); say('CAPA ' + no + ' opened'); viewAudit(id); });
  }
  function setAns(id, patch, quiet) { const a = cur(); if (!a) return; const ans = { ...(a.answers || {}) }; ans[id] = { ...(ans[id] || {}), ...patch }; doSave('selfaudits', { ...a, answers: ans }); if (!quiet) draw(); }
  async function act(k) {
    if (k === 'close') return dlg.close();
    if (k === 'start') { const no = 'SA-' + String(L('selfaudits').length + 1).padStart(3, '0'); doSave('selfaudits', { id: ID(), no, app: APP, title: SET.title, status: 'open', started: td(), by: who(), answers: {} }); log('Self-audit started', no); return draw(); }
    const a = cur(); if (!a) return;
    if (k === 'useauto') { const ans = { ...(a.answers || {}) }; let c = 0; for (const it of items()) { if ((ans[it.id] || {}).a) continue; const au = runAuto(it); if (au && au.ok !== null) { ans[it.id] = { ...(ans[it.id] || {}), a: au.ok ? 'yes' : 'no', note: (ans[it.id] || {}).note || (au.ok ? '' : au.note) }; c++; } } doSave('selfaudits', { ...a, answers: ans }); say(`${c} answers filled from your records. Review them before signing`); return draw(); }
    if (k === 'discard') { if (!await askBox('Discard this self-audit?', 'Your answers will be removed. The activity log keeps a note.', null, 'Discard')) return; if (typeof del === 'function') del('selfaudits', a.id); else { delete S.selfaudits[a.id]; } log('Self-audit discarded', a.no); return draw(); }
    if (k === 'finish') {
      const its = items(), ans = { ...(a.answers || {}) }; for (const it of its) { const au = runAuto(it); if (au) ans[it.id] = { ...ans[it.id], auto: au }; }
      const v = its.map(it => (ans[it.id] || {}).a); const yes = v.filter(x => x === 'yes').length, nNo = v.filter(x => x === 'no').length, na = v.filter(x => x === 'na').length;
      if (its.some(it => (ans[it.id] || {}).a === 'no' && !(ans[it.id] || {}).note)) return say('Write the action for every "No" answer first');
      const name = await askBox('Sign this self-audit', 'Typing your name confirms the answers are complete and true. It is saved with the date and added to the activity log.', who(), 'Sign and save'); if (!name) return;
      const findings = its.filter(it => ans[it.id].a === 'no').map(it => ({ id: it.id, q: it.q, note: ans[it.id].note }));
      doSave('selfaudits', { ...a, answers: ans, status: 'closed', closed: td(), signedBy: name, signedAt: Date.now(), yes, no: a.no, nNo, na, score: Math.round(100 * yes / Math.max(1, yes + nNo)), findings });
      log('Self-audit signed', `${a.no}: ${Math.round(100 * yes / Math.max(1, yes + nNo))}%, ${findings.length} findings`); try { window.LYNK_INT && LYNK_INT.emit('selfaudit.completed', { no: a.no, score: Math.round(100 * yes / Math.max(1, yes + nNo)), findings: findings.length }); } catch { }
      say('Self-audit saved to history'); tab = 'hist'; return draw();
    }
  }

  /* ---------- entry point in the side menu ---------- */
  function addNav() {
    const nav = document.getElementById('nav') || document.querySelector('aside nav, nav'); if (!nav || document.getElementById('sa-nav')) return;
    const a = document.createElement('a'); a.id = 'sa-nav'; a.href = '#'; a.setAttribute('role', 'button');
    a.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg><span>Inspection readiness</span>';
    a.onclick = e => { e.preventDefault(); if (typeof setNav === 'function') try { setNav(false); } catch { } open(); };
    const groups = nav.querySelectorAll('.ng'); const g = [...groups].find(x => /quality|compliance|settings|reports|practice|admin/i.test((x.querySelector('h4') || {}).textContent || '')) || groups[groups.length - 1] || nav;
    const h = g.querySelector('h4'); if (h && h.nextSibling) g.insertBefore(a, h.nextSibling); else g.append(a);
    const d = due(); if (d.next < td()) { const s = document.createElement('span'); s.className = 'sa-dot'; s.title = 'Self-audit due'; a.append(s); }
  }

  /* ---------- sample records for demos: past self-audits, a filled-in document register and sign-offs ----------
     Runs only when sample data is loaded (the demo, or "Load sample data") and only when the register and history are empty.
     Every name and number is invented. */
  const SA_STAFF = { supply: ['R. Okafor', 'Quality assurance'], pharmacy: ['J. Whitfield', 'Pharmacist manager'], clinic: ['Dr. N. Osei', 'Medical director'], books: ['L. Fontaine, CPA', 'Engagement partner'], sign: ['Marcus Bell', 'Office manager'] };
  const SA_ACTIONS = ['Procedure updated and sent for approval; owner to sign off within 30 days', 'Retraining booked for the staff involved; attendance to be logged', 'Missing record found and filed; added to the monthly checklist', 'Corrected, and a second-person check added to the procedure', 'Supplier asked for a current certificate; follow-up date set', 'Review meeting held; changes recorded in the minutes', 'Reminder set so this is checked every month'];
  const SA_NOTES = { del: 'Issued by the regulator, sample copy', ctl: 'Controlled substances licence, sample copy', qm: 'Version 4, approved by quality head', map: 'Summer and winter mapping, warehouse and cold room', cal: 'Loggers, fridges and scales', plic: 'Annual renewal', pp: 'Reviewed with all staff', priv: 'Privacy officer named on page 2', reg: 'All providers listed', ins: 'Certificates for all providers', el: 'Standard letters for review and compilation engagements' };
  async function seedSample() {
    if (L('selfaudits').length || L('regdocs').length) return false;
    const real = Date.now; let fake = null; Date.now = () => (fake == null ? real.call(Date) : fake);
    const DAY = 864e5, now = real.call(Date), ds = t => new Date(t).toISOString().slice(0, 10);
    const [who0, role0] = SA_STAFF[APP] || ['Owner', 'Owner'];
    try {
      /* document register: most current, one overdue, one due soon, the last one missing so the warning shows */
      const req = REQ || [];
      req.forEach(([key, title, every], i) => {
        if (req.length > 3 && i === req.length - 1) return;
        const issuedAgo = 40 + (i * 53) % 280, issued = ds(now - issuedAgo * DAY);
        let review = every ? ds(now + (Math.round(every * 30.4) - issuedAgo) * DAY) : '';
        if (i === 1) review = ds(now - 12 * DAY);
        if (i === 2 && every) review = ds(now + 35 * DAY);
        const name = title.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) + '.txt';
        const txt = `SAMPLE DOCUMENT (Lynk demo)\n\n${title}\nDocument no. ${key.toUpperCase()}-${String(1001 + i)}\nIssued ${issued}${review ? '\nNext review ' + review : ''}\n\nThis is placeholder text so the document register has something to open. Upload your real document in its place.`;
        const data = 'data:text/plain;base64,' + btoa(unescape(encodeURIComponent(txt)));
        const f = doSave('files', { id: ID(), data, name, size: txt.length, type: 'text/plain', t: now - issuedAgo * DAY });
        doSave('regdocs', { id: ID(), key, title, no: `${key.toUpperCase()}-${1001 + i}`, issued, review, note: SA_NOTES[key] || '', file: { fid: f.id, name, size: txt.length, type: 'text/plain' }, uploaded: issued, by: who0 });
      });
      /* two signed self-audits: last year's (all findings closed) and last month's (one still open) */
      const its = items(), made = [];
      [[0, 372, 7, 3], [1, 26, 11, 5]].forEach(([k, agoDays, every, off]) => {
        const ans = {}; let nNo = 0;
        its.forEach((it, j) => {
          const a = j % every === off ? 'no' : j % 13 === 12 ? 'na' : 'yes';
          ans[it.id] = { a, note: a === 'no' ? SA_ACTIONS[(j + k) % SA_ACTIONS.length] : '' }; if (a === 'no') nNo++;
        });
        const yes = its.filter(it => ans[it.id].a === 'yes').length, na = its.length - yes - nNo, closed = ds(now - agoDays * DAY);
        const findings = its.filter(it => ans[it.id].a === 'no').map((it, j) => {
          const fx = { id: it.id, q: it.q, note: ans[it.id].note };
          if (k === 0 || j > 0) Object.assign(fx, { closed: ds(now - (agoDays - 14 - j * 3) * DAY), closedBy: who0 });
          return fx;
        });
        const x = { id: ID(), no: 'SA-' + String(k + 1).padStart(3, '0'), app: APP, title: SET.title, status: 'closed', started: ds(now - (agoDays + 2) * DAY), by: who0, answers: ans, closed, signedBy: who0, signedAt: now - agoDays * DAY + 15 * 36e5, yes, nNo, na, score: Math.round(100 * yes / Math.max(1, yes + nNo)), findings, sample: true };
        doSave('selfaudits', x); made.push(x);
      });
      /* sign-offs, oldest first so the chain links up. Skipped when the log already has entries. */
      if (window.LSIG && !(LSIG.all() || []).length) {
        const sig = [];
        for (const x of made) sig.push({ t: x.signedAt, name: who0, role: role0, meaning: 'Self-audit completed and signed', title: `${x.title} ${x.no}`, ref: x.no, doc: { selfaudit: x.no, score: x.score }, kind: 'selfaudit', link: x.id });
        const recent = (c, nn) => L(c).slice(-nn);
        if (APP === 'supply') {
          recent('lots', 4).forEach((l, i) => sig.push({ t: now - (20 - i * 4) * DAY, name: 'R. Okafor', role: 'Quality assurance', meaning: 'Released for sale (QA release)', title: `Lot ${l.lot || l.no || ''}`, ref: l.lot || '', doc: { lot: l.lot, item: l.itemId, exp: l.exp }, kind: 'lot', link: l.id }));
          recent('sops', 2).forEach((s, i) => sig.push({ t: now - (40 - i * 9) * DAY, name: 'R. Okafor', role: 'Quality assurance', meaning: 'Approved', title: `SOP ${s.no || ''} ${s.title || s.name || ''}`.trim(), ref: s.no || '', doc: { sop: s.no, v: s.ver || s.version }, kind: 'sop', link: s.id }));
        } else if (APP === 'pharmacy') {
          recent('rxs', 5).forEach((r, i) => sig.push({ t: now - (6 - i) * DAY, name: 'J. Whitfield', role: 'Pharmacist', meaning: 'Final check: right patient, drug, dose and label', title: `Prescription ${r.no || r.rxNo || ''}`.trim(), ref: r.no || '', doc: { rx: r.id, drug: r.drugId, qty: r.qty }, kind: 'rx', link: r.id }));
        } else if (APP === 'clinic') {
          recent('notes', 5).forEach((nt, i) => sig.push({ t: now - (9 - i * 2) * DAY, name: 'Dr. N. Osei', role: 'Physician', meaning: 'Signed visit note', title: `${nt.type || 'Visit'} note`, ref: nt.date || '', doc: { note: nt.id, pt: nt.patientId }, kind: 'note', link: nt.id }));
        } else if (APP === 'books') {
          recent('payruns', 3).forEach((p, i) => sig.push({ t: now - (45 - i * 14) * DAY, name: 'L. Fontaine, CPA', role: 'Engagement partner', meaning: 'Payroll approved for payment', title: `Pay run ${p.no || p.period || p.date || ''}`.trim(), ref: p.no || p.date || '', doc: { payrun: p.id, net: p.net || p.total }, kind: 'payrun', link: p.id }));
        }
        sig.sort((a, b) => a.t - b.t);
        for (const s of sig) { fake = Math.round(s.t); try { await LSIG.record({ ...s, method: 'type' }); } catch (e) { } }
      }
      log('Sample inspection records loaded', `${L('regdocs').length} documents, ${made.length} self-audits`);
      return true;
    } finally { Date.now = real; }
  }
  /* In the demo, add them once the sample company is in place (also for demos started before this was added). */
  const SA_MAIN = { supply: 'items', pharmacy: 'patients', clinic: 'patients', books: 'accounts', sign: 'envelopes' };
  const SA_FLAG = { supply: 'sup.demoSeeded', pharmacy: 'rx.demoSeeded', clinic: 'emr.demoSeeded', books: 'bk.demoSeeded', sign: 'sign.demoSeeded' };
  function trySeed(tries) {
    let ok = false;
    try { ok = window.claude && window.claude.__demo && localStorage.getItem(SA_FLAG[APP]) && L(SA_MAIN[APP]).length > 0; } catch (e) { }
    if (ok) { setTimeout(() => { seedSample().catch(e => console.warn('sample inspection records', e)); }, 1500); return; }
    if (tries > 0) setTimeout(() => trySeed(tries - 1), 1000);
  }
  setTimeout(() => trySeed(45), 1500);
  /* "Load sample data" outside the demo adds them as well */
  for (const fn of ['loadSample', 'loadBooksSample']) if (typeof window[fn] === 'function') {
    const f = window[fn], w = function (...a) { const r = f.apply(this, a); setTimeout(() => seedSample().catch(() => { }), 3000); return r; }; Object.assign(w, f); window[fn] = w;
  }
  window.lynkSelfAudit = { open, items, run: runAuto, app: APP, seed: seedSample };
  const css = document.createElement('style');
  css.textContent = `.sa-dlg{max-width:980px;width:calc(100vw - 24px);max-height:calc(100vh - 24px);border:0;border-radius:16px;padding:20px 22px;color:#14263a;font:14.5px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}.sa-dlg::backdrop{background:rgba(9,40,46,.6)}.sa-small{max-width:520px}
.sa-top{display:flex;align-items:center;gap:8px}.sa-top h2{margin:0;font-size:21px}.sa-sp{flex:1}.sa-n{color:#4b5866;margin:6px 0 10px}.sa-bad{color:#b42318}.sa-ref{color:#5f6b78;font-size:12.5px}.sa-dlg h3{margin:18px 0 8px;font-size:16px}
.sa-tabs{display:flex;gap:6px;border-bottom:1px solid #dfe5ea;margin:6px 0 12px}.sa-tabs button{font:inherit;font-weight:600;border:0;background:none;padding:8px 12px;border-bottom:3px solid transparent;color:#4b5866;cursor:pointer}.sa-tabs [aria-selected=true]{color:#0d6b74;border-color:#0d6b74}
.sa-b{font:inherit;font-weight:600;border:1px solid #c4ced6;background:#fff;color:#14263a;border-radius:9px;padding:7px 12px;cursor:pointer;min-height:38px;display:inline-flex;align-items:center}.sa-b.p{background:#0d6b74;border-color:#0d6b74;color:#fff}.sa-b.sm{min-height:32px;padding:4px 10px;font-size:13px}.sa-b[disabled]{opacity:.5;cursor:not-allowed}
.sa-card{border:1px solid #dfe5ea;border-radius:12px;padding:14px;background:#f6fafb}.sa-list{display:grid;gap:8px}.sa-item{display:grid;grid-template-columns:1fr minmax(260px,360px);gap:12px;border:1px solid #e3e8ec;border-radius:10px;padding:10px 12px}.sa-item.sa-no{border-color:#f0b8b0;background:#fff8f7}
@media (max-width:760px){.sa-item{grid-template-columns:1fr}}.sa-auto{margin-top:4px;font-size:13px}.sa-a{display:grid;gap:6px;align-content:start}.sa-a input:not([type=file]){font:inherit;border:1px solid #c4ced6;border-radius:8px;padding:6px 8px}
.sa-seg{display:flex;border:1px solid #c4ced6;border-radius:9px;overflow:hidden}.sa-seg button{flex:1;font:inherit;font-weight:600;border:0;background:#fff;padding:6px;cursor:pointer;min-height:36px}.sa-seg button+button{border-left:1px solid #c4ced6}.sa-seg .sug{box-shadow:inset 0 -3px 0 #9cc9cd}.sa-seg .on.yes{background:#0f7b4a;color:#fff}.sa-seg .on.no{background:#b42318;color:#fff}.sa-seg .on.na{background:#5f6b78;color:#fff}
.sa-tag{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:1px 8px;background:#eef1f4;color:#4b5866}.sa-tag.ok{background:#e3f4ea;color:#0f6b3f}.sa-tag.bad{background:#fde7e4;color:#a1231a}.sa-tag.warn{background:#fff3d6;color:#7a5600}
.sa-foot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;position:sticky;bottom:-20px;background:#fff;padding:12px 0 4px;border-top:1px solid #e3e8ec;margin-top:12px}.sa-t{width:100%;border-collapse:collapse;margin:8px 0}.sa-t td,.sa-t th{border-bottom:1px solid #e6ebef;padding:7px 6px;text-align:left;vertical-align:top}.sa-t th{font-size:12.5px;color:#5f6b78}
.sa-small label{display:grid;gap:3px;margin:8px 0;font-weight:600}.sa-small input{font:inherit;font-weight:400;border:1px solid #c4ced6;border-radius:8px;padding:7px 9px}.sa-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sa-trend{display:flex;gap:10px;align-items:flex-end;height:120px;padding:8px;border:1px solid #e3e8ec;border-radius:12px;margin-bottom:10px}.sa-trend div{flex:1;max-width:60px;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}.sa-trend span{width:70%;border-radius:4px 4px 0 0;background:#0d6b74}.sa-trend span.warn{background:#c98a00}.sa-trend span.bad{background:#b42318}.sa-trend small{font-size:10.5px;color:#5f6b78}
#sa-nav{position:relative}.sa-dot{width:8px;height:8px;border-radius:50%;background:#d92d20;margin-left:6px;display:inline-block}`;
  document.head.append(css);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(addNav, 400)); else setTimeout(addNav, 400);
})();
