// Demo data built from the two company profiles. Figures marked "sample" are made up
// so the system has something to show; replace them with real records.
import { today, addDays } from './util.js';

const T = today();
const d = (n) => addDays(T, n);

export function seedData() {
  return {
    meta: { version: 1, created: new Date().toISOString(), saved: null },
    settings: {
      scope: 'all',
      user: { name: 'Joshua Sikambale', role: 'Owner' },
      fx: { USD: 25 },
      vatRate: 16,
      payroll: {
        bands: [[5100, 0], [7100, 0.2], [9200, 0.3], [null, 0.37]],
        napsaRate: 0.05, napsaCeiling: 37236, nhimaRate: 0.01, sdlRate: 0.005,
      },
    },
    companies: [
      {
        id: 'rbx', short: 'Ribbox', name: 'Ribbox Medicals and Equipment Limited', prefix: 'RBX',
        tagline: 'Safety, quality and precision.', logo: 'assets/ribbox_dark.png', logoLight: 'assets/ribbox_white.png',
        color: '#1C8790', ink: '#0A2342', regNo: 'PACRA 120220030188', tpin: '2503104832',
        address: 'Plot 213, Lukanga Road, off Zambezi Road, Lusaka, Zambia', phone: '+260 966 789838 · +260 965 467044',
        email: 'info@riboxxzm.com', vat: false,
        bank: 'Indo Zambia Bank, Manda Hill · ZMW 0142030000677 · USD 0142031000177 · Sort 090014 · SWIFT INZAZMLX',
        footer: 'ZAMRA licence ZAMRA-PHAR/WH-26-0062 · MoD vendor MOD/VIN/0404/26', counters: {},
      },
      {
        id: 'mwc', short: 'Mulaz', name: 'Mulaz WoodCraft', prefix: 'MWC',
        tagline: 'Live your life, with us.', logo: 'assets/mulaz_dark.png', logoLight: 'assets/mulaz_white.png',
        color: '#D9542B', ink: '#2B211C', regNo: 'Business Reg. No. 320220053626', tpin: '',
        address: 'No. 6465-5 Libala Road, Kalundu, Lusaka, Zambia', phone: '+260 966 789838',
        email: 'msikambale@yahoo.com', vat: false,
        bank: 'Stanbic Bank, Manda Hill · Acc. 9130002406873 · SWIFT SBICZMLX',
        footer: 'Bespoke furniture, joinery and turnkey interior fit-outs', counters: {},
      },
    ],
    customers: [
      { id: 'c1', name: 'Ministry of Health', type: 'Government', contact: 'Procurement Unit', phone: '', email: '', address: 'Ndeke House, Lusaka', tpin: '', companies: ['rbx'] },
      { id: 'c2', name: 'Zambia National Public Health Institute', type: 'Government', contact: 'Supply Chain', phone: '', email: '', address: 'Lusaka', tpin: '', companies: ['rbx'] },
      { id: 'c3', name: 'AHF Zambia', type: 'NGO', contact: 'Logistics Office', phone: '', email: '', address: 'Lusaka', tpin: '', companies: ['rbx'] },
      { id: 'c4', name: 'Sample Client: Lodge Interiors', type: 'Private', contact: 'Sample contact', phone: '', email: '', address: 'Lusaka', tpin: '', companies: ['mwc'] },
      { id: 'c5', name: 'Sample Client: Office Fit-out Ltd', type: 'Private', contact: 'Sample contact', phone: '', email: '', address: 'Lusaka', tpin: '', companies: ['mwc', 'rbx'] },
    ],
    suppliers: [
      { id: 's1', name: 'AutoZone Armor & Processing Cars LLC', category: 'Ambulances & vehicles', country: 'UAE', contact: 'info@autozoneuae.com', phone: '+971 6 7478 965', companies: ['rbx'] },
      { id: 's2', name: 'Sample: Medical Equipment Wholesaler', category: 'Medical equipment', country: 'Zambia', contact: '', phone: '', companies: ['rbx'] },
      { id: 's3', name: 'Sample: Timber Merchant', category: 'Timber & boards', country: 'Zambia', contact: '', phone: '', companies: ['mwc'] },
    ],
    items: [
      { id: 'i1', company: 'rbx', sku: 'RBX-PM-01', name: 'Multi-parameter patient monitor', category: 'Clinical', unit: 'unit', price: 38000, cost: 29000, stock: 4, reorder: 2 },
      { id: 'i2', company: 'rbx', sku: 'RBX-CR-01', name: 'CrAg LFA rapid test kit (box)', category: 'Laboratory', unit: 'box', price: 4200, cost: 3100, stock: 30, reorder: 20 },
      { id: 'i3', company: 'rbx', sku: 'RBX-GB-01', name: 'Gumboots (pair)', category: 'Medical supply', unit: 'pair', price: 260, cost: 180, stock: 120, reorder: 200 },
      { id: 'i4', company: 'rbx', sku: 'RBX-AMB-79', name: 'Toyota LC79 box ambulance (AutoZone)', category: 'Ambulances', unit: 'unit', price: 1650000, cost: 1380000, stock: 0, reorder: 0 },
      { id: 'i5', company: 'mwc', sku: 'MWC-DESK', name: 'Writing desk with storage', category: 'Office', unit: 'unit', price: 6500, cost: 3900, stock: 3, reorder: 2 },
      { id: 'i6', company: 'mwc', sku: 'MWC-WARD', name: 'Modular wardrobe (per metre)', category: 'Storage', unit: 'm', price: 5200, cost: 3000, stock: 0, reorder: 0 },
      { id: 'i7', company: 'mwc', sku: 'MWC-MDF18', name: 'MDF board 18mm (sheet)', category: 'Materials', unit: 'sheet', price: 0, cost: 650, stock: 14, reorder: 20 },
    ],
    documents: [
      { id: 'd1', company: 'rbx', type: 'invoice', number: 'RBX-INV-0001', date: d(-40), due: d(-10), partyId: 'c2', currency: 'ZMW', vat: false, status: 'sent',
        lines: [{ itemId: 'i2', desc: 'CrAg LFA rapid test kit (box)', qty: 20, price: 4200 }], notes: 'Sample invoice', terms: 'Payment within 30 days.' },
      { id: 'd2', company: 'rbx', type: 'quote', number: 'RBX-QT-0001', date: d(-5), due: d(25), partyId: 'c1', currency: 'ZMW', vat: false, status: 'sent',
        lines: [{ itemId: 'i1', desc: 'Multi-parameter patient monitor', qty: 6, price: 38000 }], notes: 'Sample quotation', terms: 'Valid for 30 days. Delivery 4–6 weeks.' },
      { id: 'd3', company: 'mwc', type: 'invoice', number: 'MWC-INV-0001', date: d(-12), due: d(18), partyId: 'c4', currency: 'ZMW', vat: false, status: 'part-paid',
        lines: [{ itemId: 'i6', desc: 'Modular wardrobe (per metre)', qty: 6, price: 5200 }, { itemId: '', desc: 'Installation', qty: 1, price: 2500 }], notes: 'Sample invoice', terms: '60% deposit, balance on installation.' },
    ],
    receipts: [
      { id: 'r1', company: 'mwc', number: 'MWC-RC-0001', date: d(-11), invoiceId: 'd3', partyId: 'c4', amount: 20000, currency: 'ZMW', method: 'Bank transfer', ref: 'Deposit' },
    ],
    bills: [
      { id: 'b1', company: 'rbx', supplierId: 's2', ref: 'SUP-1182', date: d(-20), due: d(10), category: 'Cost of sales', desc: 'Sample: test kits stock', amount: 62000, currency: 'ZMW', payments: [] },
      { id: 'b2', company: 'mwc', supplierId: 's3', ref: 'TM-442', date: d(-15), due: d(-1), category: 'Cost of sales', desc: 'Sample: MDF and hardwood', amount: 14500, currency: 'ZMW', payments: [{ date: d(-3), amount: 5000, method: 'Bank transfer' }] },
    ],
    expenses: [
      { id: 'e1', company: 'rbx', date: d(-18), category: 'Rent', desc: 'Office rent (sample)', amount: 8000, currency: 'ZMW', method: 'Bank transfer', supplier: 'Landlord', ref: '' },
      { id: 'e2', company: 'mwc', date: d(-9), category: 'Fuel & transport', desc: 'Delivery fuel (sample)', amount: 1450, currency: 'ZMW', method: 'Cash', supplier: 'Filling station', ref: '' },
      { id: 'e3', company: 'rbx', date: d(-4), category: 'Utilities', desc: 'ZESCO electricity (sample)', amount: 1200, currency: 'ZMW', method: 'Mobile money', supplier: 'ZESCO', ref: '' },
    ],
    recurring: [
      { id: 'rc1', company: 'rbx', desc: 'Office rent', category: 'Rent', amount: 8000, currency: 'ZMW', day: 1, next: d(12), active: true },
      { id: 'rc2', company: 'mwc', desc: 'Workshop rent', category: 'Rent', amount: 6000, currency: 'ZMW', day: 1, next: d(12), active: true },
    ],
    staff: [
      { id: 'st1', company: 'rbx', name: 'Sample: Sales Officer', position: 'Sales Officer', basic: 9000, housing: 2000, transport: 800, other: 0, napsaNo: '', tpin: '', start: '2024-03-01', leave: 24 },
      { id: 'st2', company: 'mwc', name: 'Sample: Senior Carpenter', position: 'Carpenter', basic: 6500, housing: 1200, transport: 600, other: 0, napsaNo: '', tpin: '', start: '2023-07-01', leave: 24 },
      { id: 'st3', company: 'mwc', name: 'Sample: Designer', position: '3D Designer', basic: 7800, housing: 1500, transport: 700, other: 0, napsaNo: '', tpin: '', start: '2025-01-15', leave: 24 },
    ],
    payruns: [],
    leave: [],
    journals: [],
    compliance: [
      { id: 'k1', company: 'rbx', name: 'General Tax Clearance Certificate', issuer: 'ZRA', ref: '2630931468', issued: '2026-01-06', expires: '2026-12-31' },
      { id: 'k2', company: 'rbx', name: 'NAPSA Compliance Certificate', issuer: 'NAPSA', ref: 'CCB5053A017859439669681045', issued: '2026-08-05', expires: '2026-11-03' },
      { id: 'k3', company: 'rbx', name: 'NHIMA Certificate of Compliance', issuer: 'NHIMA', ref: '5202622022332', issued: '2026-07-01', expires: '2026-09-10' },
      { id: 'k4', company: 'rbx', name: 'Employer Compliance Certificate', issuer: 'Workers’ Compensation FCB', ref: 'ECN_0005037398', issued: '2026-01-28', expires: '2026-12-31' },
      { id: 'k5', company: 'rbx', name: 'Pharmaceutical Licence', issuer: 'ZAMRA', ref: 'ZAMRA-PHAR/WH-26-0062', issued: '2026-07-09', expires: '2028-07-08' },
      { id: 'k6', company: 'rbx', name: 'Vendor Registration', issuer: 'Ministry of Defence', ref: 'MOD/VIN/0404/26', issued: '2026-09-14', expires: '2027-12-31' },
      { id: 'k7', company: 'rbx', name: 'Certificate of Incorporation', issuer: 'PACRA', ref: '120220030188', issued: '2022-03-23', expires: '' },
      { id: 'k8', company: 'mwc', name: 'Certificate of Registration (Business Name)', issuer: 'PACRA', ref: '320220053626', issued: '2022-07-19', expires: '' },
    ],
    brands: [],
    tenders: [
      { id: 't1', company: 'rbx', title: 'Sample: Supply of patient monitors to district hospitals', entity: 'Ministry of Health', ref: 'MOH/SAMPLE/001', source: 'ZPPA e-GP', method: 'Open National Bidding',
        published: d(-10), clarify: d(4), siteVisit: '', closing: d(9), value: 228000, currency: 'ZMW', security: 'Bid security 2%', securityAmount: 4560, securityExpiry: d(120),
        status: 'preparing', docs: defaultDocs(['k1', 'k2', 'k3', 'k4', 'k5', 'k7']), notes: '' },
      { id: 't2', company: 'rbx', title: 'Sample: Gumboots for cholera response', entity: 'Government of Zambia (World Bank funded)', ref: 'P505188', source: 'Direct invitation', method: 'Request for Quotations',
        published: '2026-03-01', clarify: '', siteVisit: '', closing: '2026-03-20', value: 36705, currency: 'USD', security: '', securityAmount: 0, securityExpiry: '',
        status: 'awarded', docs: defaultDocs([]), notes: 'Contract value USD 36,705 (from the company profile).' },
    ],
    jobs: [
      { id: 'j1', company: 'mwc', title: 'Sample: Lodge bedroom wardrobes', customerId: 'c4', stage: 'production', value: 33700, start: d(-14), due: d(10), notes: '6m of modular wardrobes, walnut finish.' },
      { id: 'j2', company: 'mwc', title: 'Sample: Boardroom table and 12 chairs', customerId: 'c5', stage: 'design', value: 58000, start: d(-3), due: d(30), notes: '3D render awaiting approval.' },
    ],
    letters: [],
    audit: [{ id: 'log0', ts: new Date().toISOString(), user: 'System', action: 'Created', detail: 'Demo data loaded from the company profiles' }],
  };
}

export function defaultDocs(linked) {
  const base = [
    ['Bid form, signed and stamped', ''], ['Price schedule', ''], ['Technical specifications compliance sheet', ''],
    ['Certificate of Incorporation (PACRA)', 'k7'], ['ZRA Tax Clearance Certificate', 'k1'], ['NAPSA Compliance Certificate', 'k2'],
    ['NHIMA Compliance Certificate', 'k3'], ['Workers’ Compensation Certificate', 'k4'], ['ZAMRA Pharmaceutical Licence', 'k5'],
    ['ZPPA Supplier Registration', ''], ['Bid security', ''], ['Manufacturer’s authorisation', 'k9'], ['Company profile', ''],
  ];
  return base.map(([name, k]) => ({ name, complianceId: linked.includes(k) ? k : '', done: false }));
}
