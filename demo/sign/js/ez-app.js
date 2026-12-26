/* Easy start settings for Lynk Sign (read by lynk-easy.js) */
window.EZ_APP = {
  app: 'sign', name: 'Lynk Sign', noun: 'company', video: 'sign', home: 'home', import: '#contacts',
  importFor: ['contacts'],
  sample: () => loadSample(),
  typeQ: 'What will you send for signature most?',
  types: [
    ['general', 'Contracts and agreements', ['home', 'docs', 'new', 'templates', 'contacts', 'setup']],
    ['hr', 'HR and onboarding forms', ['home', 'docs', 'new', 'templates', 'bulk', 'contacts', 'setup']],
    ['health', 'Patient or client consent forms', ['home', 'docs', 'new', 'templates', 'contacts', 'verify', 'setup']],
    ['sales', 'Quotes and sales paperwork', ['home', 'docs', 'new', 'templates', 'contacts', 'crm', 'setup']]
  ],
  always: ['home', 'new', 'setup'],
  plain: { verify: 'Check a signed document', bulk: 'Send to many people', crm: 'Find new customers', signatures: 'Internal sign-offs' },
  keys: { new: 'send sign upload pdf contract', docs: 'envelopes documents signed', templates: 'reuse form' },
  words: { envelopes: 'a document', templates: 'a template', contacts: 'a contact' },
  tips: {
    home: 'What is waiting for signature, what is finished and what needs your attention.',
    docs: 'Every document you have sent, with who has signed and who has not. Send a reminder from here.',
    new: 'Upload a PDF, add the people who need to sign, drag the signature boxes onto the page, then send.',
    templates: 'Documents you send often. Set the signature boxes once and reuse them.',
    bulk: 'Send the same document to many people at once, each signing their own copy.',
    verify: 'Check that a signed PDF has not been changed since it was signed, using its code.',
    contacts: 'People you send documents to. Add them once and pick them when sending.',
    reports: 'How long documents take to be signed, and what is still outstanding.',
    setup: 'Your company name, logo, email wording and how long links stay open.'
  },
  help: { new: ['Click Upload and pick a PDF.', 'Add each signer\'s name and email.', 'Drag Signature, Date and other boxes onto the page for each signer.', 'Click Send. Each person gets a link by email; you are told when everyone has signed.'] },
  glossary: { Envelope: 'One document sent for signature, with its signers and history.', 'Audit trail': 'The record of who opened and signed, and when.', Certificate: 'A summary page proving who signed and when.', 'Verify code': 'A short code printed on the signed PDF to check it later.', 'Signing order': 'Whether people sign one after another or all at once.', 'Access code': 'An extra code the signer must type before opening the document.', Template: 'A saved document with signature boxes already placed.' },
  steps: [
    { t: 'Add your company details', sub: 'Name and logo shown to signers', done: () => !!S.cfg.name, go: '#setup' },
    { t: 'Send your first document', sub: 'Upload a PDF and add a signer', done: () => list('envelopes').length > 0, go: '#new' },
    { t: 'Save a template', sub: 'For documents you send often', done: () => list('templates').length > 0, go: '#templates' },
    { t: 'Add your contacts', done: () => list('contacts').length > 0, go: '#contacts' }
  ],
  actions: [['Send a document for signature', 'new upload pdf sign', '#new'], ['New template', 'form reuse', '#templates'], ['Verify a signed document', 'check code', '#verify']]
};
