// App shell: side navigation, company switcher, global search and the router.
import { load, data, setScope, onChange, memoryOnly, persistPulled, isEmpty, seedLive } from './core/store.js';
import * as sync from './core/sync.js';
import { refreshProfile, whenForcedOut } from './core/cloud.js';
import { esc, $, $$, debounce } from './core/util.js';
import { NAV, ICON } from './nav.js';
import { searchAll } from './pages/search.js';
import { currentUser, can, allowedCompanies, signOut, isAdmin } from './core/auth.js';
import { showSignIn } from './pages/signin.js';
import { dropdown, toast } from './core/ui.js';

const navFor = () => NAV.map((g) => ({ ...g, items: g.items.filter((it) => can(it.id)) })).filter((g) => g.items.length);

const pages = {
  dashboard: () => import('./pages/dashboard.js'), calendar: () => import('./pages/calendar.js'),
  quotes: () => import('./pages/documents.js'), invoices: () => import('./pages/documents.js'), credits: () => import('./pages/documents.js'),
  deliveries: () => import('./pages/documents.js'), pos: () => import('./pages/documents.js'), doc: () => import('./pages/doc-editor.js'),
  receipts: () => import('./pages/receipts.js'), bills: () => import('./pages/bills.js'), expenses: () => import('./pages/expenses.js'),
  customers: () => import('./pages/records.js'), suppliers: () => import('./pages/records.js'), items: () => import('./pages/records.js'),
  staff: () => import('./pages/records.js'), compliance: () => import('./pages/records.js'), recurring: () => import('./pages/records.js'),
  tenders: () => import('./pages/tenders.js'), brands: () => import('./pages/brands.js'), tender: () => import('./pages/tender-detail.js'), jobs: () => import('./pages/jobs.js'),
  payroll: () => import('./pages/payroll.js'), leave: () => import('./pages/leave.js'), books: () => import('./pages/books.js'),
  reports: () => import('./pages/reports.js'), letters: () => import('./pages/letters.js'), settings: () => import('./pages/settings.js'),
};

function groupOf(id) { return navFor().find((g) => g.items.some((it) => it.id === id)) || navFor()[0]; }

function shell() {
  const d = data();
  document.body.dataset.scope = d.settings.scope;
  const initials = d.settings.user.name.split(' ').map((w) => w[0]).slice(0, 2).join('');
  $('#topnav').innerHTML = navFor().map((g) => `<a href="#${g.items[0].id}" data-g="${esc(g.label)}"><span>${esc(g.short || g.label)}</span></a>`).join('') + '<i class="tn-pill"></i>';
  $('#drawer').innerHTML = `<div class="drawer-head"><b>Menu</b><button class="icon-btn" id="drawer-x" aria-label="Close menu"><svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>` + navFor().map((g) => `<div class="nav-group"><span class="nav-label">${esc(g.label)}</span>${g.items.map((it) =>
      `<a href="#${it.id}" data-id="${it.id}" class="nav-link"><svg class="ic" viewBox="0 0 24 24">${ICON[it.icon]}</svg><span>${esc(it.label)}</span></a>`).join('')}</div>`).join('') + '<small class="credit">Developed by iSell · Powered by M&amp;P Developers</small>';
  $('#drawer-x').onclick = () => document.body.classList.remove('nav-open');
  $('#avatar').textContent = initials;
  $('#avatar').onclick = (e) => dropdown(e.currentTarget, [{ label: `${currentUser().name} · ${currentUser().role}`, run: () => {} }, { label: 'Settings', run: () => { location.hash = '#settings'; } }, { label: 'Sign out', run: signOut }]);
  renderSwitcher();
}

