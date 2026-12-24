/* Specimens sent to outside labs (Lynk Clinic): who took them (lab courier, Purolator, hand delivered…), tracking or requisition number,
   temperature (room, refrigerated, frozen), how many tubes or containers, and when the lab confirmed receipt.
   Adds the "Specimens sent" tab under Labs & results. */
(function () {
  const HOW = ['Lab courier pickup', 'Purolator', 'FedEx', 'UPS', 'Canada Post', 'DHL Express', 'Hand delivered', 'Patient took to lab', 'Other'];
  const TEMP = [['room', 'Room temperature 15–25 °C'], ['cold', 'Refrigerated 2–8 °C'], ['frozen', 'Frozen'], ['dry', 'Dry ice']];
  const TRACK = { 'UPS': 'https://www.ups.com/track?tracknum=', 'FedEx': 'https://www.fedex.com/fedextrack/?trknbr=', 'Purolator': 'https://www.purolator.com/en/shipping/tracker?pin=', 'Canada Post': 'https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=', 'DHL Express': 'https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id=' };
  const E = s => esc(s), url = (h, n) => n && TRACK[h] ? TRACK[h] + encodeURIComponent(n) : '';
  const pend = () => list('labs').filter(l => ['ordered', 'partial'].includes(l.status));
  const hrs = t => Math.round((Date.now() - t) / 36e5);

  ACT.specsend = id => { const l = S.labs[id]; if (!l) return; const p = P(l.patientId) || {}; const sp = l.spec || {};
    formDlg({ title: `Send specimens · ${p.last || ''}, ${p.first || ''}`, noWhy: true, saveLabel: 'Mark sent',
      top: `<p class="note" style="margin-top:0">${E((l.tests || []).join(', '))}${l.lab ? ' · to ' + E(l.lab) : ''}${l.urgent ? ' · <span class="tag w">Urgent</span>' : ''}${l.fasting ? ' · fasting' : ''}</p>`,
      rows: [[{ id: 'how', label: 'How it goes', type: 'select', options: HOW.map(x => [x, x]), value: sp.how || lsGet('spec.how') || 'Lab courier pickup' }, { id: 'track', label: 'Tracking or requisition no.', value: sp.track || '' }, { id: 'collected', label: 'Collected at', type: 'datetime-local', value: sp.collected || new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) }],
        [{ id: 'temp', label: 'Kept at', type: 'select', options: TEMP, value: sp.temp || 'room' }, { id: 'tubes', label: 'Tubes or containers', type: 'number', value: sp.tubes || Math.max(1, (l.tests || []).length) }, { id: 'bag', label: 'Bag or box ID (optional)', value: sp.bag || '' }],
        { id: 'chk', label: 'Each container is labelled with two patient identifiers and matches the requisition', type: 'check', value: !!sp.chk }],
      onSave: v => { if (!v.chk) return toast('Confirm the labels match the requisition first'), false; lsSet('spec.how', v.how);
        save('labs', { ...S.labs[id], spec: { ...v, tubes: num(v.tubes), sent: Date.now(), by: (typeof me !== 'undefined' && me && me.name) || '' } }); audit('Specimens sent', `${p.last || ''}: ${v.tubes} container(s), ${v.how} ${v.track || ''}`); toast('Specimens marked sent'); soon(); } }); };
  ACT.specrecv = id => { const l = S.labs[id]; if (!l || !l.spec) return; formDlg({ title: 'Lab received the specimens', noWhy: true, rows: [[{ id: 'ok', label: 'Condition', type: 'select', options: [['ok', 'Received in good condition'], ['reject', 'Rejected by the lab (recollect)'], ['lost', 'Lost in transit (recollect)']], value: 'ok' }, { id: 'note', label: 'Note', value: '' }]],
    onSave: v => { save('labs', { ...S.labs[id], spec: { ...l.spec, recv: Date.now(), cond: v.ok, recvNote: v.note } }); if (v.ok !== 'ok') { toast('Recollection needed: book the patient back'); audit('Specimen problem', `${(P(l.patientId) || {}).last || ''}: ${v.ok} ${v.note}`); } else toast('Receipt recorded'); soon(); } }); };

  function page(el) { const L = pend(), toSend = L.filter(l => !l.spec), out = L.filter(l => l.spec && !l.spec.recv), late = out.filter(l => hrs(l.spec.sent) > 48), bad = list('labs').filter(l => l.spec && ['reject', 'lost'].includes(l.spec.cond) && ['ordered', 'partial'].includes(l.status));
    const who = l => { const p = P(l.patientId) || {}; return `<b>${E((p.last || '') + ', ' + (p.first || ''))}</b><br><small class="mute">${E((l.tests || []).join(', '))}</small>`; };
    el.innerHTML = `<div class="stats">${[[toSend.length, 'Not sent yet'], [out.length, 'In transit'], [late.length, 'No receipt after 48 h'], [bad.length, 'Need recollection']].map(([n, t]) => `<div class="stat"><b>${n}</b><span>${t}</span></div>`).join('')}</div>
      <h3>Waiting to be sent</h3>${toSend.length ? `<div class="tw scroll"><table class="stack"><thead><tr><th>Patient</th><th>Lab</th><th>Ordered</th><th></th></tr></thead><tbody>${toSend.map(l => `<tr><td>${who(l)}</td><td>${E(l.lab || '')}</td><td>${E(fmtDate(l.ordered))}${l.urgent ? ' <span class="tag w">Urgent</span>' : ''}</td><td><button class="btn sm p" data-a="specsend" data-id="${E(l.id)}">Send</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nothing waiting.</p>'}
      <h3>Sent: waiting for the lab to confirm</h3>${out.length ? `<div class="tw scroll"><table class="stack"><thead><tr><th>Patient</th><th>Sent</th><th>How</th><th>Kept at</th><th></th></tr></thead><tbody>${out.map(l => { const s = l.spec, u = url(s.how, s.track); return `<tr><td>${who(l)}</td><td>${E(new Date(s.sent).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}${hrs(s.sent) > 48 ? ' <span class="tag w">' + hrs(s.sent) + ' h</span>' : ''}</td><td>${E(s.how)}${s.track ? '<br><small>' + (u ? `<a href="${E(u)}" target="_blank" rel="noopener">${E(s.track)}</a>` : E(s.track)) + '</small>' : ''}</td><td>${E((TEMP.find(t => t[0] === s.temp) || [0, s.temp])[1])} · ${s.tubes}</td><td><button class="btn sm p" data-a="specrecv" data-id="${E(l.id)}">Lab received</button> <button class="btn sm" data-a="specsend" data-id="${E(l.id)}">Edit</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="note">Nothing in transit.</p>'}
      ${bad.length ? `<h3>Recollect</h3><div class="tw scroll"><table class="stack"><tbody>${bad.map(l => `<tr><td>${who(l)}</td><td>${E(l.spec.cond === 'lost' ? 'Lost in transit' : 'Rejected by lab')}${l.spec.recvNote ? ' · ' + E(l.spec.recvNote) : ''}</td><td><button class="btn sm" data-a="specsend" data-id="${E(l.id)}">Send again</button></td></tr>`).join('')}</tbody></table></div>` : ''}
      <p class="note">Print specimen labels from <b>Print labels</b> at the top of this page.</p>`;
    // a re-send clears the old receipt
  }
  const send0 = ACT.specsend; ACT.specsend = id => { const l = S.labs[id]; if (l && l.spec && l.spec.cond && l.spec.cond !== 'ok') save('labs', { ...l, spec: { ...l.spec, recv: null, cond: null } }); send0(id); };
  xtab('labs', 'spec', () => { const n = pend().filter(l => !l.spec).length; return `Specimens sent${n ? ' (' + n + ' to send)' : ''}`; }, page);
})();
