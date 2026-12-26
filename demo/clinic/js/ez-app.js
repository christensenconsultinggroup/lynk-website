/* Easy start settings for Lynk Clinic (read by lynk-easy.js) */
window.EZ_APP = {
  app: 'clinic', name: 'Lynk Clinic', noun: 'clinic', video: 'clinic', home: 'today', import: () => ACT.liopen(),
  importFor: ['patients'],
  sample: () => loadSample(),
  typeQ: 'What kind of clinic are you?',
  types: [
    ['family', 'Family practice', ['today', 'schedule', 'inbox', 'patients', 'chart', 'rx', 'labs', 'referrals', 'billing', 'setup']],
    ['walkin', 'Walk-in or urgent care', ['today', 'schedule', 'inbox', 'patients', 'chart', 'rx', 'labs', 'billing', 'setup']],
    ['allied', 'Physio, chiro or other therapy', ['today', 'schedule', 'patients', 'chart', 'forms', 'billing', 'portal', 'setup']],
    ['mh', 'Mental health or counselling', ['today', 'schedule', 'inbox', 'patients', 'chart', 'forms', 'billing', 'portal', 'setup']]
  ],
  always: ['today', 'setup'],
  plain: { pharmacy: 'Send to pharmacies', crm: 'Find new patients', forms: 'Forms, letters & faxes', portal: 'Patient portal & online booking' },
  keys: { chart: 'notes soap visit encounter', rx: 'prescription medication renew', labs: 'results requisition', billing: 'claims invoice ohip msp fee' },
  words: { patients: 'a patient', appts: 'an appointment', notes: 'a note', rxs: 'a prescription', labs: 'a lab result', refs: 'a referral', tasks: 'a task' },
  tips: {
    today: 'Who is coming in today, who is waiting and what needs your attention. Click a patient to open their chart.',
    schedule: 'Book, move and cancel appointments. Drag to change the time; click an empty slot to book.',
    inbox: 'Lab results, faxes, messages and tasks waiting for someone. File each item to a patient\'s chart.',
    patients: 'Search and add patients. Open one to see their chart, appointments and billing.',
    chart: 'The patient\'s chart: write today\'s note, see history, medications, allergies and results.',
    portal: 'What patients can do online: book, fill in forms and get reminders.',
    rx: 'Prescriptions written in the clinic. Renewals and sending to the pharmacy are here too.',
    labs: 'Order tests and review results. Abnormal results are flagged.',
    referrals: 'Referrals to specialists and where each one is up to.',
    forms: 'Forms, letters, consent and faxes. Start from a template and fill in the patient automatically.',
    billing: 'Claims to the health plan and invoices to patients. Rejected claims can be fixed and resent.',
    reports: 'Visits, billing and other numbers for the clinic.',
    pharmacy: 'Send prescriptions to pharmacies and get messages back.',
    setup: 'Clinic name and address, providers, rooms, fees and preferences. Fill this in first.'
  },
  help: {
    chart: ['Find the patient (Ctrl K) and open their chart.', 'Click New note. Pick a template or type freely; phrases like ".bp" expand.', 'Sign the note when done. Add a prescription, lab or referral from the same screen.'],
    schedule: ['Click an empty time slot.', 'Pick the patient (or add a new one) and the visit type.', 'Save. A reminder is sent before the visit if reminders are on.']
  },
  glossary: { SOAP: 'Subjective, Objective, Assessment, Plan: the usual layout of a visit note.', Encounter: 'One visit or contact with a patient.', 'Fee code': 'The code the health plan pays for a service.', Requisition: 'The order form for a lab test.', HL7: 'A standard format for sending results between systems.', FHIR: 'A modern standard for sharing health records between systems.', 'Health number': 'The patient\'s provincial or state health card number.', 'Most responsible provider': 'The doctor or nurse practitioner mainly in charge of this patient\'s care.', Triage: 'Deciding who needs to be seen first.', Roster: 'Patients formally registered with a doctor.', 'Problem list': 'A patient\'s ongoing conditions.', Renewal: 'A request to continue a prescription.', 'Day sheet': 'The printed list of today\'s appointments.' },
  steps: [
    { t: 'Add your clinic details', sub: 'Name, address and hours', done: () => !!(S.cfg.name && S.cfg.addr), go: '#setup' },
    { t: 'Add your providers', sub: 'Doctors, nurses and therapists', done: () => list('providers').length > 0, go: '#setup' },
    { t: 'Bring in your patients', sub: 'From another EMR or a spreadsheet', done: () => list('patients').length > 10, go: () => ACT.liopen(), when: p => p.moving === 'yes' },
    { t: 'Add a patient', done: () => list('patients').length > 0, go: () => ACT.ptnew && ACT.ptnew() },
    { t: 'Book an appointment', done: () => list('appts').length > 0, go: () => ACT.book && ACT.book() },
    { t: 'Write your first note', done: () => list('notes').length > 0, go: '#chart' },
    { t: 'Invite your team', sub: 'Each person signs in as themselves', done: () => (S.cfg.accounts || []).length > 1, go: () => { window.LYNK_CLOUD ? (location.href = '/account/') : (location.hash = 'setup'); }, when: p => +p.staff > 1 }
  ],
  actions: [['Book an appointment', 'schedule visit new', () => ACT.book()], ['Add a patient', 'new patient register', () => ACT.ptnew()], ['New prescription', 'rx medication', '#rx'], ['Order a lab test', 'lab requisition', '#labs'], ['New referral', 'specialist refer', '#referrals']]
};
