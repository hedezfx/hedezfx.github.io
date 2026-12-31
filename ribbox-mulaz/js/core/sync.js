// Two-way sync with the live database, built for patchy internet.
// Every save is compared with the last synced copy of each record; changes wait in an
// outbox on the device and go up when there is a connection. Changes made on other
// devices come down every 30 seconds, when the app regains focus, or when internet returns.
import { client, profile } from './cloud.js';

export const SYNCED = ['companies', 'customers', 'suppliers', 'items', 'documents', 'receipts', 'bills', 'expenses', 'recurring',
  'staff', 'payruns', 'leave', 'journals', 'compliance', 'brands', 'tenders', 'jobs', 'letters'];
const K = { shadow: 'rm-shadow', outbox: 'rm-outbox', cursor: 'rm-cursor', audit: 'rm-audit-out' };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full */ } };

let shadow = read(K.shadow, {});
let outbox = read(K.outbox, {});
let auditOut = read(K.audit, []);
let cursor = read(K.cursor, null);
let getDb = () => null; let onPulled = () => {};
const listeners = new Set();
export const status = { state: 'idle', waiting: 0, last: null, denied: [] };
export const onStatus = (f) => { listeners.add(f); return () => listeners.delete(f); };
const emit = (patch) => { Object.assign(status, patch, { waiting: Object.keys(outbox).length + auditOut.length }); listeners.forEach((f) => f(status)); };
const keep = () => { write(K.shadow, shadow); write(K.outbox, outbox); write(K.audit, auditOut); };
export const hasSynced = () => !!cursor;

// The same record must always turn into the same text, whatever order its fields come back in.
function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v ?? null);
}
const strip = (col, rec) => { if (col !== 'companies') return rec; const { counters, ...r } = rec; return r; };
const settingsRec = (db) => ({ id: 'main', fx: db.settings.fx, vatRate: db.settings.vatRate, payroll: db.settings.payroll });
const keyOf = (col, id) => `${col}::${id}`;
const row = (col, rec, deleted) => ({ collection: col, id: String(rec.id), company: rec.company || null, companies: rec.company ? null : (rec.companies?.length ? rec.companies : null), data: rec, deleted });

// Called after every save on this device.
export function queue(db) {
  const seen = new Set();
  const consider = (col, rec) => {
    if (!rec || !rec.id) return;
    const k = keyOf(col, rec.id); seen.add(k);
    const body = strip(col, rec); const text = canon(body);
    if (shadow[k] !== text) { shadow[k] = text; outbox[k] = row(col, JSON.parse(text), false); }
  };
  SYNCED.forEach((col) => (db[col] || []).forEach((r) => consider(col, r)));
  consider('settings', settingsRec(db));
  Object.keys(shadow).forEach((k) => {
    if (seen.has(k)) return;
    const [col, id] = k.split('::'); const old = JSON.parse(shadow[k]);
    outbox[k] = row(col, { ...old, id }, true); delete shadow[k];
  });
  keep(); emit({}); schedule(900);
}
export function audit(entry) { auditOut.push(entry); if (auditOut.length > 1000) auditOut = auditOut.slice(-1000); write(K.audit, auditOut); }

function apply(db, r) {
  const k = keyOf(r.collection, r.id);
  if (outbox[k]) return false; // this device has a newer change waiting
  if (r.collection === 'settings') {
    if (r.deleted) return false;
    const { fx, vatRate, payroll } = r.data; Object.assign(db.settings, { fx, vatRate, payroll });
    shadow[k] = canon(r.data); return true;
  }
  const list = db[r.collection] || (db[r.collection] = []);
  const i = list.findIndex((x) => String(x.id) === r.id);
  if (r.deleted) { if (i >= 0) list.splice(i, 1); delete shadow[k]; return i >= 0; }
  const text = canon(r.data);
  if (shadow[k] === text && i >= 0) return false;
  const rec = r.collection === 'companies' ? { ...r.data, counters: list[i]?.counters || {} } : r.data;
  if (i >= 0) list[i] = rec; else list.push(rec);
  shadow[k] = text; return true;
}

