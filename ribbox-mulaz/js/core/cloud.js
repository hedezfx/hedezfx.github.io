// Sign-in and worker profiles on the live database. The signed-in profile is kept on the
// device so the system still opens without internet after the first sign-in.
import { SUPABASE_URL, SUPABASE_KEY, LOGIN_DOMAIN } from './config.js';

export const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'rm-auth', detectSessionInUrl: false },
});

const PKEY = 'rm-profile';
const LOCAL_KEYS = ['rm-live-data', 'rm-shadow', 'rm-outbox', 'rm-cursor', 'rm-audit-out', PKEY];
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };

let prof = read(PKEY);
export const profile = () => prof;

// Phone numbers become a private login name, so workers without email can sign in.
export function loginEmail(v) {
  const s = String(v || '').trim().toLowerCase();
  return /^\+?[\d\s-]{9,16}$/.test(s) ? `${s.replace(/\D/g, '')}@${LOGIN_DOMAIN}` : s;
}
export const shownLogin = (email) => (email || '').endsWith('@' + LOGIN_DOMAIN) ? '+' + email.split('@')[0] : email;

export function clearDevice() { LOCAL_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch { /* blocked */ } }); prof = null; }

async function fetchProfile(id) {
  const { data, error } = await client.from('profiles').select('id, name, email, role, companies, active').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

const tries = { n: 0, until: 0 };
export async function signIn(login, password) {
  if (Date.now() < tries.until) return { ok: false, msg: `Too many tries. Wait ${Math.ceil((tries.until - Date.now()) / 1000)} seconds.` };
  if (!navigator.onLine) return { ok: false, msg: 'No internet. You need a connection to sign in.' };
  const { data, error } = await client.auth.signInWithPassword({ email: loginEmail(login), password });
  if (error) {
    tries.n += 1; if (tries.n >= 5) { tries.until = Date.now() + 60000; tries.n = 0; }
    const msg = /invalid login/i.test(error.message) ? 'Wrong email, phone or password.' : /banned/i.test(error.message) ? 'This account is turned off. Ask the admin.' : /fetch|network/i.test(error.message) ? 'No internet. Try again when you are connected.' : 'Could not sign in. Try again.';
    return { ok: false, msg };
  }
  tries.n = 0;
  let p = null;
  try { p = await fetchProfile(data.user.id); } catch { /* handled below */ }
  if (!p || !p.active) { await client.auth.signOut(); return { ok: false, msg: 'This account has no access. Ask the admin.' }; }
  const fresh = !prof || prof.id !== p.id;
  if (fresh) clearDevice(); // start clean: nobody else's data stays on this device
  prof = p; write(PKEY, p);
  return { ok: true, user: p, fresh };
}

// Called in the background: picks up role changes, and signs out disabled accounts.
export async function refreshProfile() {
  if (!prof || !navigator.onLine) return prof;
  const { data } = await client.auth.getSession();
  if (!data.session) return prof;
  try {
    const p = await fetchProfile(prof.id);
    if (!p || !p.active) { forcedOut('Your account was turned off by the admin.'); return null; }
    const changed = JSON.stringify(p) !== JSON.stringify(prof);
    prof = p; write(PKEY, p);
    return changed ? 'changed' : prof;
  } catch { return prof; }
}

let onForcedOut = () => {};
export const whenForcedOut = (f) => { onForcedOut = f; };
function forcedOut(msg) { client.auth.signOut().catch(() => {}); clearDevice(); onForcedOut(msg); }
client.auth.onAuthStateChange((evt) => { if (evt === 'SIGNED_OUT' && prof) forcedOut('You were signed out. Please sign in again.'); });

export async function signOut() { const p = prof; prof = null; clearDevice(); if (p) await client.auth.signOut().catch(() => {}); }

export async function hasSession() { const { data } = await client.auth.getSession(); return !!data.session; }

// Account management goes through the server function, which holds the admin key.
export async function manage(body) {
  const { data, error } = await client.functions.invoke('manage-users', { body });
  if (error) {
    let msg = 'Could not reach the server. Check the internet.';
    try { const j = await error.context.json(); if (j?.error) msg = j.error; } catch { /* keep default */ }
    return { ok: false, msg };
  }
  return { ok: true, ...data };
}

export async function listProfiles() {
  const { data, error } = await client.from('profiles').select('id, name, email, role, companies, active, created_at').order('created_at');
  if (error) throw error;
  return data;
}
export async function updateProfile(id, patch) {
  const { error } = await client.from('profiles').update(patch).eq('id', id);
  if (error) throw error;
}
export async function changePassword(password) {
  const { error } = await client.auth.updateUser({ password });
  if (error) throw error;
}
