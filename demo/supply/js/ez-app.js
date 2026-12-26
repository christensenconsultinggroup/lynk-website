/* Easy start settings for Lynk Supply (read by lynk-easy.js) */
window.EZ_APP = {
  app: 'supply', name: 'Lynk Supply', noun: 'distributor', video: 'supply', home: 'home', import: '#data',
  importFor: ['inv', 'customers', 'vendors', 'buy', 'sell', 'quotes', 'prices', 'supprices'],
  sample: () => loadSample(),
  typeQ: 'What kind of business are you?',
  types: [
    ['dist', 'Distributor or wholesaler', ['home', 'customers', 'quotes', 'sell', 'ship', 'inv', 'vendors', 'buy', 'reports', 'setup']],
    ['pharma', 'Pharmaceutical or medical distributor', ['home', 'customers', 'sell', 'ship', 'inv', 'vendors', 'buy', 'temps', 'recalls', 'quality', 'reports', 'setup']],
    ['mfg', 'Manufacturer', ['home', 'customers', 'sell', 'ship', 'inv', 'whs', 'vendors', 'buy', 'quality', 'reports', 'setup']],
    ['shop', 'Shop, clinic or pharmacy buying stock', ['home', 'inv', 'vendors', 'buy', 'supprices', 'reports', 'setup']]
  ],
  always: ['setup', 'home'],
  plain: { ar: 'Money coming in', ap: 'Money going out', ledger: 'For your accountant', whs: 'Warehouses & shelves', vcred: 'Refunds from vendors', ctl: 'Controlled drugs register', crm: 'Find new customers', quality: 'Quality & fixing problems' },
  keys: { sell: 'invoice bill customer sale', buy: 'purchase order po supplier', inv: 'stock product item', ship: 'shipping courier label tracking', ar: 'receivables payments owed', ap: 'payables bills' },
  words: { items: 'an item', customers: 'a customer', suppliers: 'a vendor', invoices: 'an invoice', sos: 'an order', pos: 'a purchase order', pricelists: 'a price list' },
  tips: {
    home: 'Your day at a glance: orders to ship, stock running low and money owed. Click any card to open it.',
    customers: 'Everyone you sell to. Add a customer once, then pick them when you make a quote or invoice.',
    quotes: 'Send a price before the sale. When the customer says yes, turn the quote into an order with one click.',
    sell: 'Orders and invoices. Make an invoice, then pick, pack and ship it. Payments are recorded here too.',
    ship: 'Print labels and packing slips, and keep tracking numbers for everything that leaves.',
    inv: 'Everything you stock: how many you have, where they are and what they cost. Add items one by one or import a spreadsheet.',
    whs: 'Your warehouses and the shelves or bins inside them, so you always know where stock is.',
    vendors: 'The companies you buy from. Add them once, then pick them on purchase orders.',
    buy: 'Purchase orders: what you ordered, what has arrived and what is still to come. Receive stock here when it arrives.',
    supprices: 'Price lists from your vendors. Import their file to compare prices and order from it.',
    prices: 'Your own selling prices, for different customers or regions.',
    temps: 'Fridge and room temperature readings. A reading out of range is flagged so you can act on it.',
    recalls: 'If a product is recalled, find every customer who received that lot in seconds.',
    quality: 'Problems, fixes and approvals in one place: complaints, deviations and corrective actions (CAPA).',
    sops: 'Your written procedures and the daily logs that prove they were followed, with a calendar of what is due.',
    ar: 'Money customers owe you, and payments as they come in.', ap: 'Bills from vendors and the payments you make.',
    bank: 'Match your bank transactions to invoices and bills.', ledger: 'Journal entries and reports your accountant will ask for.',
    reports: 'Sales by customer, product and month. Export any report to Excel or PDF.',
    setup: 'Your business name, address, logo, taxes and preferences. Fill this in first so your documents look right.',
    data: 'Bring in customers, products, vendors and history from a spreadsheet or another program.'
  },
  help: {
    sell: ['Click "+ New invoice" (or "+ New order").', 'Pick the customer, then add items by name or barcode.', 'Save. Then Pick → Pack → Ship moves it along; the invoice can be emailed as a PDF.'],
    inv: ['Click "+ Add item" and fill in the name, unit and price.', 'Or use Import data to bring in a spreadsheet of products.', 'Stock goes up when you receive a purchase order and down when you ship.'],
    buy: ['Click "+ New purchase order", pick the vendor and add items.', 'Send it as a PDF or email.', 'When the delivery arrives, click Receive and count what came in.'],
    customers: ['Click "+ Add customer".', 'Fill in name, email and address. Payment terms are optional.', 'Open a customer later to see their orders, invoices and balance.']
  },
  glossary: { SKU: 'Stock keeping unit: your own code for a product.', GTIN: 'The number in a product barcode.', Lot: 'A batch number from the maker, used to trace recalls.', FEFO: 'First expiry, first out: ship the stock that expires soonest first.', CAPA: 'Corrective and preventive action: how a problem was fixed and stopped from happening again.', SOP: 'Standard operating procedure: a written step-by-step way of doing a task.', 'Landed cost': 'What an item really cost once shipping, duty and fees are added.', 'Reorder point': 'When stock falls to this number, it is time to order more.', 'Payment terms': 'How long the customer has to pay, for example Net 30 means 30 days.', RMA: 'Return merchandise authorization: approval for a customer to send something back.', UOM: 'Unit of measure, for example each, box or case.', GL: 'General ledger account: where the money is recorded in your books.', 'Receivable': 'Money customers owe you.', 'Payable': 'Money you owe vendors.', SSCC: 'A barcode number for a whole pallet or carton.', 'Quarantine': 'Stock held back and not sold until it is checked.', GDP: 'Good Distribution Practice: rules for storing and shipping medicines safely.', GMP: 'Good Manufacturing Practice: rules for making medicines safely.', 'Quality agreement': 'A signed agreement with a supplier setting out who is responsible for quality.', 'Licence expiry': 'When the supplier\'s or customer\'s licence to deal in these products runs out.', 'Next audit': 'When this supplier is next due to be checked.' },
  steps: [
    { t: 'Add your business details', sub: 'Name, address and logo for your documents', done: () => !!(S.cfg.name && S.cfg.addr), go: '#setup' },
    { t: 'Bring in your records', sub: 'Import a spreadsheet or another program', done: () => list('items').length > 5 || list('customers').length > 5, go: '#data', when: p => p.moving === 'yes' },
    { t: 'Add your first product', sub: 'Or import your product list', done: () => list('items').length > 0, go: () => { location.hash = 'inv'; setTimeout(() => ACT.itemnew && ACT.itemnew(), 150); } },
    { t: 'Add a customer', done: () => list('customers').length > 0, go: () => { location.hash = 'customers'; setTimeout(() => ACT.cusnew && ACT.cusnew(), 150); } },
    { t: 'Add a vendor', sub: 'Someone you buy from', done: () => list('suppliers').length > 0, go: () => { location.hash = 'vendors'; setTimeout(() => ACT.supnew && ACT.supnew(), 150); } },
    { t: 'Make your first invoice', done: () => list('invoices').length > 0 || list('sos').length > 0, go: () => { location.hash = 'sell'; setTimeout(() => ACT.invnew && ACT.invnew(), 150); } },
    { t: 'Invite your team', sub: 'Give each person their own sign-in', done: () => Object.keys(S.cfg.staff || {}).length > 1, go: () => { window.LYNK_CLOUD ? (location.href = '/account/') : (location.hash = 'setup'); }, when: p => +p.staff > 1 }
  ],
  actions: [['New invoice', 'bill sell create', () => ACT.invnew()], ['New quote', 'estimate price create', () => ACT.sqnew()], ['New purchase order', 'po buy order supplier create', () => ACT.ponew()], ['Add a product', 'item stock create new', () => ACT.itemnew()], ['Add a customer', 'client create new', () => ACT.cusnew()], ['Add a vendor', 'supplier create new', () => ACT.supnew()], ['Record a temperature', 'fridge log reading', () => { location.hash = 'temps'; }], ['Import a spreadsheet', 'import csv excel quickbooks', '#data']]
};