async function pull(full) {
  const db = getDb(); if (!db) return false;
  const since = full || !cursor ? '1970-01-01T00:00:00Z' : new Date(new Date(cursor).getTime() - 120000).toISOString();
  let changed = false; let newest = cursor; let from = 0;
  for (;;) {
    const { data, error } = await client.from('records').select('collection, id, data, deleted, updated_at').gt('updated_at', since).order('updated_at').range(from, from + 999);
    if (error) throw error;
    data.forEach((r) => { if (apply(db, r)) changed = true; if (!newest || r.updated_at > newest) newest = r.updated_at; });
    if (data.length < 1000) break; from += 1000;
  }
  cursor = newest || new Date(0).toISOString(); write(K.cursor, cursor); keep();
  return changed;
}

async function pullAudit(db) {
  const { data, error } = await client.from('audit').select('id, ts, user_name, action, detail').order('ts', { ascending: false }).limit(300);
  if (error || !data) return;
  const have = new Set(db.audit.map((a) => a.id));
  data.forEach((a) => { if (!have.has(a.id)) db.audit.push({ id: a.id, ts: a.ts, user: a.user_name, action: a.action, detail: a.detail }); });
  db.audit.sort((a, b) => (a.ts < b.ts ? 1 : -1)); db.audit = db.audit.slice(0, 500);
}

const isDenied = (e) => e && (e.code === '42501' || /row-level security|permission denied/i.test(e.message || ''));
async function push() {
  const entries = Object.entries(outbox);
  let forceFull = false;
  for (let i = 0; i < entries.length; i += 200) {
    const chunk = entries.slice(i, i + 200);
    const { error } = await client.from('records').upsert(chunk.map(([, r]) => r), { onConflict: 'collection,id' });
    if (!error) { chunk.forEach(([k, r]) => { if (outbox[k] === r) delete outbox[k]; }); keep(); continue; }
    if (!isDenied(error)) throw error;
    for (const [k, r] of chunk) { // find the records this role may not change
      const { error: e1 } = await client.from('records').upsert(r, { onConflict: 'collection,id' });
      if (e1 && !isDenied(e1)) throw e1;
      if (e1) { status.denied.push(r.data.name || r.data.number || r.data.title || r.collection); delete shadow[k]; forceFull = true; }
      if (outbox[k] === r) delete outbox[k];
    }
    keep();
  }
  if (auditOut.length) {
    const batch = auditOut.slice(0, 200);
    const { error } = await client.from('audit').upsert(batch.map((a) => ({ id: a.id, ts: a.ts, user_name: a.user, action: String(a.action).slice(0, 60), detail: String(a.detail || '').slice(0, 500) })), { onConflict: 'id', ignoreDuplicates: true });
    if (!error || isDenied(error)) { auditOut = auditOut.slice(batch.length); keep(); } else throw error;
  }
  return forceFull;
}

let running = null; let timer = null; let auditTick = 0;
function schedule(ms) { clearTimeout(timer); timer = setTimeout(() => syncNow(), ms); }
export async function syncNow({ full = false } = {}) {
  if (running) return running;
  if (!navigator.onLine) { emit({ state: 'offline' }); return false; }
  running = (async () => {
    emit({ state: 'syncing' });
    try {
      const { data } = await client.auth.getSession();
      if (!data.session) { emit({ state: 'offline' }); return false; }
      const again = await push();
      let changed = await pull(full || again);
      const db = getDb(); const role = profile()?.role;
      if (db && ['Admin', 'Accountant'].includes(role) && (full || auditTick++ % 4 === 0)) { await pullAudit(db); }
      if (changed && db) onPulled(db);
      emit({ state: 'synced', last: new Date().toISOString() });
      return changed;
    } catch (e) {
      emit({ state: navigator.onLine ? 'error' : 'offline' });
      return false;
    } finally { running = null; }
  })();
  return running;
}

export function start(dbGetter, pulled) {
  getDb = dbGetter; onPulled = pulled;
  setInterval(() => syncNow(), 30000);
  addEventListener('online', () => syncNow());
  addEventListener('offline', () => emit({ state: 'offline' }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  emit({ state: navigator.onLine ? 'idle' : 'offline' });
}
export const pendingCount = () => Object.keys(outbox).length + auditOut.length;
