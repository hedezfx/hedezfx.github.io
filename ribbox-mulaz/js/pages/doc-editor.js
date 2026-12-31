// Create or edit a quotation, invoice, credit note, delivery note or purchase order.
import { list, get, save, remove, nextNumber, company, data } from '../core/store.js';
import { docTotals } from '../core/calc.js';
import { renderDoc, printHTML, TITLES } from '../core/docs.js';
import { field } from '../core/form.js';
import { toast, shake, swapText, confirmBox } from '../core/ui.js';
import { money, esc, today, addDays, uid } from '../core/util.js';
import { head, coOptions, defaultCo } from './kit.js';
import { docActions } from './doc-actions.js';

const TERMS = {
  quote: 'Prices valid for 30 days. Delivery time confirmed on order.', invoice: 'Payment due within 30 days of invoice date.',
  credit: '', delivery: 'Goods received in good order and condition.', po: 'Please confirm delivery date and quote our PO number on your invoice.',
};

export function render(el, { args }) {
  const [type, id] = args;
  const isNew = !id || id === 'new';
  const co = defaultCo();
  const d = isNew ? { id: uid('doc'), company: co, type, number: '', date: today(), due: addDays(today(), 30), partyId: '', currency: 'ZMW', vat: false, ref: '',
    status: 'draft', lines: [{ itemId: '', desc: '', qty: 1, price: 0, disc: 0 }], notes: '', terms: TERMS[type] } : structuredClone(get('documents', id));
  if (!d) { el.innerHTML = '<p>Document not found.</p>'; return; }
  const parties = () => (type === 'po' ? list('suppliers') : list('customers')).filter((p) => !p.companies || p.companies.includes(d.company));
  const items = () => list('items').filter((i) => i.company === d.company);

  el.innerHTML = `${head(isNew ? `New ${TITLES[type].toLowerCase()}` : `${TITLES[type]} ${d.number}`, isNew ? 'The number is given when you save.' : `Last saved on this device`,
    `<a class="btn ghost" href="#${type === 'delivery' ? 'deliveries' : type + 's'}">Back</a>${isNew ? '' : '<button class="btn ghost" id="del">Delete</button>'}<button class="btn" id="save"><span class="swap">Save</span></button>`)}
  <div class="editor">
    <form class="card pad ed-main" id="f" novalidate>
      <div class="grid-form">
        <div class="fld full"><label>Which company is this ${TITLES[type].toLowerCase()} from?</label><div class="co-pick">${data().companies.map((c) => `<label style="--c:${c.color}"><input type="radio" name="company" value="${c.id}"${c.id === d.company ? ' checked' : ''}><img src="${c.logo}" alt="${esc(c.short)}"></label>`).join('')}</div></div>
        <div id="party-wrap">${field({ name: 'partyId', label: type === 'po' ? 'Supplier' : 'Customer', type: 'select', blank: true, options: () => parties().map((p) => [p.id, p.name]), required: true }, d.partyId)}</div>
        ${field({ name: 'date', label: 'Date', type: 'date', required: true }, d.date)}
        ${type !== 'delivery' ? field({ name: 'due', label: type === 'quote' ? 'Valid until' : type === 'po' ? 'Deliver by' : 'Due date', type: 'date' }, d.due) : ''}
        ${field({ name: 'currency', label: 'Currency', type: 'select', options: [['ZMW', 'Kwacha (ZMW)'], ['USD', 'US dollar (USD)']] }, d.currency)}
        ${field({ name: 'ref', label: 'Reference', placeholder: 'Tender no., LPO, order no.' }, d.ref)}
        ${type !== 'delivery' ? field({ name: 'vat', label: `Add VAT (${data().settings.vatRate}%)`, type: 'check' }, d.vat) : ''}
      </div>
      <h3 class="ed-h">Items</h3>
      <div class="lines-ed" id="lines"></div>
      <button type="button" class="btn ghost sm" id="add">＋ Add line</button>
      <div class="grid-form" style="margin-top:18px">${field({ name: 'terms', label: 'Terms', type: 'textarea', full: true, rows: 2 }, d.terms)}${field({ name: 'notes', label: 'Notes', type: 'textarea', full: true, rows: 2 }, d.notes)}</div>
    </form>
    <aside class="ed-side"><div class="grad-card"><span class="dt-k">Total</span><b class="ed-total" id="tot"></b><div id="totrows" class="ed-rows"></div>${isNew ? '' : '<div class="dt-act" id="acts"></div>'}</div>
      <div class="card pad mini-preview"><span class="dt-k">Letterhead</span><img src="${company(d.company).logo}" alt="" id="pv-logo"><small id="pv-name">${esc(company(d.company).name)}</small></div></aside>
  </div>
  <datalist id="item-list">${items().map((i) => `<option value="${esc(i.name)}">`).join('')}</datalist>`;

  const f = el.querySelector('#f');
  const drawLines = () => {
    el.querySelector('#lines').innerHTML = `<div class="ln ln-h"><span>Description</span><span>Qty</span>${type !== 'delivery' ? '<span>Unit price</span><span>Disc %</span><span class="r">Amount</span>' : ''}<span></span></div>` + d.lines.map((l, i) => `<div class="ln" data-i="${i}">
      <input name="desc" list="item-list" value="${esc(l.desc)}" placeholder="Item or service" aria-label="Description">
      <input name="qty" type="number" step="any" value="${esc(l.qty)}" aria-label="Quantity">
      ${type !== 'delivery' ? `<input name="price" type="number" step="any" value="${esc(l.price)}" aria-label="Unit price"><input name="disc" type="number" step="any" value="${esc(l.disc || '')}" placeholder="0" aria-label="Discount"><b class="r">${money(l.qty * l.price * (1 - (l.disc || 0) / 100), d.currency)}</b>` : ''}
      <button type="button" class="icon-btn sm-x" aria-label="Remove line">×</button></div>`).join('');
  };
  const totals = () => {
    const t = docTotals(d);
    el.querySelector('#tot').textContent = money(t.total, d.currency);
    el.querySelector('#totrows').innerHTML = `<span>Subtotal</span><b>${money(t.sub, d.currency)}</b>${d.vat ? `<span>VAT</span><b>${money(t.vat, d.currency)}</b>` : ''}<span>Lines</span><b>${d.lines.length}</b>`;
  };
  const syncHead = () => {
    const v = Object.fromEntries(new FormData(f));
    Object.assign(d, { company: v.company, partyId: v.partyId, date: v.date, due: v.due || '', currency: v.currency, ref: v.ref, terms: v.terms, notes: v.notes, vat: !!f.elements.vat?.checked });
  };

  el.querySelector('#lines').addEventListener('input', (e) => {
    const row = e.target.closest('.ln'); if (!row) return;
    const l = d.lines[row.dataset.i]; const k = e.target.name;
    l[k] = k === 'desc' ? e.target.value : Number(e.target.value) || 0;
    if (k === 'desc') { const it = items().find((x) => x.name === e.target.value); if (it) { l.itemId = it.id; l.price = type === 'po' ? it.cost : it.price; drawLines(); } }
    const amt = row.querySelector('b.r'); if (amt) amt.textContent = money(l.qty * l.price * (1 - (l.disc || 0) / 100), d.currency);
    totals();
  });
  el.querySelector('#lines').addEventListener('click', (e) => { if (e.target.closest('.sm-x')) { d.lines.splice(e.target.closest('.ln').dataset.i, 1); if (!d.lines.length) d.lines.push({ desc: '', qty: 1, price: 0 }); drawLines(); totals(); } });
  el.querySelector('#add').onclick = () => { d.lines.push({ itemId: '', desc: '', qty: 1, price: 0, disc: 0 }); drawLines(); el.querySelector('.ln:last-child input').focus(); };
  f.addEventListener('change', (e) => {
    syncHead();
    if (e.target.name === 'company') {
      el.querySelector('#party-wrap').innerHTML = field({ name: 'partyId', label: type === 'po' ? 'Supplier' : 'Customer', type: 'select', blank: true, options: () => parties().map((p) => [p.id, p.name]), required: true }, '');
      el.querySelector('#pv-logo').src = company(d.company).logo; el.querySelector('#pv-name').textContent = company(d.company).name;
      el.querySelector('#item-list').innerHTML = items().map((i) => `<option value="${esc(i.name)}">`).join('');
    }
    totals();
  });

  el.querySelector('#save').onclick = (e) => {
    syncHead();
    const btn = e.currentTarget;
    if (!d.partyId) { shake(el.querySelector('#party-wrap .fld'), `Choose a ${type === 'po' ? 'supplier' : 'customer'}`); return; }
    if (!d.lines.some((l) => l.desc)) { shake(el.querySelector('#lines'), 'Add at least one item'); return; }
    d.lines = d.lines.filter((l) => l.desc);
    if (!d.number) d.number = nextNumber(d.company, type);
    swapText(btn, 'Saving…');
    save('documents', d, TITLES[type]);
    setTimeout(() => { swapText(btn, 'Saved'); toast(`${TITLES[type]} ${d.number} saved`); }, 260);
    setTimeout(() => { if (isNew) location.hash = `#doc-${type}-${d.id}`; else swapText(btn, 'Save'); }, 1100);
  };
  el.querySelector('#del')?.addEventListener('click', async () => { if (await confirmBox(`Delete ${d.number}? This cannot be undone.`)) { remove('documents', d.id, TITLES[type]); toast('Deleted'); history.back(); } });
  if (!isNew) docActions(el.querySelector('#acts'), get('documents', d.id), () => {});
  drawLines(); totals();
}
export { renderDoc, printHTML };
