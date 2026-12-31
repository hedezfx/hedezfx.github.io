// Settings: company details for letterheads, money and tax rates, payroll rates, users & roles,
// backup and restore, and the activity log.
import { data, persist, exportJSON, importJSON, log } from '../core/store.js';
import { isAdmin, currentUser, signOut } from '../core/auth.js';
import { users, myPassword } from './settings-users.js';
import { formGrid, table } from '../core/form.js';
import { toast, confirmBox, offerFile } from '../core/ui.js';
import { formData, esc, today } from '../core/util.js';
import { head } from './kit.js';

export function render(el, { args }) {
  let tab = args[0] || 'companies';
  const admin = isAdmin(); const books = admin || currentUser()?.role === 'Accountant';
  const draw = () => {
    const tabs = [...(admin ? [['companies', 'Companies']] : []), ...(books ? [['money', 'Money & tax'], ['payroll', 'Payroll rates']] : []), ...(admin ? [['users', 'Users & roles']] : []), ['password', 'My password'], ...(books ? [['backup', 'Backup'], ['log', 'Activity log']] : [])];
    if (!tabs.some(([k]) => k === tab)) tab = tabs[0][0];
    el.innerHTML = `${head('Settings', `Signed in as ${currentUser()?.name} (${currentUser()?.role}).`, '<button class="btn ghost" id="out">Sign out</button>')}
      <div class="filters"><div class="seg" id="tabs">${tabs.map(([k, l]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div></div><section id="body"></section>`;
    el.querySelector('#out').onclick = signOut;
    el.querySelector('#tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); } };
    ({ companies, money, payroll, users, password: myPassword, backup, log: logView })[tab](el.querySelector('#body'), draw);
  };
  draw();
}

function companies(box, redraw) {
  const d = data();
  box.innerHTML = `<div class="dash-grid">${d.companies.map((c) => `<form class="card pad" data-c="${c.id}" novalidate><div class="card-h"><img src="${c.logo}" alt="" class="set-logo"><button class="btn sm" type="submit">Save ${esc(c.short)}</button></div>${formGrid([
    { name: 'name', label: 'Registered name', full: true }, { name: 'address', label: 'Address', full: true }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' },
    { name: 'regNo', label: 'Registration' }, { name: 'tpin', label: 'TPIN' }, { name: 'bank', label: 'Bank details (printed on documents)', full: true },
    { name: 'footer', label: 'Letterhead footer line', full: true }, { name: 'prefix', label: 'Document prefix' }, { name: 'color', label: 'Brand colour', type: 'color' }, { name: 'ink', label: 'Dark colour', type: 'color' }], c)}</form>`).join('')}</div>`;
  box.querySelectorAll('form').forEach((f) => f.addEventListener('submit', (e) => { e.preventDefault(); const c = d.companies.find((x) => x.id === f.dataset.c); Object.assign(c, formData(f)); log('Updated', `Company details: ${c.short}`); persist(); toast(`${c.short} details saved. Letterheads updated.`); }));
}
function money(box) {
  const s = data().settings;
  box.innerHTML = `<form class="card pad" novalidate>${formGrid([{ name: 'usd', label: 'Kwacha per US dollar', type: 'number', hint: 'Used to add up USD and ZMW in reports. Update it when the rate moves.' }, { name: 'vat', label: 'VAT rate %', type: 'number' }], { usd: s.fx.USD, vat: s.vatRate })}<button class="btn" style="margin-top:14px">Save</button></form>`;
  box.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = formData(e.target); s.fx.USD = +v.usd || s.fx.USD; s.vatRate = +v.vat || 0; log('Updated', 'Exchange rate and VAT'); persist(); toast('Saved'); };
}
function payroll(box) {
  const p = data().settings.payroll;
  box.innerHTML = `<form class="card pad" novalidate><p class="note" style="margin-bottom:14px">Defaults are the 2026 rates. The 2027 Budget proposes PAYE changes from January 2027, so check with ZRA and update these when they are final.</p>${formGrid([
    { name: 'b1', label: '0% band up to (K/month)', type: 'number' }, { name: 'b2', label: '20% band up to', type: 'number' }, { name: 'b3', label: '30% band up to', type: 'number' }, { name: 'top', label: 'Top rate % above that', type: 'number' },
    { name: 'napsaCeiling', label: 'NAPSA earnings ceiling (K/month)', type: 'number' }, { name: 'napsaRate', label: 'NAPSA % each side', type: 'number' }, { name: 'nhimaRate', label: 'NHIMA % of basic each side', type: 'number' }, { name: 'sdlRate', label: 'Skills levy % (employer)', type: 'number' }],
  { b1: p.bands[0][0], b2: p.bands[1][0], b3: p.bands[2][0], top: p.bands[3][1] * 100, napsaCeiling: p.napsaCeiling, napsaRate: p.napsaRate * 100, nhimaRate: p.nhimaRate * 100, sdlRate: p.sdlRate * 100 })}<button class="btn" style="margin-top:14px">Save rates</button></form>`;
  box.querySelector('form').onsubmit = (e) => { e.preventDefault(); const v = formData(e.target);
    p.bands = [[v.b1, 0], [v.b2, 0.2], [v.b3, 0.3], [null, v.top / 100]]; p.napsaCeiling = v.napsaCeiling; p.napsaRate = v.napsaRate / 100; p.nhimaRate = v.nhimaRate / 100; p.sdlRate = v.sdlRate / 100;
    log('Updated', 'Payroll rates'); persist(); toast('Payroll rates saved'); };
}
function backup(box) {
  const admin = isAdmin();
  box.innerHTML = `<section class="card pad"><div class="card-h"><h2>Backup and restore</h2></div><p>Everything is kept on the live database and a copy stays on each device for working offline. Download a backup each month as an extra safety copy.</p>
    <div class="row-btns" style="margin-top:14px"><button class="btn" id="dl">Download backup</button>${admin ? '<label class="btn ghost">Restore from file<input type="file" id="up" accept=".json,application/json" hidden></label>' : ''}</div></section>`;
  box.querySelector('#dl').onclick = () => offerFile(`ribbox-mulaz-backup-${today()}.json`, exportJSON(), 'application/json', 'A full backup of the records you can see. Keep it somewhere safe.');
  box.querySelector('#up')?.addEventListener('change', async (e) => { const file = e.target.files[0]; if (!file) return; if (file.size > 15e6) { toast('That file is too large to be a backup', 'err'); return; }
    if (!(await confirmBox('Restore this backup? It replaces the records for everyone, on every device.', 'Restore for everyone'))) return;
    try { importJSON(await file.text()); toast('Backup restored. Sending it to the server…'); } catch (err) { toast(err.message || 'Could not read that file', 'err'); } });
}
function logView(box) {
  box.innerHTML = `<section class="card pad">${table([{ key: (a) => new Date(a.ts).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }), label: 'When' }, { key: 'user', label: 'Who' }, { key: 'action', label: 'Action' }, { key: 'detail', label: 'Detail' }], data().audit.slice(0, 200))}</section>`;
}
