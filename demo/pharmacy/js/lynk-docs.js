/* Lynk document formats: one look for every PDF the app makes (invoices, credit notes, quotes, purchase orders, slips,
   statements, pay stubs, tax forms, financial statements, prescriptions, letters and reports), or a different look per kind.
   Layout (7, including your own letterhead), 10 ready-made designs, font, text and title size, margins, paper, orientation, table style, colours,
   language of the printed labels, logo (size and position), letterhead, watermark, footer and page numbers.
   Load after core.js: it replaces newDoc, pdfHeader, pdfText and pdfTable, which every document already uses.
   Same file in Supply, Books and Clinic. */
(function () {
  'use strict';
  let LT = null;
  const ORIG = { pdfText: window.pdfText, pdfTable: window.pdfTable }; // Pharmacy uses these names for other things
  const APP = typeof renderBkSetup === 'function' ? 'books' : typeof renderVerify === 'function' && typeof renderBulk === 'function' ? 'sign' : typeof clOwing === 'function' ? 'clinic' : typeof receiptPDF === 'function' ? 'pharmacy' : 'supply';
  const ALLK = {
    all: 'All documents', invoice: APP === 'clinic' ? 'Invoices and receipts' : 'Invoices and sales receipts', credit: 'Credit notes', quote: 'Quotes and estimates',
    po: 'Purchase orders', slip: 'Packing slips and pick lists', statement: 'Statements', stub: 'Pay stubs and payroll', tax: 'Tax forms and slips',
    cpa: 'Financial statements, working papers and letters', rx: 'Prescriptions and medication lists', letter: APP === 'sign' ? 'Letters' : 'Referrals, requisitions and patient letters', report: 'Reports and other documents'
  };
  const KINDS = { supply: ['all', 'invoice', 'credit', 'quote', 'po', 'slip', 'statement', 'stub', 'report'], books: ['all', 'invoice', 'credit', 'quote', 'po', 'statement', 'stub', 'tax', 'cpa', 'report'], clinic: ['all', 'invoice', 'rx', 'letter', 'report'], pharmacy: ['all', 'invoice', 'po', 'stub', 'rx', 'report'], sign: ['all', 'letter', 'report'] }[APP];
  const LAYOUTS = [['classic', 'Classic', 'Name on the left, title on the right, a fine rule'], ['band', 'Colour band', 'A band of your colour across the top'], ['minimal', 'Minimal', 'Large title, your details small on the right'],
    ['split', 'Boxed title', 'Logo and details on the left, title in a box'], ['compact', 'Compact', 'One short header line, more room for content'], ['centered', 'Centred', 'Logo, name and title centred'], ['modern', 'Modern', 'A bar of your colour down the left edge, bold title'], ['elegant', 'Elegant', 'Centred name, double rule, spaced title'], ['letterhead', 'Your letterhead', 'Your own letterhead image across the top'], ['form', 'Bordered form', 'Boxed sections like a printed invoice: details, bill to and ship to, lots, payment details and signature']];
  const FONTS = [['helvetica', 'Helvetica'], ['times', 'Times'], ['courier', 'Courier'], ['lato', 'Lato'], ['ptsans', 'PT Sans'], ['ptserif', 'PT Serif']];
  const SIZES = { s: ['Small', 0.9], m: ['Normal', 1], l: ['Large', 1.12] };
  const PAPERS = [['letter', 'Letter (8.5 × 11 in)'], ['a4', 'A4 (210 × 297 mm)'], ['legal', 'Legal (8.5 × 14 in)']];
  const TABLES = [['lines', 'Lines'], ['striped', 'Striped rows'], ['boxed', 'Shaded header'], ['grid', 'Bordered grid'], ['open', 'Open (no lines)']];
  const LANGS = [['en', 'English'], ['fr', 'Français'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['it', 'Italiano']];
  const PRESETS = [['professional', 'Professional', { layout: 'classic', font: 'helvetica', accent: '#0d7a73', table: 'lines', size: 'm' }], ['modern', 'Modern', { layout: 'band', font: 'lato', accent: '#1d4e89', table: 'boxed', size: 'm' }],
    ['elegant', 'Elegant', { layout: 'minimal', font: 'ptserif', accent: '#7a1f3d', table: 'lines', size: 'm' }], ['compact', 'Compact', { layout: 'compact', font: 'ptsans', accent: '#3d4b5c', table: 'striped', size: 's' }],
    ['bold', 'Bold', { layout: 'split', font: 'lato', accent: '#c25a1c', table: 'boxed', size: 'l' }],
    ['clinical', 'Clinical', { layout: 'centered', font: 'ptsans', accent: '#1b6fa8', table: 'striped', size: 'm' }], ['ledger', 'Ledger', { layout: 'classic', font: 'ptserif', accent: '#2f5233', table: 'boxed', size: 's', margin: 'narrow' }],
    ['warm', 'Warm', { layout: 'band', font: 'ptsans', accent: '#9a3412', table: 'striped', size: 'm' }], ['mono', 'Monochrome', { layout: 'minimal', font: 'helvetica', accent: '#222222', table: 'lines', size: 'm', textc: '#222222' }],
    ['letterhead', 'Letterhead', { layout: 'letterhead', font: 'times', accent: '#14365d', table: 'lines', size: 'm', margin: 'wide' }]];
  const MARGINS = { narrow: ['Narrow', 0.4], normal: ['Normal', 0.6], wide: ['Wide', 0.9] };
  const LOGOS = { s: ['Small', 0.4], m: ['Medium', 0.55], l: ['Large', 0.8] };
  const TSIZE = { s: ['Small', 0.85], m: ['Normal', 1], l: ['Large', 1.2], xl: ['Extra large', 1.4] };
  const mg = doc => MARGINS[((doc && doc.__st) || DEF).margin || 'normal'][1];
  const DEF = { layout: 'classic', font: 'helvetica', size: 'm', paper: 'letter', orient: 'portrait', accent: '#0d7a73', table: 'lines', lang: 'en', logo: true, footer: '', pageNo: true, margin: 'normal', logoSize: 'm', logoPos: 'left', tsize: 'm', textc: '#000000', watermark: '', showAddr: true, lhEvery: false };
  let PREVIEW = null;
  let OVER = null; /* a saved template's look and payment details, while one document's PDF is made */
  const cfg = () => { const c = (typeof S !== 'undefined' && S.cfg) || {}; return OVER && !PREVIEW ? { ...c, ...OVER } : c; };
  function styleFor(kind) {
    if (PREVIEW && (PREVIEW.kind === kind || kind === 'all' || PREVIEW.kind === 'all')) return PREVIEW.st;
    const f = cfg().docfmt || {}, base = { ...DEF, ...(f.all || {}) }, k = f[kind];
    const r = k && !k.inherit ? { ...base, ...k } : base;
    return r;
  }
  const BIZ = ['invoice', 'credit', 'quote', 'po'];
  const INFER = [['credit', /^credit note/i], ['invoice', /^(invoice|receipt|sales receipt)\b/i], ['quote', /^(quote|estimate)\b/i], ['po', /^purchase order/i], ['slip', /(packing slip|pick list)/i],
    ['stub', /(pay stub|pay statement|timesheet|record of employment|p45|final pay|commission statement)/i], ['statement', /^statement of account/i],
    ['tax', /(tax worksheet|^t4|^t5|^w-2|^1099|^p60|^rl-|slips? summary)/i],
    ['cpa', /(working papers|adjusting entries|engagement letter|balance sheet|income statement|notice to reader|financial statement|representation|resolution|cash flow|retained earnings|review engagement|compilation)/i],
    ['rx', /^(prescription|medication list)/i], ['letter', /^(referral|fax|laboratory requisition|your visit today|your test results|patient summary)/i]];
  const infer = t => { for (const [k, r] of INFER) if (r.test(t || '')) return KINDS.includes(k) ? k : 'report'; return 'report'; };
  window.docKind = (doc, k) => { if (doc) doc.__kind = k; return doc; };

  /* ---- printed labels in other languages (your own descriptions and names stay as typed) ---- */
  const D = [
    ['Invoice', 'Facture', 'Factura', 'Fatura', 'Rechnung', 'Fattura'], ['Receipt', 'Reçu', 'Recibo', 'Recibo', 'Quittung', 'Ricevuta'], ['Sales receipt', 'Reçu de vente', 'Recibo de venta', 'Recibo de venda', 'Verkaufsbeleg', 'Ricevuta di vendita'],
    ['Credit note', 'Note de crédit', 'Nota de crédito', 'Nota de crédito', 'Gutschrift', 'Nota di credito'], ['Quote', 'Soumission', 'Cotización', 'Orçamento', 'Angebot', 'Preventivo'],
    ['Estimate', 'Estimation', 'Presupuesto', 'Estimativa', 'Kostenvoranschlag', 'Stima'], ['Purchase order', 'Bon de commande', 'Orden de compra', 'Pedido de compra', 'Bestellung', "Ordine d'acquisto"],
    ['Packing slip', "Bordereau d'expédition", 'Albarán', 'Guia de remessa', 'Lieferschein', 'Documento di trasporto'], ['Pick list', 'Liste de prélèvement', 'Lista de preparación', 'Lista de separação', 'Kommissionierliste', 'Lista di prelievo'],
    ['Wave pick list', 'Liste de prélèvement groupée', 'Lista de preparación por oleada', 'Lista de separação em onda', 'Wellen-Kommissionierliste', 'Lista di prelievo a ondate'],
    ['Statement of account', 'Relevé de compte', 'Estado de cuenta', 'Extrato de conta', 'Kontoauszug', 'Estratto conto'], ['Pay stub', 'Talon de paie', 'Recibo de nómina', 'Contracheque', 'Gehaltsabrechnung', 'Busta paga'],
    ['Pay statement', 'Relevé de paie', 'Recibo de nómina', 'Demonstrativo de pagamento', 'Lohnabrechnung', 'Cedolino'], ['Commission statement', 'Relevé de commissions', 'Estado de comisiones', 'Extrato de comissões', 'Provisionsabrechnung', 'Estratto provvigioni'],
    ['Bill to', 'Facturer à', 'Facturar a', 'Faturar para', 'Rechnung an', 'Fatturare a'], ['Ship to', 'Expédier à', 'Enviar a', 'Enviar para', 'Lieferung an', 'Spedire a'], ['Deliver to', 'Livrer à', 'Entregar en', 'Entregar em', 'Liefern an', 'Consegnare a'],
    ['Supplier', 'Fournisseur', 'Proveedor', 'Fornecedor', 'Lieferant', 'Fornitore'], ['Customer', 'Client', 'Cliente', 'Cliente', 'Kunde', 'Cliente'], ['Terms: net', 'Conditions : net', 'Condiciones: neto', 'Condições: líquido', 'Zahlungsziel: netto', 'Termini: netto'],
    ['days', 'jours', 'días', 'dias', 'Tage', 'giorni'], ['Due', 'Échéance', 'Vence', 'Vencimento', 'Fällig', 'Scadenza'], ['Description', 'Description', 'Descripción', 'Descrição', 'Beschreibung', 'Descrizione'],
    ['Qty', 'Qté', 'Cant.', 'Qtd.', 'Menge', 'Qtà'], ['Quantity', 'Quantité', 'Cantidad', 'Quantidade', 'Menge', 'Quantità'], ['Unit price', 'Prix unitaire', 'Precio unitario', 'Preço unitário', 'Einzelpreis', 'Prezzo unitario'],
    ['Price', 'Prix', 'Precio', 'Preço', 'Preis', 'Prezzo'], ['Tax', 'Taxe', 'Impuesto', 'Imposto', 'Steuer', 'Imposta'], ['Amount', 'Montant', 'Importe', 'Valor', 'Betrag', 'Importo'],
    ['Subtotal', 'Sous-total', 'Subtotal', 'Subtotal', 'Zwischensumme', 'Subtotale'], ['Total', 'Total', 'Total', 'Total', 'Gesamt', 'Totale'], ['Paid', 'Payé', 'Pagado', 'Pago', 'Bezahlt', 'Pagato'],
    ['Balance due', 'Solde dû', 'Saldo pendiente', 'Saldo devedor', 'Offener Betrag', 'Saldo dovuto'], ['Balance', 'Solde', 'Saldo', 'Saldo', 'Saldo', 'Saldo'], ['Freight', 'Transport', 'Flete', 'Frete', 'Fracht', 'Trasporto'],
    ['Our account', 'Notre compte', 'Nuestra cuenta', 'Nossa conta', 'Unser Konto', 'Il nostro conto'], ['Account', 'Compte', 'Cuenta', 'Conta', 'Konto', 'Conto'], ['Your PO', 'Votre bon de commande', 'Su orden de compra', 'Seu pedido', 'Ihre Bestellung', 'Vostro ordine'],
    ['Required by', 'Requis le', 'Requerido para', 'Necessário até', 'Benötigt bis', 'Richiesto entro'], ['Valid until', "Valide jusqu'au", 'Válido hasta', 'Válido até', 'Gültig bis', 'Valido fino al'],
    ['Item', 'Article', 'Artículo', 'Item', 'Artikel', 'Articolo'], ['Lot', 'Lot', 'Lote', 'Lote', 'Charge', 'Lotto'], ['Expiry', 'Expiration', 'Caducidad', 'Validade', 'Verfall', 'Scadenza'],
    ['Location', 'Emplacement', 'Ubicación', 'Local', 'Lagerort', 'Posizione'], ['Date', 'Date', 'Fecha', 'Data', 'Datum', 'Data'], ['Reference', 'Référence', 'Referencia', 'Referência', 'Referenz', 'Riferimento'],
    ['Notes', 'Notes', 'Notas', 'Observações', 'Hinweise', 'Note'], ['Tel', 'Tél.', 'Tel.', 'Tel.', 'Tel.', 'Tel.'], ['Page', 'Page', 'Página', 'Página', 'Seite', 'Pagina'],
    ['Gross pay', 'Salaire brut', 'Salario bruto', 'Salário bruto', 'Bruttolohn', 'Retribuzione lorda'], ['Net pay', 'Salaire net', 'Salario neto', 'Salário líquido', 'Nettolohn', 'Retribuzione netta'],
    ['Deductions', 'Retenues', 'Deducciones', 'Descontos', 'Abzüge', 'Trattenute'], ['Earnings', 'Gains', 'Percepciones', 'Proventos', 'Bezüge', 'Competenze'], ['Hours', 'Heures', 'Horas', 'Horas', 'Stunden', 'Ore'],
    ['Rate', 'Taux', 'Tarifa', 'Taxa', 'Satz', 'Tariffa'], ['Year to date', 'Cumul annuel', 'Acumulado del año', 'Acumulado no ano', 'Seit Jahresbeginn', 'Progressivo annuo'], ['Current', 'Courant', 'Actual', 'Atual', 'Aktuell', 'Corrente'],
    ['Opening balance', "Solde d'ouverture", 'Saldo inicial', 'Saldo inicial', 'Anfangssaldo', 'Saldo iniziale'], ['Charges', 'Frais', 'Cargos', 'Débitos', 'Belastungen', 'Addebiti'], ['Payments', 'Paiements', 'Pagos', 'Pagamentos', 'Zahlungen', 'Pagamenti'],
    ['Shipped', 'Expédié', 'Enviado', 'Enviado', 'Versandt', 'Spedito'], ['Ordered', 'Commandé', 'Pedido', 'Pedido', 'Bestellt', 'Ordinato'], ['Approved by', 'Approuvé par', 'Aprobado por', 'Aprovado por', 'Genehmigt von', 'Approvato da'],
    ['Signature', 'Signature', 'Firma', 'Assinatura', 'Unterschrift', 'Firma'], ['Employee', 'Employé', 'Empleado', 'Funcionário', 'Mitarbeiter', 'Dipendente'], ['Pay date', 'Date de paie', 'Fecha de pago', 'Data de pagamento', 'Zahltag', 'Data di pagamento'],
    ['Period', 'Période', 'Período', 'Período', 'Zeitraum', 'Periodo'], ['Balance sheet', 'Bilan', 'Balance general', 'Balanço patrimonial', 'Bilanz', 'Stato patrimoniale'],
    ['Income statement', 'État des résultats', 'Estado de resultados', 'Demonstração do resultado', 'Gewinn- und Verlustrechnung', 'Conto economico'],
    ['Statement of cash flows', 'État des flux de trésorerie', 'Estado de flujos de efectivo', 'Demonstração dos fluxos de caixa', 'Kapitalflussrechnung', 'Rendiconto finanziario'],
    ['Notice to Reader', 'Avis au lecteur', 'Aviso al lector', 'Aviso ao leitor', 'Hinweis an den Leser', 'Avviso al lettore'], ['Retained earnings', 'Bénéfices non répartis', 'Utilidades retenidas', 'Lucros retidos', 'Gewinnrücklagen', 'Utili non distribuiti'],
    ['Assets', 'Actif', 'Activos', 'Ativos', 'Vermögenswerte', 'Attività'], ['Liabilities', 'Passif', 'Pasivos', 'Passivos', 'Verbindlichkeiten', 'Passività'], ['Equity', 'Capitaux propres', 'Patrimonio', 'Patrimônio líquido', 'Eigenkapital', 'Patrimonio netto'],
    ['Revenue', 'Produits', 'Ingresos', 'Receita', 'Umsatzerlöse', 'Ricavi'], ['Expenses', 'Charges', 'Gastos', 'Despesas', 'Aufwendungen', 'Costi'], ['Net income', 'Bénéfice net', 'Utilidad neta', 'Lucro líquido', 'Jahresüberschuss', 'Utile netto'],
    ['Prescription', 'Ordonnance', 'Receta', 'Receita médica', 'Rezept', 'Ricetta'], ['Patient', 'Patient', 'Paciente', 'Paciente', 'Patient', 'Paziente'], ['Referral', 'Demande de consultation', 'Derivación', 'Encaminhamento', 'Überweisung', 'Impegnativa'],
    ['Medication list', 'Liste des médicaments', 'Lista de medicamentos', 'Lista de medicamentos', 'Medikamentenliste', 'Elenco farmaci'], ['Thank you for your business', 'Merci de votre confiance', 'Gracias por su preferencia', 'Obrigado pela preferência', 'Vielen Dank für Ihren Auftrag', 'Grazie per la fiducia'],
    ['of', 'de', 'de', 'de', 'von', 'di']
  ];
  const LI = { fr: 1, es: 2, pt: 3, de: 4, it: 5 }, RX = {};
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function T(s, lang) {
    if (!lang || lang === 'en' || typeof s !== 'string' || !s) return s;
    if (!RX[lang]) { const rows = D.filter(r => r[0] !== 'of').sort((a, b) => b[0].length - a[0].length); RX[lang] = { re: new RegExp('(?<![A-Za-zÀ-ÿ])(' + rows.map(r => reEsc(r[0])).join('|') + ')(?![A-Za-zÀ-ÿ])', 'g'), map: Object.fromEntries(rows.map(r => [r[0], r[LI[lang]]])) }; }
    return s.replace(RX[lang].re, m => RX[lang].map[m] || m);
  }
  const word = (w, lang) => { const r = D.find(x => x[0] === w); return r && LI[lang] ? r[LI[lang]] : w; };

  /* ---- fonts: three built into every PDF reader, three open fonts fetched once when first chosen ---- */
  const loading = {};
  function ensureFont(id) {
    if (['helvetica', 'times', 'courier'].includes(id) || (window.LYNK_FONTS || {})[id]) return Promise.resolve(true);
    return loading[id] || (loading[id] = new Promise(res => { const s = document.createElement('script'); s.src = 'fonts/' + id + '.js'; s.onload = () => res(true); s.onerror = () => { delete loading[id]; res(false); }; document.head.append(s); }));
  }
  function preload() { const f = cfg().docfmt || {}; for (const k of Object.keys(f)) if (f[k] && f[k].font) ensureFont(f[k].font); }
  setTimeout(preload, 1500); setTimeout(preload, 6000);
  const hex = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0x0d7a73; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

  /* ---- applying a style to a jsPDF document ---- */
  function apply(doc, st) {
    doc.__st = st;
    const F = window.LYNK_FONTS || {};
    let fam = st.font;
    if (F[fam]) { doc.__reg = doc.__reg || {}; if (!doc.__reg[fam]) try { doc.addFileToVFS(fam + '-n.ttf', F[fam].n); doc.addFont(fam + '-n.ttf', fam, 'normal'); doc.addFileToVFS(fam + '-b.ttf', F[fam].b); doc.addFont(fam + '-b.ttf', fam, 'bold'); doc.__reg[fam] = 1; } catch (e) { fam = 'helvetica'; } }
    else if (!['helvetica', 'times', 'courier'].includes(fam)) { ensureFont(fam); fam = 'helvetica'; }
    doc.__fam = fam;
    if (doc.__patched) return;
    doc.__patched = true;
    const sf = doc.setFont.bind(doc), sz = doc.setFontSize.bind(doc), tx = doc.text.bind(doc), sp = doc.splitTextToSize.bind(doc);
    doc.setFont = (name, style, w) => { if (!name || name === 'helvetica') { name = doc.__fam; if (!['helvetica', 'times', 'courier'].includes(name)) style = /bold/.test(style || '') ? 'bold' : 'normal'; } return sf(name, style, w); };
    doc.setFontSize = n => sz(n * SIZES[doc.__st.size || 'm'][1]);
    const mz = v => typeof v === 'string' ? v.replace(/\u2212/g, '-').replace(/\u202f|\u00a0/g, ' ') : v;
    doc.text = (t, x, y, o, ...r) => tx(Array.isArray(t) ? t.map(s => mz(T(s, doc.__st.lang))) : mz(T(t, doc.__st.lang)), x, y, o, ...r);
    doc.splitTextToSize = (t, w, o) => sp(T(t, doc.__st.lang), w, o);
    const fin = () => { if (doc.__fin) return; doc.__fin = true; footers(doc); };
    for (const m of ['save', 'output']) { const o = doc[m].bind(doc); doc[m] = (...a) => { fin(); return o(...a); }; }
    doc.setFont('helvetica', 'normal');
  }
  function footers(doc) {
    const st = doc.__st || DEF, n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    if (!st.pageNo && !st.footer && !(st.lhEvery && st.layout === 'letterhead')) return;
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(110);
      if (i > 1 && st.lhEvery && st.layout === 'letterhead' && cfg().letterhead) lhImage(doc, W, 0.45);
      if (st.footer) doc.text(String(st.footer), mg(doc), H - 0.3);
      if (st.pageNo && n > 1) doc.text(`${word('Page', st.lang)} ${i} ${word('of', st.lang)} ${n}`, W - mg(doc), H - 0.3, { align: 'right' });
      doc.setTextColor(0);
    }
  }
  const ink = doc => { doc.setTextColor(...hex(((doc.__st) || DEF).textc || '#000000')); doc.setDrawColor(180); };
  function lhImage(doc, W, maxH) { const c = cfg(); if (!c.letterhead) return 0; const r = c.letterheadR || 5; let w = W, h = W / r; if (h > maxH) { h = maxH; w = h * r; }
    try { doc.addImage(c.letterhead, /png/i.test(c.letterhead.slice(0, 30)) ? 'PNG' : 'JPEG', (W - w) / 2, 0, w, h); } catch (e) { return 0; } return h; }

  window.newDoc = function (kind) {
    if (!window.jspdf) { if (window.toast) toast('The PDF library did not load. Check your connection and reload.'); return null; }
    const st = styleFor(kind || 'all'), doc = new jspdf.jsPDF({ unit: 'in', format: st.paper, orientation: st.orient });
    if (kind) doc.__kind = kind;
    apply(doc, st); return doc;
  };

  window.pdfHeader = function (doc, title, sub) {
    const kind = doc.__kind || infer(title), st0 = styleFor(kind), LMAP = { bold: 'minimal', corner: 'band', ribbon: 'centered', stripe: 'classic', executive: 'band', form: 'classic' }, st = LMAP[st0.layout] ? { ...st0, layout: LMAP[st0.layout] } : st0;
    if (doc.getNumberOfPages() === 1 && (st.paper !== (doc.__st || {}).paper || st.orient !== (doc.__st || {}).orient)) { doc.addPage(st.paper, st.orient); doc.deletePage(1); }
    apply(doc, st); doc.__st = st; doc.__kind = kind;
    const c = cfg(), W = doc.internal.pageSize.getWidth(), H0 = doc.internal.pageSize.getHeight(), M = mg(doc), acc = hex(st.accent), lang = st.lang, TS = TSIZE[st.tsize || 'm'][1];
    if (st.watermark) { doc.setFont('helvetica', 'bold'); doc.setFontSize(72); doc.setTextColor(232, 236, 240); doc.text(String(st.watermark).slice(0, 20), W / 2, H0 / 2 + 1, { align: 'center', angle: 35 }); doc.setTextColor(0); }
    const name = c.name || (APP === 'clinic' ? 'Clinic' : 'Company');
    const lines = [c.addr, [c.phone && word('Tel', lang) + ' ' + c.phone, c.email].filter(Boolean).join(' · '), c.taxNo && APP !== 'clinic' ? c.taxNo : ''].filter(Boolean).filter(() => st.showAddr !== false);
    const logo = st.logo && c.logo ? c.logo : null, lr = c.logoR || 3, lh = LOGOS[st.logoSize || 'm'][1], LMAX = st.logoSize === 'l' ? 2.6 : 1.8, lw = Math.min(LMAX, lh * lr);
    const img = (x, y, h) => { try { const w = Math.min(LMAX, h * lr); if (st.logoPos === 'right' && st.layout !== 'centered') x = W - M - w; doc.addImage(logo, /png/i.test(logo.slice(0, 30)) ? 'PNG' : 'JPEG', x, y, w, w / lr); return w; } catch (e) { return 0; } };
    const t = T(title, lang);
    if (st.layout === 'letterhead') {
      let y = lhImage(doc, W, 2.2); if (!y) { doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(name, M, 0.7); y = 0.9; }
      y += 0.35; doc.setTextColor(...acc); doc.setFont('helvetica', 'bold'); doc.setFontSize(16 * TS); doc.text(t, M, y); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90); if (sub) doc.text(sub, W - M, y, { align: 'right' });
      ink(doc); doc.setDrawColor(...acc); doc.line(M, y + 0.15, W - M, y + 0.15); doc.setDrawColor(180); return y + 0.45;
    }
    if (st.layout === 'centered') {
      let y = 0.45; if (logo) { const w = Math.min(LMAX, lh * lr); try { doc.addImage(logo, /png/i.test(logo.slice(0, 30)) ? 'PNG' : 'JPEG', (W - w) / 2, y, w, w / lr); } catch (e) { } y += w / lr + 0.25; } else y += 0.25;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(name, W / 2, y, { align: 'center' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90); if (lines.length) doc.text(lines.join(' · '), W / 2, y + 0.2, { align: 'center', maxWidth: W - 2 * M });
      y += 0.5; doc.setDrawColor(...acc); doc.setLineWidth(0.02); doc.line(W / 2 - 1, y, W / 2 + 1, y); doc.setLineWidth(0.01);
      doc.setTextColor(...acc); doc.setFont('helvetica', 'bold'); doc.setFontSize(14 * TS); doc.text(t, W / 2, y + 0.35, { align: 'center' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90); if (sub) doc.text(sub, W / 2, y + 0.55, { align: 'center' });
      ink(doc); return y + 0.85;
    }
    if (st.layout === 'band') {
      doc.setFillColor(...acc); doc.rect(0, 0, W, 1.2, 'F'); doc.setTextColor(255);
      let x = M; if (logo) { doc.setFillColor(255, 255, 255); doc.roundedRect(M - 0.06, 0.24, lw + 0.12, lw / lr + 0.12, 0.05, 0.05, 'F'); x += img(M, 0.3, lh) + 0.2; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(name, x, 0.58); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(lines, x, 0.8);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(16 * TS); doc.text(t, W - M, 0.62, { align: 'right' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); if (sub) doc.text(sub, W - M, 0.86, { align: 'right' });
      ink(doc); return 1.55;
    }
    if (st.layout === 'minimal') {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90); doc.text([name, ...lines], W - M, 0.55, { align: 'right' });
      let y = 0.62; if (logo) { const w = img(M, 0.4, lh); y = 0.55 + Math.min(LMAX, lh * lr) / lr + 0.2; }
      doc.setTextColor(...acc); doc.setFont('helvetica', 'bold'); doc.setFontSize(22 * TS); doc.text(t, M, y + 0.15); doc.setTextColor(90); doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); if (sub) doc.text(sub, M, y + 0.4);
      ink(doc); return y + 0.8;
    }
    if (st.layout === 'split') {
      let x = M; if (logo) { const w = img(M, 0.4, lh); if (st.logoPos !== 'right') x += w + 0.18; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(name, x, 0.62); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(lines, x, 0.84);
      const bw = 2.7, bx = W - M - bw; doc.setDrawColor(...acc); doc.setLineWidth(0.03); doc.rect(bx, 0.36, bw, 0.78); doc.setFillColor(...acc); doc.rect(bx, 0.36, bw, 0.3, 'F');
      doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(11 * TS); doc.text(t, bx + bw / 2, 0.56, { align: 'center', maxWidth: bw - 0.15 });
      doc.setTextColor(0); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); if (sub) doc.text(sub, bx + bw / 2, 0.92, { align: 'center', maxWidth: bw - 0.15 });
      doc.setLineWidth(0.01); ink(doc); doc.line(M, 1.34, W - M, 1.34); return 1.62;
    }
    if (st.layout === 'modern') {
      doc.setFillColor(...acc); doc.rect(0, 0, 0.16, H0, 'F');
      let x = M + 0.05; if (logo && st.logoPos !== 'right') x += img(M + 0.05, 0.4, lh) + 0.2;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...acc); doc.text(name, x, 0.66); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90); doc.text(lines, x, 0.86);
      doc.setTextColor(0); doc.setFont('helvetica', 'bold'); doc.setFontSize(18 * TS); doc.text(t.toUpperCase(), W - M, 0.68, { align: 'right' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90); if (sub) doc.text(sub, W - M, 0.9, { align: 'right' });
      const ly = Math.max(1.15, 0.86 + lines.length * 0.15); doc.setFillColor(...acc); doc.rect(M + 0.05, ly, 0.9, 0.05, 'F'); ink(doc); doc.setDrawColor(214, 219, 225); doc.line(M + 0.95, ly + 0.025, W - M, ly + 0.025); doc.setDrawColor(180); return ly + 0.35;
    }
    if (st.layout === 'elegant') {
      let y = 0.45; if (logo) { const w = Math.min(LMAX, lh * lr); try { doc.addImage(logo, /png/i.test(logo.slice(0, 30)) ? 'PNG' : 'JPEG', (W - w) / 2, y, w, w / lr); } catch (e) { } y += w / lr + 0.15; }
      doc.setFont('helvetica', 'normal'); doc.setFontSize(19); doc.text(name, W / 2, y + 0.22, { align: 'center' }); doc.setFontSize(8); doc.setTextColor(90); if (lines.length) doc.text(lines.join('  ·  '), W / 2, y + 0.42, { align: 'center', maxWidth: W - 2 * M });
      y += 0.6; doc.setDrawColor(...acc); doc.setLineWidth(0.03); doc.line(M, y, W - M, y); doc.setLineWidth(0.008); doc.line(M, y + 0.05, W - M, y + 0.05); doc.setLineWidth(0.01);
      doc.setTextColor(...acc); doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5 * TS); doc.text(t.toUpperCase(), W / 2, y + 0.38, { align: 'center', charSpace: 0.04 }); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90); if (sub) doc.text(sub, W / 2, y + 0.58, { align: 'center' });
      ink(doc); return y + 0.88;
    }
    if (st.layout === 'compact') {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(name, M, 0.55); doc.setTextColor(...acc); doc.text(t, W - M, 0.55, { align: 'right' }); doc.setTextColor(90);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.text(lines.join(' · '), M, 0.72, { maxWidth: W - 2 * M - 2 }); if (sub) doc.text(sub, W - M, 0.72, { align: 'right' });
      ink(doc); doc.setDrawColor(...acc); doc.line(M, 0.82, W - M, 0.82); doc.setDrawColor(180); return 1.06;
    }
    let x = M; if (logo) { const w = img(M, 0.36, lh); if (st.logoPos !== 'right') x += w + 0.18; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(name, x, 0.7); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(lines, x, 0.92);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13 * TS); doc.setTextColor(...acc); doc.text(t, W - M, 0.7, { align: 'right' }); doc.setTextColor(0); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); if (sub) doc.text(sub, W - M, 0.92, { align: 'right' });
    const ly = Math.max(1.15, 0.92 + lines.length * 0.15); ink(doc); doc.line(M, ly, W - M, ly); return ly + 0.3;
  };

  const scale = doc => SIZES[(doc.__st || DEF).size || 'm'][1];
  window.pdfText = function (doc, y, txt, o = {}) {
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), sz = o.size || 10, lh = sz * scale(doc) / 62;
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(sz);
    const m = mg(doc), lines = doc.splitTextToSize(String(txt || ''), W - 2 * m - (o.indent || 0)); ink(doc);
    for (const l of lines) { if (y > H - 0.7) { doc.addPage(); y = 0.7; } doc.text(l, m + (o.indent || 0), y); y += lh; }
    return y + (o.gap ?? 0.06);
  };
  window.pdfTable = function (doc, y, cols, rows) {
    const st = doc.__st || DEF, W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), m = mg(doc), tw = W - 2 * m, ws = cols.map(c => c[1] * tw), k = scale(doc), acc = hex(st.accent);
    let x;
    if (st.table === 'grid' || st.table === 'open') return gridTable(doc, y, cols, rows, st.table === 'grid');
    const head = () => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
      if (st.table === 'boxed') { doc.setFillColor(...acc); doc.rect(m, y - 0.15 * k, tw, 0.24 * k, 'F'); doc.setTextColor(255); }
      x = m; cols.forEach((c, i) => { doc.text(c[0], x + (st.table === 'boxed' ? 0.05 : 0), y); x += ws[i]; }); doc.setTextColor(0);
      y += 0.08 * k; if (st.table !== 'boxed') { doc.setDrawColor(st.table === 'striped' ? acc[0] : 200, st.table === 'striped' ? acc[1] : 200, st.table === 'striped' ? acc[2] : 200); doc.line(m, y, W - m, y); doc.setDrawColor(180); }
      y += 0.18 * k;
    };
    head(); doc.setFont('helvetica', 'normal');
    rows.forEach((r, ri) => {
      const cells = r.map((v, i) => doc.splitTextToSize(String(v ?? ''), ws[i] - 0.08)), h = Math.max(...cells.map(c => c.length)) * 0.16 * k;
      if (y + h > H - 0.6) { doc.addPage(); y = 0.7; head(); doc.setFont('helvetica', 'normal'); }
      if (st.table === 'striped' && ri % 2 === 0) { doc.setFillColor(243, 246, 248); doc.rect(m, y - 0.13 * k, tw, h + 0.05, 'F'); }
      x = m; cells.forEach((c, i) => { doc.text(c, x + (st.table === 'lines' ? 0 : 0.05), y); x += ws[i]; });
      y += h + 0.06;
      if (st.table === 'boxed') { doc.setDrawColor(225); doc.line(m, y - 0.12 * k, W - m, y - 0.12 * k); doc.setDrawColor(180); }
    });
    return y + 0.1;
  };

  /* bordered grid (every cell boxed, shaded heading) or open (no lines, a rule under the heading) */
  function gridTable(doc, y, cols, rows, grid) {
    const st = doc.__st || DEF, W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), m = mg(doc), tw = W - 2 * m, ws = cols.map(c => c[1] * tw), k = scale(doc), acc = hex(st.accent), tint = acc.map(v => Math.round(v + (255 - v) * 0.88)), p = 0.06;
    const num = v => /^[-(]?[A-Z]{0,3}[$€£]?\s?-?[\d,.]+%?\)?$/.test(String(v).trim()) && String(v).trim() !== '';
    const right = cols.map((c, i) => rows.length && rows.every(r => r[i] === '' || r[i] == null || num(r[i])) && rows.some(r => num(r[i])));
    y -= 0.16 * k;
    const head = () => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); const ls = cols.map((c, i) => doc.splitTextToSize(String(c[0]).toUpperCase(), ws[i] - 2 * p)), h = Math.max(...ls.map(l => l.length)) * 0.15 * k + 0.12;
      if (grid) { doc.setFillColor(...tint); doc.rect(m, y, tw, h, 'F'); }
      let x = m; ls.forEach((l, i) => { l.forEach((t, j) => doc.text(t, right[i] ? x + ws[i] - p : x + p, y + 0.17 * k + j * 0.15 * k, right[i] ? { align: 'right' } : undefined)); x += ws[i]; });
      doc.setDrawColor(...(grid ? [150, 158, 168] : acc)); doc.setLineWidth(grid ? 0.008 : 0.018);
      if (grid) { doc.rect(m, y, tw, h); x = m; for (let i = 0; i < cols.length - 1; i++) { x += ws[i]; doc.line(x, y, x, y + h); } } else doc.line(m, y + h, W - m, y + h);
      doc.setLineWidth(0.01); y += h; doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    };
    head();
    rows.forEach((r, ri) => {
      const cells = r.map((v, i) => doc.splitTextToSize(String(v ?? ''), ws[i] - 2 * p)), h = Math.max(...cells.map(c => c.length)) * 0.155 * k + 0.1;
      if (y + h > H - 0.6) { doc.addPage(); y = 0.7; head(); }
      if (!grid && ri % 2 === 1) { doc.setFillColor(247, 249, 250); doc.rect(m, y, tw, h, 'F'); }
      let x = m; cells.forEach((c, i) => { c.forEach((t, j) => doc.text(t, right[i] ? x + ws[i] - p : x + p, y + 0.16 * k + j * 0.155 * k, right[i] ? { align: 'right' } : undefined)); x += ws[i]; });
      if (grid) { doc.setDrawColor(150, 158, 168); doc.setLineWidth(0.008); doc.rect(m, y, tw, h); x = m; for (let i = 0; i < cols.length - 1; i++) { x += ws[i]; doc.line(x, y, x, y + h); } doc.setLineWidth(0.01); }
      y += h;
    });
    if (!grid) { doc.setDrawColor(...acc); doc.setLineWidth(0.012); doc.line(m, y, W - m, y); doc.setLineWidth(0.01); }
    ink(doc); return y + 0.3;
  }
  /* ---- sample document for the preview ---- */
  function sample(kind) {
    const doc = newDoc(kind); if (!doc) return null; const c = cfg(), mon = n => n.toLocaleString(undefined, { style: 'currency', currency: c.cur || 'CAD' });
    const lines = [['Gloves, nitrile, medium (box of 100)', '10', mon(12.5), '13%', mon(125)], ['Saline 0.9% 500 mL', '24', mon(3.2), '0%', mon(76.8)], ['Delivery and handling', '1', mon(25), '13%', mon(25)]];
    const T3 = () => (LT || pdfTable)(doc, y, [['Description', 0.5], ['Qty', 0.1], ['Price', 0.14], ['Tax', 0.08], ['Amount', 0.18]], lines);
    let y;
    if ((BIZ.includes(kind) || ['all', 'statement', 'slip', 'stub'].includes(kind)) && cfg().bizForm !== false) { const f = formSample(kind === 'all' ? 'invoice' : kind, null); if (f) return f; }
    switch (kind) {
      case 'credit': case 'invoice': case 'quote': case 'all':
        y = pdfHeader(doc, (kind === 'credit' ? 'Credit note' : kind === 'quote' ? 'Quote' : 'Invoice') + ' 1042', fmtD());
        y = pdfText(doc, y, 'Bill to: Riverside Wellness Centre\n200 Main Street, Springfield\nTerms: net 30 days · Due ' + fmtD(30), { gap: 0.15 }); y = T3();
        y = pdfText(doc, y, `Subtotal ${mon(226.8)}\nTax ${mon(19.5)}\nTotal ${mon(246.3)}\nBalance due ${mon(246.3)}`, { bold: true }); break;
      case 'po': y = pdfHeader(doc, 'Purchase order 3310', fmtD()); y = pdfText(doc, y, 'Supplier: Northfield Medical Supply\nOur account: 44-1902\nRequired by: ' + fmtD(7), { gap: 0.15 }); y = T3(); y = pdfText(doc, y, 'Total ' + mon(226.8), { bold: true }); break;
      case 'slip': y = pdfHeader(doc, 'Packing slip 5521', fmtD()); y = pdfText(doc, y, 'Ship to: Riverside Wellness Centre, 200 Main Street', { gap: 0.15 }); y = (LT || pdfTable)(doc, y, [['Item', 0.45], ['Lot', 0.18], ['Expiry', 0.17], ['Shipped', 0.2]], [['Gloves, nitrile, medium', 'L2291', '2028-03-31', '10'], ['Saline 0.9% 500 mL', 'S7710', '2027-11-30', '24']]); break;
      case 'statement': y = pdfHeader(doc, 'Statement of account', fmtD()); y = pdfText(doc, y, 'Customer: Riverside Wellness Centre', { gap: 0.15 }); y = (LT || pdfTable)(doc, y, [['Date', 0.18], ['Reference', 0.32], ['Charges', 0.16], ['Payments', 0.16], ['Balance', 0.18]], [[fmtD(-40), 'Opening balance', '', '', mon(0)], [fmtD(-20), 'Invoice 1038', mon(412), '', mon(412)], [fmtD(-5), 'Payment', '', mon(412), mon(0)], [fmtD(), 'Invoice 1042', mon(246.3), '', mon(246.3)]]); break;
      case 'stub': y = pdfHeader(doc, 'Pay stub 0088', 'Pay date ' + fmtD()); y = pdfText(doc, y, 'Employee: Jordan Lee · Period: two weeks', { gap: 0.15 }); y = (LT || pdfTable)(doc, y, [['Earnings', 0.4], ['Hours', 0.15], ['Rate', 0.15], ['Current', 0.15], ['Year to date', 0.15]], [['Regular', '75', mon(28), mon(2100), mon(48300)], ['Overtime', '4', mon(42), mon(168), mon(1260)]]); y = pdfText(doc, y, `Gross pay ${mon(2268)}\nDeductions ${mon(611.4)}\nNet pay ${mon(1656.6)}`, { bold: true }); break;
      case 'tax': y = pdfHeader(doc, 'Corporate tax worksheet · sample', fmtD()); y = (LT || pdfTable)(doc, y, [['Line', 0.12], ['Description', 0.63], ['Amount', 0.25]], [['300', 'Net income for tax purposes', mon(84200)], ['360', 'Taxable income', mon(84200)], ['700', 'Part I tax payable', mon(10525)]]); break;
      case 'cpa': y = pdfHeader(doc, 'Balance sheet', 'As at ' + fmtD()); y = (LT || pdfTable)(doc, y, [['', 0.6], ['This year', 0.2], ['Last year', 0.2]], [['Assets', '', ''], ['Cash', mon(48200), mon(39100)], ['Accounts receivable', mon(22400), mon(18900)], ['Liabilities', '', ''], ['Accounts payable', mon(15300), mon(14200)], ['Equity', mon(55300), mon(43800)]]); break;
      case 'rx': y = pdfHeader(doc, 'Prescription', fmtD()); y = pdfText(doc, y, 'Patient: Sam Rivera · born 1984-06-02\n\nAmoxicillin 500 mg capsule\nTake 1 capsule by mouth three times a day for 7 days\nQuantity: 21 · Refills: 0', { gap: 0.2 }); break;
      case 'letter': y = pdfHeader(doc, 'Referral', fmtD()); y = pdfText(doc, y, 'Dear colleague,\n\nThank you for seeing this patient for assessment of persistent knee pain after a fall three months ago. Imaging and recent notes are attached.\n\nSincerely,'); break;
      default: y = pdfHeader(doc, 'Sales by customer', 'This month'); y = (LT || pdfTable)(doc, y, [['Customer', 0.5], ['Orders', 0.15], ['Sales', 0.35]], [['Riverside Wellness Centre', '4', mon(1840)], ['Harbour Family Clinic', '2', mon(960)], ['Lakeview Pharmacy', '6', mon(3125)]]);
    }
    return doc;
  }
  function fmtD(d = 0) { const x = new Date(); x.setDate(x.getDate() + d); return typeof fmtDate === 'function' ? fmtDate(x.toISOString().slice(0, 10)) : x.toISOString().slice(0, 10); }

  /* ---- settings screen ---- */
  const thumb = l => { const b = { classic: '<rect x="6" y="8" width="20" height="4" fill="#556"/><rect x="36" y="8" width="18" height="4" fill="var(--ac)"/><rect x="6" y="17" width="48" height="1" fill="#99a"/>', band: '<rect x="0" y="0" width="60" height="16" fill="var(--ac)"/><rect x="6" y="6" width="18" height="4" fill="#fff"/><rect x="38" y="6" width="16" height="4" fill="#fff"/>',
      minimal: '<rect x="36" y="6" width="18" height="2" fill="#99a"/><rect x="36" y="10" width="14" height="2" fill="#99a"/><rect x="6" y="16" width="30" height="6" fill="var(--ac)"/>', split: '<rect x="6" y="7" width="18" height="4" fill="#556"/><rect x="32" y="5" width="22" height="13" fill="none" stroke="var(--ac)"/><rect x="32" y="5" width="22" height="5" fill="var(--ac)"/>',
      compact: '<rect x="6" y="6" width="16" height="3" fill="#556"/><rect x="40" y="6" width="14" height="3" fill="var(--ac)"/><rect x="6" y="12" width="48" height="1" fill="var(--ac)"/>',
      centered: '<rect x="24" y="4" width="12" height="6" fill="#99a"/><rect x="18" y="12" width="24" height="3" fill="#556"/><rect x="20" y="19" width="20" height="4" fill="var(--ac)"/>',
      form: '<rect x="3" y="3" width="54" height="72" fill="none" stroke="#556"/><rect x="6" y="6" width="10" height="6" fill="#99a"/><rect x="40" y="8" width="14" height="3" fill="var(--ac)"/><rect x="3" y="15" width="54" height="3" fill="#dde3e9"/><rect x="3" y="58" width="27" height="1" fill="#556"/><rect x="32" y="56" width="22" height="16" fill="none" stroke="#556"/>',
      modern: '<rect x="0" y="0" width="3" height="78" fill="var(--ac)"/><rect x="7" y="7" width="18" height="4" fill="var(--ac)"/><rect x="36" y="7" width="18" height="5" fill="#334"/><rect x="7" y="19" width="10" height="1.5" fill="var(--ac)"/><rect x="17" y="19.5" width="37" height=".5" fill="#99a"/>',
      elegant: '<rect x="16" y="5" width="28" height="4" fill="#556"/><rect x="20" y="11" width="20" height="1.5" fill="#99a"/><rect x="6" y="16" width="48" height="1.2" fill="var(--ac)"/><rect x="6" y="18" width="48" height=".4" fill="var(--ac)"/><rect x="22" y="21" width="16" height="2.5" fill="var(--ac)"/>',
      letterhead: '<rect x="0" y="0" width="60" height="12" fill="#e7edf2"/><rect x="6" y="3" width="10" height="6" fill="#99a"/><rect x="20" y="4" width="30" height="3" fill="#556"/><rect x="6" y="17" width="26" height="4" fill="var(--ac)"/><rect x="6" y="23" width="48" height="1" fill="var(--ac)"/>' }[l];
    return `<svg viewBox="0 0 60 78" width="54" height="70" aria-hidden="true"><rect width="60" height="78" fill="#fff" stroke="#cdd5dd"/>${b}${[30, 36, 42, 48, 54].map(y => `<rect x="6" y="${y}" width="48" height="2" fill="#dde3e9"/>`).join('')}</svg>`; };
  let cur = 'all', draft = null, pvN = 0, pdfP = null;
  /* pdf.js draws the preview as a picture, so it shows even where the browser will not show PDFs in a page */
  const pdfLib = () => window.pdfjsLib ? Promise.resolve(window.pdfjsLib) : pdfP || (pdfP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/pdf.min.js';
    s.onload = () => { try { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; res(pdfjsLib); } catch (e) { rej(e); } }; s.onerror = () => { pdfP = null; rej(new Error('pdf.js')); }; document.head.append(s); }));
  /* ---- ready-made templates: a header style, a colour, a font and a table look ---- */
  const TPLS = [
    ['classic', 'Classic', { layout: 'classic', font: 'helvetica', accent: '#0d7a73' }, { style: 'classic', grid: 'full', boxes: 'off', frame: 'off', headFill: 'tint', zebra: false, totStyle: 'grid', rowH: 'normal' }],
    ['form', 'Printed form', { layout: 'form', font: 'helvetica', accent: '#1d4e89' }, { style: 'form', grid: 'full', boxes: 'on', frame: 'on', headFill: 'tint', zebra: false, totStyle: 'grid', rowH: 'normal' }],
    ['band', 'Colour band', { layout: 'band', font: 'lato', accent: '#1d4e89' }, { style: 'band', grid: 'horiz', boxes: 'off', frame: 'off', headFill: 'accent', zebra: true, totStyle: 'open', rowH: 'normal' }],
    ['minimal', 'Minimal', { layout: 'minimal', font: 'helvetica', accent: '#222222' }, { style: 'minimal', grid: 'none', boxes: 'off', frame: 'off', headFill: 'none', zebra: false, totStyle: 'open', rowH: 'roomy' }],
    ['split', 'Boxed title', { layout: 'split', font: 'ptsans', accent: '#c25a1c' }, { style: 'split', grid: 'full', boxes: 'on', frame: 'off', headFill: 'tint', zebra: false, totStyle: 'grid', rowH: 'normal' }],
    ['modern', 'Modern', { layout: 'modern', font: 'lato', accent: '#6d28d9' }, { style: 'modern', grid: 'horiz', boxes: 'off', frame: 'off', headFill: 'grey', zebra: false, totStyle: 'open', rowH: 'normal' }],
    ['elegant', 'Elegant', { layout: 'elegant', font: 'ptserif', accent: '#7a1f3d' }, { style: 'elegant', grid: 'rows', boxes: 'off', frame: 'off', headFill: 'none', zebra: false, totStyle: 'open', rowH: 'roomy' }],
    ['compact', 'Compact', { layout: 'compact', font: 'ptsans', accent: '#3d4b5c' }, { style: 'compact', grid: 'full', boxes: 'off', frame: 'off', headFill: 'grey', zebra: true, totStyle: 'grid', rowH: 'compact', tsize: 8 }],
    ['centered', 'Centred', { layout: 'centered', font: 'ptsans', accent: '#1b6fa8' }, { style: 'centered', grid: 'rows', boxes: 'off', frame: 'off', headFill: 'tint', zebra: false, totStyle: 'open', rowH: 'normal' }],
    ['bold', 'Bold title', { layout: 'bold', font: 'lato', accent: '#e11d48' }, { style: 'bold', grid: 'horiz', boxes: 'off', frame: 'off', headFill: 'none', zebra: false, totStyle: 'open', rowH: 'roomy' }],
    ['corner', 'Corner block', { layout: 'corner', font: 'helvetica', accent: '#0f766e' }, { style: 'corner', grid: 'horiz', boxes: 'off', frame: 'off', headFill: 'tint', zebra: false, totStyle: 'open', rowH: 'normal' }],
    ['ribbon', 'Ribbon', { layout: 'ribbon', font: 'ptserif', accent: '#9a3412' }, { style: 'ribbon', grid: 'rows', boxes: 'off', frame: 'off', headFill: 'tint', zebra: false, totStyle: 'grid', rowH: 'normal' }],
    ['stripe', 'Top stripe', { layout: 'stripe', font: 'helvetica', accent: '#2563eb' }, { style: 'stripe', grid: 'horiz', boxes: 'off', frame: 'off', headFill: 'none', zebra: true, totStyle: 'open', rowH: 'normal' }],
    ['executive', 'Executive', { layout: 'executive', font: 'times', accent: '#b8860b' }, { style: 'executive', grid: 'rows', boxes: 'off', frame: 'off', headFill: 'grey', zebra: false, totStyle: 'grid', rowH: 'normal' }],
    ['ledger', 'Ledger', { layout: 'classic', font: 'ptserif', accent: '#2f5233' }, { style: 'classic', grid: 'full', boxes: 'on', frame: 'off', headFill: 'grey', zebra: true, totStyle: 'grid', rowH: 'compact' }],
    ['fresh', 'Fresh', { layout: 'band', font: 'lato', accent: '#16a34a' }, { style: 'band', grid: 'none', boxes: 'off', frame: 'off', headFill: 'accent', zebra: true, totStyle: 'open', rowH: 'roomy' }],
    ['mono', 'Monochrome', { layout: 'form', font: 'helvetica', accent: '#111111' }, { style: 'form', grid: 'full', boxes: 'on', frame: 'on', headFill: 'grey', zebra: false, totStyle: 'grid', rowH: 'normal' }],
    ['letterhead', 'Your letterhead', { layout: 'letterhead', font: 'times', accent: '#14365d' }, { style: 'letterhead', grid: 'rows', boxes: 'off', frame: 'off', headFill: 'tint', zebra: false, totStyle: 'open', rowH: 'normal' }]];
  const SWATCH = ['#0d7a73', '#1d4e89', '#1b6fa8', '#2563eb', '#6d28d9', '#7a1f3d', '#e11d48', '#c25a1c', '#b8860b', '#16a34a', '#2f5233', '#3d4b5c', '#111111'];
  const LOOKK = ['style', 'grid', 'boxes', 'frame', 'headFill', 'zebra', 'totStyle', 'rowH', 'tsize'];
  const kindName = k => k === 'all' ? 'All documents' : ALLK[k];
  const short = { all: 'All documents', invoice: 'Invoices', credit: 'Credit notes', quote: 'Quotes', po: 'Purchase orders', slip: 'Packing slips', statement: 'Statements', stub: 'Pay stubs', tax: 'Tax forms', cpa: 'Financial statements', rx: 'Prescriptions', letter: 'Letters', report: 'Reports' };
  const own = k => k !== 'all' && (((cfg().docfmt || {})[k] && !(cfg().docfmt || {})[k].inherit) || !!(cfg().invK || {})[k]);
  function savedDraft(k) {
    const f = cfg().docfmt || {}, o = f[k], st = { ...DEF, ...(f.all || {}), ...(k !== 'all' && o && !o.inherit ? o : {}) }; delete st.inherit;
    const ic = invCfg(false, k); return { st, ic };
  }
  let D2 = null, tplPick = '', thumbs = {}, thumbQ = 0;
  const matchTpl = d => { const t = TPLS.find(t => t[3].style === d.ic.style && t[2].font === d.st.font && t[3].grid === d.ic.grid && t[3].headFill === d.ic.headFill); return t ? t[0] : ''; };
  function renderPreview(b, dl) {
    return (async () => {
      const s = D2.st; await ensureFont(s.font);
      PREVIEW = { kind: cur, st: s }; INVDRAFT = D2.ic; let doc; try { doc = sample(cur); } finally { PREVIEW = null; }
      if (!doc) return; if (dl) return doc.save('sample-' + cur + '.pdf');
      const box = b.querySelector('#df-pv'), data = doc.output('arraybuffer'), my = ++pvN;
      try { const lib = await pdfLib(), pdf = await lib.getDocument({ data }).promise, pg = await pdf.getPage(1), w = Math.max(320, box.clientWidth - 20), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: w / v0.width * 2 });
        const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cv.className = 'dfx-page'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Preview of page 1 of the ' + short[cur]);
        await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; if (my === pvN) { box.innerHTML = ''; box.append(cv); if (pdf.numPages > 1) box.insertAdjacentHTML('beforeend', `<p class="note">Page 1 of ${pdf.numPages}</p>`); } }
      catch (e) { if (my === pvN) box.innerHTML = `<iframe title="Preview of the document" src="${doc.output('bloburl')}" style="width:100%;min-height:600px;border:0"></iframe>`; }
    })();
  }
  /* small pictures of each template, drawn one after another so the page stays quick */
  async function drawThumbs(b) {
    const my = ++thumbQ, lib = await pdfLib().catch(() => null); if (!lib) return;
    for (const t of TPLS) {
      if (my !== thumbQ) return; const key = cur + '|' + t[0] + '|' + (cfg().logo ? 1 : 0) + (cfg().letterhead ? 1 : 0) + '|' + (cfg().name || '');
      const img = b.querySelector(`[data-tpl="${t[0]}"] .dfx-th`); if (!img) continue;
      if (!thumbs[key]) {
        const st = { ...D2.st, ...t[2] }; await ensureFont(st.font);
        PREVIEW = { kind: cur, st }; INVDRAFT = { ...D2.ic, ...t[3] }; let doc; try { doc = sample(cur); } finally { PREVIEW = null; INVDRAFT = D2.ic; }
        try { const pdf = await lib.getDocument({ data: doc.output('arraybuffer') }).promise, pg = await pdf.getPage(1), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 260 / v0.width });
          const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; thumbs[key] = cv.toDataURL('image/jpeg', 0.82); } catch (e) { continue; }
        await new Promise(r => setTimeout(r, 15));
      }
      if (my !== thumbQ) return; const el = b.querySelector(`[data-tpl="${t[0]}"] .dfx-th`); if (el) el.innerHTML = `<img src="${thumbs[key]}" alt="">`;
    }
  }
  window.docFormatsUI = function (b) {
    if (!D2) { D2 = savedDraft(cur); tplPick = matchTpl(D2); }
    const st = D2.st, ic = D2.ic, I = ic;
    const opt = (arr, v) => arr.map(([k, n]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${n}</option>`).join('');
    const seg = (id, arr, v) => `<div class="dfx-seg" role="radiogroup" aria-label="${esc(id)}">${arr.map(([k, n]) => `<button type="button" role="radio" aria-checked="${String(k) === String(v)}" data-seg="${id}" data-v="${k}">${n}</button>`).join('')}</div>`;
    const dirty = JSON.stringify(D2) !== JSON.stringify(savedDraft(cur));
    b.innerHTML = `<div class="dfx" style="--ac:${esc(st.accent)}">
      <div class="dfx-main">
        <section class="card"><h3 class="dfx-h"><span class="dfx-n">1</span> Choose a document</h3>
          <div class="dfx-kinds">${KINDS.map(k => `<button type="button" class="dfx-kind${k === cur ? ' on' : ''}" data-kind="${k}" aria-pressed="${k === cur}">${esc(short[k] || ALLK[k])}${k !== 'all' ? `<small>${own(k) ? 'Own look' : 'Same as all'}</small>` : '<small>The starting look</small>'}</button>`).join('')}</div>
          <p class="note" style="margin:8px 0 0">${cur === 'all' ? 'This look is used by every document that has not been given its own.' : own(cur) ? `${esc(short[cur])} have their own look. <button type="button" class="linkbtn" id="dfx-inherit">Use the All documents look again</button>` : `${esc(short[cur])} use the All documents look. Pick a template below to give them their own.`}</p></section>
        <section class="card"><h3 class="dfx-h"><span class="dfx-n">2</span> Pick a template</h3>
          <div class="dfx-tpls">${TPLS.map(t => `<button type="button" class="dfx-tpl${t[0] === tplPick ? ' on' : ''}" data-tpl="${t[0]}" aria-pressed="${t[0] === tplPick}"><span class="dfx-th"><span class="dfx-ph"></span></span><span>${t[1]}</span></button>`).join('')}</div></section>
        <section class="card"><h3 class="dfx-h"><span class="dfx-n">3</span> Make it yours</h3>
          <div class="dfx-row"><b>Colour</b><div class="dfx-sw">${SWATCH.map(c => `<button type="button" class="dfx-c${c === st.accent ? ' on' : ''}" data-col="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === st.accent}"></button>`).join('')}<label class="dfx-c dfx-cc" title="Any colour"><input type="color" id="dfx-acc" value="${esc(st.accent)}" aria-label="Pick any colour"></label></div></div>
          <div class="dfx-row"><b>Font</b>${seg('font', FONTS, st.font)}</div>
          <div class="dfx-row"><b>Logo</b><div class="dfx-logo">${cfg().logo ? `<img src="${cfg().logo}" alt="Your logo">` : '<span class="note">No logo yet</span>'}<label class="btn sm">${cfg().logo ? 'Change' : 'Upload logo'}<input type="file" id="df-logo" accept="image/png,image/jpeg" hidden></label>${cfg().logo ? '<button type="button" class="btn sm" id="df-nologo">Remove</button>' : ''}</div></div>
          ${cfg().logo ? `<div class="dfx-row"><b>Logo size</b>${seg('logoSize', Object.entries(LOGOS).map(([k, v]) => [k, v[0]]), st.logoSize)}${seg('logoPos', [['left', 'Left'], ['right', 'Right']], st.logoPos)}</div>` : ''}
          <div class="dfx-row"><b>Table lines</b>${seg('grid', [['full', 'Full grid'], ['rows', 'Rows'], ['horiz', 'Light rows'], ['none', 'None']], I.grid)}</div>
          <div class="dfx-row"><b>Table heading</b>${seg('headFill', [['accent', 'Colour'], ['tint', 'Light colour'], ['grey', 'Grey'], ['none', 'None']], I.headFill)}</div>
          <div class="dfx-row"><b>Spacing</b>${seg('rowH', [['compact', 'Compact'], ['normal', 'Normal'], ['roomy', 'Roomy']], I.rowH)}</div>
          <div class="dfx-row"><b>Extras</b><label class="ck"><input type="checkbox" data-tg="zebra"${I.zebra ? ' checked' : ''}> Shade every other row</label><label class="ck"><input type="checkbox" data-tg="frame"${I.frame === 'on' ? ' checked' : ''}> Border around the page</label><label class="ck"><input type="checkbox" data-tg="boxes"${I.boxes === 'on' ? ' checked' : ''}> Details in boxes</label></div>
        </section>
        <details class="card dfx-more"><summary>Page setup: paper, margins, language, footer, watermark</summary>
          <div class="grid g3" style="margin-top:10px">
            <div><label for="df-paper">Paper</label><select id="df-paper" data-st="paper">${opt(PAPERS, st.paper)}</select></div>
            <div><label for="df-orient">Orientation</label><select id="df-orient" data-st="orient">${opt([['portrait', 'Portrait'], ['landscape', 'Landscape']], st.orient)}</select></div>
            <div><label for="df-mg">Margins</label><select id="df-mg" data-st="margin">${opt(Object.entries(MARGINS).map(([k, v]) => [k, v[0]]), st.margin)}</select></div>
            <div><label for="df-size">Text size</label><select id="df-size" data-st="size">${opt(Object.entries(SIZES).map(([k, v]) => [k, v[0]]), st.size)}</select></div>
            <div><label for="df-ts">Title size</label><select id="df-ts" data-st="tsize">${opt(Object.entries(TSIZE).map(([k, v]) => [k, v[0]]), st.tsize)}</select></div>
            <div><label for="df-lang">Language of printed labels</label><select id="df-lang" data-st="lang">${opt(LANGS, st.lang)}</select></div>
            <div><label for="df-tc">Text colour</label><input id="df-tc" data-st="textc" type="color" value="${esc(st.textc || '#000000')}" style="height:42px;width:100%"></div>
            <div><label for="df-wm">Watermark</label><input id="df-wm" data-st="watermark" value="${esc(st.watermark || '')}" maxlength="20" placeholder="e.g. DRAFT, COPY, PAID"></div>
            <div><label for="df-foot">Footer text</label><input id="df-foot" data-st="footer" value="${esc(st.footer || '')}" placeholder="e.g. Thank you for your business"></div></div>
          <label class="ck"><input type="checkbox" data-st="logo"${st.logo ? ' checked' : ''}> Show my logo</label>
          <label class="ck"><input type="checkbox" data-st="showAddr"${st.showAddr !== false ? ' checked' : ''}> Show my address, phone and tax number</label>
          <label class="ck"><input type="checkbox" data-st="pageNo"${st.pageNo ? ' checked' : ''}> Page numbers when there is more than one page</label>
          <h4>Letterhead</h4><p class="note" style="margin-top:0">A picture of your printed letterhead, the full page width. Pick the <b>Your letterhead</b> template to use it.</p>${cfg().letterhead ? `<img src="${cfg().letterhead}" alt="Your letterhead" style="max-width:100%;max-height:70px;display:block;margin-bottom:8px;border:1px solid #dde3e9">` : ''}
          <label class="btn sm" style="display:inline-block">Upload letterhead<input type="file" id="df-lh" accept="image/png,image/jpeg" hidden></label>${cfg().letterhead ? ' <button type="button" class="btn sm" id="df-nolh">Remove</button>' : ''}
          <label class="ck"><input type="checkbox" data-st="lhEvery"${st.lhEvery ? ' checked' : ''}> Letterhead on every page</label>
          <p class="note">${st.lang !== 'en' ? 'Printed labels such as Invoice, Total and Bill to are translated; names and notes stay as typed. ' : ''}Lato, PT Sans and PT Serif load the first time you use them.</p></details>
        <details class="card dfx-more" id="dfx-cols"><summary>Columns, totals and sections</summary>${invCard()}</details>
        <details class="card dfx-more"><summary>Payment details and signature</summary>${payCard()}</details>
      </div>
      <aside class="dfx-side"><div class="dfx-sticky">
        <div class="dfx-bar"><b>${esc(short[cur])}</b><span class="note">${dirty ? 'Not saved yet' : 'Saved'}</span></div>
        <div class="dfx-acts"><button type="button" class="btn p" id="dfx-save">${cur === 'all' ? 'Save the look' : 'Save for ' + esc(short[cur].toLowerCase())}</button>
          <button type="button" class="btn" id="dfx-every">Use for every document</button>
          <button type="button" class="btn" id="dfx-undo"${dirty ? '' : ' disabled'}>Undo changes</button>
          <button type="button" class="btn" id="df-dl">Download sample</button></div>
        <div id="df-pv" class="dfx-pv" aria-live="polite"><p class="note">Preparing a preview…</p></div>
      </div></aside></div>`;
    const show = () => renderPreview(b), rerender = () => { docFormatsUI(b); };
    const mark = () => { const bar = b.querySelector('.dfx-bar .note'); if (bar) bar.textContent = 'Not saved yet'; const u = b.querySelector('#dfx-undo'); if (u) u.disabled = false; };
    b.querySelectorAll('[data-kind]').forEach(x => x.onclick = () => { if (x.dataset.kind === cur) return; cur = x.dataset.kind; D2 = null; INVDRAFT = null; rerender(); });
    b.querySelectorAll('[data-tpl]').forEach(x => x.onclick = () => { const t = TPLS.find(t => t[0] === x.dataset.tpl); tplPick = t[0]; D2 = { st: { ...D2.st, ...t[2] }, ic: { ...D2.ic, ...t[3] } }; rerender(); });
    b.querySelectorAll('[data-col]').forEach(x => x.onclick = () => { D2.st = { ...D2.st, accent: x.dataset.col }; rerender(); });
    b.querySelector('#dfx-acc').oninput = e => { D2.st = { ...D2.st, accent: e.target.value }; b.querySelector('.dfx').style.setProperty('--ac', e.target.value); mark(); clearTimeout(rerender.t); rerender.t = setTimeout(show, 250); };
    b.querySelectorAll('[data-seg]').forEach(x => x.onclick = () => { const k = x.dataset.seg, v = x.dataset.v; if (['font', 'logoSize', 'logoPos'].includes(k)) D2.st = { ...D2.st, [k]: v }; else D2.ic = { ...D2.ic, [k]: v }; tplPick = matchTpl(D2); rerender(); });
    b.querySelectorAll('[data-tg]').forEach(x => x.onchange = () => { const k = x.dataset.tg; D2.ic = { ...D2.ic, [k]: k === 'zebra' ? x.checked : x.checked ? 'on' : 'off' }; mark(); show(); });
    b.querySelectorAll('[data-st]').forEach(x => { const ev = x.type === 'text' || x.tagName === 'INPUT' && x.type !== 'checkbox' && x.type !== 'color' ? 'input' : 'change'; x.addEventListener(ev, () => { D2.st = { ...D2.st, [x.dataset.st]: x.type === 'checkbox' ? x.checked : x.value }; mark(); clearTimeout(rerender.t); rerender.t = setTimeout(show, 300); }); });
    const inh = b.querySelector('#dfx-inherit'); if (inh) inh.onclick = () => { const nf = { ...(cfg().docfmt || {}) }; nf[cur] = { inherit: true }; const ik = { ...(cfg().invK || {}) }; delete ik[cur]; saveCfg({ docfmt: nf, invK: ik }); D2 = null; INVDRAFT = null; toast(short[cur] + ' now use the All documents look'); rerender(); };
    const store = (k, d) => { const nf = { ...(cfg().docfmt || {}) }, ik = { ...(cfg().invK || {}) }, inv = { ...(cfg().inv || {}) }, look = {}; for (const x of Object.keys(d.ic)) if (x !== 'cols') look[x] = d.ic[x]; inv.cols = d.ic.cols || inv.cols;
      if (k === 'all') { nf.all = { ...d.st }; Object.assign(inv, look); } else { nf[k] = { ...d.st, inherit: false }; ik[k] = look; }
      return { docfmt: nf, invK: ik, inv }; };
    b.querySelector('#dfx-save').onclick = async () => { await ensureFont(D2.st.font); saveCfg({ ...store(cur, D2), bizForm: true }); INVDRAFT = null; D2 = null; thumbs = {}; toast((cur === 'all' ? 'Look' : short[cur]) + ' saved'); rerender(); };
    b.querySelector('#dfx-every').onclick = async () => { await ensureFont(D2.st.font); const nf = { all: { ...D2.st } }; for (const k of KINDS) if (k !== 'all') nf[k] = { inherit: true }; const inv = { ...(cfg().inv || {}) }; for (const x of Object.keys(D2.ic)) inv[x] = D2.ic[x]; saveCfg({ docfmt: nf, invK: {}, inv, bizForm: true }); INVDRAFT = null; D2 = null; toast('Every document now uses this look'); rerender(); };
    b.querySelector('#dfx-undo').onclick = () => { D2 = null; INVDRAFT = null; rerender(); };
    b.querySelector('#df-dl').onclick = () => renderPreview(b, true);
    const img = (file, max, k, done) => { const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const z = Math.min(1, max / im.width), c = document.createElement('canvas'); c.width = Math.round(im.width * z); c.height = Math.round(im.height * z); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); done(c); }; im.src = rd.result; }; rd.readAsDataURL(file); };
    b.querySelector('#df-logo').onchange = e => { const f = e.target.files[0]; if (f) img(f, 600, 'logo', c => { saveCfg({ logo: c.toDataURL(/png/.test(f.type) ? 'image/png' : 'image/jpeg', 0.9), logoR: c.width / c.height }); D2.st = { ...D2.st, logo: true }; thumbs = {}; toast('Logo saved'); rerender(); }); };
    b.querySelector('#df-lh').onchange = e => { const f = e.target.files[0]; if (f) img(f, 1600, 'lh', c => { saveCfg({ letterhead: c.toDataURL('image/jpeg', 0.88), letterheadR: c.width / c.height }); const t = TPLS.find(t => t[0] === 'letterhead'); tplPick = 'letterhead'; D2 = { st: { ...D2.st, ...t[2] }, ic: { ...D2.ic, ...t[3] } }; thumbs = {}; toast('Letterhead saved'); rerender(); }); };
    const nlh = b.querySelector('#df-nolh'); if (nlh) nlh.onclick = () => { saveCfg({ letterhead: '', letterheadR: 0 }); thumbs = {}; rerender(); };
    const nl = b.querySelector('#df-nologo'); if (nl) nl.onclick = () => { saveCfg({ logo: '', logoR: 0 }); thumbs = {}; rerender(); };
    INVDRAFT = D2.ic;
    payBind(b, () => show()); invBind(b, () => { D2.ic = INVDRAFT; mark(); show(); });
    show(); setTimeout(() => drawThumbs(b), 60);
  };

  if (APP === 'pharmacy') { LT = window.pdfTable; if (ORIG.pdfTable) window.pdfTable = ORIG.pdfTable;
    window.letter = function (land) { const k = land ? 'report' : 'all', st = styleFor(k), doc = new jspdf.jsPDF({ unit: 'in', format: st.paper, orientation: land ? 'landscape' : st.orient }); apply(doc, st); return doc; }; }
  const css = document.createElement('style');
  css.textContent = `.dfx{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(320px,1fr);gap:14px;align-items:start}.dfx-main{display:flex;flex-direction:column;gap:14px;min-width:0}.dfx-main>.card{margin:0}
  .dfx-h{margin:0 0 12px;display:flex;align-items:center;gap:10px;font-size:17px}.dfx-n{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--ac);color:#fff;font-size:14px}
  .dfx-kinds{display:flex;flex-wrap:wrap;gap:8px}.dfx-kind{display:flex;flex-direction:column;align-items:flex-start;padding:8px 14px;border:1.5px solid #d3dbe2;border-radius:10px;background:#fff;font:inherit;font-weight:600;cursor:pointer;min-width:118px;text-align:left}
  .dfx-kind small{font-weight:400;color:#6b7b8a;font-size:12px}.dfx-kind.on{border-color:var(--ac);box-shadow:0 0 0 2px color-mix(in srgb,var(--ac) 25%,transparent);background:color-mix(in srgb,var(--ac) 6%,#fff)}
  .dfx-tpls{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:12px}.dfx-tpl{display:flex;flex-direction:column;gap:6px;align-items:center;padding:6px;border:2px solid transparent;border-radius:10px;background:none;font:inherit;font-size:13px;cursor:pointer}
  .dfx-tpl:hover{background:#f2f5f7}.dfx-tpl.on{border-color:var(--ac);background:color-mix(in srgb,var(--ac) 6%,#fff);font-weight:600}.dfx-th{display:block;width:100%;aspect-ratio:8.5/11;background:#fff;border:1px solid #dbe2e8;border-radius:4px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08)}
  .dfx-th img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}.dfx-ph{display:block;height:100%;background:linear-gradient(90deg,#f1f4f6,#e6ebef,#f1f4f6);background-size:200% 100%;animation:dfxsh 1.2s linear infinite}@keyframes dfxsh{to{background-position:-200% 0}}
  .dfx-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:9px 0;border-top:1px solid #eef1f4}.dfx-row:first-of-type{border-top:0}.dfx-row>b{width:110px;font-weight:600}.dfx-row .ck{margin:0}
  .dfx-sw{display:flex;flex-wrap:wrap;gap:7px;align-items:center}.dfx-c{width:28px;height:28px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #c9d2da;cursor:pointer;padding:0}.dfx-c.on{box-shadow:0 0 0 2px #fff,0 0 0 4px #16233a}
  .dfx-cc{position:relative;background:conic-gradient(red,orange,yellow,green,cyan,blue,violet,red);display:inline-block}.dfx-cc input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}
  .dfx-seg{display:inline-flex;border:1px solid #cfd8df;border-radius:9px;overflow:hidden;flex-wrap:wrap}.dfx-seg button{border:0;border-right:1px solid #cfd8df;background:#fff;padding:7px 12px;font:inherit;font-size:13.5px;cursor:pointer}.dfx-seg button:last-child{border-right:0}
  .dfx-seg button[aria-checked=true]{background:var(--ac);color:#fff}.dfx-logo{display:flex;align-items:center;gap:10px}.dfx-logo img{max-height:40px;max-width:140px}
  .dfx-more>summary{cursor:pointer;font-weight:600;font-size:15px}.dfx-more[open]>summary{margin-bottom:6px}.dfx-sticky{position:sticky;top:10px;display:flex;flex-direction:column;gap:10px}
  .dfx-bar{display:flex;justify-content:space-between;align-items:center;padding:0 2px}.dfx-pv{background:#e9eef2;border-radius:10px;padding:12px;min-height:420px;max-height:calc(100vh - 190px);overflow:auto}.dfx-page{width:100%;height:auto;display:block;box-shadow:0 2px 12px rgba(0,0,0,.18);background:#fff}
  .dfx-acts{display:flex;flex-wrap:wrap;gap:8px}.linkbtn{background:none;border:0;color:var(--ac);text-decoration:underline;font:inherit;cursor:pointer;padding:0}
  .dfx .dfm-iv{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.dfx .dfm-cols input{max-width:130px}
  @media(max-width:1100px){.dfx{grid-template-columns:minmax(0,1fr)}.dfx-sticky{position:static}}
  .dfm-grid{display:grid;grid-template-columns:minmax(200px,240px) minmax(0,1fr) minmax(0,1fr);gap:14px;margin-top:14px;align-items:start}.dfm-kinds .ck{margin:6px 0}
  .dfm-lay{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 12px}.dfm-l{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px;border:2px solid transparent;border-radius:10px;cursor:pointer;font-size:12px}
  .dfm-l input{position:absolute;opacity:0;pointer-events:none}.dfm-l.on{border-color:var(--ac)}.dfm-l:focus-within{outline:3px solid #34d1bf}.dfm-pv{padding:10px;background:#eef2f5;min-height:520px;position:sticky;top:10px}
  .dfm-iv{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,1fr);gap:18px}.dfm-cols{width:100%;border-collapse:collapse;margin-top:8px;font-size:13px}.dfm-cols th,.dfm-cols td{border-bottom:1px solid #e3e8ec;padding:3px 4px;text-align:left}.dfm-cols input:not([type]),.dfm-cols select{width:100%;padding:4px 6px;min-height:32px}.dfm-cols .btn.sm{padding:2px 7px;min-height:28px}
  @media(max-width:1200px){.dfm-iv{grid-template-columns:minmax(0,1fr)}.dfm-grid{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}.dfm-pv{grid-column:1/-1;position:static}}@media(max-width:700px){.dfm-grid{grid-template-columns:minmax(0,1fr)}}`;
  document.head.append(css);

  /* ---- invoice settings (columns, totals, table look) ---- */
  const COLS = [
    ['item', 'Item', 0, 'l'], ['code', 'Code / SKU', 0.1, 'l'], ['din', 'DIN', 0.1, 'l'], ['upc', 'UPC / GTIN', 0.12, 'l'], ['ndc', 'NDC', 0.1, 'l'], ['hs', 'HS code', 0.09, 'l'],
    ['lot', 'Lot #', 0.11, 'l'], ['exp', 'Expiry date', 0.095, 'l'], ['unit', 'Unit', 0.06, 'l'], ['qty', 'Qty', 0.06, 'r'], ['price', 'Unit price', 0.1, 'r'],
    ['disc', 'Disc %', 0.075, 'r'], ['tax', 'Tax', 0.06, 'r'], ['amount', 'Amount', 0.11, 'r'], ['line', '#', 0.04, 'r']];
  const COLDEF = { supply: { sales: ['item', 'lot', 'exp', 'qty', 'price', 'amount'], po: ['item', 'code', 'lot', 'exp', 'qty', 'price', 'amount'] },
    books: { sales: ['item', 'lot', 'exp', 'qty', 'price', 'amount'], po: ['item', 'code', 'lot', 'exp', 'qty', 'price', 'amount'] },
    pharmacy: { sales: ['item', 'din', 'lot', 'exp', 'qty', 'price', 'amount'], po: ['item', 'code', 'din', 'qty', 'unit', 'price', 'amount'] },
    clinic: { sales: ['item', 'code', 'lot', 'exp', 'qty', 'price', 'amount'], po: ['item', 'code', 'qty', 'price', 'amount'] }, sign: { sales: ['item', 'qty', 'price', 'amount'], po: ['item', 'qty', 'price', 'amount'] } }[APP];
  const TOTS = [['sub', 'Subtotal'], ['disc', 'Discount'], ['tax', 'Tax'], ['ship', 'Shipping'], ['total', 'Total'], ['paid', 'Paid'], ['balance', 'Balance due']];
  const INVDEF = { tsize: 8.5, hsize: 8, rowH: 'normal', pad: 'normal', grid: 'full', lineW: 'thin', lineC: '#5a6470', headFill: 'tint', zebra: false, caps: true, expFmt: 'my',
    hideEmpty: false, showShip: true, showInfo2: true, showSign: true, showNotes: true, terms: '', titleInv: '', totals: { sub: true, disc: true, tax: true, ship: true, total: true, paid: true, balance: true }, totPos: 'right', boxTotal: true,
    style: 'form', boxes: 'auto', frame: 'auto', totStyle: 'auto', payPanel: true, words: false, itemCount: false, titleCaps: true, boldAmt: false };
  const BSTYLES = [['form', 'Bordered form'], ['classic', 'Classic'], ['band', 'Colour band'], ['minimal', 'Minimal'], ['split', 'Boxed title'], ['modern', 'Modern'], ['elegant', 'Elegant'], ['compact', 'Compact'], ['centered', 'Centred'], ['bold', 'Bold title'], ['corner', 'Corner block'], ['ribbon', 'Ribbon'], ['stripe', 'Top stripe'], ['executive', 'Executive'], ['letterhead', 'Your letterhead']];
  const BLOOKS = [['Classic, bordered', { style: 'classic', grid: 'full', boxes: 'off', frame: 'off', headFill: 'tint', zebra: false, totStyle: 'grid' }], ['Colour band', { style: 'band', grid: 'horiz', boxes: 'off', frame: 'off', headFill: 'accent', zebra: true, totStyle: 'open' }],
    ['Minimal', { style: 'minimal', grid: 'none', boxes: 'off', frame: 'off', headFill: 'none', zebra: false, totStyle: 'open', caps: true }], ['Boxed title', { style: 'split', grid: 'full', boxes: 'on', frame: 'off', headFill: 'tint', zebra: false, totStyle: 'grid' }],
    ['Printed form', { style: 'form', grid: 'full', boxes: 'on', frame: 'on', headFill: 'tint', zebra: false, totStyle: 'grid' }], ['Modern', { style: 'modern', grid: 'horiz', boxes: 'off', frame: 'off', headFill: 'grey', zebra: false, totStyle: 'open' }],
    ['Elegant', { style: 'elegant', grid: 'rows', boxes: 'off', frame: 'off', headFill: 'none', zebra: false, totStyle: 'open', caps: true }], ['Compact', { style: 'compact', grid: 'full', boxes: 'off', frame: 'off', headFill: 'grey', zebra: true, totStyle: 'grid', rowH: 'compact', tsize: 8 }]];
  let INVDRAFT = null;
  const invCfg = (dr, kind) => { const base = cfg().inv || {}, k = kind || 'all', v = ((dr || PREVIEW) && INVDRAFT) || { ...base, ...(k !== 'all' ? (cfg().invK || {})[k] || {} : {}) }; return { ...INVDEF, ...v, totals: { ...INVDEF.totals, ...(v.totals || {}) }, cols: v.cols || base.cols || {} }; };
  const colsFor = (grp, dr) => { const c = (invCfg(dr).cols || {})[grp]; if (Array.isArray(c) && c.length) { const known = c.filter(x => COLS.some(k => k[0] === x.k)); for (const k of COLS) if (!known.some(x => x.k === k[0])) known[k[0] === 'line' ? 'unshift' : 'push']({ k: k[0], on: false }); return known; } const d = COLS.map(k => ({ k: k[0], on: COLDEF[grp].includes(k[0]) })); d.unshift(d.pop()); return d; };
  if (APP === 'clinic') COLS[1][1] = 'Service code'; else if (APP === 'pharmacy') COLS[1][1] = 'Item code';
  const fmtExp = (e, f) => { if (!e) return ''; const s = String(e), y = s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10); if (!m) return s; if (f === 'iso') return s.slice(0, 10); if (f === 'mon') return new Date(+y, m - 1, d || 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }); if (f === 'full') return new Date(+y, m - 1, d || 1).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); return m + '/' + y; };
  const ROWH = { compact: 0.19, normal: 0.24, roomy: 0.3 }, PADS = { tight: 0.04, normal: 0.07, wide: 0.11 }, LINEW = { hair: 0.005, thin: 0.009, medium: 0.014, thick: 0.022 };

  /* ---- bordered form: invoices, credit notes, quotes and purchase orders ----
     o = { kind, title, info: [[label, value]], info2: [[label, value]], parties: [[heading, name, address]],
           items: [{ item, desc, code, din, upc, ndc, hs, lot, exp, unit, qty, price, disc, tax, amount }],
           totals: { sub, disc, tax, taxLines: [[label, value]], ship, total, paid, balance }  (already formatted text),
           notes: [lines], pay: bool, sign: bool, money: fn }
     Returns a jsPDF document, or null when this kind of document uses another layout. */
  function bizDoc(o) {
    const kind = o.kind || 'invoice', st = styleFor(kind), IC = invCfg(false, kind);
    if (cfg().bizForm === false || !window.jspdf) return null;
    const pick = IC.style === 'doc' ? st.layout : (IC.style || 'form');
    const style = BSTYLES.some(s => s[0] === pick) ? pick : 'classic';
    const boxed = IC.boxes === 'on' || (IC.boxes !== 'off' && (style === 'form' || style === 'split'));
    const framed = IC.frame === 'on' || (IC.frame !== 'off' && style === 'form');
    const totGrid = IC.totStyle === 'grid' || (IC.totStyle !== 'open' && boxed);
    const doc = new jspdf.jsPDF({ unit: 'in', format: st.paper, orientation: st.orient }); doc.__kind = kind; apply(doc, st);
    const c = cfg(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = framed ? Math.min(0.5, mg(doc)) : mg(doc), L = M, R = W - M, IW = R - L, acc = hex(st.accent), lang = st.lang;
    const tint = acc.map(v => Math.round(v + (255 - v) * 0.88)), pad = PADS[IC.pad] || 0.07, TS = TSIZE[st.tsize || 'm'][1], lc = hex(IC.lineC), lw = LINEW[IC.lineW] || 0.009;
    const hfill = IC.headFill === 'accent' ? acc : IC.headFill === 'grey' ? [234, 236, 239] : IC.headFill === 'none' ? null : tint, htext = IC.headFill === 'accent' ? [255, 255, 255] : null;
    const GREY = [96, 104, 114], LIGHT = [214, 219, 225], WHITE = [255, 255, 255];
    const font = (b, sz, col) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(sz); if (col) doc.setTextColor(...col); else ink(doc); };
    const pen = (w, col) => { doc.setDrawColor(...(col || lc)); doc.setLineWidth(w || lw); };
    const split = (t, w) => doc.splitTextToSize(String(t ?? ''), w);
    const lhOf = sz => sz * SIZES[st.size || 'm'][1] / 62;
    const spaced = (t, x, y, cs, al) => { t = T(String(t), lang); const w = doc.getTextWidth(t) + cs * Math.max(0, t.length - 1); const x0 = al === 'c' ? x - w / 2 : al === 'r' ? x - w : x; doc.text(t, x0, y, { charSpace: cs }); return w; };
    const IN = framed ? 0.15 : 0, X0 = L + IN, X1 = R - IN, XW = X1 - X0;
    const deco = first => {
      if (st.watermark) { doc.setFont('helvetica', 'bold'); doc.setFontSize(72); doc.setTextColor(232, 236, 240); doc.text(String(st.watermark).slice(0, 20), W / 2, H / 2 + 1, { align: 'center', angle: 35 }); ink(doc); }
      if (framed) { pen(lw * 1.4); doc.rect(L, 0.35, IW, H - 0.7); }
      if (style === 'modern') { doc.setFillColor(...acc); doc.rect(0, 0, 0.16, H, 'F'); }
      if (style === 'stripe') { doc.setFillColor(...acc); doc.rect(0, 0, W, 0.1, 'F'); doc.setFillColor(244, 246, 248); doc.rect(0, H - 0.22, W, 0.22, 'F'); }
      if (style === 'bold' && !first) { doc.setFillColor(...acc); doc.rect(X0 || M, 0.35, (X1 || W - M) - (X0 || M), 0.05, 'F'); }
      if (style === 'band') { doc.setFillColor(...acc); doc.rect(framed ? L : 0, H - (framed ? 0.47 : 0.12), framed ? IW : W, 0.12, 'F'); if (!first) doc.rect(framed ? L : 0, framed ? 0.35 : 0, framed ? IW : W, 0.12, 'F'); }
    };
    deco(true);

    /* ---- header ---- */
    const name = c.name || 'Your company';
    const addr = st.showAddr === false ? [] : [...String(c.addr || '').split(/\n/), [c.phone, c.email].filter(Boolean).join(' · '), c.web || '', c.taxNo && APP !== 'clinic' ? c.taxNo : ''].filter(Boolean);
    const logo = st.logo && c.logo ? c.logo : null, lr = c.logoR || 3, LH = LOGOS[st.logoSize || 'm'][1] * 1.1, lgR = st.logoPos === 'right';
    const putLogo = (x, y, h, al) => { if (!logo) return null; try { const w = Math.min(2, h * lr), hh = w / lr, xx = al === 'r' ? x - w : al === 'c' ? x - w / 2 : x; doc.addImage(logo, /png/i.test(logo.slice(0, 30)) ? 'PNG' : 'JPEG', xx, y, w, hh); return [w, hh]; } catch (e) { return null; } };
    const title = (kind === 'invoice' && IC.titleInv) ? IC.titleInv : T(o.title, lang), TT = IC.titleCaps === false ? title : String(title).toUpperCase();
    const info0 = (o.info || []).filter(r => r[1] !== '' && r[1] != null), info2 = IC.showInfo2 ? (o.info2 || []).filter(r => r[1]) : [];
    const noRow = info0[0], dateRow = info0.find((r, i) => i && /date/i.test(r[0]));
    const inHead = style !== 'form';                    /* these styles print the number and date under the title */
    const info = inHead ? info0.filter(r => r !== noRow && r !== dateRow) : info0;
    const meta = [noRow && `${T(noRow[0], lang)} ${noRow[1]}`, dateRow && `${T(dateRow[0], lang)} ${dateRow[1]}`].filter(Boolean);
    const coBlock = (x, y, al, col, nsz) => { font(true, nsz || 14, col); doc.text(name, x, y, al ? { align: al === 'r' ? 'right' : 'center' } : undefined); let yy = y + 0.2; font(false, 8.5, col ? col : GREY); for (const a of addr) for (const l of split(a, al === 'c' ? XW : 3.4)) { doc.text(l, x, yy, al ? { align: al === 'r' ? 'right' : 'center' } : undefined); yy += 0.15; } ink(doc); return yy; };
    const metaBlock = (x, y, al, col) => { font(false, 9.5, col || GREY); meta.forEach((m, i) => doc.text(m, x, y + i * 0.17, al ? { align: al === 'r' ? 'right' : 'center' } : undefined)); ink(doc); return y + meta.length * 0.17; };
    let y;
    const top = framed ? 0.55 : 0.45;
    if (style === 'form') {
      let x = X0 + (framed ? 0 : 0); const lg = !lgR && putLogo(x, top - 0.05, LH); if (lg) x += lg[0] + 0.2; if (lgR) putLogo(X1, top - 0.05, LH * 0.8, 'r');
      const ay = coBlock(x, top + 0.13, null, null, 13);
      const hb = Math.max(lg ? lg[1] + top : 0, ay) + 0.12;
      font(false, 22 * TS, acc); doc.text(TT, X1, hb - 0.12, { align: 'right' });
      y = hb; pen(); doc.line(L, y, R, y);
    } else if (style === 'classic') {
      let x = X0; const lg = !lgR && putLogo(X0, top - 0.05, LH); if (lg) x += lg[0] + 0.22;
      const ly = coBlock(x, top + 0.15, null, null, 15);
      let ty = top + 0.22; const lg2 = lgR && putLogo(X1, top - 0.05, LH * 0.8, 'r'); if (lg2) ty += lg2[1] + 0.12;
      font(true, 24 * TS, acc); doc.text(TT, X1, ty + 0.12, { align: 'right' });
      const my = metaBlock(X1, ty + 0.38, 'r');
      y = Math.max(ly, my, lg ? top + lg[1] : 0) + 0.12; pen(0.025, acc); doc.line(X0, y, X1, y); pen(0.006, LIGHT); doc.line(X0, y + 0.05, X1, y + 0.05); y += 0.3;
    } else if (style === 'band') {
      const bx = framed ? L : 0, bw = framed ? IW : W, by = framed ? 0.35 : 0, bxL = framed ? X0 : M, bxR = framed ? X1 : W - M;
      const bh = Math.max(1.3, 0.55 + addr.length * 0.15 + 0.3, 0.75 + meta.length * 0.17 + 0.25);
      doc.setFillColor(...acc); doc.rect(bx, by, bw, bh, 'F');
      let x = bxL; if (logo && !lgR) { const w = Math.min(2, LH * lr), h = w / lr; doc.setFillColor(255, 255, 255); doc.roundedRect(x - 0.06, by + 0.28, w + 0.12, h + 0.12, 0.05, 0.05, 'F'); putLogo(x, by + 0.34, LH); x += w + 0.25; }
      coBlock(x, by + 0.5, null, WHITE, 16);
      font(true, 26 * TS, WHITE); doc.text(TT, bxR, by + 0.62, { align: 'right' });
      metaBlock(bxR, by + 0.9, 'r', WHITE);
      y = by + bh + 0.35; ink(doc);
    } else if (style === 'minimal') {
      font(false, 30 * TS); doc.text(TT.charAt(0) + TT.slice(1).toLowerCase(), X0, top + 0.35);
      const my = metaBlock(X0, top + 0.62);
      let ry = top; const lg = putLogo(X1, ry - 0.05, LH * 0.8, 'r'); if (lg) ry += lg[1] + 0.12;
      const ly = coBlock(X1, ry + 0.12, 'r', null, 11);
      y = Math.max(my, ly) + 0.18; pen(0.006, LIGHT); doc.line(X0, y, X1, y); y += 0.32;
    } else if (style === 'split') {
      let x = X0; const lg = !lgR && putLogo(X0, top - 0.05, LH); if (lg) x += lg[0] + 0.2;
      const ly = coBlock(x, top + 0.15, null, null, 14);
      const bw = 2.7, bx = X1 - bw, rows = [noRow, dateRow, info0.find(r => /due|valid|required/i.test(r[0]))].filter(Boolean), bh = 0.42 + rows.length * 0.2 + 0.08;
      doc.setFillColor(...acc); doc.rect(bx, top - 0.12, bw, 0.4, 'F'); pen(0.02, acc); doc.rect(bx, top - 0.12, bw, bh);
      font(true, 14 * TS, WHITE); doc.text(TT, bx + bw / 2, top + 0.14, { align: 'center', maxWidth: bw - 0.15 });
      rows.forEach((r, i) => { font(false, 9, GREY); doc.text(T(r[0], lang), bx + 0.12, top + 0.47 + i * 0.2); font(true, 9.5); doc.text(String(r[1]), bx + bw - 0.12, top + 0.47 + i * 0.2, { align: 'right' }); });
      y = Math.max(ly, top - 0.12 + bh, lg ? top + lg[1] : 0) + 0.2; pen(0.008, LIGHT); doc.line(X0, y, X1, y); y += 0.3;
    } else if (style === 'compact') {
      font(true, 12); doc.text(name, X0, top + 0.08); font(true, 14 * TS, acc); doc.text(TT, X1, top + 0.08, { align: 'right' });
      font(false, 8, GREY); doc.text(addr.join(' · '), X0, top + 0.26, { maxWidth: XW - 2.4 }); doc.text(meta.join('  ·  '), X1, top + 0.26, { align: 'right' });
      y = top + 0.38; pen(0.015, acc); doc.line(X0, y, X1, y); y += 0.28;
    } else if (style === 'centered') {
      let yy = top; const lg = putLogo(W / 2, yy - 0.05, LH, 'c'); if (lg) yy += lg[1] + 0.12;
      font(true, 16); doc.text(name, W / 2, yy + 0.15, { align: 'center' });
      font(false, 8.5, GREY); doc.text(addr.join(' · '), W / 2, yy + 0.34, { align: 'center', maxWidth: XW }); yy += 0.34 + Math.max(0, split(addr.join(' · '), XW).length - 1) * 0.15;
      yy += 0.38; font(true, 18 * TS, acc); const tw = spaced(TT, W / 2, yy, 0.03, 'c');
      pen(0.012, acc); doc.line(X0 + 0.4, yy - 0.07, W / 2 - tw / 2 - 0.2, yy - 0.07); doc.line(W / 2 + tw / 2 + 0.2, yy - 0.07, X1 - 0.4, yy - 0.07);
      font(false, 9.5, GREY); doc.text(meta.join('   ·   '), W / 2, yy + 0.24, { align: 'center' }); y = yy + 0.55; ink(doc);
    } else if (style === 'letterhead') {
      let yy = lhImage(doc, W, 2.2); if (!yy) { coBlock(X0, top + 0.12, null, null, 15); yy = top + 0.3 + addr.length * 0.15; }
      yy += 0.45; font(true, 22 * TS, acc); doc.text(TT, X0, yy); metaBlock(X1, yy - 0.16, 'r');
      pen(0.02, acc); doc.line(X0, yy + 0.18, X1, yy + 0.18); y = yy + 0.48;
    } else if (style === 'modern') {
      let x = X0 + 0.05; const lg = !lgR && putLogo(x, top - 0.05, LH); if (lg) x += lg[0] + 0.22;
      font(true, 17, acc); doc.text(name, x, top + 0.17); let ly = top + 0.38; font(false, 8.5, GREY); for (const a of addr) for (const l of split(a, 3.3)) { doc.text(l, x, ly); ly += 0.15; }
      font(true, 26 * TS); spaced(TT, X1, top + 0.22, 0.02, 'r');
      const my = metaBlock(X1, top + 0.48, 'r');
      y = Math.max(ly, my, lg ? top + lg[1] : 0) + 0.15; doc.setFillColor(...acc); doc.rect(X0 + 0.05, y, 0.9, 0.05, 'F'); pen(0.006, LIGHT); doc.line(X0 + 0.95, y + 0.025, X1, y + 0.025); y += 0.35;
    } else if (style === 'bold') {
      font(true, 34 * TS, acc); doc.text(TT, X0, top + 0.42);
      const my = metaBlock(X0, top + 0.7);
      let ry = top - 0.05; const lg = putLogo(X1, ry, LH * 0.85, 'r'); if (lg) ry += lg[1] + 0.1;
      const ly = coBlock(X1, ry + 0.15, 'r', null, 12);
      y = Math.max(my, ly) + 0.15; doc.setFillColor(...acc); doc.rect(X0, y, XW, 0.07, 'F'); y += 0.4;
    } else if (style === 'corner') {
      const cw = Math.min(3.3, W * 0.42), cx = W - cw, ch = Math.max(1.35, 0.75 + meta.length * 0.17 + 0.25);
      doc.setFillColor(...acc); doc.rect(cx, 0, cw, ch, 'F'); doc.triangle(cx - 0.55, 0, cx, 0, cx, ch, 'F');
      font(true, 22 * TS, WHITE); doc.text(TT, W - M, 0.62, { align: 'right' }); metaBlock(W - M, 0.9, 'r', WHITE);
      let x = X0; const lg = putLogo(X0, top - 0.05, LH); if (lg) x += lg[0] + 0.2;
      const ly = coBlock(x, top + 0.15, null, null, 15);
      y = Math.max(ly, ch, lg ? top + lg[1] : 0) + 0.35; ink(doc);
    } else if (style === 'ribbon') {
      let yy = top; const lg = putLogo(W / 2, yy - 0.05, LH * 0.85, 'c'); if (lg) yy += lg[1] + 0.1;
      font(true, 16); doc.text(name, W / 2, yy + 0.16, { align: 'center' });
      font(false, 8.5, GREY); const al = addr.join('  ·  '); doc.text(al, W / 2, yy + 0.35, { align: 'center', maxWidth: XW }); yy += 0.35 + Math.max(0, split(al, XW).length - 1) * 0.15 + 0.2;
      const rx = framed ? L : 0, rw = framed ? IW : W; doc.setFillColor(...acc); doc.rect(rx, yy, rw, 0.5, 'F');
      font(true, 16 * TS, WHITE); spaced(TT, X0, yy + 0.33, 0.03); font(false, 9.5, WHITE); doc.text(meta.join('   ·   '), X1, yy + 0.31, { align: 'right' });
      y = yy + 0.85; ink(doc);
    } else if (style === 'stripe') {
      let x = X0; const lg = !lgR && putLogo(X0, top + 0.02, LH); if (lg) x += lg[0] + 0.2; if (lgR) putLogo(X1, top + 0.02, LH * 0.8, 'r');
      const ly = coBlock(x, top + 0.2, null, null, 13);
      const tx = lgR ? X1 - 2.4 : X1; font(true, 9, GREY); spaced(TT, tx, top + 0.2, 0.06, 'r');
      font(true, 20 * TS, acc); doc.text(noRow ? String(noRow[1]) : '', tx, top + 0.5, { align: 'right' }); font(false, 9.5, GREY); if (dateRow) doc.text(`${T(dateRow[0], lang)} ${dateRow[1]}`, tx, top + 0.7, { align: 'right' });
      y = Math.max(ly, top + 0.8, lg ? top + lg[1] : 0) + 0.15; pen(0.006, LIGHT); doc.line(X0, y, X1, y); y += 0.32; ink(doc);
    } else if (style === 'executive') {
      const DK = [31, 41, 55], hh = Math.max(1.15, 0.55 + addr.length * 0.14 + 0.2), bx = framed ? L : 0, bw = framed ? IW : W, by = framed ? 0.35 : 0;
      doc.setFillColor(...DK); doc.rect(bx, by, bw, hh, 'F'); doc.setFillColor(...acc); doc.rect(bx, by + hh, bw, 0.06, 'F');
      let x = framed ? X0 : M; if (logo && !lgR) { const w = Math.min(2, LH * lr), h = w / lr; doc.setFillColor(255, 255, 255); doc.rect(x - 0.05, by + 0.25, w + 0.1, h + 0.1, 'F'); putLogo(x, by + 0.3, LH); x += w + 0.25; }
      font(true, 15, WHITE); doc.text(name, x, by + 0.5); font(false, 8, [205, 212, 222]); let ay = by + 0.7; for (const a of addr.slice(0, 5)) { doc.text(a, x, ay); ay += 0.14; }
      const rx = framed ? X1 : W - M; font(true, 12 * TS, acc.map(v => Math.round(v + (255 - v) * 0.45))); spaced(TT, rx, by + 0.52, 0.08, 'r'); metaBlock(rx, by + 0.76, 'r', WHITE);
      y = by + hh + 0.45; ink(doc);
    } else { /* elegant */
      let yy = top; const lg = putLogo(W / 2, yy - 0.05, LH * 0.85, 'c'); if (lg) yy += lg[1] + 0.12;
      font(false, 21); spaced(name, W / 2, yy + 0.2, 0.015, 'c');
      font(false, 8, GREY); const al = addr.join('  ·  '); doc.text(al, W / 2, yy + 0.42, { align: 'center', maxWidth: XW }); yy += 0.42 + Math.max(0, split(al, XW).length - 1) * 0.14 + 0.16;
      pen(0.03, acc); doc.line(X0, yy, X1, yy); pen(0.008, acc); doc.line(X0, yy + 0.05, X1, yy + 0.05);
      font(true, 13 * TS, acc); spaced(TT, W / 2, yy + 0.4, 0.09, 'c'); font(false, 9.5, GREY); doc.text(meta.join('   ·   '), W / 2, yy + 0.62, { align: 'center' }); y = yy + 0.92; ink(doc);
    }

    /* ---- details and parties ---- */
    const ps = (o.parties || []).filter(Boolean).filter((p, i) => i === 0 || IC.showShip || !/^ship|deliver/i.test(p[0]));
    if (boxed) {
      const rowH = 0.2, list2 = info2, n = Math.max(info.length, list2.length, 0);
      if (n) {
        const ih = n * rowH + 0.12, mid = L + IW / 2;
        const kv = (arr, x0, lw2) => arr.forEach(([k, v], i) => { const yy = y + 0.2 + i * rowH; font(false, 9.5); doc.text(T(k, lang), x0, yy); font(true, 9.5); doc.text(': ' + String(v ?? ''), x0 + lw2, yy, { maxWidth: IW / 2 - lw2 - 0.2 }); });
        kv(info, L + 0.1, 1.3); kv(list2, mid + 0.1, 1.3);
        pen(); doc.rect(L, y, IW, ih); if (list2.length && info.length) doc.line(mid, y, mid, y + ih); y += ih;
      }
      if (ps.length) {
        const pw = IW / ps.length; if (hfill) { doc.setFillColor(...hfill); doc.rect(L, y, IW, 0.26, 'F'); } pen(); doc.rect(L, y, IW, 0.26);
        ps.forEach((p, i) => { font(true, 10, htext); doc.text(T(p[0], lang), L + i * pw + 0.1, y + 0.18); if (i) doc.line(L + i * pw, y, L + i * pw, y + 0.26); });
        let ph = 0; font(false, 9.5); const blocks = ps.map(p => { const ls = [p[1] ? { b: 1, t: p[1] } : null, ...String(p[2] || '').split(/\n/).filter(Boolean).flatMap(t => split(t, pw - 0.2)).map(t => ({ t }))].filter(Boolean); ph = Math.max(ph, ls.length); return ls; });
        const bh = Math.max(0.55, ph * 0.16 + 0.18);
        blocks.forEach((ls, i) => { ls.forEach((l, j) => { font(!!l.b, 9.5); doc.text(String(l.t), L + i * pw + 0.1, y + 0.26 + 0.2 + j * 0.16); }); if (i) { pen(); doc.line(L + i * pw, y + 0.26, L + i * pw, y + 0.26 + bh); } });
        pen(); doc.rect(L, y + 0.26, IW, bh); y += 0.26 + bh;
      }
      y += framed ? 0 : 0.2;
    } else {
      /* open: parties on the left, details on the right, other details in a shaded strip */
      const dw = info.length ? 2.55 : 0, pwAll = XW - dw - (dw ? 0.35 : 0), pw = ps.length ? pwAll / ps.length : 0; let bot = y;
      ps.forEach((p, i) => { const x = X0 + i * pw; font(true, 8, acc); spaced(String(T(p[0], lang)).toUpperCase(), x, y, 0.02); pen(0.012, acc); doc.line(x, y + 0.06, x + Math.min(pw - 0.2, 2.2), y + 0.06);
        let yy = y + 0.26; if (p[1]) { font(true, 10.5); for (const l of split(p[1], pw - 0.2)) { doc.text(l, x, yy); yy += 0.17; } }
        font(false, 9.5, [60, 66, 74]); for (const a of String(p[2] || '').split(/\n/).filter(Boolean)) for (const l of split(a, pw - 0.2)) { doc.text(l, x, yy); yy += 0.16; } ink(doc); bot = Math.max(bot, yy); });
      if (dw) { const dx = X1 - dw; info.forEach(([k, v], i) => { const yy = y + 0.05 + i * 0.2; font(false, 9.5, GREY); doc.text(T(k, lang), dx, yy); font(true, 9.5); doc.text(String(v), X1, yy, { align: 'right' }); }); bot = Math.max(bot, y + 0.05 + info.length * 0.2); }
      y = bot + 0.15;
      if (info2.length) {
        const per = Math.min(info2.length, 6), rows = Math.ceil(info2.length / per), cw = XW / per, sh = rows * 0.46 + 0.06;
        doc.setFillColor(...(IC.headFill === 'grey' ? [244, 245, 247] : acc.map(v => Math.round(v + (255 - v) * 0.93)))); doc.roundedRect(X0, y, XW, sh, 0.06, 0.06, 'F');
        info2.forEach(([k, v], i) => { const cx = X0 + (i % per) * cw + 0.12, cy = y + Math.floor(i / per) * 0.46; font(true, 7, GREY); spaced(String(T(k, lang)).toUpperCase(), cx, cy + 0.19, 0.015); font(true, 9.5); doc.text(String(v), cx, cy + 0.38, { maxWidth: cw - 0.2 }); });
        y += sh + 0.25;
      } else y += 0.1;
    }

    /* ---- lines table (columns from settings, or the document's own columns) ---- */
    const grp = kind === 'po' ? 'po' : 'sales';
    const TL = framed || boxed ? L : X0, TW = framed || boxed ? IW : XW, TR = TL + TW;
    const ts = num0(IC.tsize) || 8.5, hs = num0(IC.hsize) || 8, minH = ROWH[IC.rowH] || 0.24, tl = lhOf(ts);
    const G = IC.grid, gBox = ['full', 'rows', 'outer'].includes(G), gVert = G === 'full', gRows = ['full', 'rows', 'horiz'].includes(G);
    const newPage = (txt) => { doc.addPage(st.paper, st.orient); deco(false); y = framed ? 0.55 : 0.6; if (txt) { font(false, 8, [110, 110, 110]); doc.text(txt, X0, y); y += 0.18; } };
    const runTable = (tdef, items, heading) => {
    let cols;
    if (tdef) cols = tdef.map(cc => ({ k: cc.k, label: cc.label, w: cc.w || 0, al: cc.al || 'l', flex: !cc.w }));
    else { cols = colsFor(grp).filter(x => x.on).map(x => { const d = COLS.find(k => k[0] === x.k); return { k: x.k, label: x.label || d[1], w: d[2] * (x.w === 'narrow' ? 0.75 : x.w === 'wide' ? 1.35 : 1), al: d[3], flex: x.k === 'item' }; });
      if (!cols.some(x => x.k === 'item')) cols.unshift({ k: 'item', label: 'Item', w: 0, al: 'l', flex: true });
      if (IC.hideEmpty) cols = cols.filter(cc => ['item', 'qty', 'amount', 'line'].includes(cc.k) || items.some(it => it[cc.k] !== undefined && it[cc.k] !== '' && it[cc.k] !== null)); }
    if (!cols.some(cc => cc.flex)) cols[0].flex = true;
    const discOn = !tdef && cols.some(cc => cc.k === 'disc');
    let fixed = cols.reduce((a, cc) => a + (cc.flex ? 0 : cc.w), 0); const nflex = cols.filter(cc => cc.flex).length; if (fixed > 1 - 0.26 * nflex) { const k = (1 - 0.26 * nflex) / fixed; cols.forEach(cc => { if (!cc.flex) cc.w *= k; }); fixed = 1 - 0.26 * nflex; }
    cols.forEach(cc => { if (cc.flex) cc.w = (1 - fixed) / nflex; });
    const ws = cols.map(cc => cc.w * TW), xs = []; { let xx = TL; for (const w of ws) { xs.push(xx); xx += w; } }
    if (heading) { if (y + 0.7 > H - 0.65) newPage(); font(true, 8.5, acc); spaced(String(T(heading, lang)).toUpperCase(), TL + (gBox ? 0 : 0), y + 0.05, 0.02); ink(doc); y += 0.14; }
    const cell = (it, k, ri) => {
      if (tdef) return k === 'line' ? String(ri + 1) : it[k] ?? '';
      if (k === 'line') return String(ri + 1);
      if (k === 'item') return [it.item, it.desc].filter(Boolean).join('\n');
      if (k === 'exp') return fmtExp(it.exp, IC.expFmt);
      if (k === 'price') return discOn && it.listPrice != null ? it.listPrice : it.price;
      if (k === 'disc') return it.disc ? (typeof it.disc === 'number' ? it.disc + '%' : it.disc) : '';
      return it[k] ?? '';
    };
    const head = () => {
      const labs = cols.map(cc => IC.caps ? T(cc.label, lang).toUpperCase() : T(cc.label, lang));
      font(true, hs, htext); const hz = labs.map((l, i) => { let z = hs; doc.setFontSize(z); while (z > 5.5 && String(l).split(/\s+/).some(wd => doc.getTextWidth(wd) > ws[i] - 2 * pad)) { z -= 0.5; doc.setFontSize(z); } return z; });
      const lines = labs.map((l, i) => { doc.setFontSize(hz[i]); return split(l, ws[i] - 2 * pad); }); doc.setFontSize(hs);
      const h = Math.max(minH, Math.max(...lines.map(l => l.length)) * lhOf(hs) + 0.12);
      if (hfill) { doc.setFillColor(...hfill); doc.rect(TL, y, TW, h, 'F'); }
      lines.forEach((ls, i) => ls.forEach((t, j) => { doc.setFontSize(hz[i]); const yy = y + 0.08 + lhOf(hs) * (j + 0.85); cols[i].al === 'r' ? doc.text(t, xs[i] + ws[i] - pad, yy, { align: 'right' }) : doc.text(t, xs[i] + pad, yy); }));
      if (gBox) { pen(); doc.rect(TL, y, TW, h); } else { pen(G === 'none' ? lw * 1.6 : lw, G === 'none' ? acc : null); if (!hfill) doc.line(TL, y, TR, y); doc.line(TL, y + h, TR, y + h); }
      if (gVert) { pen(); for (let i = 1; i < xs.length; i++) doc.line(xs[i], y, xs[i], y + h); }
      y += h; ink(doc);
    };
    head(); let segTop = y;
    const closeSeg = () => { pen(); if (gVert) for (let i = 1; i < xs.length; i++) doc.line(xs[i], segTop, xs[i], y); if (gBox) { doc.line(TL, segTop, TL, y); doc.line(TR, segTop, TR, y); } if (G === 'none') pen(lw * 1.6, acc); doc.line(TL, y, TR, y); };
    items.forEach((it, ri) => {
      font(false, ts); const fit = []; const cells = cols.map((cc, i) => { const v = String(cell(it, cc.k, ri) ?? ''); if (cc.k === 'item') return split(v, ws[i] - 2 * pad); const w = doc.getTextWidth(v), av = ws[i] - 2 * pad; if (w > av && w > 0) fit[i] = Math.max(5.5, ts * av / w * 0.98); return [v]; });
      const h = Math.max(minH, Math.max(...cells.map(cc => cc.length)) * tl + 0.1);
      if (y + h > H - 0.65) { closeSeg(); font(false, 8, [110, 110, 110]); doc.text(T('Continued on next page', lang), TR - 0.05, y + 0.16, { align: 'right' }); newPage(`${title} ${(noRow || [])[1] || ''} · ${T('continued', lang)}`); head(); segTop = y; }
      if (it.__b && hfill) { doc.setFillColor(...acc.map(v => Math.round(v + (255 - v) * 0.93))); doc.rect(TL, y, TW, h, 'F'); }
      else if (IC.zebra && ri % 2 === 1) { doc.setFillColor(...acc.map(v => Math.round(v + (255 - v) * 0.95))); doc.rect(TL, y, TW, h, 'F'); }
      font(false, ts);
      cells.forEach((cc, i) => cc.forEach((t, j) => { const yy = y + 0.05 + tl * (j + 0.85); if (fit[i]) doc.setFontSize(fit[i]); if (cols[i].k === 'item' && j > 0 && it.desc) doc.setTextColor(95, 102, 112); if (cols[i].k === 'amount' || it.__b) doc.setFont('helvetica', IC.boldAmt || it.__b ? 'bold' : 'normal'); cols[i].al === 'r' ? doc.text(t, xs[i] + ws[i] - pad, yy, { align: 'right' }) : doc.text(t, xs[i] + pad, yy); ink(doc); doc.setFont('helvetica', 'normal'); if (fit[i]) doc.setFontSize(ts); }));
      y += h; if (gRows && ri < items.length - 1) { pen(lw * 0.8, G === 'horiz' ? LIGHT : null); doc.line(TL, y, TR, y); }
    });
    if (!items.length) { font(false, ts, [120, 120, 120]); doc.text(T(o.empty || 'No lines', lang), TL + pad, y + 0.17); y += minH; }
    closeSeg();
    };
    const items = o.items || [];
    runTable(o.table || null, items);
    for (const ex of o.extra || []) { y += 0.3; runTable(ex.cols, ex.rows || [], ex.heading); }
    if (IC.itemCount && items.length && !o.table) { font(false, 8, GREY); const q = items.reduce((a, it) => a + (parseFloat(String(it.qty).replace(/[^0-9.-]/g, '')) || 0), 0); doc.text(`${items.length} ${T(items.length === 1 ? 'line' : 'lines', lang)} · ${T('Total quantity', lang)} ${+q.toFixed(3)}`, TL + 0.02, y + 0.16); ink(doc); }

    /* ---- totals ---- */
    const t = o.totals || {}, show = IC.totals, trows = o.totalRows ? o.totalRows.filter(r => r && r[1] != null && r[1] !== '') : [];
    if (!o.totalRows) {
    if (show.sub && t.sub != null) trows.push(['Subtotal', t.sub]);
    if (show.disc && t.disc) trows.push(['Discount', t.disc]);
    if (show.ship && t.ship) trows.push(['Shipping', t.ship]);
    for (const [k, v] of t.extra || []) trows.push([k, v]);
    if (show.tax) { if (t.taxLines && t.taxLines.length) for (const [k, v] of t.taxLines) trows.push([k, v]); else if (t.tax != null) trows.push(['Tax', t.tax]); }
    if (show.total && t.total != null) trows.push(['Total', t.total, 'total']);
    if (show.paid && t.paid) trows.push(['Paid', t.paid]);
    if (show.balance && t.balance != null) trows.push(['Balance due', t.balance, 'bal']);
    }
    const tw = Math.min(3.2, TW * 0.42), tx = IC.totPos === 'left' ? TL : TR - tw, trh = Math.max(0.24, minH);
    if (y + trows.length * trh + 0.3 > H - 0.5) newPage();
    let ty = y + (totGrid ? 0 : 0.12);
    for (const [k, v, sp] of trows) {
      const big = sp === 'total' || sp === 'bal', rh = trh + (big ? 0.06 : 0);
      if (totGrid) {
        if (big && IC.boxTotal) { doc.setFillColor(...(hfill || tint)); doc.rect(tx, ty, tw, rh, 'F'); }
        font(big, big ? ts + 1.5 : ts + 0.5, big && IC.boxTotal && IC.headFill === 'accent' ? WHITE : null);
        doc.text(T(k, lang), tx + 0.1, ty + rh * 0.66); doc.text(String(v), tx + tw - 0.1, ty + rh * 0.66, { align: 'right' });
        pen(); doc.rect(tx, ty, tw, rh); doc.line(tx + tw * 0.52, ty, tx + tw * 0.52, ty + rh);
      } else {
        const fillC = sp === 'bal' ? acc : tint, txtC = sp === 'bal' ? WHITE : null;
        if (big && IC.boxTotal) { doc.setFillColor(...fillC); doc.roundedRect(tx, ty, tw, rh, 0.04, 0.04, 'F'); }
        else if (big) { pen(lw * 1.4, acc); doc.line(tx, ty, tx + tw, ty); }
        font(big, big ? ts + 2 : ts + 0.5, big && IC.boxTotal ? txtC : big ? acc : null);
        doc.text(T(k, lang), tx + 0.12, ty + rh * 0.66); doc.text(String(v), tx + tw - 0.12, ty + rh * 0.66, { align: 'right' });
        if (!big) { pen(0.005, LIGHT); doc.line(tx, ty + rh, tx + tw, ty + rh); }
      }
      ty += rh + (!totGrid && big ? 0.05 : 0); ink(doc);
    }

    /* ---- bottom: notes, terms and payment on one side, signature on the other ---- */
    const pay = c.pay || {}, pl = o.pay && pay.on !== false ? payLines(pay) : [], sig = o.sign && IC.showSign && (o.signBlank || c.signImg || c.signName);
    const left = [];
    if (IC.words && ['invoice', 'quote', 'credit'].includes(kind)) { const due = String(t.balance ?? t.total ?? ''), n = parseFloat(due.replace(/[^0-9.-]/g, '')); if (!isNaN(n) && lang === 'en') { left.push({ t: 'Amount in words', b: 1, s: 8.5, h: 1 }); left.push({ t: words(n, c.cur || 'CAD'), s: 9 }); left.push({ t: '' }); } }
    if (IC.showNotes && (o.notes || []).some(Boolean)) { left.push({ t: 'Notes', b: 1, s: 8.5, h: 1 }); for (const nl of o.notes || []) if (nl) left.push({ t: nl, s: 8.5 }); left.push({ t: '' }); }
    if (IC.terms && ['invoice', 'quote', 'credit'].includes(kind)) { left.push({ t: 'Terms and conditions', b: 1, s: 8.5, h: 1 }); left.push({ t: IC.terms, s: 8 }); left.push({ t: '' }); }
    const leftW = TW - tw - 0.45, leftX = IC.totPos === 'left' ? TL + tw + 0.3 : TL + (boxed || framed ? 0.12 : 0);
    const lhL = l => split(l.t, leftW - (l.p ? 0.3 : 0)).length * lhOf(l.s || 9.5) * 1.12;
    const payH = pl.length ? 0.3 + pl.length * lhOf(9.5) * 1.12 + 0.12 : 0;
    const leftH = left.reduce((a, l) => a + lhL(l), 0) + payH + 0.3, sigH = sig ? 1.6 : 0;
    let ly = y + 0.32;
    if (ly + leftH > H - 0.5) { newPage(); ly = y + 0.1; ty = y; }
    for (const l of left) { font(!!l.b, l.s || 9.5, l.h ? acc : null); for (const tt of split(l.h ? String(T(l.t, lang)).toUpperCase() : l.t, leftW)) { if (l.h) spaced(tt, leftX, ly, 0.015); else doc.text(tt, leftX, ly); ly += lhOf(l.s || 9.5) * 1.12; } }
    if (pl.length) {
      const panel = IC.payPanel !== false, px = leftX, py = ly - 0.05;
      if (panel) { doc.setFillColor(...acc.map(v => Math.round(v + (255 - v) * 0.93))); doc.rect(px, py, leftW, payH, 'F'); doc.setFillColor(...acc); doc.rect(px, py, 0.05, payH, 'F'); }
      const ix = px + (panel ? 0.18 : 0); let yy = py + 0.22;
      font(true, 10, acc); doc.text(T(pay.title || 'Payment details', lang), ix, yy); yy += 0.2;
      for (const p of pl) { const m = /^([^:]+):\s*(.*)$/.exec(p); if (m) { font(false, 9, GREY); doc.text(m[1], ix, yy); font(true, 9); doc.text(m[2], ix + 1.45, yy, { maxWidth: leftW - 1.7 }); } else { font(false, 9); doc.text(p, ix, yy, { maxWidth: leftW - 0.3 }); } yy += lhOf(9.5) * 1.12; }
      ly = py + payH + 0.18; ink(doc);
    }
    if (o.closing) { font(false, 8.5, GREY); for (const tt of split(o.closing, leftW)) { doc.text(tt, leftX, ly + 0.05); ly += lhOf(8.5) * 1.12; } ly += 0.1; ink(doc); }
    if (o.pay && pay.thanks !== '') { font(true, 10, acc); doc.text(pay.thanks || T('Thank you for your business!', lang), leftX, ly + 0.12); ink(doc); }
    if (sig) {
      let sy = ty + 0.2; if (sy + sigH > H - 0.45) { newPage(); sy = y; }
      const bx = IC.totPos === 'left' ? TL : TR - tw, bw = tw, sh = sigH; font(false, 8.5);
      if (boxed) { pen(); doc.rect(bx, sy, bw, sh); }
      if (!o.signBlank && c.signName) { font(true, 8.5, GREY); doc.text(String(c.signName), bx + bw / 2, sy + 0.18, { align: 'center' }); }
      if (!o.signBlank && c.signImg) { try { const r0 = c.signR || 2, mh = 0.95, mw = bw - 0.3; const w = Math.min(mw, mh * r0), h = w / r0; doc.addImage(c.signImg, /png/i.test(c.signImg.slice(0, 30)) ? 'PNG' : 'JPEG', bx + (bw - w) / 2, sy + 0.28 + (mh - h) / 2, w, h); } catch (e) { } }
      pen(0.008, boxed ? lc : [90, 96, 104]); doc.line(bx + bw * 0.15, sy + sh - 0.24, bx + bw * 0.85, sy + sh - 0.24); font(false, 8.5, GREY); doc.text(T(o.signLabel || c.signLabel || 'Authorized signature', lang), bx + bw / 2, sy + sh - 0.09, { align: 'center' }); ink(doc);
    }
    doc.setTextColor(0);
    return doc;
  }
  /* amount in words for the "Amount in words" line (English) */
  function words(n, cur) {
    const a = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], b = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    const h = x => { let s = ''; if (x >= 100) { s += a[Math.floor(x / 100)] + ' hundred'; x %= 100; if (x) s += ' '; } if (x >= 20) { s += b[Math.floor(x / 10)]; if (x % 10) s += '-' + a[x % 10]; } else if (x) s += a[x]; return s; };
    const neg = n < 0; n = Math.abs(n); let d = Math.floor(n), cents = Math.round((n - d) * 100); if (cents === 100) { d++; cents = 0; }
    const parts = []; [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand'], [1, '']].forEach(([u, w]) => { const q = Math.floor(d / u); if (q) { parts.push(h(q) + (w ? ' ' + w : '')); d %= u; } });
    const s = (parts.join(' ') || 'zero') + ' and ' + String(cents).padStart(2, '0') + '/100 ' + ({ CAD: 'Canadian dollars', USD: 'US dollars', AUD: 'Australian dollars', NZD: 'New Zealand dollars', GBP: 'pounds sterling', EUR: 'euros' }[cur] || cur);
    return (neg ? 'Minus ' : '') + s.charAt(0).toUpperCase() + s.slice(1);
  }
  function num0(v) { const n = parseFloat(v); return isNaN(n) ? 0 : n; }

  /* payment details as printed lines */
  function payLines(p) {
    const f = [['bank', 'Bank'], ['holder', 'Account name'], ['baddr', 'Address'], ['transit', 'Transit'], ['inst', 'Institution'], ['account', 'Account'], ['routing', 'Routing (ABA)'], ['swift', 'SWIFT / BIC'], ['iban', 'IBAN'], ['etr', 'Interac e-Transfer'], ['taxno', 'Tax number']];
    const out = f.filter(([k]) => p[k]).map(([k, l]) => `${T(l, (styleFor('invoice') || {}).lang)}: ${p[k]}`);
    for (const l of String(p.extra || '').split(/\n/)) if (l.trim()) out.push(l.trim());
    return out;
  }
  window.bizDoc = bizDoc;
  /* the item fields the columns can show */
  window.bizItem = it => { it = it || {}; return { code: it.sku || it.code || '', din: it.din || '', upc: it.upc || it.gtin || '', ndc: it.ndc || '', hs: it.hs || '', unit: it.uom || it.unit || '' }; };
  /* sample for the settings preview (made-up names) */
  function formSample(kind, fallback) {
    const c = cfg(), mon = n => n.toLocaleString(undefined, { style: 'currency', currency: c.cur || 'CAD' }), po = kind === 'po';
    const it = (item, code, din, upc, hs, lot, exp, qty, list, disc, unit) => { const net = +(list * (1 - (disc || 0) / 100)).toFixed(2); return { item, code, din, upc, hs, lot, exp, unit: unit || 'each', qty: String(qty), listPrice: mon(list), price: mon(net), disc: disc || '', tax: '13%', amount: mon(net * qty), n: net * qty }; };
    const items = [it('Gloves, nitrile, medium (box of 100)', 'SKU-0101', '', '0628123400017', '4015.19', 'L2291', '2028-03-31', 10, 12.5, 0, 'box'),
      it('Saline 0.9% 500 mL', 'SKU-0214', '01923456', '0628123400208', '3004.90', 'S7710', '2027-11-30', 24, 3.2, 5, 'bag'),
      it('Saline 0.9% 500 mL', 'SKU-0214', '01923456', '0628123400208', '3004.90', 'S7802', '2028-01-31', 6, 3.2, 5, 'bag'),
      it('Amoxicillin 500 mg capsule, bottle of 100', 'SKU-0330', '02238450', '0628123400314', '3004.10', 'AMX4410', '2027-06-30', 4, 18.75, 0, 'bottle')];
    const cust = ['Riverside Wellness Centre', '200 Main Street\nSpringfield ON A1A 1A1'];
    if (kind === 'statement') return bizDoc({ kind, title: 'Statement of account', info: [['Statement date', fmtD()], ['Account', 'C-00418'], ['Terms', 'Net 30']],
      info2: [['Current', mon(246.3)], ['1–30 days', mon(412)], ['31–60 days', mon(0)], ['61–90 days', mon(0)], ['Over 90', mon(0)]], parties: [['Customer', ...cust]],
      table: [{ k: 'date', label: 'Date', w: 0.13 }, { k: 'doc', label: 'Document', w: 0 }, { k: 'due', label: 'Due', w: 0.13 }, { k: 'late', label: 'Days late', w: 0.1, al: 'r' }, { k: 'amt', label: 'Amount', w: 0.14, al: 'r' }, { k: 'open', label: 'Open', w: 0.14, al: 'r' }],
      items: [{ date: fmtD(-48), doc: 'Invoice INV-1031', due: fmtD(-18), late: '18', amt: mon(612), open: mon(412) }, { date: fmtD(-30), doc: 'Payment, thank you', due: '', late: '', amt: mon(-200), open: '' }, { date: fmtD(-6), doc: 'Invoice INV-1042', due: fmtD(24), late: '', amt: mon(246.3), open: mon(246.3) }],
      totalRows: [['Total open', mon(658.3)], ['Overdue', mon(412)], ['Balance due', mon(658.3), 'bal']], notes: ['Please include your account number with your payment.'], pay: true });
    if (kind === 'slip') return bizDoc({ kind, title: 'Packing slip', info: [['Slip #', 'PS-5521'], ['Date', fmtD()], ['Order', 'SO-2210'], ['Your PO', 'RW-5521']],
      info2: [['Carrier', 'ColdLink Logistics'], ['Tracking', '1Z999AA10123456784'], ['Packages', '2'], ['Temperature logger', 'TL-0091']], parties: [['Ship to', ...cust], ['Ship from', c.name || 'Main warehouse', c.addr || '']],
      table: [{ k: 'line', label: '#', w: 0.04, al: 'r' }, { k: 'item', label: 'Item', w: 0 }, { k: 'code', label: 'Code', w: 0.12 }, { k: 'lot', label: 'Lot', w: 0.11 }, { k: 'exp', label: 'Expiry', w: 0.11 }, { k: 'store', label: 'Storage', w: 0.1 }, { k: 'qty', label: 'Shipped', w: 0.09, al: 'r' }],
      items: items.map(x => ({ item: x.item, code: x.code, lot: x.lot, exp: fmtExp(x.exp, invCfg(true, kind).expFmt), store: /Saline/.test(x.item) ? '2–8 °C' : 'Room temp.', qty: x.qty })),
      notes: ['Check the shipment on arrival. Refrigerate cold-chain items right away and report damage or a temperature alarm within 24 hours.'], sign: true, signBlank: true, signLabel: 'Received by · date and time' });
    if (kind === 'stub') return bizDoc({ kind, title: 'Pay stub', info: [['Stub #', 'PS-0088'], ['Pay date', fmtD()], ['Period', fmtD(-14) + ' to ' + fmtD(-1)], ['Paid by', 'Direct deposit']],
      parties: [['Employee', 'Jordan Lee', 'Warehouse lead\nEmployee #E-014']],
      table: [{ k: 'what', label: 'Earnings', w: 0 }, { k: 'hrs', label: 'Hours', w: 0.11, al: 'r' }, { k: 'rate', label: 'Rate', w: 0.13, al: 'r' }, { k: 'cur', label: 'This pay', w: 0.15, al: 'r' }, { k: 'ytd', label: 'Year to date', w: 0.16, al: 'r' }],
      items: [{ what: 'Regular wages', hrs: '75:00', rate: mon(28), cur: mon(2100), ytd: mon(48300) }, { what: 'Overtime 1.5×', hrs: '4:00', rate: mon(42), cur: mon(168), ytd: mon(1260) }, { what: 'Gross pay', cur: mon(2268), ytd: mon(49560), __b: 1 }],
      extra: [{ heading: 'Deductions', cols: [{ k: 'what', label: 'Deduction', w: 0 }, { k: 'cur', label: 'This pay', w: 0.15, al: 'r' }, { k: 'ytd', label: 'Year to date', w: 0.16, al: 'r' }], rows: [{ what: 'Income tax', cur: mon(402.1), ytd: mon(8790) }, { what: 'Pension plan', cur: mon(124.6), ytd: mon(2720) }, { what: 'Employment insurance', cur: mon(37.4), ytd: mon(815) }, { what: 'Total deductions', cur: mon(564.1), ytd: mon(12325), __b: 1 }] }],
      totalRows: [['Gross pay', mon(2268)], ['Deductions', mon(-564.1)], ['Net pay', mon(1703.9), 'bal']], closing: 'Pay figures are estimates. Check them against the current government tables before you pay.' });
    const sub = items.reduce((a, x) => a + x.n, 0), tax = +(sub * 0.13).toFixed(2), ship = po ? 0 : 25;
    const d = bizDoc({ kind, title: po ? 'Purchase order' : kind === 'credit' ? 'Credit note' : kind === 'quote' ? 'Quote' : 'Invoice',
      info: [[po ? 'PO #' : kind === 'quote' ? 'Quote #' : kind === 'credit' ? 'Credit note #' : 'Invoice #', po ? 'PO-3310' : 'INV-1042'], ['Date', fmtD()], ['Terms', po ? 'Net 30' : 'Net 30'], [po ? 'Required by' : 'Due date', fmtD(po ? 7 : 30)]],
      info2: po ? [['Our account', '44-1902'], ['Buyer', 'Purchasing']] : [['Customer PO', 'RW-5521'], ['Account', 'C-00418'], ['Sales rep', 'D. Moreau'], ['Ship via', 'ColdLink Logistics']],
      parties: po ? [['Supplier', 'Northfield Medical Supply', '18 Foundry Lane\nSpringfield ON A1A 1A1'], ['Deliver to', c.name || 'Main warehouse', c.addr || '']] : [['Bill to', 'Riverside Wellness Centre', '200 Main Street\nSpringfield ON A1A 1A1'], ['Ship to', 'Riverside Wellness Centre', '200 Main Street, Loading dock B\nSpringfield ON A1A 1A1']],
      items, totals: { sub: mon(sub), disc: po ? '' : mon(-1.92), ship: ship ? mon(ship) : '', tax: mon(tax), total: mon(sub + tax + ship), paid: po ? '' : mon(100), balance: po ? null : mon(sub + tax + ship - 100) },
      notes: po ? ['Please supply each lot with its certificate of analysis.'] : ['Tracking 1Z999AA10123456784'], pay: !po, sign: true });
    return d || fallback;
  }
  /* settings: columns, totals and table look for invoices and purchase orders */
  let colGrp = 'sales';
  function invCard() {
    const I = invCfg(true), cl = colsFor(colGrp, true), o = (arr, v) => arr.map(([k, n]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${n}</option>`).join('');
    const ck = (id, on, l) => `<label class="ck"><input type="checkbox" id="iv-${id}"${on ? ' checked' : ''}> <span>${l}</span></label>`;
    return `<div id="iv-card"><p class="note" style="margin-top:0">Columns are shared by invoices, credit notes, quotes and purchase orders. Totals, sections and the table look are saved with the document you picked in step 1.</p>
      <div class="grid g3" style="margin-bottom:12px">
        <div><label for="iv-frame">Border around the page</label><select id="iv-frame">${o([['auto', 'As the style suggests'], ['on', 'Yes'], ['off', 'No']], I.frame)}</select></div>
        <div><label for="iv-boxes">Details and Bill to</label><select id="iv-boxes">${o([['auto', 'As the style suggests'], ['on', 'In bordered boxes'], ['off', 'Open, no boxes']], I.boxes)}</select></div>
        <div><label for="iv-totStyle">Totals</label><select id="iv-totStyle">${o([['auto', 'As the style suggests'], ['grid', 'Bordered grid'], ['open', 'Open with a coloured total']], I.totStyle)}</select></div></div>
      <div class="dfm-iv">
      <div><h4 style="margin-top:0">Columns</h4><label for="iv-grp">Columns for</label><select id="iv-grp">${o([['sales', 'Invoices, credit notes and quotes'], ['po', 'Purchase orders']], colGrp)}</select>
        <table class="dfm-cols"><thead><tr><th>Show</th><th>Column</th><th>Heading printed</th><th>Width</th><th>Order</th></tr></thead><tbody>${cl.map((x, i) => { const d = COLS.find(k => k[0] === x.k); return `<tr><td><input type="checkbox" data-ivc="on" data-i="${i}"${x.on ? ' checked' : ''}${x.k === 'item' ? ' disabled checked' : ''} aria-label="Show ${esc(d[1])}"></td><td>${esc(d[1])}</td>
          <td><input data-ivc="label" data-i="${i}" value="${esc(x.label || '')}" placeholder="${esc(d[1])}" aria-label="Heading for ${esc(d[1])}"></td>
          <td>${x.k === 'item' ? '<span class="note">rest</span>' : `<select data-ivc="w" data-i="${i}" aria-label="Width of ${esc(d[1])}">${o([['narrow', 'Narrow'], ['', 'Normal'], ['wide', 'Wide']], x.w || '')}</select>`}</td>
          <td><button type="button" class="btn sm" data-ivm="-1" data-i="${i}" aria-label="Move ${esc(d[1])} left"${i ? '' : ' disabled'}>↑</button><button type="button" class="btn sm" data-ivm="1" data-i="${i}" aria-label="Move ${esc(d[1])} right"${i < cl.length - 1 ? '' : ' disabled'}>↓</button></td></tr>`; }).join('')}</tbody></table>
        <p class="note">DIN, UPC / GTIN, NDC, HS code and unit come from each item's record. Lot and expiry come from the lots shipped or typed on the line. Discount shows the list price and the % off; the amount is after the discount.</p>
        ${ck('hideEmpty', I.hideEmpty, 'Hide a column when it is empty on that document')}</div>
      <div><h4 style="margin-top:0">Totals on the right</h4>${TOTS.map(([k, l]) => ck('t-' + k, I.totals[k], l)).join('')}
        <label for="iv-totPos">Totals box</label><select id="iv-totPos">${o([['right', 'Right side'], ['left', 'Left side']], I.totPos)}</select>
        ${ck('boxTotal', I.boxTotal, 'Shade the Total and Balance due rows')}
        <h4>Sections</h4>${ck('showShip', I.showShip, 'Ship to box')}${ck('showInfo2', I.showInfo2, 'Customer PO, account, rep and shipping details')}${ck('showNotes', I.showNotes, 'Notes and tracking')}${ck('showSign', I.showSign, 'Signature box')}
        <label for="iv-titleInv">Invoice title</label><input id="iv-titleInv" value="${esc(I.titleInv || '')}" placeholder="Invoice (e.g. Tax invoice)">
        <label for="iv-terms">Terms and conditions (printed on invoices and quotes)</label><textarea id="iv-terms" rows="3" placeholder="e.g. 2% interest per month on overdue balances. Returns accepted within 30 days with approval.">${esc(I.terms || '')}</textarea></div>
      <div><h4 style="margin-top:0">Table look</h4><div class="grid g2">
        <div><label for="iv-tsize">Text size in table</label><select id="iv-tsize">${o([[7, '7 pt'], [7.5, '7.5 pt'], [8, '8 pt'], [8.5, '8.5 pt'], [9, '9 pt'], [9.5, '9.5 pt'], [10, '10 pt'], [11, '11 pt']], I.tsize)}</select></div>
        <div><label for="iv-hsize">Heading size</label><select id="iv-hsize">${o([[7, '7 pt'], [7.5, '7.5 pt'], [8, '8 pt'], [8.5, '8.5 pt'], [9, '9 pt'], [10, '10 pt']], I.hsize)}</select></div>
        <div><label for="iv-rowH">Row height</label><select id="iv-rowH">${o([['compact', 'Compact'], ['normal', 'Normal'], ['roomy', 'Roomy']], I.rowH)}</select></div>
        <div><label for="iv-pad">Space inside cells</label><select id="iv-pad">${o([['tight', 'Tight'], ['normal', 'Normal'], ['wide', 'Wide']], I.pad)}</select></div>
        <div><label for="iv-grid">Table lines</label><select id="iv-grid">${o([['full', 'Bordered: every row and column'], ['rows', 'Border and row lines'], ['outer', 'Outer border only'], ['horiz', 'Row lines, no border'], ['none', 'No lines (open)']], I.grid)}</select></div>
        <div><label for="iv-lineW">Line weight</label><select id="iv-lineW">${o([['hair', 'Hairline'], ['thin', 'Thin'], ['medium', 'Medium'], ['thick', 'Thick']], I.lineW)}</select></div>
        <div><label for="iv-lineC">Line colour</label><input id="iv-lineC" type="color" value="${esc(I.lineC)}" style="height:42px;width:100%"></div>
        <div><label for="iv-headFill">Heading fill</label><select id="iv-headFill">${o([['tint', 'Light shade of your colour'], ['accent', 'Your colour, white text'], ['grey', 'Light grey'], ['none', 'None']], I.headFill)}</select></div>
        <div><label for="iv-expFmt">Expiry date as</label><select id="iv-expFmt">${o([['my', '6/2028'], ['mon', 'Jun 2028'], ['iso', '2028-06-30'], ['full', 'Jun 30, 2028']], I.expFmt)}</select></div></div>
        ${ck('zebra', I.zebra, 'Shade every other row')}${ck('caps', I.caps, 'Column headings in capitals')}${ck('boldAmt', I.boldAmt, 'Amounts in bold')}${ck('itemCount', I.itemCount, 'Line count and total quantity under the table')}
        <h4>Extras</h4>${ck('titleCaps', I.titleCaps, 'Title in capitals')}${ck('payPanel', I.payPanel, 'Payment details in a shaded panel')}${ck('words', I.words, 'Amount due in words (English)')}
        <p class="note">Font, page size, margins, colour, logo and language are set above for all documents.</p></div>
      </div>
      <div class="row" style="gap:8px;margin-top:10px"><button type="button" class="btn" id="iv-reset">Back to standard</button></div></div>`;
  }
  function invBind(b, redraw) {
    const card = b.querySelector('#iv-card'); if (!card) return;
    const g = id => card.querySelector('#iv-' + id);
    const read = () => { const I = invCfg(true); const out = { ...I, totals: {}, cols: { ...I.cols } };
      for (const k of ['tsize', 'hsize']) out[k] = +g(k).value; for (const k of ['rowH', 'pad', 'grid', 'lineW', 'lineC', 'headFill', 'expFmt', 'totPos', 'titleInv', 'terms', 'frame', 'boxes', 'totStyle']) out[k] = g(k).value.trim();
      for (const k of ['hideEmpty', 'zebra', 'caps', 'boxTotal', 'showShip', 'showInfo2', 'showNotes', 'showSign', 'boldAmt', 'itemCount', 'titleCaps', 'payPanel', 'words']) out[k] = g(k).checked;
      const sr = card.querySelector('input[name=iv-style]:checked'); out.style = sr ? sr.value : I.style;
      for (const [k] of TOTS) out.totals[k] = g('t-' + k).checked;
      out.cols[colGrp] = colsFor(colGrp, true).map((x, i) => ({ k: x.k, on: x.k === 'item' || card.querySelector(`[data-ivc="on"][data-i="${i}"]`).checked, label: card.querySelector(`[data-ivc="label"][data-i="${i}"]`).value.trim(), w: (card.querySelector(`[data-ivc="w"][data-i="${i}"]`) || {}).value || '' }));
      return out; };
    const live = () => { INVDRAFT = read(); redraw(); };
    let tmr = 0; card.addEventListener('input', e => { if (e.target.id === 'iv-grp') return; clearTimeout(tmr); tmr = setTimeout(live, 350); });
    card.addEventListener('change', e => { if (e.target.id === 'iv-grp') { INVDRAFT = read(); colGrp = e.target.value; rerender(); return; } clearTimeout(tmr); live(); });
    const rerender = () => { const box = b.querySelector('#iv-card'); box.outerHTML = invCard(); invBind(b, redraw); };
    card.querySelectorAll('input[name=iv-style]').forEach(r => r.addEventListener('change', () => { INVDRAFT = read(); rerender(); redraw(); }));
    card.querySelectorAll('[data-ivl]').forEach(btn => btn.onclick = () => { INVDRAFT = { ...read(), ...BLOOKS[+btn.dataset.ivl][1] }; rerender(); redraw(); toast(BLOOKS[+btn.dataset.ivl][0] + ' shown: press Save layout to keep it'); });
    card.querySelectorAll('[data-ivm]').forEach(btn => btn.onclick = () => { const cur = read(), arr = cur.cols[colGrp], i = +btn.dataset.i, j = i + +btn.dataset.ivm; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; INVDRAFT = cur; rerender(); redraw(); });
    g('reset').onclick = () => { INVDRAFT = { ...INVDEF, cols: {} }; rerender(); redraw(); toast('Standard layout shown: press Save to keep it'); };
  }

  /* settings: payment details and signature */
  function payCard() {
    const p = cfg().pay || {}, c = cfg(), v = k => esc(p[k] || '');
    const fld = (k, l, ph) => `<div><label for="pd-${k}">${l}</label><input id="pd-${k}" value="${v(k)}" placeholder="${esc(ph || '')}"></div>`;
    return `<div id="pd-card">
      <p class="note" style="margin-top:0">Printed at the bottom of every invoice so customers know where to send money. Leave a box empty to leave it off.</p>
      <label class="ck"><input type="checkbox" id="pd-on"${p.on !== false ? ' checked' : ''}> <span>Print payment details on invoices</span></label>
      <div class="grid g3">${fld('title', 'Heading', 'Wire payment')}${fld('bank', 'Bank', 'e.g. First Coastal Bank')}${fld('holder', 'Account name', 'Your legal business name')}
        ${fld('baddr', 'Bank or business address', '')}${fld('transit', 'Transit (Canada)', '00000')}${fld('inst', 'Institution (Canada)', '000')}
        ${fld('account', 'Account number', '')}${fld('routing', 'Routing / ABA (US)', '')}${fld('swift', 'SWIFT / BIC', '')}
        ${fld('iban', 'IBAN', '')}${fld('etr', 'Interac e-Transfer email', '')}${fld('taxno', 'Tax number', c.taxNo || '')}</div>
      <label for="pd-extra">Other payment lines (one per line)</label><textarea id="pd-extra" rows="2" placeholder="e.g. Cheques payable to …">${v('extra')}</textarea>
      <label for="pd-thanks">Closing line</label><input id="pd-thanks" value="${esc(p.thanks ?? 'Thank you for your business!')}">
      <h4>Signature or stamp</h4><div class="grid g3"><div><label for="pd-sn">Name above the signature</label><input id="pd-sn" value="${esc(c.signName || '')}" placeholder="e.g. Accounts manager"></div>
        <div><label for="pd-sl">Label under the line</label><input id="pd-sl" value="${esc(c.signLabel || 'Authorized signature')}"></div>
        <div><label>Image (PNG or JPG)</label>${c.signImg ? `<img src="${c.signImg}" alt="Your signature or stamp" style="max-width:140px;max-height:70px;display:block;margin-bottom:6px">` : ''}<label class="btn sm" style="display:inline-block">Upload signature or stamp<input type="file" id="pd-img" accept="image/png,image/jpeg" hidden></label>${c.signImg ? ' <button type="button" class="btn sm" id="pd-noimg">Remove</button>' : ''}</div></div>
      <p class="note">The signature box prints on invoices and purchase orders when a name or image is set. Keep account numbers private: anyone with a copy of an invoice can see them.</p>
      <button type="button" class="btn p" id="pd-save">Save payment details</button></div>`;
  }
  function payBind(b, redraw) {
    const g = id => b.querySelector('#pd-' + id); if (!g('save')) return;
    const read = () => { const p = { on: g('on').checked }; for (const k of ['title', 'bank', 'holder', 'baddr', 'transit', 'inst', 'account', 'routing', 'swift', 'iban', 'etr', 'taxno', 'extra']) p[k] = g(k).value.trim(); p.thanks = g('thanks').value.trim(); return p; };
    g('save').onclick = () => { saveCfg({ pay: read(), signName: g('sn').value.trim(), signLabel: g('sl').value.trim() || 'Authorized signature' }); toast('Payment details saved'); redraw(); };
    g('img').onchange = e => { const file = e.target.files[0]; if (!file) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 700 / im.width), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height); saveCfg({ signImg: cv.toDataURL('image/jpeg', 0.9), signR: cv.width / cv.height }); toast('Signature saved'); docFormatsUI(b); }; im.src = rd.result; }; rd.readAsDataURL(file); };
    const ni = g('noimg'); if (ni) ni.onclick = () => { saveCfg({ signImg: '', signR: 0 }); docFormatsUI(b); };
  }

  window.LYNK_DOCS = { setOver: o => { OVER = o || null; }, inPreview: () => !!PREVIEW, payLines, styleFor, T, sample, KINDS, ensureFont, bizDoc, TPLS, expFmt: e => fmtExp(e, invCfg(false, 'slip').expFmt) };
})();