function renderSub(key) {
  const id = key === 'doc' ? (location.hash.replace(/^#\/?/, '').split(/[-/]/)[1] || 'invoice') + 's' : key === 'tender' ? 'tenders' : key;
  const fixed = { quotes: 'quotes', invoices: 'invoices', credits: 'credits', deliverys: 'deliveries', pos: 'pos' }[id] || id;
  const g = groupOf(fixed);
  $$('#topnav a').forEach((a) => a.classList.toggle('on', a.dataset.g === g.label));
  const on = $('#topnav a.on'); const pill = $('#topnav .tn-pill');
  if (on && pill) { pill.style.transform = `translateX(${on.offsetLeft}px)`; pill.style.width = on.offsetWidth + 'px'; }
  $('#subnav').innerHTML = g.items.length > 1 ? g.items.map((it) => `<a href="#${it.id}" class="${it.id === fixed ? 'on' : ''}"><svg class="ic" viewBox="0 0 24 24">${ICON[it.icon]}</svg>${esc(it.label)}</a>`).join('') : '';
  $$('.nav-link').forEach((a) => a.classList.toggle('active', a.dataset.id === fixed));
}

function renderSwitcher() {
  const d = data();
  const allowed = allowedCompanies();
  if (!allowed.includes(d.settings.scope) && !(d.settings.scope === 'all' && allowed.length > 1)) { d.settings.scope = allowed.length > 1 ? 'all' : allowed[0]; document.body.dataset.scope = d.settings.scope; }
  const opts = [...(allowed.length > 1 ? [['all', 'Both companies']] : []), ...d.companies.filter((c) => allowed.includes(c.id)).map((c) => [c.id, c.short])];
  $('#switcher').innerHTML = opts.map(([id, label]) => `<button data-s="${id}" class="${d.settings.scope === id ? 'on' : ''}" aria-label="${esc(label)}">${id === 'all' ? `<span>${esc(label)}</span>` : `<img src="${d.companies.find((c) => c.id === id).logo}" alt="${esc(label)}">`}</button>`).join('') + '<i class="pill-bg"></i>';
  movePill();
  $$('#switcher button').forEach((b) => b.onclick = () => { setScope(b.dataset.s); document.body.dataset.scope = b.dataset.s; renderSwitcher(); route(); });
}
function movePill() {
  const on = $('#switcher .on'); const bg = $('#switcher .pill-bg');
  if (on && bg) { bg.style.transform = `translateX(${on.offsetLeft - 4}px)`; bg.style.width = on.offsetWidth + 'px'; }
}

let current = '';
export async function route(quiet = false) {
  const [id = 'dashboard', ...rest] = location.hash.replace(/^#\/?/, '').split(/[-/]/);
  let key = pages[id] ? id : 'dashboard';
  if (!can(key)) { key = 'dashboard'; if (id && id !== 'dashboard') setTimeout(() => import('./core/ui.js').then((m) => m.toast('Your role cannot open that screen', 'err')), 50); }
  renderSub(key);
  document.body.classList.remove('nav-open');
  const main = $('#main');
  const y = scrollY;
  if (!quiet && current !== location.hash) { main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); current = location.hash; }
  const mod = await pages[key]();
  main.innerHTML = '';
  mod.render(main, { page: key, args: rest });
  if (quiet) { scrollTo({ top: y }); return; }
  main.focus({ preventScroll: true });
  scrollTo({ top: 0 });
}

function search() {
  const box = $('#search'); const out = $('#search-out');
  const run = debounce(() => {
    const q = box.value.trim();
    if (q.length < 2) { out.hidden = true; return; }
    const hits = searchAll(q);
    out.hidden = false;
    out.innerHTML = hits.length ? hits.slice(0, 12).map((h, i) => `<a href="${h.href}" style="--i:${i}"><b>${esc(h.title)}</b><span>${esc(h.kind)} · ${esc(h.sub)}</span></a>`).join('') : '<p class="muted">No matches</p>';
  }, 160);
  box.addEventListener('input', run);
  out.addEventListener('click', () => { out.hidden = true; box.value = ''; });
  $('#search-clear').onclick = () => {
    const words = box.value.split(/(\s+)/);
    const ghost = $('#search-ghost'); ghost.innerHTML = words.map((w, i) => `<span style="--i:${i}">${esc(w)}</span>`).join('');
    ghost.classList.add('go'); box.value = ''; out.hidden = true; box.focus();
    setTimeout(() => { ghost.classList.remove('go'); ghost.innerHTML = ''; }, 520);
  };
}

// Changes from other devices: redraw the screen unless someone is typing or editing.
let booted = false; let pendingRender = false;
const EDIT_PAGES = ['doc', 'tender', 'settings'];
function editing() {
  const a = document.activeElement; const key = location.hash.replace(/^#\/?/, '').split(/[-/]/)[0];
  return !!document.querySelector('dialog[open]') || EDIT_PAGES.includes(key) || (a && $('#main').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName));
}
function softRefresh() { if (!booted) return; if (editing()) { pendingRender = true; return; } pendingRender = false; renderSwitcher(); route(true); }
function onPulled() { persistPulled(); softRefresh(); }

function showStatus(st) {
  const n = st.waiting; const el = $('#saved'); if (!el) return;
  const text = memoryOnly ? 'This device is full: changes are not being kept'
    : st.state === 'syncing' ? 'Saving…'
    : st.state === 'offline' ? (n ? `Offline · ${n} change${n === 1 ? '' : 's'} kept on this device` : 'Offline · working from this device')
    : st.state === 'error' ? 'Could not reach the server · trying again'
    : n ? `${n} change${n === 1 ? '' : 's'} waiting` : 'All changes saved';
  el.textContent = text; el.dataset.state = st.state;
  if (st.denied.length) { toast(`Your role cannot change: ${st.denied.slice(0, 3).join(', ')}. It was put back.`, 'err'); st.denied.length = 0; }
}

function waitCard(text, retry) {
  const w = document.createElement('div'); w.className = 'signin';
  w.innerHTML = `<div class="si-card"><div class="si-logos"><img src="assets/ribbox_dark.png" alt="Ribbox"><img src="assets/mulaz_dark.png" alt="Mulaz WoodCraft"></div><p class="si-msg">${retry ? esc(text) : `<span class="shimmer-text">${esc(text)}</span>`}</p>${retry ? '<button class="btn" id="again">Try again</button>' : ''}</div>`;
  document.body.appendChild(w); if (retry) w.querySelector('#again').onclick = () => location.reload();
  return w;
}

function boot() {
  shell();
  search();
  route();
  booted = true;
}
async function start(r) {
  if (r?.fresh) load();
  const u = currentUser();
  data().settings.user = { name: u.name, role: u.role };
  sync.onStatus(showStatus);
  sync.start(() => data(), onPulled);
  if (!sync.hasSynced()) {
    const card = waitCard('Getting your data…');
    await sync.syncNow({ full: true });
    card.remove();
    if (!sync.hasSynced()) { waitCard('Connect to the internet once so this device can load your records.', true); return; }
  }
  if (isEmpty()) {
    if (isAdmin()) { seedLive(); toast('System set up with both companies. Add your workers in Settings.'); }
    else { waitCard('The admin has not finished setting up the system yet. Try again later.', true); return; }
  }
  boot();
  refreshProfile().then((p) => { if (p === 'changed') { shell(); route(true); } });
}

load();
whenForcedOut((msg) => { try { sessionStorage.setItem('rm-notice', msg); } catch { /* blocked */ } location.reload(); });
$('#menu-btn').onclick = () => document.body.classList.toggle('nav-open');
$('#scrim').onclick = () => document.body.classList.remove('nav-open');
addEventListener('hashchange', () => { pendingRender = false; route(); });
document.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !editing()) softRefresh(); }, 300));
addEventListener('resize', () => { movePill(); renderSub(location.hash.replace(/^#\/?/, '').split(/[-/]/)[0] || 'dashboard'); });
onChange(() => showStatus(sync.status));
let notice = ''; try { notice = sessionStorage.getItem('rm-notice') || ''; sessionStorage.removeItem('rm-notice'); } catch { /* blocked */ }
if (currentUser()) start(); else showSignIn(start, notice);
