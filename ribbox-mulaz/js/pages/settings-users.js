// Settings tabs that talk to the server: worker accounts (admin) and "My password" (everyone).
import { ROLES, listUsers, createUser, resetPassword, setActive, updateUser, currentUser, changeMyPassword } from '../core/auth.js';
import { shownLogin } from '../core/cloud.js';
import { formGrid, readCompanies, validate, table } from '../core/form.js';
import { modal, toast, shake, dropdown, skeleton, successCheck } from '../core/ui.js';
import { formData, esc } from '../core/util.js';
import { coChip } from './kit.js';

const offline = () => { if (navigator.onLine) return false; toast('You need internet to manage accounts', 'err'); return true; };
const pwField = (name, label) => ({ name, label, type: 'password', required: true, hint: 'At least 10 characters. Give it to the worker privately; they can change it in Settings.' });

export async function users(box, redraw) {
  box.innerHTML = `<section class="card pad">${skeleton(5)}</section>`;
  let rows = [];
  try { rows = await listUsers(); } catch { box.innerHTML = '<section class="card pad"><p>Could not load accounts. Check the internet and open this tab again.</p></section>'; return; }
  box.innerHTML = `<section class="card pad"><div class="card-h"><h2>Worker accounts</h2><button class="btn sm" id="add">＋ Create account</button></div>
    ${table([{ key: 'name', label: 'Name' }, { key: (u) => shownLogin(u.email), label: 'Signs in with' }, { key: 'role', label: 'Role' }, { key: (u) => u.companies.map(coChip).join(' '), label: 'Companies', html: true },
      { key: (u) => (u.active ? '<span class="badge green">Active</span>' : '<span class="badge grey">Turned off</span>'), label: 'Status', html: true }], rows, { rowAttr: (u) => `data-open="${u.id}"` })}</section>
    <section class="card pad" style="margin-top:14px"><div class="card-h"><h2>What each role can open</h2></div><div class="roles">${Object.entries(ROLES).map(([, r]) => `<div><b>${esc(r.label)}</b><small>${r.pages === '*' ? 'Every screen, plus users and settings' : r.pages.filter((p) => !['doc', 'tender'].includes(p)).join(', ')}</small></div>`).join('')}</div>
    <p class="note" style="margin-top:12px">The database checks these rules on every save, so a worker cannot see salaries or another company's records even with technical tricks.</p></section>`;
  box.querySelector('#add').onclick = () => edit({});
  box.querySelector('tbody')?.addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-open]'); if (!tr) return; const u = rows.find((x) => x.id === tr.dataset.open);
    dropdown(tr.querySelector('td:last-child'), [{ label: 'Edit role and companies', run: () => edit(u) }, { label: 'Set a new password', run: () => reset(u) },
      { label: u.active ? 'Turn off account' : 'Turn on account', run: () => toggle(u) }]);
  });

  async function toggle(u) {
    if (offline()) return;
    if (u.id === currentUser().id) { toast('You cannot turn off your own account', 'err'); return; }
    const r = await setActive(u.id, !u.active);
    if (!r.ok) { toast(r.msg, 'err'); return; }
    toast(`${u.name} ${u.active ? 'turned off' : 'turned on'}`); redraw();
  }
  function reset(u) {
    const dlg = modal({ title: `New password for ${u.name}`, body: formGrid([pwField('pw', 'New password')]), actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok"><span class="swap">Save password</span></button>' });
    dlg.querySelector('#ok').addEventListener('click', async (e) => {
      e.preventDefault(); if (offline()) return;
      const f = dlg.querySelector('form'); const pw = f.elements.pw.value;
      if (pw.length < 10) { shake(f.querySelector('.fld'), 'Use at least 10 characters'); return; }
      const r = await resetPassword(u.id, pw);
      if (!r.ok) { shake(f.querySelector('.fld'), r.msg); return; }
      dlg.close(); toast('Password changed. Tell them privately.');
    });
  }
  function edit(u) {
    const isNew = !u.id;
    const fields = [{ name: 'name', label: 'Full name', required: true }, ...(isNew ? [{ name: 'email', label: 'Email or phone number', required: true, hint: 'They sign in with this.' }] : []),
      { name: 'role', label: 'Role', type: 'select', options: Object.entries(ROLES).map(([k, r]) => [k, r.label]) }, { name: 'companies', label: 'Can work on', type: 'companies' }, ...(isNew ? [pwField('password', 'Starting password')] : [])];
    const dlg = modal({ title: isNew ? 'Create a worker account' : `Edit ${u.name}`, body: formGrid(fields, isNew ? { role: 'Sales', companies: ['rbx'] } : u),
      actions: `<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok"><span class="swap">${isNew ? 'Create account' : 'Save'}</span></button>` });
    dlg.querySelector('#ok').addEventListener('click', async (e) => {
      e.preventDefault(); if (offline()) return;
      const f = dlg.querySelector('form'); if (!validate(f, shake)) return;
      const v = formData(f); v.companies = readCompanies(f);
      if (!v.companies.length) { shake(f.querySelector('fieldset'), 'Pick at least one company'); return; }
      const btn = dlg.querySelector('#ok'); btn.disabled = true;
      if (isNew) {
        if ((v.password || '').length < 10) { btn.disabled = false; shake(f.elements.password.closest('.fld'), 'Use at least 10 characters'); return; }
        const r = await createUser({ name: v.name, email: v.email, password: v.password, role: v.role, companies: v.companies });
        btn.disabled = false;
        if (!r.ok) { shake(f.querySelector('.fld'), r.msg); return; }
        dlg.close(); toast(`Account ready. ${v.name} signs in with ${shownLogin(r.email)}.`); redraw(); return;
      }
      if (u.id === currentUser().id && v.role !== 'Admin') { btn.disabled = false; toast('Keep your own account as Admin', 'err'); return; }
      try { await updateUser(u.id, { name: v.name, role: v.role, companies: v.companies }); } catch { btn.disabled = false; toast('Could not save. Check the internet.', 'err'); return; }
      dlg.close(); toast('Account saved'); redraw();
    });
  }
}

export function myPassword(box) {
  box.innerHTML = `<form class="card pad" novalidate><div class="card-h"><h2>Change my password</h2></div>${formGrid([{ name: 'pw', label: 'New password', type: 'password', required: true, hint: 'At least 10 characters.' }, { name: 'pw2', label: 'Repeat it', type: 'password', required: true }])}
    <p class="si-msg" id="pmsg" aria-live="polite"></p><button class="btn" style="margin-top:8px">Change password</button></form>`;
  const f = box.querySelector('form');
  f.onsubmit = async (e) => {
    e.preventDefault(); if (offline()) return;
    const pw = f.elements.pw.value;
    if (pw.length < 10) { shake(f.elements.pw.closest('.fld'), 'Use at least 10 characters'); return; }
    if (pw !== f.elements.pw2.value) { shake(f.elements.pw2.closest('.fld'), 'The two passwords do not match'); return; }
    try { await changeMyPassword(pw); f.reset(); box.querySelector('#pmsg').innerHTML = `${successCheck(24)} Password changed`; } catch (err) { shake(f.elements.pw.closest('.fld'), /same|different/i.test(err.message) ? 'Choose a password you have not used here' : 'Could not change it. Try again.'); }
  };
}
