// Brands & authorisations: partner manufacturers, their authorisation letters for tenders,
// products in the catalogue and where each letter is used.
import { list, inScope, save, get, remove } from '../core/store.js';
import { formGrid, validate } from '../core/form.js';
import { modal, toast, shake, dropdown, confirmBox } from '../core/ui.js';
import { formData, esc, fdate, daysFromToday, today } from '../core/util.js';
import { head, stat, coChip, coOptions, defaultCo, popAll, tilt } from './kit.js';
import { priceList } from './records.js';

const FIELDS = [{ name: 'company', label: 'Company', type: 'select', options: coOptions }, { name: 'name', label: 'Brand / manufacturer', required: true }, { name: 'country', label: 'Country' },
  { name: 'supplies', label: 'What they make', full: true }, { name: 'status', label: 'Our status', type: 'select', options: ['Authorised distributor', 'Exclusive distributor', 'Supplier', 'Talks ongoing'] },
  { name: 'territory', label: 'Territory', placeholder: 'e.g. Zambia' }, { name: 'since', label: 'Authorised since', type: 'date' }, { name: 'expires', label: 'Authorisation expires', type: 'date', hint: 'Leave blank if open-ended' }];

export function render(el) {
  const brands = () => (list('brands') || []).filter(inScope);
  const auth = brands().filter((b) => /distributor/i.test(b.status));
  const noLetter = brands().filter((b) => !b.letterId);
  el.innerHTML = `${head('Brands & authorisations', 'The manufacturers you supply, and the authorisation letters tenders ask for.', '<button class="btn" id="add">＋ Add brand</button>')}
    <section class="stats">${stat('Partner brands', String(brands().length), 'In the catalogue')}${stat('Authorised distributor for', String(auth.length), auth.map((b) => esc(b.name.split(' ')[0])).join(', ') || 'None yet')}
      ${stat('Without a letter on file', String(noLetter.length), 'Ask them for a manufacturer’s authorisation', noLetter.length ? 'warn' : '')}</section>
    <section class="brand-grid">${brands().map((b, i) => card(b, i)).join('') || '<p class="muted">No brands yet.</p>'}</section>`;
  popAll(el); tilt(el);
  el.querySelector('#add').onclick = () => edit({});
  el.querySelector('.brand-grid').addEventListener('click', (e) => {
    const c = e.target.closest('[data-id]'); if (!c) return; const b = get('brands', c.dataset.id);
    dropdown(e.target.closest('.card') || c, [{ label: 'Edit brand', run: () => edit(b) }, { label: b.letterId ? 'Update authorisation letter' : 'Add authorisation letter', run: () => letter(b) },
      { label: 'Print price list for this brand', run: () => priceList(b.name) }, { label: 'See products', run: () => { location.hash = '#items'; } },
      { label: 'Delete brand', run: async () => { if (await confirmBox(`Delete ${b.name}? Its products stay in the catalogue.`)) { remove('brands', b.id, 'Brand'); render(el); } } }]);
  });

  function edit(rec) {
    const dlg = modal({ title: rec.id ? `Edit ${rec.name}` : 'Add a brand', wide: true, body: formGrid(FIELDS, rec.id ? rec : { company: defaultCo(), status: 'Supplier' }),
      actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save</button>' });
    dlg.querySelector('#ok').addEventListener('click', (e) => { const f = dlg.querySelector('form'); if (!validate(f, shake)) { e.preventDefault(); return; } save('brands', { letterId: '', ...rec, ...formData(f) }, 'Brand'); toast('Brand saved'); render(el); });
  }
  function letter(b) {
    const k = b.letterId && get('compliance', b.letterId);
    const dlg = modal({ title: `Authorisation letter from ${b.name}`, body: formGrid([{ name: 'ref', label: 'Letter reference or wording', placeholder: 'e.g. Authorized Distributor, Zambia' },
      { name: 'issued', label: 'Date of letter', type: 'date', required: true }, { name: 'expires', label: 'Valid until', type: 'date', hint: 'Some letters are for one tender only' },
      { name: 'addressOk', label: 'Shows our current address?', type: 'select', options: [['', 'Not checked yet'], ['yes', 'Yes'], ['no', 'No, old address']] }], k || { issued: today() }) + '<p class="note">The letter is added to Certificates and ticked automatically on every tender checklist that asks for a manufacturer’s authorisation.</p>',
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save letter</button>' });
    dlg.querySelector('#ok').addEventListener('click', (e) => { const f = dlg.querySelector('form'); if (!validate(f, shake)) { e.preventDefault(); return; }
      const v = formData(f);
      const rec = save('compliance', { ...(k || {}), company: b.company, name: `Letter of Authorization (${b.name.split(' ')[0]})`, issuer: b.name, ...v }, 'Authorisation letter');
      save('brands', { id: b.id, letterId: rec.id, since: b.since || v.issued, expires: v.expires || b.expires }, 'Brand');
      list('tenders').filter((t) => t.company === b.company).forEach((t) => (t.docs || []).forEach((d) => { if (/Manufacturer/i.test(d.name) && !d.complianceId) { d.complianceId = rec.id; save('tenders', { id: t.id, docs: t.docs }, 'Tender documents'); } }));
      toast('Letter saved and linked to tender checklists'); render(el); });
  }
}

function card(b, i) {
  const k = b.letterId && get('compliance', b.letterId);
  const items = list('items').filter((x) => x.brand === b.name);
  const priced = items.filter((x) => x.price > 0).length;
  const used = list('tenders').filter((t) => (t.docs || []).some((d) => d.complianceId && d.complianceId === b.letterId)).length;
  const d = k && k.expires ? daysFromToday(k.expires) : null;
  return `<article class="card pad brand-card tilt list-item" style="--i:${i}" data-id="${b.id}">
    <div class="bc-top">${coChip(b.company)}<span class="badge ${/distributor/i.test(b.status) ? 'green' : b.status === 'Talks ongoing' ? 'amber' : 'blue'}">${esc(b.status)}</span></div>
    <h3>${esc(b.name)}</h3><small class="muted">${esc(b.country || '')}</small><p>${esc(b.supplies || '')}</p>
    <div class="bc-letter ${k ? (d != null && d < 0 ? 'bad' : k.addressOk === 'no' ? 'warn' : 'ok') : 'none'}">${k ? `<b>Authorisation letter on file</b><span>${fdate(k.issued)}${b.territory ? ' · ' + esc(b.territory) : ''}${d != null ? (d < 0 ? ' · expired' : ` · ${d} days left`) : ''}${k.addressOk === 'no' ? ' · shows old address' : ''}</span>` : '<b>No authorisation letter</b><span>Tenders often ask for one. Tap to add it.</span>'}</div>
    <div class="bc-foot"><span><b>${items.length}</b> product${items.length === 1 ? '' : 's'}${items.length ? ` · ${priced} priced` : ''}</span><span><b>${used}</b> tender${used === 1 ? '' : 's'} use${used === 1 ? 's' : ''} the letter</span></div></article>`;
}
