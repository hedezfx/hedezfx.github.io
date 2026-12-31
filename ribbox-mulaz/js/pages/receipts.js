// Money received. Receipts against invoices reduce what the customer owes; others count as other income.
import { list, inScope, save, get, nextNumber, remove } from '../core/store.js';
import { formGrid, validate, table } from '../core/form.js';
import { modal, toast, shake, dropdown, confirmBox, confetti } from '../core/ui.js';
import { formData, today, sum, money } from '../core/util.js';
import { invoiceBalance, toZMW } from '../core/calc.js';
import { renderReceipt, printHTML } from '../core/docs.js';
import { head, stat, coChip, coOptions, defaultCo, popAll } from './kit.js';

export function render(el) {
  const rows = () => list('receipts').filter(inScope).sort((a, b) => (a.date < b.date ? 1 : -1));
  const m = today().slice(0, 7);
  el.innerHTML = `${head('Receipts', 'Every payment received, printed on the right letterhead.', '<button class="btn" id="add">＋ New receipt</button>')}
    <section class="stats">${stat('Received this month', money(sum(rows().filter((r) => r.date.startsWith(m)), (r) => toZMW(r.amount, r.currency))), 'All methods')}
      ${stat('Receipts issued', String(rows().length), 'Both companies')}</section>
    <section class="card pad" id="t"></section>`;
  popAll(el);
  const draw = () => { el.querySelector('#t').innerHTML = table([
    { key: 'date', label: 'Date', fmt: 'date' }, { key: 'number', label: 'Receipt' }, { key: (r) => get('customers', r.partyId)?.name || r.payer || '—', label: 'From' },
    { key: (r) => coChip(r.company), label: 'Company', html: true }, { key: (r) => (r.invoiceId ? get('documents', r.invoiceId)?.number : 'Other income'), label: 'For' },
    { key: 'method', label: 'Method' }, { key: 'amount', label: 'Amount', fmt: 'money', cls: 'r' }], rows(), { rowAttr: (r) => `data-open="${r.id}"`, emptyText: 'No receipts yet.' }); };
  el.querySelector('#t').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-open]'); if (!tr) return; const r = get('receipts', tr.dataset.open);
    dropdown(tr.querySelector('td:last-child'), [{ label: 'Print receipt', run: () => printHTML(renderReceipt(r)) },
      { label: 'Delete', run: async () => { if (await confirmBox(`Delete receipt ${r.number}?`)) { remove('receipts', r.id, 'Receipt'); draw(); } } }]);
  });
  el.querySelector('#add').onclick = () => {
    const co = defaultCo();
    const open = () => list('documents').filter((d) => d.type === 'invoice' && d.status !== 'draft' && invoiceBalance(d) > 0);
    const dlg = modal({ title: 'New receipt', body: formGrid([
      { name: 'company', label: 'Company', type: 'select', options: coOptions, default: co },
      { name: 'invoiceId', label: 'Against invoice', type: 'select', blank: true, options: () => open().map((d) => [d.id, `${d.number} · ${get('customers', d.partyId)?.name} · ${money(invoiceBalance(d), d.currency)}`]), hint: 'Leave blank for a payment without an invoice' },
      { name: 'payer', label: 'Received from (if no invoice)' }, { name: 'date', label: 'Date', type: 'date', default: today() },
      { name: 'amount', label: 'Amount', type: 'number', required: true }, { name: 'currency', label: 'Currency', type: 'select', options: ['ZMW', 'USD'] },
      { name: 'method', label: 'Method', type: 'select', options: ['Bank transfer', 'Cash', 'Mobile money', 'Cheque', 'Card'] }, { name: 'ref', label: 'Reference' }]),
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save and print</button>' });
    const f = dlg.querySelector('form');
    f.elements.invoiceId.onchange = () => { const inv = get('documents', f.elements.invoiceId.value); if (inv) { f.elements.amount.value = invoiceBalance(inv); f.elements.currency.value = inv.currency; f.elements.company.value = inv.company; } };
    dlg.querySelector('#ok').addEventListener('click', (e) => {
      if (!validate(f, shake)) { e.preventDefault(); return; }
      const v = formData(f); const inv = v.invoiceId && get('documents', v.invoiceId);
      const r = save('receipts', { ...v, company: inv ? inv.company : v.company, partyId: inv ? inv.partyId : '', number: nextNumber(inv ? inv.company : v.company, 'receipt') }, 'Receipt');
      confetti(e.currentTarget); toast(`Receipt ${r.number} saved`); draw(); setTimeout(() => printHTML(renderReceipt(r)), 500);
    });
  };
  draw();
}
