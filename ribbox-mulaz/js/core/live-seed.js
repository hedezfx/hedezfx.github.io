// Starting data for the live system: the real company details, licences, partners,
// catalogue and customers from the company profiles, with every made-up sample removed.
import { seedData } from './seed.js';
import { migrate } from './partners.js';

const isSample = (r) => /sample/i.test([r.name, r.title, r.desc, r.notes].filter(Boolean).join(' '));

export function emptyData() {
  const s = seedData();
  const blank = { meta: { version: 2, created: new Date().toISOString(), saved: null, live: true }, settings: s.settings, audit: [] };
  ['companies', 'customers', 'suppliers', 'items', 'documents', 'receipts', 'bills', 'expenses', 'recurring', 'staff', 'payruns',
    'leave', 'journals', 'compliance', 'brands', 'tenders', 'jobs', 'letters'].forEach((k) => { blank[k] = []; });
  return blank;
}

export function liveSeed() {
  const db = seedData();
  migrate(db);
  ['documents', 'receipts', 'bills', 'expenses', 'recurring', 'staff', 'payruns', 'leave', 'journals', 'jobs', 'letters'].forEach((k) => { db[k] = []; });
  db.customers = db.customers.filter((c) => !isSample(c));
  db.suppliers = db.suppliers.filter((c) => !isSample(c));
  // Catalogue prices in the demo were guesses: start at zero so each one shows "Set price".
  db.items = db.items.map((i) => ({ ...i, price: 0, cost: 0, stock: 0, reorder: 0 }));
  // Keep the real awarded contract from the profile; drop the invented tender.
  db.tenders = db.tenders.filter((t) => t.id === 't2').map((t) => ({ ...t, title: 'Gumboots for cholera response' }));
  db.companies.forEach((c) => { c.counters = {}; });
  db.meta = { version: 2, created: new Date().toISOString(), saved: null, live: true };
  db.audit = [];
  delete db.users;
  return db;
}
