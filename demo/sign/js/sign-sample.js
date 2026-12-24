/* Sample documents for the demo. Every person and organization here is invented. */
async function loadSample() {
  const real = Date.now; let fake = null; Date.now = () => fake ?? real.call(Date);
  const H = 36e5, now = real.call(Date), at = t => { fake = Math.round(t); };
  try {
    if (!S.cfg.sender) saveCfg({ sender: 'Marcus Bell', senderEmail: 'marcus@harbourview.example' });
    const mk = async (k, vars, slots, t0) => { at(t0); const t = tplByK(k), v = {}; for (const [id, , def] of t.vars) v[id] = vars[id] ?? def; const e = await makeFromTpl(t, v, slots.map((s, i) => ({ ...s, role: t.roles[i].role, kind: t.roles[i].kind }))); if (!e) throw new Error(window.jspdf ? 'a sample PDF could not be made' : 'the PDF maker did not load. Check the internet connection, then use Reset demo'); e.sender = 'Marcus Bell'; return e; };
    const send = async (e, t) => { at(t); await sendEnv(e); };
    const sign = async (e, i, t) => { const r = e.recipients[i]; at(t - 4 * 6e4); r.viewedAt = Date.now(); await addEv(e, `${r.name} opened the document and agreed to sign electronically`, r.name); at(t);
      const sg = await LSIG.record({ name: r.name, role: r.title, meaning: `${RKIND[r.kind]} as ${r.title}`, title: e.title, ref: 'Envelope ' + e.no, doc: { envelope: e.no, code: e.code, doc: e.doc.sha256, recipient: r.id }, kind: 'envelope', link: e.id, method: 'type' });
      Object.assign(r, { status: 'signed', signedAt: t, sigId: sg.id, code: sg.code }); await addEv(e, `${r.kind === 'approver' ? 'Approved' : 'Signed'} by ${r.name} (${r.title}). Code ${sg.code}`, r.name); await afterSign(e); };
    let e = await mk('nda', { other: 'Coastal Diagnostics Inc.' }, [{ name: 'Marcus Bell', email: 'marcus@harbourview.example' }, { name: 'Sofia Alvarez', email: 'sofia.alvarez@coastaldx.example' }], now - 9.3 * 24 * H);
    await send(e, now - 9.2 * 24 * H); await sign(e, 0, now - 9.1 * 24 * H); await sign(e, 1, now - 8.6 * 24 * H);
    e = await mk('fs-approval', {}, [{ name: 'Hannah Cho', email: 'hannah@baysidedental.example' }, { name: 'Priya Natarajan', email: 'priya@lindqvistpark.example' }], now - 3 * 24 * H);
    await send(e, now - 2.9 * 24 * H); await sign(e, 0, now - 2.2 * 24 * H); await sign(e, 1, now - 2.1 * 24 * H);
    e = await mk('qa-release', {}, [{ name: 'Dana Whitlock', email: 'dana@harbourview.example' }, { name: 'Omar Haddad', email: 'omar@harbourview.example' }], now - 1.3 * 24 * H);
    await send(e, now - 1.2 * 24 * H); await sign(e, 0, now - 1 * 24 * H);
    e = await mk('rx-auth', { patient: 'Jordan Ellis' }, [{ name: 'Dr. Amara Okafor', email: 'aokafor@riversidefh.example', code: 'R4K7Q2' }, { name: 'Lee Chen', email: 'lee.chen@seasidepharmacy.example' }], now - 3.2 * H);
    await send(e, now - 3 * H);
    e = await mk('service', {}, [{ name: 'Ravi Menon', email: 'ravi@northshoreimaging.example' }, { name: 'Marcus Bell', email: 'marcus@harbourview.example' }], now - 5 * 24 * H);
    await send(e, now - 4.9 * 24 * H); { const r = e.recipients[0]; at(now - 4.2 * 24 * H); r.viewedAt = Date.now(); await addEv(e, `${r.name} opened the document and agreed to sign electronically`, r.name); at(now - 4.1 * 24 * H); r.status = 'declined'; r.declinedAt = Date.now(); e.status = 'declined'; e.declineWhy = 'The monthly price needs to be revised before we can sign.'; await addEv(e, `Declined by ${r.name}: ${e.declineWhy}`, r.name); touch(e); }
    e = await mk('consent', { patient: 'Morgan Tremblay' }, [{ name: 'Morgan Tremblay', email: 'morgan.t@example.com' }, { name: 'Dr. Amara Okafor', email: 'aokafor@riversidefh.example' }, { name: 'Jess Park', email: '' }], now - 0.5 * H);
    /* fill in the contacts the documents created, and add a few more (all invented) */
    const MORE = { 'sofia.alvarez@coastaldx.example': ['Coastal Diagnostics Inc.', 'Operations Director', '604-555-0142'], 'hannah@baysidedental.example': ['Bayside Dental', 'Practice Owner', '604-555-0118'],
      'priya@lindqvistpark.example': ['Lindqvist & Park CPA', 'Partner', '604-555-0177'], 'dana@harbourview.example': ['Harbourview Medical Supply', 'QA Manager', '604-555-0101'],
      'omar@harbourview.example': ['Harbourview Medical Supply', 'Qualified Person', '604-555-0102'], 'aokafor@riversidefh.example': ['Riverside Family Health', 'Family Physician', '604-555-0160'],
      'lee.chen@seasidepharmacy.example': ['Seaside Pharmacy', 'Pharmacist', '604-555-0133'], 'ravi@northshoreimaging.example': ['North Shore Imaging', 'Sales Manager', '604-555-0155'] };
    for (const c of list('contacts')) { const m = MORE[String(c.email).toLowerCase()]; if (m) save('contacts', { ...c, org: c.org || m[0], title: c.title || m[1], phone: c.phone || m[2] }); }
    for (const [name, email, org, title, phone] of [['Grace Whitford', 'grace@whitfordlaw.example', 'Whitford Law', 'Lawyer', '604-555-0191'], ['Tomás Rivera', 'tomas@riveracontracting.example', 'Rivera Contracting', 'Owner', '604-555-0124'], ['Aisha Karim', 'aisha.karim@bluepeakrealty.example', 'Blue Peak Realty', 'Realtor', '604-555-0186']])
      if (!list('contacts').some(c => String(c.email).toLowerCase() === email)) save('contacts', { id: uid(), name, email, org, title, phone, t: Date.now() });
    /* one person who is both a contact and a CRM lead, to show linking in All people */
    if (S.crmLeads && !Object.values(S.crmLeads).some(l => l.email === 'grace@whitfordlaw.example')) save('crmLeads', { id: uid(), first: 'Grace', last: 'Whitford', company: 'Whitford Law', title: 'Lawyer', email: 'grace@whitfordlaw.example', phone: '604-555-0191', status: 'New', source: 'Referral', t: Date.now() });
  } catch (x) { console.error(x); toast('Sample documents could not be created: ' + (x.message || x)); }
  finally { Date.now = real; }
  soon();
}
