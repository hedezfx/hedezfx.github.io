// Data store. A copy of the data lives on this device so the system keeps working
// offline; sync.js sends changes to the live database and brings in other people's work.
import { uid } from './util.js';
import { emptyData, liveSeed } from './live-seed.js';
import * as sync from './sync.js';

const KEY = 'rm-live-data';
const listeners = new Set();
let db = null;

function safeGet() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}
function safeSet(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; }
}

export function load() {
  db = safeGet() || emptyData();
  delete db.users;
  return db;
}
export const data = () => db;
export let memoryOnly = false;
export function persist() {
  db.meta.saved = new Date().toISOString();
  memoryOnly = !safeSet(db);
  sync.queue(db);
  listeners.forEach((f) => f());
}
// After changes arrive from the server: save them here without sending them back.
export function persistPulled() { memoryOnly = !safeSet(db); listeners.forEach((f) => f()); }
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };

// First sign-in by the admin on an empty database: load the real company details.
export const isEmpty = () => !db.companies.length;
export function seedLive() { const user = db.settings.user; const scope = db.settings.scope; db = liveSeed(); db.settings.user = user; db.settings.scope = scope || 'all'; log('Created', 'System set up with the company details'); persist(); }

export function log(action, detail) {
  const entry = { id: uid('log') + Math.random().toString(36).slice(2, 6), ts: new Date().toISOString(), user: db.settings.user?.name || 'Someone', action, detail };
  db.audit.unshift(entry);
  db.audit = db.audit.slice(0, 500);
  sync.audit(entry);
}

export const list = (col) => db[col];
export const get = (col, id) => db[col].find((x) => x.id === id);

export function save(col, rec, label) {
  const i = db[col].findIndex((x) => x.id === rec.id);
  if (i >= 0) { db[col][i] = { ...db[col][i], ...rec }; log('Updated', `${label || col}: ${rec.name || rec.number || rec.title || rec.id}`); }
  else { rec.id = rec.id || uid(col.slice(0, 3)); rec.created = new Date().toISOString(); db[col].push(rec); log('Created', `${label || col}: ${rec.name || rec.number || rec.title || rec.id}`); }
  persist();
  return rec;
}
export function remove(col, id, label) {
  const rec = get(col, id);
  db[col] = db[col].filter((x) => x.id !== id);
  log('Deleted', `${label || col}: ${rec?.name || rec?.number || rec?.title || id}`);
  persist();
}

// Company scope: 'all' or a company id.
export const scope = () => db.settings.scope;
export function setScope(s) { db.settings.scope = s; safeSet(db); }
export const inScope = (rec) => db.settings.scope === 'all' || rec.company === db.settings.scope || (rec.companies || []).includes(db.settings.scope);
export const company = (id) => db.companies.find((c) => c.id === id);

// Next document number per company and type, e.g. RBX-INV-0007.
export function nextNumber(companyId, type) {
  const c = company(companyId);
  const tag = { quote: 'QT', invoice: 'INV', receipt: 'RC', credit: 'CN', delivery: 'DN', po: 'PO', letter: 'LTR' }[type] || type.toUpperCase();
  const stem = `${c.prefix}-${tag}-`;
  // Never reuse a number: start after the highest one already used on any device.
  const used = [...db.documents, ...db.receipts, ...db.letters].map((x) => x.number || x.ref || '').filter((n) => n.startsWith(stem)).map((n) => parseInt(n.slice(stem.length), 10) || 0);
  c.counters = c.counters || {};
  c.counters[type] = Math.max(c.counters[type] || 0, ...used) + 1;
  return stem + String(c.counters[type]).padStart(4, '0');
}

export function exportJSON() { const { settings, ...rest } = db; return JSON.stringify({ ...rest, settings: { fx: settings.fx, vatRate: settings.vatRate, payroll: settings.payroll } }, null, 2); }
// Admin only: replaces the data for everyone with a backup file.
export function importJSON(text) {
  const next = JSON.parse(text);
  if (!next || !next.companies || !next.documents) throw new Error('This file is not a backup from this system.');
  const keepSettings = { ...db.settings, ...(next.settings || {}), user: db.settings.user, scope: db.settings.scope };
  delete next.users;
  db = { ...emptyData(), ...next, settings: keepSettings, audit: db.audit };
  log('Restored', 'Backup restored'); persist();
}
