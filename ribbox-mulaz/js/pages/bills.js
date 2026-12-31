// Supplier bills: what each company owes, when it is due, and part or full payments.
import { list, inScope, save, remove, get, data } from '../core/store.js';
import { formGrid, validate, table } from '../core/form.js';
import { modal, toast, shake, confirmBox, dropdown, confetti } from '../core/ui.js';
import { formData, today, addDays, sum, money, daysFromToday } from '../core/util.js';
import { billBalance, billPaid, toZMW } from '../core/calc.js';
import { head, stat, coChip, coOptions, defaultCo, popAll } from './kit.js';
import { categoryField, wireSmartCategory, photoField, readPhoto } from './money-forms.js';

const st = (b) => { const bal = billBalance(b); if (bal <= 0) return '<span class="badge green">Paid</span>'; const d = daysFromToday(b.due); return d < 0 ? `<span class="badge red">Overdue ${-d}d</span>` : billPaid(b) > 0 ? '<span class="badge amber">Part paid</span>' : `<span class="badge blue">Due in ${d}d</span>`; };

export function render(el) {
  let show = 'unpaid';
  const all = () => list('bills').filter(inScope).sort((a, b) => (a.due < b.due ? -1 : 1));
  const unpaid = all().filter((b) => billBalance(b) > 0);
  el.innerHTML = `${head('Bills to pay', 'Supplier invoices and what is still owed. Payments go into the books automatically.', '<button class="btn" id="add">＋ Add bill</button>')}
    <section class="stats">${stat('Still to pay', money(sum(unpaid, (b) => toZMW(billBalance(b), b.currency))), `${unpaid.length} bills`)}
      ${stat('Overdue', money(sum(unpaid.filter((b) => daysFromToday(b.due) < 0), (b) => toZMW(billBalance(b), b.currency))), 'Pay these first', unpaid.some((b) => daysFromToday(b.due) < 0) ? 'warn' : '')}
      ${stat('Due in 7 days', money(sum(unpaid.filter((b) => daysFromToday(b.due) >= 0 && daysFromToday(b.due) <= 7), (b) => toZMW(billBalance(b), b.currency))), 'Plan your cash')}</section>
    <div class="filters"><div class="seg" id="seg"><button data-s="unpaid" class="on">Unpaid</button><button data-s="all">All bills</button></div></div>
    <section class="card pad" id="t"></section>`;
  popAll(el);
  const draw = () => { el.querySelector('#t').innerHTML = table([
    { key: 'due', label: 'Due', fmt: 'date' }, { key: (r) => get('suppliers', r.supplierId)?.name || '—', label: 'Supplier' }, { key: 'desc', label: 'For' },
    { key: (r) => coChip(r.company), label: 'Company', html: true }, { key: 'amount', label: 'Amount', fmt: 'money', cls: 'r' }, { key: (r) => money(billBalance(r), r.currency), label: 'Balance', cls: 'r' }, { key: st, label: 'Status', html: true }],
  all().filter((b) => show === 'all' || billBalance(b) > 0), { rowAttr: (r) => `data-open="${r.id}"`, emptyText: 'No bills waiting. Nice.' }); };
  el.querySelector('#seg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; show = b.dataset.s; el.querySelectorAll('#seg button').forEach((x) => x.classList.toggle('on', x === b)); draw(); };
  el.querySelector('#add').onclick = () => edit({});
  el.querySelector('#t').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-open]'); if (!tr) return; const b = get('bills', tr.dataset.open);
    dropdown(tr.querySelector('td:last-child'), [...(billBalance(b) > 0 ? [{ label: 'Pay this bill', run: () => pay(b) }] : []), { label: 'Edit', run: () => edit(b) },
      ...(b.photo ? [{ label: 'View bill photo', run: () => modal({ title: b.desc, body: `<img src="${b.photo}" class="snap-big" alt="Bill photo">` }) }] : []),
      { label: 'Delete', run: async () => { if (await confirmBox('Delete this bill and its payments?')) { remove('bills', b.id, 'Bill'); draw(); } } }]);
  });
  function edit(rec) {
    const v0 = rec.id ? rec : { company: defaultCo(), date: today(), due: addDays(today(), 30), currency: 'ZMW' };
    const dlg = modal({ title: rec.id ? 'Edit bill' : 'Add a bill', wide: true, body: `${formGrid([
      { name: 'company', label: 'Company', type: 'select', options: coOptions }, { name: 'supplierId', label: 'Supplier', type: 'select', blank: true, required: true, options: () => list('suppliers').map((s) => [s.id, s.name]) },
      { name: 'ref', label: 'Their invoice number' }, { name: 'desc', label: 'What is it for?', required: true }, { name: 'date', label: 'Bill date', type: 'date' }, { name: 'due', label: 'Due date', type: 'date', required: true },
      { name: 'amount', label: 'Amount', type: 'number', required: true }, { name: 'currency', label: 'Currency', type: 'select', options: ['ZMW', 'USD'] }], v0)}<div class="grid-form" style="margin-top:14px">${categoryField(v0.category || 'Cost of sales')}${photoField()}</div>`,
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save bill</button>' });
    const f = dlg.querySelector('form'); wireSmartCategory(f);
    dlg.querySelector('#ok').addEventListener('click', async (e) => {
      e.preventDefault(); if (!validate(f, shake)) return;
      const v = formData(f); const photo = await readPhoto(f);
      save('bills', { payments: [], ...rec, ...v, ...(photo ? { photo } : {}) }, 'Bill'); dlg.close(); toast('Bill saved'); draw();
    });
  }
  function pay(b) {
    const dlg = modal({ title: `Pay ${get('suppliers', b.supplierId)?.name || 'supplier'}`, body: formGrid([
      { name: 'date', label: 'Date paid', type: 'date', default: today() }, { name: 'amount', label: `Amount (${b.currency})`, type: 'number', default: billBalance(b), required: true },
      { name: 'method', label: 'Paid by', type: 'select', options: ['Bank transfer', 'Cash', 'Mobile money', 'Cheque'] }]),
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Record payment</button>' });
    dlg.querySelector('#ok').addEventListener('click', (e) => {
      const v = formData(dlg.querySelector('form'));
      if (!(v.amount > 0)) { e.preventDefault(); shake(dlg.querySelector('[name=amount]').closest('.fld'), 'Enter the amount paid'); return; }
      save('bills', { id: b.id, payments: [...(b.payments || []), v] }, 'Bill payment'); confetti(e.currentTarget); toast(billBalance(get('bills', b.id)) <= 0 ? 'Bill fully paid' : 'Part payment recorded'); draw();
    });
  }
  draw();
}
export { data };
