/* Lynk Sign: preview a template before using it, and fill it in with a live preview beside the form. */
(function () {
  const A = '\u0001', B = '\u0002';
  const co = () => S.cfg.name || 'Your company';
  /* HTML for a template, as close to the PDF as practical. mark = highlight the filled-in blanks */
  function tplHTML(t, vars, slots, mark) {
    const v = {}; for (const [id, , def] of t.vars || []) { const x = vars && vars[id] != null ? vars[id] : def; v[id] = mark ? A + (x === '' ? '' : x) + B : x; }
    let blocks; try { blocks = t.body(v); } catch (e) { try { blocks = t.body(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x).replace(/[\u0001\u0002]/g, '')]))); } catch (e2) { return '<p class="note">This template cannot be previewed.</p>'; } }
    const tx = s => esc(String(s == null ? '' : s).replace(/\{\{company\}\}/g, co())).replace(/\{\{\w+\}\}/g, '<span class="tp-blank">________</span>')
      .replace(/\u0001\u0002/g, '<mark class="tp-empty">________</mark>').replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>');
    const body = blocks.map(([k, x]) => {
      if (k === 'h') return `<h4>${tx(x)}</h4>`;
      if (k === 'p') return `<p>${tx(x)}</p>`;
      if (k === 'n') return `<p class="tp-n">${tx(x)}</p>`;
      if (k === 'ul') return `<ul>${x.map(s => `<li>${tx(s)}</li>`).join('')}</ul>`;
      if (k === 'kv') return `<table class="tp-kv">${x.map(([a, b]) => `<tr><th>${tx(a)}</th><td>${tx(b)}</td></tr>`).join('')}</table>`;
      if (k === 'rt') { const rows = x.map(r => String(r).split('|').map(c => c.trim())), h = rows[0] || [];
        return `<table class="tp-rt"><thead><tr>${h.map((c, i) => `<th${i ? ' class="c"' : ''}>${tx(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => r[0].startsWith('#') ? `<tr class="sec"><td colspan="${h.length}">${tx(r[0].replace(/^#+\s*/, ''))}</td></tr>` : `<tr>${h.map((_, i) => `<td${i ? ' class="c"' : ''}>${tx(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
      return '';
    }).join('');
    const sigs = (t.roles || []).map((r, i) => ({ r, i })).filter(b => b.r.kind !== 'cc').map(({ r, i }) => { const nm = slots && slots[i] && slots[i].name;
      return `<div class="tp-sig"><div class="tp-line"><span class="tp-dot" style="background:${RCOL[i % RCOL.length]}"></span>Signature</div><b>${esc(r.role)}${r.kind === 'witness' ? ' (witness)' : r.kind === 'approver' ? ' (approval)' : ''}</b><span>Name: ${nm ? (mark ? `<mark>${esc(nm)}</mark>` : esc(nm)) : '<span class="tp-blank">________</span>'}</span><span>Date: signed electronically</span></div>`; }).join('');
    return `<div class="tp-paper lx-no"><div class="tp-head"><div><div class="tp-co">${esc(co())}</div><div class="tp-title">${esc(t.name)}</div></div><div class="tp-date">Prepared ${esc(fmtDate(today()))}</div></div>${body}<div class="tp-sigs">${sigs}</div></div>`;
  }
  window.tplHTML = tplHTML;

  /* uploaded PDF templates: show the real pages with their fields */
  function pdfPreview(el, t) { const recips = t.roles.map((r, i) => ({ id: 'r' + i, ci: i, name: r.role, status: 'new', kind: r.kind }));
    const fake = { doc: { file: t.file, pages: t.pages }, recipients: recips, fields: (t.fields || []).map((f, j) => ({ ...f, id: 'f' + j, rid: 'r' + (f.slot || 0) })) };
    el.innerHTML = '<p class="note">Loading pages…</p>'; drawPages(el, fake, { mode: 'view' }).catch(e => { el.innerHTML = `<p class="note">The pages could not be shown: ${esc(e.message || e)}</p>`; }); }

  const pageCount = t => { if (t.custom) return t.pages || ''; try { const v = Object.fromEntries((t.vars || []).map(x => [x[0], x[2]])); const g = tplPdf(t, v, t.roles.map(r => ({ name: '' }))); if (!g) return ''; const s = new TextDecoder('latin1').decode(g.bytes); return (s.match(/\/Type\s*\/Page[^s]/g) || []).length || ''; } catch (e) { return ''; } };

  /* ---------- 1. preview first ---------- */
  ACT.tplpreview = k => { const t = tplByK(k); if (!t) return; const n = pageCount(t), blanks = (t.vars || []).length;
    formDlg({ title: t.name, wide: true,
      html: `<div class="tp-grid"><div class="tp-doc" id="tp-doc">${t.custom && t.file ? '' : tplHTML(t, null, null, false)}</div>
        <aside class="tp-side"><span class="sg-cat">${esc(t.custom ? 'My templates' : t.cat || '')}</span><p>${esc(t.desc || '')}</p>
          <h4>Who signs${t.ordered === false ? '' : ', in this order'}</h4><ol class="tp-roles">${t.roles.map((r, i) => `<li><span class="tp-dot" style="background:${RCOL[i % RCOL.length]}"></span>${esc(r.role)} <span class="mute">${esc(RKIND[r.kind] || r.kind)}</span></li>`).join('')}</ol>
          ${blanks ? `<h4>You'll fill in ${blanks} blank${blanks > 1 ? 's' : ''}</h4><ul class="tp-blanks">${t.vars.slice(0, 12).map(x => `<li>${esc(x[1])}</li>`).join('')}${blanks > 12 ? `<li class="mute">and ${blanks - 12} more</li>` : ''}</ul>` : ''}
          ${n ? `<p class="mute">${n} page${n > 1 ? 's' : ''} with signature fields placed for you.</p>` : ''}
          <p class="mute" style="font-size:12.5px">Highlighted text is example wording you can change. A starting point, not legal advice.</p></aside></div>`,
      after: () => { $('dlg-f').classList.add('tp-xl'); if (t.custom && t.file) pdfPreview($('tp-doc'), t); },
      buttons: [...(!t.custom || t.text ? [{ act: 'edit', label: 'Change the wording' }] : []), ...(!t.custom ? [{ act: 'pdf', label: 'Download sample PDF' }] : [])],
      onAct: a => { if (a === 'edit') { $('dlg-f').close(); setTimeout(() => ACT.edittpl(t.custom ? t.id : t.k), 0); }
        if (a === 'pdf') { const v = Object.fromEntries((t.vars || []).map(x => [x[0], x[2]])); const g = tplPdf(t, v, t.roles.map(() => ({ name: '' }))); if (g) saveFile(t.name.replace(/\W+/g, '-') + '-sample.pdf', new Blob([g.bytes], { type: 'application/pdf' }), 'Sample PDF saved'); else toast('The PDF maker did not load. Check the internet connection.'); } },
      saveLabel: 'Use this template', onSave: () => { setTimeout(() => ACT.usetpl(t.custom ? t.id : t.k), 0); } });
  };

  /* ---------- 2. fill in, with a live preview ---------- */
  ACT.usetpl = k => { const t = tplByK(k); if (!t) return;
    const ct = list('contacts');
    const people = t.roles.map((r, i) => `<div class="tp-person"><div class="tp-ph"><span class="tp-dot" style="background:${RCOL[i % RCOL.length]}"></span><b>${esc(r.role)}</b> <span class="mute">${esc(RKIND[r.kind] || r.kind)}${r.kind === 'cc' ? ', optional' : ''}</span></div>
      <div class="grid g2">${fieldHTML({ id: 'rn' + i, label: 'Name', list: 'ct-list2', req: r.kind !== 'cc' })}${fieldHTML({ id: 're' + i, label: 'Email', type: 'email' })}</div></div>`).join('');
    const blanks = t.custom ? '' : t.vars.map(([id, label, def]) => fieldHTML({ id: 'v_' + id, label, value: def, type: String(def).length > 70 ? 'textarea' : undefined, rows: 2 })).join('');
    formDlg({ title: 'Prepare · ' + t.name, wide: true,
      html: `<datalist id="ct-list2">${ct.map(c => `<option value="${esc(c.name)}">${esc([c.email, c.org].filter(Boolean).join(' · '))}</option>`).join('')}</datalist>
        <div class="tp-grid"><div class="tp-form" id="tp-form"><button type="button" class="btn sm tp-jump" onclick="document.getElementById('tp-doc').scrollIntoView({behavior:'smooth'})">See the live preview ↓</button>
          <div class="tp-step"><span class="tp-n1">1</span><div><h4>Who signs</h4><p class="mute">Start typing a name to pick a saved contact; their email fills in.</p></div></div>${people}
          ${blanks ? `<div class="tp-step"><span class="tp-n1">2</span><div><h4>Fill in the blanks</h4><p class="mute">Example text is already in each box. Change what you need; the preview updates as you type.</p></div></div>${blanks}` : ''}
          <div class="tp-step"><span class="tp-n1">${blanks ? 3 : 2}</span><div><h4>Create, then check and send</h4><p class="mute">Next you'll see the document with its signature fields, and can move fields or add more before sending.</p></div></div>
        </div><div class="tp-live"><div class="tp-livebar">Live preview <span class="mute" id="tp-left"></span></div><div class="tp-doc" id="tp-doc"></div></div></div>`,
      buttons: [{ act: 'back', label: 'Back to preview' }], saveLabel: 'Create document',
      after: () => { $('dlg-f').classList.add('tp-xl');
        const read = () => { const v = fv(), vars = {}; for (const [id] of t.vars || []) vars[id] = v['v_' + id] ?? ''; return { vars, slots: t.roles.map((r, i) => ({ name: v['rn' + i] })), v }; };
        const draw = () => { if (t.custom && t.file) return; const { vars, slots, v } = read(); $('tp-doc').innerHTML = tplHTML(t, vars, slots, true);
          const miss = t.roles.filter((r, i) => r.kind !== 'cc' && (!v['rn' + i] || !isEmail(v['re' + i]))).length; $('tp-left').textContent = miss ? `· ${miss} signer${miss > 1 ? 's' : ''} still need a name and email` : '· ready to create'; };
        let tm; $('tp-form').addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 120); });
        t.roles.forEach((r, i) => { const n = $('f-rn' + i); n.addEventListener('change', () => { const c = ct.find(c => c.name === n.value); if (c && !$('f-re' + i).value) { $('f-re' + i).value = c.email || ''; draw(); } }); });
        if (t.custom && t.file) pdfPreview($('tp-doc'), t); else draw();
        const f0 = $('f-rn0'); if (f0) f0.focus(); },
      onAct: a => { if (a === 'back') { $('dlg-f').close(); setTimeout(() => ACT.tplpreview(k), 0); } },
      onSave: v => { const slots = t.roles.map((r, i) => ({ name: v['rn' + i], email: v['re' + i], role: r.role, kind: r.kind }));
        const bad = slots.findIndex(s => s.kind !== 'cc' && !s.name); if (bad >= 0) { toast(`Add a name for ${slots[bad].role}`); $('f-rn' + bad).focus(); return false; }
        const be = slots.findIndex(s => (s.kind !== 'cc' || s.email) && !isEmail(s.email)); if (be >= 0) { toast(`Check the email for ${slots[be].role}`); $('f-re' + be).focus(); return false; }
        const vars = {}; if (!t.custom) for (const [id] of t.vars) vars[id] = v['v_' + id];
        makeFromTpl(t, vars, slots).then(e => { if (e) { C.eid = e.id; C.step = 4; C.people = null; location.hash = 'new'; soon(); toast('Document created: check the fields, then send'); } else toast('The PDF maker did not load. Check the internet connection and try again.'); }); } });
  };

  /* ---------- 3. the gallery: click a card to preview it ---------- */
  document.addEventListener('click', e => { const c = e.target.closest('.sg-tpl'); if (!c || e.target.closest('button,a,input,select,label')) return; const b = c.querySelector('[data-a="usetpl"]'); if (b) ACT.tplpreview(b.dataset.id); });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const c = e.target.closest && e.target.closest('.sg-tpl'); if (!c || e.target !== c) return; e.preventDefault(); const b = c.querySelector('[data-a="usetpl"]'); if (b) ACT.tplpreview(b.dataset.id); });
  const mark = () => document.querySelectorAll('.sg-tpl:not([data-tp])').forEach(c => { c.dataset.tp = 1; c.tabIndex = 0; c.setAttribute('role', 'button'); const h = c.querySelector('h3'); c.setAttribute('aria-label', 'Preview ' + (h ? h.textContent : 'template'));
    const row = c.querySelector('.sg-row'), u = row && row.querySelector('[data-a="usetpl"]'); if (u && !row.querySelector('[data-a="tplpreview"]')) { u.insertAdjacentHTML('beforebegin', `<button type="button" class="btn sm" data-a="tplpreview" data-id="${esc(u.dataset.id)}">Preview</button>`); } });
  new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
  /* the wide dialog class only applies to these dialogs */
  $('dlg-f').addEventListener('close', () => $('dlg-f').classList.remove('tp-xl'));

  const css = document.createElement('style'); css.textContent = `
#dlg-f.tp-xl{width:min(1240px,96vw);max-width:96vw}
.tp-grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(260px,1fr);gap:18px;align-items:start}
.tp-grid:has(.tp-form){grid-template-columns:minmax(300px,1fr) minmax(0,1.25fr)}
.tp-doc{background:#e9edf0;border-radius:10px;padding:16px;max-height:68vh;overflow:auto}
.tp-paper{background:#fff;color:#1d2327;box-shadow:0 1px 4px rgba(0,0,0,.15);padding:34px 38px;font-size:13px;line-height:1.5;max-width:760px;margin:0 auto}
.tp-head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1d2327;padding-bottom:10px;margin-bottom:14px}
.tp-co{font-size:12px;color:#5b6770;text-transform:uppercase;letter-spacing:.04em}.tp-title{font-size:20px;font-weight:700}.tp-date{font-size:12px;color:#5b6770}
.tp-paper h4{font-size:14px;margin:16px 0 4px}.tp-paper p{margin:0 0 8px}.tp-paper ul{margin:0 0 8px;padding-left:20px}.tp-paper li{margin:2px 0}
.tp-n{font-size:11.5px;font-style:italic;color:#5b6770}
.tp-kv{border-collapse:collapse;width:100%;margin:4px 0 10px}.tp-kv th{text-align:left;width:34%;padding:4px 8px 4px 0;vertical-align:top;font-weight:600}.tp-kv td{padding:4px 0;vertical-align:top}
.tp-rt{border-collapse:collapse;width:100%;font-size:12px;margin:6px 0 12px}.tp-rt th{background:#e8eef0;text-align:left;padding:6px 8px;font-size:11px;text-transform:uppercase}.tp-rt td{border-bottom:1px solid #dde3e6;padding:5px 8px;vertical-align:top}.tp-rt .c{text-align:center;width:80px;font-weight:700}.tp-rt tr.sec td{font-weight:700;background:#f6f8f9;padding-top:9px}
.tp-paper mark{background:#fff3b0;padding:0 2px;border-radius:2px}.tp-paper mark.tp-empty,.tp-blank{color:#a33;background:#fde8e8}
.tp-sigs{display:grid;grid-template-columns:1fr 1fr;gap:22px 28px;margin-top:24px}.tp-sig{display:flex;flex-direction:column;font-size:12px;gap:2px}.tp-line{border-bottom:1px solid #889;height:34px;display:flex;align-items:flex-end;gap:6px;color:#889;font-size:11px;padding-bottom:2px;margin-bottom:4px}
.tp-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:middle;flex:none}
.tp-side h4{margin:14px 0 6px}.tp-roles,.tp-blanks{margin:0;padding-left:20px}.tp-roles li,.tp-blanks li{margin:3px 0}
.tp-form{max-height:68vh;overflow:auto;padding-right:4px}.tp-step{display:flex;gap:10px;align-items:flex-start;margin:6px 0 8px}.tp-step h4{margin:2px 0 0}.tp-step p{margin:2px 0 0;font-size:13px}
.tp-n1{flex:none;width:26px;height:26px;border-radius:50%;background:var(--brand,#0f5f6b);color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px}
.tp-person{border:1px solid var(--line,#dde3e6);border-radius:10px;padding:8px 12px;margin-bottom:8px}.tp-ph{margin-bottom:2px}
.tp-jump{display:none;margin-bottom:8px}
.tp-livebar{font-weight:600;font-size:13px;margin:0 0 6px}
.sg-tpl[data-tp]{cursor:pointer;transition:box-shadow .15s,transform .15s}.sg-tpl[data-tp]:hover{box-shadow:0 4px 14px rgba(0,0,0,.12);transform:translateY(-1px)}.sg-tpl[data-tp]:focus-visible{outline:3px solid var(--brand,#0f5f6b);outline-offset:2px}
@media (max-width:860px){.tp-jump{display:inline-flex}.tp-grid,.tp-grid:has(.tp-form){grid-template-columns:1fr}.tp-doc,.tp-form{max-height:none}.tp-paper{padding:20px 16px}.tp-sigs{grid-template-columns:1fr}.tp-live{order:2}}`;
  document.head.appendChild(css);
})();
