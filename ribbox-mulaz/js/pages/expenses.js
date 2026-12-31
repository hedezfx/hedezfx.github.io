// Expenses paid on the spot. Each one posts to the books automatically.
import { list, inScope, save, remove, get, company } from '../core/store.js';
import { formGrid, validate, table } from '../core/form.js';
import { modal, toast, shake, confirmBox, dropdown, successCheck } from '../core/ui.js';
import { formData, today, sum, money, esc } from '../core/util.js';
import { toZMW } from '../core/calc.js';
import { head, stat, coChip, coOptions, defaultCo, popAll } from './kit.js';
import { categoryField, wireSmartCategory, photoField, readPhoto } from './money-forms.js';

export function render(el) {
  let cat = '';
  const rows = () => list('expenses').filter(inScope).filter((e) => !cat || e.category === cat).sort((a, b) => (a.date < b.date ? 1 : -1));
  const m = today().slice(0, 7);
  const month = list('expenses').filter(inScope).filter((e) => e.date.startsWith(m));
  const byCat = {}; month.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + toZMW(e.amount, e.currency); });
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  el.innerHTML = `${head('Expenses', 'Costs paid on the spot. Every entry goes straight into the books.', '<button class="btn" id="add">＋ Record expense</button>')}
    <section class="stats">${stat('Spent this month', money(sum(month, (e) => toZMW(e.amount, e.currency))), `${month.length} expenses`)}${stat('Biggest cost this month', top ? money(top[1]) : '—', top ? esc(top[0]) : '')}${stat('With receipt photo', `${list('expenses').filter(inScope).filter((e) => e.photo).length}`, 'Proof kept for the accountant')}</section>
    <div class="filters"><span class="lbl">Category</span><select id="cat"><option value="">All categories</option>${[...new Set(list('expenses').map((e) => e.category))].map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
    <section class="card pad" id="t"></section>`;
  popAll(el);
  const draw = () => { el.querySelector('#t').innerHTML = table([
    { key: 'date', label: 'Date', fmt: 'date' }, { key: 'desc', label: 'Description' }, { key: (r) => coChip(r.company), label: 'Company', html: true },
    { key: 'category', label: 'Category' }, { key: 'method', label: 'Paid by' }, { key: (r) => (r.photo ? '📎' : ''), label: '', cls: 'r' }, { key: 'amount', label: 'Amount', fmt: 'money', cls: 'r' }],
  rows(), { rowAttr: (r) => `data-open="${r.id}"`, emptyText: 'No expenses recorded yet.' }); };
  el.querySelector('#cat').onchange = (e) => { cat = e.target.value; draw(); };
  el.querySelector('#add').onclick = () => edit({});
  el.querySelector('#t').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-open]'); if (!tr) return; const r = get('expenses', tr.dataset.open);
    dropdown(tr.querySelector('td:last-child'), [{ label: 'Edit', run: () => edit(r) }, ...(r.photo ? [{ label: 'View receipt photo', run: () => modal({ title: r.desc, body: `<img src="${r.photo}" alt="Receipt photo" class="snap-big">` }) }] : []),
      { label: 'Delete', run: async () => { if (await confirmBox('Delete this expense? It will also leave the books.')) { remove('expenses', r.id, 'Expense'); draw(); } } }]);
  });
  function edit(rec) {
    const v0 = rec.id ? rec : { company: defaultCo(), date: today(), currency: 'ZMW', method: 'Cash' };
    const dlg = modal({ title: rec.id ? 'Edit expense' : 'Record expense', wide: true, body: `${formGrid([
      { name: 'company', label: 'Company', type: 'select', options: coOptions }, { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'desc', label: 'What was it for?', required: true, placeholder: 'e.g. ZESCO units for the workshop' }, { name: 'amount', label: 'Amount', type: 'number', required: true },
      { name: 'currency', label: 'Currency', type: 'select', options: ['ZMW', 'USD'] }, { name: 'method', label: 'Paid by', type: 'select', options: ['Cash', 'Bank transfer', 'Mobile money', 'Card', 'Cheque'] },
      { name: 'supplier', label: 'Paid to' }, { name: 'ref', label: 'Receipt number' }], v0)}<div class="grid-form" style="margin-top:14px">${categoryField(v0.category)}${photoField()}</div>`,
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save expense</button>' });
    const f = dlg.querySelector('form'); wireSmartCategory(f);
    dlg.querySelector('#ok').addEventListener('click', async (e) => {
      e.preventDefault();
      if (!validate(f, shake)) return;
      const v = formData(f); delete v.f_photo;
      const photo = await readPhoto(f);
      save('expenses', { ...rec, ...v, ...(photo ? { photo } : {}) }, 'Expense');
      dlg.close(); toast(`Expense saved and posted to ${company(v.company).short}’s books`); draw();
    });
  }
  draw();
}
export { successCheck };
