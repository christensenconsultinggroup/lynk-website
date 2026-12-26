/* Easy start settings for Lynk Books (read by lynk-easy.js) */
window.EZ_APP = {
  app: 'books', name: 'Lynk Books', noun: 'company', video: 'books', home: 'client', import: '#import',
  importFor: ['customers', 'vendors', 'ar', 'ap', 'clients'],
  sample: async () => { const was = CID; const id = loadBooksSample(); await switchClient(id); lsSet('bk.client', was); },
  typeQ: 'How will you use Lynk Books?',
  types: [
    ['own', 'For my own business', ['client', 'ar/inv', 'quotes', 'ar/aging', 'customers', 'ap/bills', 'ap/exp', 'vendors', 'bank/feed', 'staff', 'payroll/runs', 'reports', 'setup']],
    ['firm', 'For my clients (accounting firm)', ['firm', 'clients', 'client', 'client/wp', 'ar/inv', 'ap/bills', 'bank/rec', 'ledger/jr', 'reports', 'slips', 'returns', 'setup']],
    ['payroll', 'Mostly payroll', ['client', 'staff', 'staff/clock', 'payroll/runs', 'payroll/time', 'payroll/remit', 'slips', 'setup']]
  ],
  always: ['setup', 'client'],
  plain: { 'ledger/coa': 'List of accounts', 'ledger/jr': 'Manual adjustments', 'payroll/remit': 'Payroll taxes to send', 'client/wp': 'Audit files', 'client/pbc': 'Documents to ask clients for', 'firm/consol': 'Combine companies', 'ledger/assets': 'Equipment & assets', 'bank/rec': 'Check against bank statement', crm: 'Find new customers', reports: 'Profit, loss & balance sheet' },
  keys: { 'ar/inv': 'invoice bill sale', 'ap/bills': 'bill payable', 'ap/exp': 'expense receipt spend', 'payroll/runs': 'pay employees payroll paycheque', 'bank/feed': 'bank transactions import', reports: 'financial statements profit loss balance' },
  words: { invoices: 'an invoice', bills: 'a bill', customers: 'a customer', suppliers: 'a vendor', clients: 'a client', journals: 'a journal entry', items: 'a product' },
  tips: {
    firm: 'Every client deadline and task in one list, sorted by what is due first.',
    clients: 'The businesses whose books you keep. Pick a client to work in their books.',
    client: 'A quick picture of this company: money in, money out, cash in the bank and what needs doing.',
    'ar/inv': 'Invoices you send to customers. When they pay, record the payment and the invoice closes.',
    quotes: 'Estimates for customers. Turn one into an invoice when the work is agreed.',
    'ar/aging': 'Who owes you money and for how long. Send a reminder or statement from here.',
    customers: 'Everyone you sell to, with their balance and history.',
    'ap/bills': 'Bills from vendors. Enter them as they arrive and pay them before they are due.',
    'ap/exp': 'Money spent that is not a bill: card purchases, cash and receipts. Snap a receipt to fill it in.',
    vendors: 'The companies you buy from.',
    'bank/feed': 'Your bank transactions. Match each one to an invoice, bill or expense, or let the rules do it.',
    'bank/rec': 'Tick off each transaction against your bank statement so the balances agree.',
    staff: 'Your employees, their pay rates and details.', 'payroll/runs': 'Run payroll: check hours, review the pay stubs, then approve.',
    'ledger/jr': 'Manual adjustments for things that are not invoices, bills or bank items. Usually done by an accountant.',
    'ledger/coa': 'The list of categories your money is sorted into, such as Sales, Rent and Bank.',
    reports: 'Profit and loss, balance sheet and other statements. Export to PDF or Excel.',
    slips: 'Year-end tax slips for employees and contractors.', returns: 'Tax returns prepared from the books.',
    setup: 'Company name, address, tax numbers, year end and how documents look. Fill this in first.',
    import: 'Bring in customers, vendors, invoices and balances from QuickBooks, Xero, Sage or a spreadsheet.'
  },
  help: {
    'ar/inv': ['Click "+ New invoice".', 'Pick the customer and add what you sold.', 'Save, then email it as a PDF. Record the payment when it arrives.'],
    'bank/feed': ['Import your bank file (CSV, OFX or QFX) or connect your bank.', 'For each line, pick what it was for, or match it to an invoice or bill.', 'Set a rule so the same kind of transaction is sorted automatically next time.'],
    'payroll/runs': ['Click "+ New pay run" and pick the pay period.', 'Check hours and any extra pay.', 'Review the stubs and approve. Remittances show what to send to the tax office.']
  },
  glossary: { 'Accounts receivable': 'Money customers owe you.', 'Accounts payable': 'Money you owe vendors.', 'Journal entry': 'A manual adjustment between accounts.', 'Chart of accounts': 'The list of categories your money is sorted into.', Reconcile: 'Check your records against the bank statement so they agree.', Accrual: 'Recording income or costs when they happen, not when cash moves.', Remittance: 'Payroll taxes and deductions you send to the government.', Depreciation: 'Spreading the cost of equipment over the years you use it.', 'Retained earnings': 'Profit kept in the business from past years.', 'Fiscal year': 'Your business year, which may not match the calendar.', 'Year end': 'The last day of your business year.', GL: 'General ledger account: where the money is recorded.', Debit: 'An entry on the left side of an account. Increases assets and expenses.', Credit: 'An entry on the right side of an account. Increases income and what you owe.', 'Payment terms': 'How long the customer has to pay, for example Net 30.', ROE: 'Record of Employment, needed when someone stops working.', 'Sales tax': 'Tax you collect on sales and send to the government (GST/HST/VAT).', 'Working papers': 'The accountant\'s files that support the year-end numbers.' },
  steps: [
    { t: 'Add your company details', sub: 'Name, address, tax numbers and year end', done: () => !!(S.cfg.name && (S.cfg.addr || S.cfg.taxNo)), go: '#setup' },
    { t: 'Add your first client', sub: 'Each client has their own books', done: () => typeof list === 'function' && (list('clients') || []).length > 0, go: () => { location.hash = 'clients'; setTimeout(() => ACT.clnew && ACT.clnew(), 150); }, when: p => p.type === 'firm' },
    { t: 'Bring in your records', sub: 'From QuickBooks, Xero, Sage or a spreadsheet', done: () => list('invoices').length > 5 || list('customers').length > 5, go: '#import', when: p => p.moving === 'yes' },
    { t: 'Add a customer', done: () => list('customers').length > 0, go: '#customers', when: p => p.type !== 'payroll' },
    { t: 'Send your first invoice', done: () => list('invoices').length > 0, go: () => { location.hash = 'ar/inv'; setTimeout(() => ACT.invnew && ACT.invnew(), 150); }, when: p => p.type !== 'payroll' },
    { t: 'Bring in bank transactions', sub: 'Import your bank file', done: () => list('banktx').length > 0, go: '#bank/feed' },
    { t: 'Add an employee', done: () => list('emps').length > 0, go: '#staff', when: p => p.type !== 'firm' },
    { t: 'Invite your team', sub: 'Give each person their own sign-in', done: () => list('staff').length > 1, go: () => { window.LYNK_CLOUD ? (location.href = '/account/') : (location.hash = 'setup'); }, when: p => +p.staff > 1 }
  ],
  actions: [['New invoice', 'bill sell create', () => ACT.invnew()], ['New bill', 'payable vendor create', '#ap/bills'], ['Record an expense', 'receipt spend', '#ap/exp'], ['Run payroll', 'pay employees paycheque', '#payroll/runs'], ['Reconcile the bank', 'bank statement match', '#bank/rec'], ['Add a client', 'firm company new', () => ACT.clnew()], ['Import from QuickBooks', 'import xero sage csv', '#import']]
};
