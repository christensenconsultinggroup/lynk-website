/* Easy start settings for Lynk Pharmacy (read by lynk-easy.js). Page help text also comes from HELP in plus.js. */
window.EZ_APP = {
  app: 'pharmacy', name: 'Lynk Pharmacy', noun: 'pharmacy', video: 'pharmacy', home: 'today', import: () => ACT.liopen(),
  importFor: ['patients', 'inventory', 'drugdb'],
  practice: () => ACT.training(),
  typeQ: 'What kind of pharmacy are you?',
  types: [
    ['indep', 'Independent community pharmacy', ['todo', 'today', 'workflow', 'new-rx', 'counter', 'pos', 'patients', 'schedule', 'inventory', 'ordering', 'setup']],
    ['chain', 'Several stores', ['todo', 'today', 'workflow', 'new-rx', 'counter', 'patients', 'inventory', 'ordering', 'reports', 'owner', 'employees', 'setup']],
    ['clinic', 'Clinic or hospital outpatient pharmacy', ['todo', 'today', 'workflow', 'new-rx', 'counter', 'patients', 'care', 'inventory', 'ordering', 'clinics', 'setup']],
    ['special', 'Compounding, blister packs or long-term care', ['todo', 'today', 'workflow', 'new-rx', 'counter', 'patients', 'programs', 'inventory', 'ordering', 'setup']]
  ],
  always: ['today', 'setup'],
  plain: { drugdb: 'Drug list', claims: 'Insurance claims', ops: 'Daily tasks, logs & staff', crm: 'Find new patients', services: 'Pharmacist services & billing', owner: 'Business numbers' },
  keys: { 'new-rx': 'prescription new rx fill', counter: 'pickup bins refill', pos: 'till cash sale front store', ops: 'fridge temperature log sop cleaning handover' },
  words: { patients: 'a patient', rxs: 'a prescription', drugs: 'a drug', appts: 'an appointment', products: 'a product', staff: 'a staff member' },
  tips: { todo: 'Everything waiting for you or your team, and messages from patients and clinics.', ops: 'Tasks and handover, fridge temperatures, cleaning and other SOP logs with a calendar, staff schedule and compliance.', claims: 'Insurance claims sent, paid and rejected. Fix and resend a rejected claim from here.', drugdb: 'The drugs you dispense, with strengths, DINs and pack sizes.', clinics: 'Clinics and prescribers who send you prescriptions.', setup: 'Your pharmacy name, address, licence numbers, staff and preferences. Fill this in first.' },
  glossary: { DIN: 'Drug Identification Number: the 8-digit number Health Canada gives every drug product.', Sig: 'The directions on the label, for example "1 T PO BID" means 1 tablet by mouth twice a day.', PRN: 'As needed.', 'Days supply': 'How many days the quantity dispensed will last.', Owing: 'Part of a prescription still to be given to the patient.', 'Med sync': 'Lining up a patient\'s refills so they are all picked up on one day.', OAT: 'Opioid agonist treatment, such as methadone or buprenorphine.', Narcotic: 'A controlled drug that must be counted and logged.', Compounding: 'Making a medicine from ingredients in the pharmacy.', 'Final check': 'The pharmacist\'s last check before the prescription is handed out.', Adjudication: 'Sending a claim to the insurer and getting an answer back.', 'Dispensing fee': 'The professional fee charged for filling a prescription.', 'Lot': 'A batch number from the maker, used for recalls.', 'Look-alike': 'Drugs with similar names or packaging that are easy to mix up.' },
  steps: [
    { t: 'Add your pharmacy details', sub: 'Name, address and licence numbers', done: () => list('stores').length > 0 || !!S.cfg.name, go: '#setup' },
    { t: 'Bring in your patients and drugs', sub: 'From Kroll, PS Suite or a spreadsheet', done: () => list('patients').length > 10, go: () => ACT.liopen(), when: p => p.moving === 'yes' },
    { t: 'Add your staff', sub: 'Each person signs in as themselves', done: () => list('staff').length + list('employees').length > 1, go: '#employees' },
    { t: 'Add a patient', done: () => list('patients').length > 0, go: () => ACT.patient() },
    { t: 'Enter your first prescription', done: () => list('rxs').length > 0, go: '#new-rx' },
    { t: 'Set up your wholesaler', sub: 'For ordering and receiving', done: () => list('suppliers').length > 0, go: '#ordering' },
    { t: 'Log a fridge temperature', done: () => list('temps').length > 0, go: '#ops' }
  ],
  extra: [['Setup guide', () => ACT.wizard()], ['Keyboard shortcuts', () => ACT.keys()]],
  actions: [['New prescription', 'rx fill', '#new-rx'], ['Add a patient', 'new patient', () => ACT.patient()], ['Book an appointment', 'vaccine appointment schedule', () => ACT.appt()], ['Log a fridge temperature', 'temperature fridge log', () => ACT.temp ? ACT.temp() : (location.hash = 'ops')], ['Setup guide', 'wizard setup start', () => ACT.wizard()]]
};
