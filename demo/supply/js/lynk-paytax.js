/* Lynk pay-stub tax estimator (shared by Supply, Books, Pharmacy and Clinic).
   LPAYTAX.calc({country, region, status, gross, periods, ytd}) → {lines:[{k,label,amt,type:'tax'|'social'|'info'}], total, year, note}
   Each pay is annualized (gross × pays a year), annual tax worked out from the built-in brackets, then divided back.
   Contribution maximums use the year-to-date amounts passed in `ytd` (keyed by line k) when given.
   These are ESTIMATES from published 2025 rates with simplifications: they skip most credits, allowances and special cases.
   Check the government calculator (CRA PDOC, IRS withholding estimator, HMRC, ATO, etc.) or use a payroll provider before relying on them. */
(function () {
  'use strict';
  const r2 = n => Math.round((+n || 0) * 100) / 100;
  // 'cap@rate, cap@rate, @rate' → tax on income x (caps are cumulative income levels)
  function brk(x, spec) { let t = 0, lo = 0; for (const part of String(spec).split(',')) { const [c, r] = part.trim().split('@'); const hi = c === '' ? Infinity : +c; if (x > lo) t += (Math.min(x, hi) - lo) * (+r) / 100; lo = hi; if (x <= hi) break; } return t; }
  const capped = (base, rate, maxBase) => Math.max(0, Math.min(base, maxBase ?? Infinity)) * rate / 100;

  const CA_PROV = {
    ON: ['Ontario', '52886@5.05, 105775@9.15, 150000@11.16, 220000@12.16, @13.16', 12747], BC: ['British Columbia', '49279@5.06, 98560@7.7, 113158@10.5, 137407@12.29, 186306@14.7, 259829@16.8, @20.5', 12932],
    AB: ['Alberta', '60000@8, 151234@10, 181481@12, 241974@13, 362961@14, @15', 22323], SK: ['Saskatchewan', '53463@10.5, 152750@12.5, @14.5', 18991], MB: ['Manitoba', '47000@10.8, 100000@12.75, @17.4', 15780],
    QC: ['Quebec', '53255@14, 106495@19, 129590@24, @25.75', 18571], NB: ['New Brunswick', '51306@9.4, 102614@14, 190060@16, @19.5', 13396], NS: ['Nova Scotia', '30507@8.79, 61015@14.95, 95883@16.67, 154650@17.5, @21', 11744],
    PE: ['Prince Edward Island', '33328@9.5, 64656@13.47, 105000@16.6, 140000@17.62, @19', 14250], NL: ['Newfoundland and Labrador', '44192@8.7, 88382@14.5, 157792@15.8, 220910@17.8, 282214@19.8, 564429@20.8, 1128858@21.3, @21.8', 10818],
    YT: ['Yukon', '57375@6.4, 114750@9, 177882@10.9, 500000@12.8, @15', 16129], NT: ['Northwest Territories', '51964@5.9, 103930@8.6, 168967@12.2, @14.05', 17842], NU: ['Nunavut', '54707@4, 109413@7, 177881@9, @11.5', 19274]
  };
  const US_STATE = { // [name, brackets (single) or flat rate, standard deduction]
    AL: ['Alabama', '500@2, 3000@4, @5', 3000], AZ: ['Arizona', 2.5, 15000], AR: ['Arkansas', '5499@2, @3.9', 2410], CA: ['California', '10756@1, 25499@2, 40245@4, 55866@6, 70606@8, 360659@9.3, 432787@10.3, 721314@11.3, @12.3', 5540], CO: ['Colorado', 4.4, 15000],
    CT: ['Connecticut', '10000@2, 50000@4.5, 100000@5.5, 200000@6, 250000@6.5, 500000@6.9, @6.99', 0], DE: ['Delaware', '2000@0, 5000@2.2, 10000@3.9, 20000@4.8, 25000@5.2, 60000@5.55, @6.6', 3250], GA: ['Georgia', 5.39, 12000], HI: ['Hawaii', '9600@1.4, 14400@3.2, 19200@5.5, 24000@6.4, 36000@6.8, 48000@7.2, 125000@7.6, 175000@7.9, 225000@8.25, 275000@9, 325000@10, @11', 4400],
    ID: ['Idaho', 5.695, 15000], IL: ['Illinois', 4.95, 2850], IN: ['Indiana', 3.0, 1000], IA: ['Iowa', 3.8, 0], KS: ['Kansas', '23000@5.2, @5.58', 3605], KY: ['Kentucky', 4.0, 3270], LA: ['Louisiana', 3.0, 12500], ME: ['Maine', '26800@5.8, 63450@6.75, @7.15', 15000],
    MD: ['Maryland', '1000@2, 2000@3, 3000@4, 100000@4.75, 125000@5, 150000@5.25, 250000@5.5, @5.75', 2700], MA: ['Massachusetts', '1083150@5, @9', 0], MI: ['Michigan', 4.25, 5800], MN: ['Minnesota', '32570@5.35, 106990@6.8, 198630@7.85, @9.85', 14950],
    MS: ['Mississippi', '10000@0, @4.4', 2300], MO: ['Missouri', '1313@0, 2626@2, 3939@2.5, 5252@3, 6565@3.5, 7878@4, 9191@4.5, @4.7', 15000], MT: ['Montana', '21100@4.7, @5.9', 15000], NE: ['Nebraska', '3900@2.46, 23370@3.51, 37670@5.01, @5.2', 8350],
    NJ: ['New Jersey', '20000@1.4, 35000@1.75, 40000@3.5, 75000@5.525, 500000@6.37, 1000000@8.97, @10.75', 0], NM: ['New Mexico', '5500@1.5, 16500@3.2, 33500@4.3, 66500@4.7, 210000@4.9, @5.9', 15000], NY: ['New York', '8500@4, 11700@4.5, 13900@5.25, 80650@5.5, 215400@6, 1077550@6.85, 5000000@9.65, 25000000@10.3, @10.9', 8000],
    NC: ['North Carolina', 4.25, 12750], ND: ['North Dakota', '48475@0, 244825@1.95, @2.5', 15000], OH: ['Ohio', '26050@0, 100000@2.75, @3.125', 0], OK: ['Oklahoma', '1000@0.25, 2500@0.75, 3750@1.75, 4900@2.75, 7200@3.75, @4.75', 6350], OR: ['Oregon', '4400@4.75, 11050@6.75, 125000@8.75, @9.9', 2835],
    PA: ['Pennsylvania', 3.07, 0], RI: ['Rhode Island', '79900@3.75, 181650@4.75, @5.99', 10900], SC: ['South Carolina', '3560@0, 17830@3, @6.2', 15000], UT: ['Utah', 4.55, 0], VT: ['Vermont', '47900@3.35, 116000@6.6, 242000@7.6, @8.75', 7400], VA: ['Virginia', '3000@2, 5000@3, 17000@5, @5.75', 8500],
    WV: ['West Virginia', '10000@2.22, 25000@2.96, 40000@3.33, 60000@4.44, @4.82', 0], WI: ['Wisconsin', '14680@3.5, 29370@4.4, 323290@5.3, @7.65', 13230], DC: ['District of Columbia', '10000@4, 40000@6, 60000@6.5, 250000@8.5, 500000@9.25, 1000000@9.75, @10.75', 15000],
    AK: ['Alaska (no state income tax)', 0, 0], FL: ['Florida (no state income tax)', 0, 0], NV: ['Nevada (no state income tax)', 0, 0], NH: ['New Hampshire (no tax on wages)', 0, 0], SD: ['South Dakota (no state income tax)', 0, 0], TN: ['Tennessee (no state income tax)', 0, 0], TX: ['Texas (no state income tax)', 0, 0], WA: ['Washington (no state income tax)', 0, 0], WY: ['Wyoming (no state income tax)', 0, 0]
  };
  const L = (k, label, annual, type) => ({ k, label, annual: Math.max(0, annual), type: type || 'tax' });

  const C = {
    CA: { label: 'Canada', cur: 'CAD', regionLabel: 'Province or territory', regions: Object.fromEntries(Object.entries(CA_PROV).map(([k, v]) => [k, v[0]])), source: 'CRA payroll deductions (PDOC)',
      calc(A, o) { const qc = o.region === 'QC', p = CA_PROV[o.region] || CA_PROV.ON, out = [];
        const pens = Math.max(0, Math.min(A, 71300) - 3500);
        if (qc) { out.push(L('cpp', 'QPP (Quebec Pension Plan)', pens * 6.4 / 100, 'social'), L('cpp2', 'QPP2 (second additional)', capped(Math.max(0, A - 71300), 4, 81200 - 71300), 'social'), L('ei', 'EI (Quebec rate)', capped(A, 1.31, 65700), 'social'), L('qpip', 'QPIP (parental insurance)', capped(A, 0.494, 98000), 'social')); }
        else out.push(L('cpp', 'CPP (Canada Pension Plan)', pens * 5.95 / 100, 'social'), L('cpp2', 'CPP2 (second additional)', capped(Math.max(0, A - 71300), 4, 81200 - 71300), 'social'), L('ei', 'EI (Employment Insurance)', capped(A, 1.64, 65700), 'social'));
        const cppBase = Math.min(pens * 4.95 / 100, 3356); const credits = (16129 + 1471) * 0.15 + (cppBase + capped(A, qc ? 1.31 : 1.64, 65700)) * 0.15;
        let fed = Math.max(0, brk(A, '57375@15, 114750@20.5, 177882@26, 253414@29, @33') - credits); if (qc) fed *= 0.835; // Quebec abatement 16.5%
        let prov = Math.max(0, brk(A, p[1]) - (p[2] + cppBase + capped(A, 1.64, 65700)) * (+p[1].split('@')[1].split(',')[0]) / 100);
        if (o.region === 'ON') { const s1 = Math.max(0, prov - 5710) * 0.2 + Math.max(0, prov - 7307) * 0.36; prov += s1; const hp = A <= 20000 ? 0 : A <= 36000 ? Math.min(300, (A - 20000) * 0.06) : A <= 48000 ? Math.min(450, 300 + (A - 36000) * 0.06) : A <= 72000 ? Math.min(600, 450 + (A - 48000) * 0.25) : A <= 200000 ? Math.min(750, 600 + (A - 72000) * 0.25) : Math.min(900, 750 + (A - 200000) * 0.25); out.push(L('ohp', 'Ontario Health Premium', hp)); }
        out.push(L('fed', 'Federal income tax', fed), L('prov', (CA_PROV[o.region] ? CA_PROV[o.region][0] : 'Provincial') + ' income tax', prov)); return out; } },
    US: { label: 'United States', cur: 'USD', regionLabel: 'State', regions: Object.fromEntries(Object.entries(US_STATE).sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([k, v]) => [k, v[0]])), statuses: { single: 'Single', mfj: 'Married filing jointly', hoh: 'Head of household' }, source: 'IRS Publication 15-T and your state revenue department',
      calc(A, o) { const st = o.status || 'single', mfj = st === 'mfj', hoh = st === 'hoh';
        const std = mfj ? 30000 : hoh ? 22500 : 15000, b = mfj ? '23850@10, 96950@12, 206700@22, 394600@24, 501050@32, 751600@35, @37' : hoh ? '17000@10, 64850@12, 103350@22, 197300@24, 250500@32, 626350@35, @37' : '11925@10, 48475@12, 103350@22, 197300@24, 250525@32, 626350@35, @37';
        const s = US_STATE[o.region] || [null, 0, 0]; const sm = mfj ? 2 : 1;
        const stTax = typeof s[1] === 'number' ? Math.max(0, A - s[2] * sm) * s[1] / 100 : brk(Math.max(0, A - s[2] * sm) / sm, s[1]) * sm;
        const out = [L('fed', 'Federal income tax', brk(Math.max(0, A - std), b)), L('ss', 'Social Security (FICA)', capped(A, 6.2, 176100), 'social'), L('med', 'Medicare', A * 1.45 / 100 + Math.max(0, A - (mfj ? 250000 : 200000)) * 0.9 / 100, 'social')];
        if (s[0]) out.push(L('state', (s[0].split(' (')[0]) + ' state income tax', stTax));
        if (o.region === 'CA') out.push(L('sdi', 'California SDI', A * 1.2 / 100, 'social'));
        if (o.region === 'NY') out.push(L('sdi', 'NY disability and paid family leave', Math.min(A * 0.388 / 100 + 31.2, 354.53 + 31.2), 'social'));
        if (o.region === 'NJ') out.push(L('sdi', 'NJ disability, family leave and unemployment', capped(A, 0.425 + 0.33 + 0, 165400), 'social'));
        if (['MA', 'WA', 'OR', 'CO', 'CT'].includes(o.region)) out.push(L('pfml', 'Paid family and medical leave', capped(A, { MA: 0.46, WA: 0.74, OR: 0.6, CO: 0.45, CT: 0.5 }[o.region], 176100), 'social'));
        return out; } },
    UK: { label: 'United Kingdom', cur: 'GBP', regionLabel: 'Tax region', regions: { ENG: 'England, Wales and Northern Ireland', SCO: 'Scotland' }, source: 'HMRC PAYE tables (2025/26)',
      calc(A, o) { const pa = Math.max(0, 12570 - Math.max(0, A - 100000) / 2), ti = Math.max(0, A - pa);
        const tax = o.region === 'SCO' ? brk(ti, '2827@19, 14921@20, 31092@21, 62430@42, 112570@45, @48') : brk(ti, '37700@20, 112570@40, @45');
        return [L('paye', 'Income tax (PAYE)', tax), L('ni', 'National Insurance', Math.max(0, Math.min(A, 50270) - 12570) * 0.08 + Math.max(0, A - 50270) * 0.02, 'social')]; } },
    AU: { label: 'Australia', cur: 'AUD', source: 'ATO tax tables (2025–26)',
      calc(A) { return [L('payg', 'PAYG withholding (income tax)', brk(A, '18200@0, 45000@16, 135000@30, 190000@37, @45')), L('ml', 'Medicare levy', A > 27222 ? A * 0.02 : 0), L('super', 'Super guarantee 12% (paid by employer, not taken from pay)', Math.min(A, 250000) * 0.12, 'info')]; } },
    NZ: { label: 'New Zealand', cur: 'NZD', source: 'IRD PAYE tables (2025–26)',
      calc(A) { return [L('paye', 'PAYE income tax', brk(A, '15600@10.5, 53500@17.5, 78100@30, 180000@33, @39')), L('acc', 'ACC earners\' levy', capped(A, 1.67, 152790), 'social'), L('ks', 'KiwiSaver 3% (if enrolled)', A * 0.03, 'social')]; } },
    IE: { label: 'Ireland', cur: 'EUR', source: 'Revenue PAYE (2025)',
      calc(A) { return [L('paye', 'PAYE income tax', Math.max(0, brk(A, '44000@20, @40') - 4000)), L('usc', 'USC (Universal Social Charge)', A <= 13000 ? 0 : brk(A, '12012@0.5, 27382@2, 70044@3, @8')), L('prsi', 'PRSI', A > 18304 ? A * 4.1 / 100 : 0, 'social')]; } },
    DE: { label: 'Germany', cur: 'EUR', source: 'BMF Lohnsteuerrechner (2025), tax class I',
      calc(A) { const pen = capped(A, 9.3, 96600), un = capped(A, 1.3, 96600), hi = capped(A, 8.55, 66150), care = capped(A, 1.8, 66150); const zve = Math.max(0, A - pen - hi - care - 1230 - 36);
        let t; if (zve <= 12096) t = 0; else if (zve <= 17443) { const y = (zve - 12096) / 10000; t = (932.3 * y + 1400) * y; } else if (zve <= 68480) { const z = (zve - 17443) / 10000; t = (176.64 * z + 2397) * z + 1015.13; } else if (zve <= 277825) t = 0.42 * zve - 10911.92; else t = 0.45 * zve - 19246.67;
        const soli = t > 19950 ? Math.min(t * 0.055, (t - 19950) * 0.119) : 0;
        return [L('lst', 'Lohnsteuer (income tax)', t), L('soli', 'Solidaritätszuschlag', soli), L('rv', 'Pension insurance (RV)', pen, 'social'), L('av', 'Unemployment insurance (AV)', un, 'social'), L('kv', 'Health insurance (KV, incl. average extra)', hi, 'social'), L('pv', 'Care insurance (PV)', care, 'social'), L('ks', 'Church tax: not included (8–9% of income tax if a member)', 0, 'info')]; } },
    FR: { label: 'France', cur: 'EUR', source: 'impots.gouv.fr withholding grid and URSSAF',
      calc(A) { const soc = A * 0.22; const net = A - soc + A * 0.0293; return [L('soc', 'Social contributions (CSG, CRDS, pension, etc.)', soc, 'social'), L('pas', 'Income tax withheld (prélèvement à la source)', brk(Math.max(0, net * 0.9), '11497@0, 29315@11, 83823@30, 180294@41, @45'))]; } },
    NL: { label: 'Netherlands', cur: 'EUR', source: 'Belastingdienst loonheffing (2025)',
      calc(A) { const t = brk(A, '38441@35.82, 76817@37.48, @49.5'); const ahk = Math.max(0, 3068 - Math.max(0, A - 28406) * 0.06337), ak = A < 43071 ? Math.min(5599, A * 0.13) : Math.max(0, 5599 - (A - 43071) * 0.0651);
        return [L('lh', 'Loonheffing (wage tax incl. national insurance)', Math.max(0, t - ahk - ak))]; } },
    ES: { label: 'Spain', cur: 'EUR', source: 'AEAT IRPF withholding and Seguridad Social (2025)',
      calc(A) { const ss = capped(A, 6.47, 58914); const base = Math.max(0, A - ss - 2000); return [L('irpf', 'IRPF withholding', Math.max(0, brk(base, '12450@19, 20200@24, 35200@30, 60000@37, 300000@45, @47') - 5550 * 0.19)), L('ss', 'Social Security', ss, 'social')]; } },
    IT: { label: 'Italy', cur: 'EUR', source: 'Agenzia delle Entrate IRPEF (2025) and INPS',
      calc(A) { const inps = A * 9.19 / 100, base = A - inps; const det = base <= 15000 ? 1955 : base <= 28000 ? 1910 + 1190 * (28000 - base) / 13000 : base <= 50000 ? 1910 * (50000 - base) / 22000 : 0;
        return [L('irpef', 'IRPEF income tax', Math.max(0, brk(base, '28000@23, 50000@35, @43') - det)), L('reg', 'Regional and municipal surcharges (average)', base * 0.023), L('inps', 'INPS social security', inps, 'social')]; } },
    MX: { label: 'Mexico', cur: 'MXN', source: 'SAT ISR tables (2025) and IMSS',
      calc(A) { return [L('isr', 'ISR (income tax)', brk(A, '8952.49@1.92, 75984.55@6.4, 133536.07@10.88, 155229.8@16, 185852.57@17.92, 374837.88@21.36, 590795.99@23.52, 1127926.84@30, 1503902.46@32, 4511707.37@34, @35')), L('imss', 'IMSS (social security)', capped(A, 2.775, 25 * 113.14 * 365), 'social')]; } },
    IN: { label: 'India', cur: 'INR', source: 'Income Tax Department (new regime, FY 2025–26) and EPFO',
      calc(A) { const ti = Math.max(0, A - 75000); let t = ti <= 1200000 ? 0 : brk(ti, '400000@0, 800000@5, 1200000@10, 1600000@15, 2000000@20, 2400000@25, @30'); t *= 1.04;
        return [L('tds', 'Income tax (TDS, incl. 4% cess)', t), L('epf', 'EPF 12% (on basic wages, capped)', Math.min(A * 0.5, 180000) * 0.12, 'social')]; } },
    SG: { label: 'Singapore', cur: 'SGD', source: 'IRAS and CPF Board (2025)',
      calc(A) { return [L('cpf', 'CPF employee contribution (age 55 and under)', capped(A, 20, 7400 * 12), 'social'), L('iit', 'Income tax to set aside (not withheld: paid on annual assessment)', brk(A, '20000@0, 30000@2, 40000@3.5, 80000@7, 120000@11.5, 160000@15, 200000@18, 240000@19, 280000@19.5, 320000@20, 500000@22, 1000000@23, @24'), 'info')]; } },
    ZA: { label: 'South Africa', cur: 'ZAR', source: 'SARS PAYE tables (2025/26)',
      calc(A) { return [L('paye', 'PAYE income tax', Math.max(0, brk(A, '237100@18, 370500@26, 512800@31, 673000@36, 857900@39, 1817000@41, @45') - 17235)), L('uif', 'UIF', capped(A, 1, 17712 * 12), 'social')]; } },
    XX: { label: 'Other country (flat rates)', cur: '', source: 'your tax authority',
      calc(A, o) { return [L('tax', 'Income tax', A * (+(o.flat && o.flat.tax) || 20) / 100), L('soc', 'Social contributions', A * (+(o.flat && o.flat.soc) || 10) / 100, 'social')]; } }
  };
  const FREQ = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12, fortnightly: 26 };
  function calc(o) {
    const c = C[o.country] || C.XX, P = +o.periods || FREQ[o.freq] || 26, g = Math.max(0, +o.gross || 0), A = g * P;
    const raw = g > 0 ? c.calc(A, o) : [];
    const lines = raw.map(l => { let amt = r2(l.annual / P); if (o.ytd && l.type === 'social' && o.ytd[l.k] != null) { const yearMax = r2(c.calc(Math.max(A, 1e7), o).find(x => x.k === l.k)?.annual || Infinity); if (isFinite(yearMax) && yearMax < 1e6) amt = Math.max(0, Math.min(amt, r2(yearMax - o.ytd[l.k]))); } return { k: l.k, label: l.label, amt, type: l.type }; }).filter(l => l.amt > 0 || l.type === 'info');
    const total = r2(lines.filter(l => l.type !== 'info').reduce((s, l) => s + l.amt, 0));
    return { lines, total, year: o.country === 'AU' || o.country === 'NZ' || o.country === 'UK' || o.country === 'ZA' || o.country === 'IN' ? '2025–26' : '2025', note: `Estimate using ${c.label} rates (${c.source}). Simplified: most credits and personal situations are not included. Check with the official calculator or a payroll provider.` };
  }
  function regionOpts(country, cur) { const c = C[country]; if (!c || !c.regions) return ''; return Object.entries(c.regions).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v}</option>`).join(''); }
  function guess(cfg) { cfg = cfg || {}; const r = String(cfg.region || cfg.country || cfg.juris || 'CA').toUpperCase(); const c = C[r] ? r : r === 'GB' ? 'UK' : 'CA'; return { country: c, region: c === 'CA' ? (cfg.prov || 'ON') : c === 'US' ? (cfg.state || cfg.usState || 'NY') : c === 'UK' ? 'ENG' : '' }; }
  /* Pay stub dialog for apps without a payroll module (Pharmacy, Clinic).
     o = {name, role, email, from, to, earnings:[{what, hrs, rate, amt}], tax:{country, region, status, freq}, remember(tax), money(n), fmtDate(d), ytd} */
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FREQ_L = { weekly: 'Weekly', biweekly: 'Every two weeks', semimonthly: 'Twice a month', monthly: 'Monthly' };
  function stubDlg(o) {
    const money = o.money || (n => (+n || 0).toLocaleString(undefined, { style: 'currency', currency: 'CAD' })), fd = o.fmtDate || (d => d);
    const t = { ...guess(window.S && S.cfg), freq: 'biweekly', status: 'single', ...(o.tax || {}) };
    const gross = r2(o.earnings.reduce((a, x) => a + (+x.amt || 0), 0));
    const d = document.createElement('dialog'); d.className = 'lt-dlg'; d.style.maxWidth = '720px'; document.body.appendChild(d);
    d.addEventListener('close', () => { for (const x of d.querySelectorAll('[popover], #toast')) document.body.appendChild(x); d.remove(); });
    let R = null;
    const draw = () => {
      R = calc({ ...t, gross, freq: t.freq });
      const ded = R.lines.filter(l => l.type !== 'info'), info = R.lines.filter(l => l.type === 'info');
      d.innerHTML = `<h2 style="margin-top:0">Pay stub · ${E(o.name)}</h2><p class="note" style="margin-top:-6px">${E(fd(o.from))} to ${E(fd(o.to))}${o.role ? ' · ' + E(o.role) : ''}</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;align-items:end"><div><label for="pt-c">Country</label><select id="pt-c">${Object.entries(C).map(([k, v]) => `<option value="${k}" ${k === t.country ? 'selected' : ''}>${E(v.label)}</option>`).join('')}</select></div>
        ${C[t.country] && C[t.country].regions ? `<div><label for="pt-r">${E(C[t.country].regionLabel || 'Region')}</label><select id="pt-r">${regionOpts(t.country, t.region)}</select></div>` : ''}
        ${t.country === 'US' ? `<div><label for="pt-s">Filing status</label><select id="pt-s">${Object.entries(C.US.statuses).map(([k, v]) => `<option value="${k}" ${k === t.status ? 'selected' : ''}>${v}</option>`).join('')}</select></div>` : ''}
        <div><label for="pt-f">Paid</label><select id="pt-f">${Object.entries(FREQ_L).map(([k, v]) => `<option value="${k}" ${k === t.freq ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>
        <table class="lt-tb"><thead><tr><th>Earnings</th><th class="num">Hours</th><th class="num">Rate</th><th class="num">This pay</th></tr></thead><tbody>${o.earnings.map(x => `<tr><td>${E(x.what)}</td><td class="num">${x.hrs != null ? (+x.hrs).toFixed(2) : ''}</td><td class="num">${x.rate != null ? money(x.rate) : ''}</td><td class="num">${money(x.amt)}</td></tr>`).join('')}<tr><td><b>Gross pay</b></td><td></td><td></td><td class="num"><b>${money(gross)}</b></td></tr></tbody></table>
        <table class="lt-tb"><thead><tr><th>Taxes and contributions (estimate)</th><th class="num">This pay</th></tr></thead><tbody>${ded.map(l => `<tr><td>${E(l.label)}</td><td class="num">${money(l.amt)}</td></tr>`).join('') || '<tr><td colspan="2">None at this amount.</td></tr>'}<tr><td><b>Total deductions</b></td><td class="num"><b>${money(R.total)}</b></td></tr><tr><td><b>Net pay</b></td><td class="num"><b>${money(gross - R.total)}</b></td></tr>${info.map(l => `<tr><td class="note">${E(l.label)}</td><td class="num note">${money(l.amt)}</td></tr>`).join('')}</tbody></table>
        <p class="note">${E(R.note)} Rates: ${E(R.year)}. Year-to-date maximums (CPP, EI, Social Security) are not applied here.</p>
        <div class="lt-row"><button class="btn" data-x>Close</button><span class="sp"></span>${typeof bizDoc === 'function' ? '<button class="btn" data-pdf>PDF / print</button>' : ''}${o.email ? '<button class="btn p" data-mail>Email</button>' : ''}</div>`;
      const on = (sel, f) => { const el = d.querySelector(sel); if (el) el.onchange = f; };
      on('#pt-c', e => { t.country = e.target.value; const g = guess(window.S && S.cfg); t.region = g.country === t.country ? g.region : (C[t.country].regions ? Object.keys(C[t.country].regions)[0] : ''); draw(); });
      on('#pt-r', e => { t.region = e.target.value; draw(); }); on('#pt-s', e => { t.status = e.target.value; draw(); }); on('#pt-f', e => { t.freq = e.target.value; draw(); });
      d.querySelector('[data-x]').onclick = () => d.close();
      const pdf = () => { const doc = bizDoc({ kind: 'stub', title: 'Pay stub', info: [['Employee', o.name], ['Period', `${fd(o.from)} to ${fd(o.to)}`], ['Paid', FREQ_L[t.freq]]], parties: [['Employee', o.name, o.role || '']],
          table: [{ k: 'what', label: 'Earnings', w: 0 }, { k: 'hrs', label: 'Hours', w: 0.12, al: 'r' }, { k: 'rate', label: 'Rate', w: 0.14, al: 'r' }, { k: 'cur', label: 'This pay', w: 0.16, al: 'r' }],
          items: [...o.earnings.map(x => ({ what: x.what, hrs: x.hrs != null ? (+x.hrs).toFixed(2) : '', rate: x.rate != null ? money(x.rate) : '', cur: money(x.amt) })), { what: 'Gross pay', cur: money(gross), __b: 1 }],
          extra: [{ heading: 'Taxes and contributions (estimate)', cols: [{ k: 'what', label: 'Deduction', w: 0 }, { k: 'cur', label: 'This pay', w: 0.16, al: 'r' }], rows: [...ded.map(l => ({ what: l.label, cur: money(l.amt) })), { what: 'Total deductions', cur: money(R.total), __b: 1 }, ...info.map(l => ({ what: l.label + ' (not deducted)', cur: money(l.amt) }))] },
            { heading: 'About these amounts', cols: [{ k: 'n', label: '', w: 0 }], rows: [{ n: R.note }] }],
          totalRows: [['Gross pay', money(gross)], ['Deductions', '−' + money(R.total)], ['Net pay', money(gross - R.total), 1]] });
        if (doc && typeof saveFile === 'function') saveFile(`paystub-${String(o.name).replace(/\W+/g, '-')}-${o.to}.pdf`, doc.output('blob'), 'Pay stub saved'); };
      const pb = d.querySelector('[data-pdf]'); if (pb) pb.onclick = () => { o.remember && o.remember({ ...t }); pdf(); };
      const mb = d.querySelector('[data-mail]'); if (mb) mb.onclick = () => { o.remember && o.remember({ ...t }); if (typeof bizDoc === 'function') pdf(); location.href = `mailto:${encodeURIComponent(o.email)}?subject=${encodeURIComponent(`Pay stub ${fd(o.from)} to ${fd(o.to)}`)}&body=${encodeURIComponent(`Hello ${o.name},\n\nYour pay stub for ${fd(o.from)} to ${fd(o.to)} is attached (attach the PDF that just saved). Gross ${money(gross)}, deductions ${money(R.total)}, net ${money(gross - R.total)}. Taxes are estimates.\n`)}`; };
    };
    if (window.LTEAM && LTEAM.css) LTEAM.css(); draw(); d.showModal(); return d;
  }
  window.LPAYTAX = { calc, C, FREQ, brk, regionOpts, guess, stubDlg, countries: () => Object.entries(C).map(([k, v]) => [k, v.label]) };
})();
