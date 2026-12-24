/* Lynk Sign: templates for every industry. Written as data so a business can open any of them in the editor,
   change the wording, blanks and roles, and save it as its own. {{blank}} is filled from the form; {{company}} is your company.
   Starting points only: where a regulator or association requires its own standard form (for example many real estate and
   residential lease forms), upload that form instead and place the signature fields on it. */
(function () {
  const R = (...a) => a.map(x => Array.isArray(x) ? { role: x[0], kind: x[1] } : { role: x, kind: 'signer' });
  const T = [
    /* ---------- Real estate ---------- */
    { k: 're-buyer', cat: 'Real estate', name: 'Buyer representation agreement', desc: 'A buyer appoints a brokerage to help find and buy a property.', subj: 'buyer',
      roles: R('Buyer', 'Brokerage representative'), vars: [['buyer', 'Buyer name(s)', 'Alex and Morgan Chen'], ['area', 'Area searched', 'Halifax and Dartmouth'], ['type', 'Property type', 'Detached house'], ['start', 'Start date', 'January 5, 2027'], ['end', 'End date', 'June 30, 2027'], ['fee', 'Commission or fee', '2.5% of the purchase price, paid from the seller\'s commission where offered']],
      blocks: [['kv', [['Buyer', '{{buyer}}'], ['Brokerage', '{{company}}'], ['Area', '{{area}}'], ['Property type', '{{type}}'], ['Term', '{{start}} to {{end}}'], ['Fee', '{{fee}}']]],
        ['h', 'What the brokerage does'], ['ul', ['Searches for and shows properties that match the buyer\'s needs.', 'Advises on price, conditions and offers, and negotiates for the buyer.', 'Keeps the buyer\'s information confidential and discloses any conflict of interest.']],
        ['h', 'What the buyer agrees to'], ['ul', ['Works with this brokerage for the properties and term above.', 'Pays the fee above if it is not paid by the seller.', 'Tells the brokerage about any property found on their own.']],
        ['n', 'Many provinces and states publish a standard buyer representation form. Where one is required, use it.']] },
    { k: 're-listing', cat: 'Real estate', name: 'Listing agreement', desc: 'A seller lists a property for sale with a brokerage.', subj: 'address',
      roles: R('Seller', 'Brokerage representative'), vars: [['seller', 'Seller name(s)', 'Priya Natarajan'], ['address', 'Property address', '27 Willow Crescent'], ['price', 'List price', '$649,900'], ['start', 'Start date', 'February 1, 2027'], ['end', 'End date', 'May 31, 2027'], ['comm', 'Commission', '4% of the sale price plus tax'], ['incl', 'Included items', 'Fridge, stove, washer, dryer, window coverings']],
      blocks: [['kv', [['Seller', '{{seller}}'], ['Property', '{{address}}'], ['List price', '{{price}}'], ['Term', '{{start}} to {{end}}'], ['Commission', '{{comm}}'], ['Included', '{{incl}}']]],
        ['p', 'The seller gives {{company}} the exclusive right to market and sell the property during the term, and confirms they have the right to sell it.'],
        ['ul', ['The brokerage may advertise the property, place a sign and list it on the multiple listing service.', 'The seller will tell the brokerage about any defects they know of.', 'Commission is payable when a sale agreed during the term closes.']],
        ['n', 'Use your regulator\'s standard listing form where one is required.']] },
    { k: 're-offer', cat: 'Real estate', name: 'Offer to purchase', desc: 'A buyer\'s offer on a property, with deposit, conditions and closing date.', subj: 'address',
      roles: R('Buyer', 'Seller', ['Buyer\'s agent', 'witness']), vars: [['buyer', 'Buyer', 'Alex and Morgan Chen'], ['seller', 'Seller', 'Priya Natarajan'], ['address', 'Property address', '27 Willow Crescent'], ['price', 'Purchase price', '$635,000'], ['deposit', 'Deposit', '$30,000 within 24 hours of acceptance'], ['cond', 'Conditions', 'Financing and home inspection, both satisfied within 7 days'], ['close', 'Closing date', 'April 15, 2027'], ['open', 'Offer open until', 'February 20, 2027 at 11:59 pm']],
      blocks: [['kv', [['Buyer', '{{buyer}}'], ['Seller', '{{seller}}'], ['Property', '{{address}}'], ['Price', '{{price}}'], ['Deposit', '{{deposit}}'], ['Conditions', '{{cond}}'], ['Closing', '{{close}}'], ['Irrevocable until', '{{open}}']]],
        ['p', 'The buyer offers to buy the property on these terms. When the seller signs, this becomes a binding agreement of purchase and sale, subject to the conditions above.'],
        ['n', 'Real estate purchase agreements are regulated in most places. Use the standard form your board, association or lawyer requires, and get legal advice.']] },
    { k: 're-amend', cat: 'Real estate', name: 'Amendment to agreement', desc: 'Change a term of a signed agreement, such as the price or closing date.', subj: 'address',
      roles: R('Buyer', 'Seller'), vars: [['address', 'Property address', '27 Willow Crescent'], ['orig', 'Original agreement date', 'February 18, 2027'], ['change', 'What changes', 'The closing date moves from April 15, 2027 to April 30, 2027.']],
      blocks: [['p', 'The buyer and seller agree to amend their agreement dated {{orig}} for {{address}} as follows:'], ['p', '{{change}}'], ['p', 'Every other term of the agreement stays the same.']] },
    { k: 're-deposit', cat: 'Real estate', name: 'Deposit receipt', desc: 'The brokerage confirms it received a buyer\'s deposit in trust.', subj: 'address',
      roles: R('Brokerage representative', ['Buyer', 'signer']), vars: [['buyer', 'From', 'Alex and Morgan Chen'], ['address', 'Property', '27 Willow Crescent'], ['amount', 'Amount', '$30,000'], ['method', 'Paid by', 'Bank draft no. 448120'], ['date', 'Received on', 'February 19, 2027']],
      blocks: [['kv', [['Received from', '{{buyer}}'], ['Property', '{{address}}'], ['Amount', '{{amount}}'], ['Paid by', '{{method}}'], ['Date', '{{date}}']]], ['p', '{{company}} holds this deposit in its trust account under the agreement for the property above.']] },
    { k: 're-disclosure', cat: 'Real estate', name: 'Agency disclosure acknowledgement', desc: 'A client confirms how the brokerage represents them.', subj: 'client',
      roles: R('Client', 'Agent'), vars: [['client', 'Client', 'Jamie Okafor'], ['rel', 'Relationship', 'Client: the brokerage represents your interests'], ['agent', 'Agent', 'Taylor Brooks']],
      blocks: [['p', '{{agent}} of {{company}} explained the ways a brokerage can work with a buyer or seller before discussing any property.'], ['kv', [['Client', '{{client}}'], ['Relationship chosen', '{{rel}}']]], ['p', 'The client understands the duties that come with this relationship and that it can change only in writing.']] },

    /* ---------- Rentals & property ---------- */
    { k: 'rent-lease', cat: 'Rentals & property', name: 'Rental agreement (lease)', desc: 'Rent, term, deposits and rules for a home, unit or commercial space.', subj: 'unit',
      roles: R('Tenant', 'Landlord'), vars: [['tenant', 'Tenant(s)', 'Jordan Lee'], ['unit', 'Rental unit', 'Unit 3, 410 Harbour Road'], ['rent', 'Monthly rent', '$1,850, due on the 1st'], ['start', 'Start date', 'March 1, 2027'], ['term', 'Term', '12 months, then month to month'], ['dep', 'Deposit', '$925 security deposit'], ['incl', 'Included', 'Heat, water, one parking space'], ['rules', 'House rules', 'No smoking indoors. Quiet hours 10 pm to 7 am.']],
      blocks: [['kv', [['Tenant', '{{tenant}}'], ['Landlord', '{{company}}'], ['Unit', '{{unit}}'], ['Rent', '{{rent}}'], ['Start', '{{start}}'], ['Term', '{{term}}'], ['Deposit', '{{dep}}'], ['Included', '{{incl}}']]], ['h', 'Rules'], ['p', '{{rules}}'],
        ['n', 'Several provinces and states require a government standard lease (for example the Ontario standard lease). Where one is required, use it and attach these terms as an addendum.']] },
    { k: 'rent-inspect', cat: 'Rentals & property', name: 'Move-in / move-out condition report', desc: 'Tenant and landlord agree on the condition of each room.', subj: 'unit',
      roles: R('Tenant', 'Landlord'), vars: [['unit', 'Rental unit', 'Unit 3, 410 Harbour Road'], ['when', 'Inspection', 'Move-in, March 1, 2027'], ['kitchen', 'Kitchen', 'Good. Small chip on counter edge.'], ['bath', 'Bathroom', 'Good'], ['living', 'Living and bedrooms', 'Good. Nail holes in bedroom wall.'], ['keys', 'Keys given', '2 door keys, 1 mailbox key, 1 fob']],
      blocks: [['kv', [['Unit', '{{unit}}'], ['Inspection', '{{when}}'], ['Kitchen', '{{kitchen}}'], ['Bathroom', '{{bath}}'], ['Living and bedrooms', '{{living}}'], ['Keys', '{{keys}}']]], ['p', 'We inspected the unit together and agree this report describes its condition. Photos may be attached.']] },
    { k: 'rent-addendum', cat: 'Rentals & property', name: 'Lease addendum (pets, parking or storage)', desc: 'Add terms to an existing lease.', subj: 'unit',
      roles: R('Tenant', 'Landlord'), vars: [['unit', 'Rental unit', 'Unit 3, 410 Harbour Road'], ['what', 'Addendum terms', 'The tenant may keep one cat. The tenant is responsible for any damage the pet causes.'], ['fee', 'Fee, if any', 'None']],
      blocks: [['p', 'This addendum forms part of the lease for {{unit}}.'], ['p', '{{what}}'], ['kv', [['Fee', '{{fee}}']]]] },
    { k: 'rent-entry', cat: 'Rentals & property', name: 'Permission to enter for repairs', desc: 'A tenant agrees to a time for entry and work.', subj: 'unit',
      roles: R('Tenant', ['Property manager', 'signer']), vars: [['unit', 'Unit', 'Unit 3, 410 Harbour Road'], ['work', 'Work', 'Replace kitchen faucet'], ['when', 'Date and time', 'March 12, 2027, 10 am to noon']],
      blocks: [['p', 'The tenant agrees that {{company}} and its trades may enter {{unit}} on {{when}} to do this work: {{work}}.']] },

    /* ---------- Construction & contractors ---------- */
    { k: 'con-contract', cat: 'Construction & contractors', name: 'Construction contract (fixed price)', desc: 'Scope, price, schedule, payments and warranty for a project.', subj: 'site',
      roles: R('Owner', 'Contractor'), vars: [['owner', 'Owner', 'Riley Thompson'], ['site', 'Project address', '88 Cedar Lane'], ['scope', 'Scope of work', 'Build a 12 x 16 ft rear deck with stairs and railing, pressure-treated lumber, per drawing A-1.'], ['price', 'Contract price', '$18,400 plus tax'], ['pay', 'Payment schedule', '10% on signing, 40% at framing, 50% on completion'], ['start', 'Start date', 'May 3, 2027'], ['finish', 'Completion date', 'May 21, 2027'], ['warr', 'Warranty', '2 years on workmanship']],
      blocks: [['kv', [['Owner', '{{owner}}'], ['Contractor', '{{company}}'], ['Project', '{{site}}'], ['Price', '{{price}}'], ['Payments', '{{pay}}'], ['Schedule', '{{start}} to {{finish}}'], ['Warranty', '{{warr}}']]], ['h', 'Scope of work'], ['p', '{{scope}}'],
        ['h', 'Terms'], ['ul', ['The contractor gets the permits needed and follows the building code.', 'Changes to the work are made only by a signed change order.', 'The contractor carries liability insurance and workers\' compensation coverage.', 'Holdbacks and liens follow the construction law where the project is.']]] },
    { k: 'con-change', cat: 'Construction & contractors', name: 'Change order', desc: 'Approve a change to scope, price or schedule.', subj: 'site',
      roles: R('Owner', 'Contractor'), vars: [['site', 'Project', '88 Cedar Lane deck'], ['no', 'Change order number', 'CO-03'], ['change', 'Change', 'Add composite decking instead of pressure-treated boards.'], ['cost', 'Price change', '+ $3,150 plus tax'], ['time', 'Schedule change', '+ 2 working days']],
      blocks: [['kv', [['Project', '{{site}}'], ['Change order', '{{no}}'], ['Change', '{{change}}'], ['Price change', '{{cost}}'], ['Schedule change', '{{time}}']]], ['p', 'The owner approves this change. All other terms of the contract stay the same.']] },
    { k: 'con-sub', cat: 'Construction & contractors', name: 'Subcontractor agreement', desc: 'A contractor hires a subcontractor for part of a project.', subj: 'sub',
      roles: R('Subcontractor', 'Contractor'), vars: [['sub', 'Subcontractor', 'Brightline Electric Ltd.'], ['site', 'Project', '88 Cedar Lane'], ['scope', 'Work', 'Exterior lighting and two outdoor outlets on the new deck'], ['price', 'Price', '$2,400 plus tax'], ['ins', 'Insurance required', '$2,000,000 general liability; proof before starting']],
      blocks: [['kv', [['Subcontractor', '{{sub}}'], ['Project', '{{site}}'], ['Work', '{{scope}}'], ['Price', '{{price}}'], ['Insurance', '{{ins}}']]], ['ul', ['The subcontractor follows the main contract\'s schedule, safety rules and code requirements.', 'Payment is due within 30 days of the contractor being paid for this work.', 'The subcontractor is responsible for its own workers, tools and permits for its trade.']]] },
    { k: 'con-lien', cat: 'Construction & contractors', name: 'Lien waiver on payment', desc: 'A contractor or supplier releases lien rights for an amount paid.', subj: 'site',
      roles: R('Contractor or supplier', ['Owner', 'cc']), vars: [['site', 'Property', '88 Cedar Lane'], ['amount', 'Amount paid', '$7,360'], ['through', 'Work through', 'April 30, 2027']],
      blocks: [['p', 'On receiving {{amount}}, the signer releases any lien or claim on {{site}} for labour and materials supplied through {{through}}.'], ['n', 'Lien and holdback rules differ by province and state; some require a statutory form. Check the law where the property is.']] },
    { k: 'con-complete', cat: 'Construction & contractors', name: 'Substantial completion certificate', desc: 'Confirm the work is substantially complete, with a deficiency list.', subj: 'site',
      roles: R('Owner', 'Contractor', ['Consultant', 'approver']), vars: [['site', 'Project', '88 Cedar Lane deck'], ['date', 'Date of substantial completion', 'May 20, 2027'], ['defs', 'Deficiencies to fix', 'Touch up stain on stair stringers; install last post cap.']],
      blocks: [['kv', [['Project', '{{site}}'], ['Substantially complete on', '{{date}}'], ['Deficiencies', '{{defs}}']]], ['p', 'The parties agree the work is ready for its intended use, subject to the deficiencies above, which the contractor will fix within 30 days.']] },
    { k: 'con-safety', cat: 'Construction & contractors', name: 'Site safety orientation', desc: 'A worker confirms they received the site safety orientation.', subj: 'worker',
      roles: R('Worker', 'Supervisor'), vars: [['worker', 'Worker', 'Casey Moreau'], ['site', 'Site', '88 Cedar Lane'], ['topics', 'Covered', 'Hazards on site, PPE, fall protection, first aid and emergency exits, reporting incidents']],
      blocks: [['p', '{{worker}} received a safety orientation for {{site}} covering: {{topics}}.'], ['p', 'The worker understands the rules and will stop work and report anything unsafe.']] },

    /* ---------- Trades & home services ---------- */
    { k: 'tr-workorder', cat: 'Trades & home services', name: 'Work order and authorization', desc: 'The customer authorizes the job before work starts.', subj: 'customer',
      roles: R('Customer', 'Technician'), vars: [['customer', 'Customer', 'Dana Whitfield'], ['address', 'Service address', '14 Birch Street'], ['job', 'Job', 'Furnace not heating. Diagnose and repair.'], ['rate', 'Rates', '$129 service call, $110 per hour after the first hour, parts extra'], ['limit', 'Approve up to', '$600 without calling first']],
      blocks: [['kv', [['Customer', '{{customer}}'], ['Address', '{{address}}'], ['Job', '{{job}}'], ['Rates', '{{rate}}'], ['Pre-approved up to', '{{limit}}']]], ['p', 'The customer authorizes {{company}} to do the work above and agrees to pay on completion.']] },
    { k: 'tr-estimate', cat: 'Trades & home services', name: 'Estimate approval', desc: 'The customer accepts a written estimate.', subj: 'customer',
      roles: R('Customer', 'Company representative'), vars: [['customer', 'Customer', 'Dana Whitfield'], ['job', 'Work', 'Replace hot water tank with a 50-gallon gas unit, including haul-away'], ['price', 'Estimate', '$2,350 plus tax'], ['valid', 'Valid until', 'March 31, 2027'], ['dep', 'Deposit', '$500 to book']],
      blocks: [['kv', [['Customer', '{{customer}}'], ['Work', '{{job}}'], ['Estimate', '{{price}}'], ['Valid until', '{{valid}}'], ['Deposit', '{{dep}}']]], ['p', 'If hidden problems are found, we will explain and get your approval before doing extra work.']] },
    { k: 'tr-complete', cat: 'Trades & home services', name: 'Job completion sign-off', desc: 'The customer confirms the work is done and the site is clean.', subj: 'customer',
      roles: R('Customer', 'Technician'), vars: [['customer', 'Customer', 'Dana Whitfield'], ['job', 'Work done', 'Replaced igniter and flame sensor; furnace tested and heating'], ['notes', 'Notes', 'Recommend filter change in 3 months']],
      blocks: [['kv', [['Customer', '{{customer}}'], ['Work done', '{{job}}'], ['Notes', '{{notes}}']]], ['p', 'The customer confirms the work was completed to their satisfaction and the area was left clean.']] },
    { k: 'tr-warranty', cat: 'Trades & home services', name: 'Warranty certificate', desc: 'What the warranty covers and for how long.', subj: 'customer',
      roles: R('Company representative', ['Customer', 'signer']), vars: [['customer', 'Customer', 'Dana Whitfield'], ['item', 'Covered work or product', 'Hot water tank installation'], ['term', 'Warranty term', '5 years parts, 1 year labour'], ['excl', 'Not covered', 'Damage from flooding, freezing or work by others']],
      blocks: [['kv', [['Customer', '{{customer}}'], ['Covered', '{{item}}'], ['Term', '{{term}}'], ['Exclusions', '{{excl}}']]], ['p', 'To make a claim, contact {{company}} with this certificate.']] },
    { k: 'tr-plan', cat: 'Trades & home services', name: 'Maintenance plan agreement', desc: 'Yearly service visits for a fixed fee.', subj: 'customer',
      roles: R('Customer', 'Company representative'), vars: [['customer', 'Customer', 'Dana Whitfield'], ['plan', 'Plan', 'Furnace and air conditioner tune-up, twice a year'], ['fee', 'Fee', '$19.99 a month'], ['perks', 'Benefits', 'Priority booking, 15% off repairs, no overtime charges']],
      blocks: [['kv', [['Customer', '{{customer}}'], ['Plan', '{{plan}}'], ['Fee', '{{fee}}'], ['Benefits', '{{perks}}']]], ['p', 'The plan renews each year. Either side may cancel with 30 days notice.']] },

    /* ---------- HR & employment ---------- */
    { k: 'hr-employ', cat: 'HR & employment', name: 'Employment agreement', desc: 'Role, pay, hours, probation and confidentiality.', subj: 'emp',
      roles: R('Employee', 'Employer'), vars: [['emp', 'Employee', 'Sam Rivera'], ['title', 'Job title', 'Site Supervisor'], ['pay', 'Pay', '$68,000 a year'], ['start', 'Start date', 'January 12, 2027'], ['hours', 'Hours', '40 hours a week'], ['prob', 'Probation', '3 months'], ['vac', 'Vacation', '3 weeks a year']],
      blocks: [['kv', [['Employee', '{{emp}}'], ['Employer', '{{company}}'], ['Title', '{{title}}'], ['Pay', '{{pay}}'], ['Start', '{{start}}'], ['Hours', '{{hours}}'], ['Probation', '{{prob}}'], ['Vacation', '{{vac}}']]],
        ['ul', ['The employee keeps the employer\'s confidential information private during and after employment.', 'Either side may end employment with the notice the employment standards law requires, or more if stated here.']], ['n', 'Employment law differs by province and state. Have this reviewed before use.']] },
    { k: 'hr-contractor', cat: 'HR & employment', name: 'Independent contractor agreement', desc: 'Hire a contractor for a defined service.', subj: 'contractor',
      roles: R('Contractor', 'Client'), vars: [['contractor', 'Contractor', 'Avery Singh Consulting'], ['work', 'Services', 'Bookkeeping, 10 hours a month'], ['rate', 'Rate', '$65 an hour, invoiced monthly'], ['term', 'Term', '6 months from February 1, 2027']],
      blocks: [['kv', [['Contractor', '{{contractor}}'], ['Services', '{{work}}'], ['Rate', '{{rate}}'], ['Term', '{{term}}']]], ['ul', ['The contractor controls how the work is done, uses their own tools and may work for others.', 'The contractor is responsible for their own taxes and insurance.', 'Work product belongs to the client once paid for.']]] },
    { k: 'hr-policy', cat: 'HR & employment', name: 'Policy acknowledgement', desc: 'An employee confirms they read a policy or handbook.', subj: 'emp',
      roles: R('Employee', ['Manager', 'cc']), vars: [['emp', 'Employee', 'Sam Rivera'], ['policy', 'Policy', 'Employee handbook, version 2027.1'], ['topics', 'Includes', 'Code of conduct, harassment prevention, privacy, safety, social media']],
      blocks: [['p', 'I, {{emp}}, received and read {{policy}}, including: {{topics}}. I understand I must follow it and can ask my manager questions at any time.']] },
    { k: 'hr-equip', cat: 'HR & employment', name: 'Equipment loan agreement', desc: 'Track company equipment given to an employee.', subj: 'emp',
      roles: R('Employee', 'Manager'), vars: [['emp', 'Employee', 'Sam Rivera'], ['items', 'Equipment', 'Laptop (serial 5CG2041X), phone, site tablet'], ['value', 'Value', '$2,900']],
      blocks: [['kv', [['Employee', '{{emp}}'], ['Equipment', '{{items}}'], ['Value', '{{value}}']]], ['p', 'The employee will take reasonable care of the equipment, use it for work, and return it when asked or when employment ends.']] },
    { k: 'hr-timeoff', cat: 'HR & employment', name: 'Time-off request', desc: 'An employee asks for time off; a manager approves.', subj: 'emp',
      roles: R('Employee', ['Manager', 'approver']), vars: [['emp', 'Employee', 'Sam Rivera'], ['type', 'Type', 'Vacation'], ['dates', 'Dates', 'July 5 to July 16, 2027'], ['cover', 'Coverage', 'Casey Moreau covers site visits']],
      blocks: [['kv', [['Employee', '{{emp}}'], ['Type', '{{type}}'], ['Dates', '{{dates}}'], ['Coverage', '{{cover}}']]]] },

    /* ---------- Sales & services ---------- */
    { k: 'sl-proposal', cat: 'Sales & services', name: 'Proposal acceptance', desc: 'A client accepts a proposal and its price.', subj: 'client',
      roles: R('Client', 'Company representative'), vars: [['client', 'Client', 'Lakeside Dental'], ['proj', 'Proposal', 'Website redesign, proposal P-118'], ['price', 'Price', '$7,800 plus tax'], ['pay', 'Payment', '50% to start, 50% at launch']],
      blocks: [['kv', [['Client', '{{client}}'], ['Proposal', '{{proj}}'], ['Price', '{{price}}'], ['Payment', '{{pay}}']]], ['p', 'By signing, the client accepts the proposal and asks {{company}} to begin.']] },
    { k: 'sl-goods', cat: 'Sales & services', name: 'Sales agreement for goods', desc: 'Sale of goods with delivery and payment terms.', subj: 'buyer',
      roles: R('Buyer', 'Seller'), vars: [['buyer', 'Buyer', 'Harbour Café Inc.'], ['goods', 'Goods', '2 commercial espresso machines, model E-61'], ['price', 'Price', '$9,600 plus tax'], ['deliv', 'Delivery', 'Delivered and installed by March 20, 2027'], ['warr', 'Warranty', '1 year parts and labour']],
      blocks: [['kv', [['Buyer', '{{buyer}}'], ['Goods', '{{goods}}'], ['Price', '{{price}}'], ['Delivery', '{{deliv}}'], ['Warranty', '{{warr}}']]], ['p', 'Ownership passes to the buyer when paid in full. Risk passes on delivery.']] },
    { k: 'sl-credit', cat: 'Sales & services', name: 'Credit application and guarantee', desc: 'A customer applies for trade credit; an owner guarantees it.', subj: 'biz',
      roles: R('Applicant', ['Guarantor', 'signer'], ['Credit manager', 'approver']), vars: [['biz', 'Business', 'Harbour Café Inc.'], ['limit', 'Credit requested', '$5,000'], ['terms', 'Terms', 'Net 30 days'], ['refs', 'Trade references', 'Coastal Foods, Bay Paper Supply']],
      blocks: [['kv', [['Business', '{{biz}}'], ['Credit requested', '{{limit}}'], ['Terms', '{{terms}}'], ['References', '{{refs}}']]], ['p', 'The applicant authorizes {{company}} to check credit and references. The guarantor personally guarantees payment of the account.']] },
    { k: 'sl-waiver', cat: 'Sales & services', name: 'Release and waiver of liability', desc: 'A participant accepts the risks of an activity.', subj: 'person',
      roles: R('Participant', ['Witness', 'witness']), vars: [['person', 'Participant', 'Jamie Okafor'], ['activity', 'Activity', 'Rock climbing lesson'], ['risks', 'Risks', 'Falls, rope burns, sprains and other injuries']],
      blocks: [['p', 'I, {{person}}, choose to take part in: {{activity}}. I understand the risks, including {{risks}}, and accept them.'], ['p', 'I release {{company}} from claims for injury or loss from ordinary risks of the activity, except where caused by gross negligence.'], ['n', 'Whether a waiver can be enforced depends on where you are; waivers signed for minors are often limited.']] },
    { k: 'sl-media', cat: 'Sales & services', name: 'Photo and media release', desc: 'Permission to use someone\'s photo, video or testimonial.', subj: 'person',
      roles: R('Person photographed'), vars: [['person', 'Name', 'Jamie Okafor'], ['use', 'Use', 'Website, social media and printed brochures'], ['term', 'For how long', 'Until withdrawn in writing']],
      blocks: [['p', 'I allow {{company}} to use photos, video and quotes of me for: {{use}}. {{term}}. I will not be paid for this use.']] },

    /* ---------- Events, fitness & education ---------- */
    { k: 'ev-booking', cat: 'Events, fitness & education', name: 'Event booking agreement', desc: 'Venue, date, price and cancellation for an event.', subj: 'client',
      roles: R('Client', 'Venue representative'), vars: [['client', 'Client', 'Morgan Chen'], ['event', 'Event', 'Wedding reception, 120 guests'], ['date', 'Date and time', 'August 14, 2027, 5 pm to midnight'], ['price', 'Price', '$9,500 plus tax'], ['dep', 'Deposit', '$2,000, non-refundable'], ['cancel', 'Cancellation', 'Full refund less deposit if cancelled 90 days before']],
      blocks: [['kv', [['Client', '{{client}}'], ['Event', '{{event}}'], ['Date', '{{date}}'], ['Price', '{{price}}'], ['Deposit', '{{dep}}'], ['Cancellation', '{{cancel}}']]]] },
    { k: 'ev-member', cat: 'Events, fitness & education', name: 'Membership agreement', desc: 'Gym, studio or club membership terms.', subj: 'member',
      roles: R('Member', 'Club representative'), vars: [['member', 'Member', 'Jordan Lee'], ['plan', 'Plan', 'Unlimited classes'], ['fee', 'Fee', '$89 a month'], ['term', 'Term', 'Month to month; cancel with 30 days notice']],
      blocks: [['kv', [['Member', '{{member}}'], ['Plan', '{{plan}}'], ['Fee', '{{fee}}'], ['Term', '{{term}}']]], ['p', 'The member follows the club rules and confirms they are fit to exercise or have medical advice to do so.']] },
    { k: 'ev-guardian', cat: 'Events, fitness & education', name: 'Parent or guardian consent', desc: 'Consent for a child to join an activity or trip.', subj: 'child',
      roles: R('Parent or guardian', ['Organizer', 'cc']), vars: [['child', 'Child', 'Riley Chen'], ['activity', 'Activity', 'Day trip to the science centre'], ['date', 'Date', 'May 7, 2027'], ['med', 'Medical notes', 'Peanut allergy; EpiPen in backpack'], ['emerg', 'Emergency contact', 'Morgan Chen, 555-0118']],
      blocks: [['kv', [['Child', '{{child}}'], ['Activity', '{{activity}}'], ['Date', '{{date}}'], ['Medical notes', '{{med}}'], ['Emergency contact', '{{emerg}}']]], ['p', 'I allow my child to take part and agree that staff may get emergency medical care if I cannot be reached.']] },

    /* ---------- Automotive ---------- */
    { k: 'au-sale', cat: 'Automotive', name: 'Vehicle bill of sale', desc: 'Private or dealer sale of a vehicle.', subj: 'vin',
      roles: R('Seller', 'Buyer'), vars: [['vehicle', 'Vehicle', '2019 Honda Civic LX, silver'], ['vin', 'VIN', '2HGFC2F59KH512345'], ['km', 'Odometer', '61,240 km'], ['price', 'Price', '$17,500'], ['cond', 'Condition', 'Sold as is']],
      blocks: [['kv', [['Vehicle', '{{vehicle}}'], ['VIN', '{{vin}}'], ['Odometer', '{{km}}'], ['Price', '{{price}}'], ['Condition', '{{cond}}']]], ['p', 'The seller confirms they own the vehicle and it is free of liens. The buyer will register the vehicle as required.']] },
    { k: 'au-repair', cat: 'Automotive', name: 'Repair authorization', desc: 'A customer approves repairs and the estimate.', subj: 'vehicle',
      roles: R('Customer', 'Service advisor'), vars: [['vehicle', 'Vehicle', '2019 Honda Civic, plate CKZ 419'], ['work', 'Work', 'Front brake pads and rotors'], ['est', 'Estimate', '$640 plus tax'], ['ok', 'Call before exceeding', '$100 over the estimate']],
      blocks: [['kv', [['Vehicle', '{{vehicle}}'], ['Work', '{{work}}'], ['Estimate', '{{est}}'], ['Call first if over', '{{ok}}']]], ['p', 'I authorize this work and a road test. Old parts are available on request.']] },

    /* ---------- Freelance & creative ---------- */
    { k: 'fr-project', cat: 'Freelance & creative', name: 'Freelance project agreement', desc: 'Deliverables, timeline, revisions, fee and rights.', subj: 'client',
      roles: R('Client', 'Freelancer'), vars: [['client', 'Client', 'Lakeside Dental'], ['deliv', 'Deliverables', 'Logo, colour palette and business card design'], ['rev', 'Revisions', '2 rounds included'], ['fee', 'Fee', '$2,200, half up front'], ['due', 'Delivery', 'March 15, 2027'], ['rights', 'Rights', 'Client owns the final files once paid in full']],
      blocks: [['kv', [['Client', '{{client}}'], ['Deliverables', '{{deliv}}'], ['Revisions', '{{rev}}'], ['Fee', '{{fee}}'], ['Delivery', '{{due}}'], ['Rights', '{{rights}}']]], ['p', 'Extra work outside the scope is quoted before it starts.']] },
    { k: 'fr-sow', cat: 'Freelance & creative', name: 'Statement of work', desc: 'Detailed scope and milestones under a master agreement.', subj: 'client',
      roles: R('Client', 'Provider'), vars: [['client', 'Client', 'Northshore Imaging'], ['ms1', 'Milestone 1', 'Discovery and plan, due February 15, 2027, $1,500'], ['ms2', 'Milestone 2', 'Build and test, due March 30, 2027, $4,500'], ['ms3', 'Milestone 3', 'Launch and training, due April 15, 2027, $1,000']],
      blocks: [['kv', [['Client', '{{client}}'], ['Milestone 1', '{{ms1}}'], ['Milestone 2', '{{ms2}}'], ['Milestone 3', '{{ms3}}']]], ['p', 'Each milestone is invoiced when the client accepts it in writing.']] },

    /* ---------- Loans & payments ---------- */
    { k: 'ln-note', cat: 'Loans & payments', name: 'Promissory note', desc: 'A borrower promises to repay a loan.', subj: 'borrower',
      roles: R('Borrower', 'Lender', ['Witness', 'witness']), vars: [['borrower', 'Borrower', 'Casey Moreau'], ['lender', 'Lender', 'Riley Thompson'], ['amount', 'Amount', '$5,000'], ['rate', 'Interest', '4% a year'], ['repay', 'Repayment', '$250 on the 1st of each month starting March 1, 2027']],
      blocks: [['p', 'For value received, {{borrower}} promises to pay {{lender}} {{amount}} with interest at {{rate}}, as follows: {{repay}}.'], ['p', 'The borrower may repay early without penalty. If a payment is more than 30 days late, the full balance may become due.']] },
    { k: 'ln-plan', cat: 'Loans & payments', name: 'Payment plan agreement', desc: 'A customer agrees to pay a balance in instalments.', subj: 'customer',
      roles: R('Customer', 'Company representative'), vars: [['customer', 'Customer', 'Dana Whitfield'], ['bal', 'Balance', '$2,350'], ['plan', 'Plan', '$400 now and $390 each month for 5 months']],
      blocks: [['p', '{{customer}} owes {{company}} {{bal}} and agrees to pay it as follows: {{plan}}.'], ['p', 'If a payment is missed, the remaining balance becomes due.']] }
  ];
  /* turn the data into the shape the PDF maker uses */
  const fill = (s, v) => String(s).replace(/\{\{(\w+)\}\}/g, (m, k) => k === 'company' ? (S.cfg.name || 'The company') : (v[k] ?? m));
  window.tplBody = blocks => v => blocks.map(([k, x]) => [k, k === 'kv' ? x.map(([a, b]) => [fill(a, v), fill(b, v)]) : (k === 'ul' || k === 'rt') ? x.map(s => fill(s, v)) : fill(x, v)]);
  for (const t of T) { t.body = tplBody(t.blocks); TPL.push(t); }
  for (const c of ['Real estate', 'Rentals & property', 'Construction & contractors', 'Trades & home services', 'HR & employment', 'Sales & services', 'Events, fitness & education', 'Automotive', 'Freelance & creative', 'Loans & payments']) if (!TPL_CATS.includes(c)) TPL_CATS.push(c);
})();
