// Generic list + form screen for customers, suppliers, catalogue, staff, certificates and recurring costs.
import { list, inScope, save, remove, get, data, company } from '../core/store.js';
import { formGrid, readCompanies, validate, table } from '../core/form.js';
import { modal, toast, shake, confirmBox, dropdown } from '../core/ui.js';
import { formData, esc, addDays, today, money, fdate, sum } from '../core/util.js';
import { invoiceBalance, docTotals, toZMW } from '../core/calc.js';
import { letterhead, printHTML } from '../core/docs.js';
import { head, defaultCo } from './kit.js';
import { SCHEMAS } from './schemas.js';

export function render(el, { page }) {
  const S = SCHEMAS[page];
  let q = '';
  el.innerHTML = `${head(S.title, S.sub, `${page === 'items' ? '<button class="btn ghost" id="plist">Print price list</button>' : ''}<button class="btn" id="add">＋ Add ${S.one}</button>`)}
    <datalist id="brand-list">${[...new Set(list('items').map((i) => i.brand).filter(Boolean).concat((list('brands') || []).map((b) => b.name)))].map((b) => `<option value="${esc(b)}">`).join('')}</datalist>
    <div class="filters"><input id="q" type="search" placeholder="Search ${esc(S.title.toLowerCase())}" aria-label="Search"></div>
    <section class="card pad" id="t"></section>`;
  const rows = () => list(page).filter(inScope).filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  const draw = () => {
    el.querySelector('#t').innerHTML = table([...S.cols, { key: () => '<span class="link-btn">⋯</span>', label: '', html: true, cls: 'act' }], rows(),
      { rowAttr: (r) => `data-open="${r.id}"`, emptyText: `No ${S.title.toLowerCase()} yet. Add your first ${S.one}.` });
  };
  el.querySelector('#q').addEventListener('input', (e) => { q = e.target.value; draw(); });
  el.querySelector('#add').onclick = () => edit({});
  el.querySelector('#plist')?.addEventListener('click', () => priceList());
  el.querySelector('#t').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-open]'); if (!tr) return;
    const rec = get(page, tr.dataset.open);
    const items = [{ label: 'Edit', run: () => edit(rec) }];
    if (page === 'customers') items.push({ label: 'Print customer statement', run: () => statement(rec) });
    if (page === 'items') items.push({ label: 'Adjust stock', run: () => adjust(rec) });
    if (page === 'compliance') items.push({ label: 'Renew (enter new dates)', run: () => edit(rec) });
    if (page === 'recurring') items.push({ label: 'Record this cost now', run: () => recordRecurring(rec) });
    items.push({ label: 'Delete', run: async () => { if (await confirmBox(`Delete ${rec.name || rec.desc}?`)) { remove(page, rec.id, S.one); toast('Deleted'); draw(); } } });
    dropdown(e.target.closest('td') || tr, items);
  });

  function edit(rec) {
    const base = rec.id ? rec : { company: defaultCo(), companies: [defaultCo()], currency: 'ZMW', active: true };
    const dlg = modal({ title: rec.id ? `Edit ${S.one}` : `New ${S.one}`, body: formGrid(S.fields, base), wide: S.fields.length > 8,
      actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save</button>' });
    dlg.querySelector('#ok').addEventListener('click', (e) => {
      const f = dlg.querySelector('form');
      if (!validate(f, shake)) { e.preventDefault(); return; }
      const v = formData(f);
      Object.keys(v).filter((k) => k.startsWith('co_')).forEach((k) => delete v[k]);
      if (S.fields.some((x) => x.type === 'companies')) { v.companies = readCompanies(f); if (!v.companies.length) { e.preventDefault(); shake(f.querySelector('fieldset'), 'Tick at least one company'); return; } }
      save(page, { ...rec, ...v }, S.one);
      toast(`${S.one[0].toUpperCase() + S.one.slice(1)} saved`);
      draw();
    });
  }
  function adjust(it) {
    const dlg = modal({ title: `Adjust stock: ${it.name}`, body: formGrid([{ name: 'change', label: 'Add (+) or remove (−) quantity', type: 'number', required: true }, { name: 'why', label: 'Reason', placeholder: 'Delivery received, damaged, count correction' }]),
      actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Update stock</button>' });
    dlg.querySelector('#ok').addEventListener('click', () => { const v = formData(dlg.querySelector('form')); save('items', { id: it.id, stock: (+it.stock || 0) + (+v.change || 0) }, `Stock (${v.why || 'adjustment'})`); toast('Stock updated'); draw(); });
  }
  function recordRecurring(r) {
    save('expenses', { company: r.company, date: today(), category: r.category, desc: r.desc, amount: r.amount, currency: r.currency, method: 'Bank transfer', supplier: '', ref: 'Recurring' }, 'Expense');
    const n = new Date(r.next + 'T00:00:00'); n.setMonth(n.getMonth() + 1);
    save('recurring', { id: r.id, next: n.toISOString().slice(0, 10) }, 'Recurring cost');
    toast(`${r.desc} recorded in expenses and books. Next due ${fdate(n.toISOString().slice(0, 10))}`); draw();
  }
  draw();
}

export function priceList(brand = '') {
  const brands = [...new Set(list('items').map((i) => i.brand).filter(Boolean))];
  const dlg = modal({ title: 'Print a price list', body: formGrid([{ name: 'company', label: 'Letterhead', type: 'select', options: data().companies.map((c) => [c.id, c.short]), default: data().settings.scope === 'all' ? 'rbx' : data().settings.scope },
    { name: 'brand', label: 'Brand', type: 'select', options: [['', 'All brands'], ...brands.map((b) => [b, b])], default: brand }]),
  actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Preview</button>' });
  dlg.querySelector('#ok').addEventListener('click', () => {
    const v = formData(dlg.querySelector('form')); const co = company(v.company);
    const rows = list('items').filter((i) => i.company === co.id && (!v.brand || i.brand === v.brand) && i.category !== 'Materials').sort((a, b) => (a.name > b.name ? 1 : -1));
    printHTML(letterhead(co, `<p>${v.brand ? `Products from ${esc(v.brand)}` : 'Our current products'}, ${fdate(today())}. Prices in Kwacha, subject to stock and confirmed on quotation.</p>
      <table class="lines"><thead><tr><th>Code</th><th>Product</th><th>Unit</th><th class="r">Price</th></tr></thead><tbody>${rows.map((i) => `<tr><td>${esc(i.sku || '')}</td><td>${esc(i.name)}</td><td>${esc(i.unit || '')}</td><td class="r">${i.price ? money(i.price) : 'On request'}</td></tr>`).join('') || '<tr><td colspan="4">No products</td></tr>'}</tbody></table>`, 'Price List'));
  });
}

function statement(c) {
  const co = company(data().settings.scope === 'all' ? (c.companies || ['rbx'])[0] : data().settings.scope);
  const inv = list('documents').filter((d) => d.type === 'invoice' && d.partyId === c.id && d.company === co.id && d.status !== 'draft');
  const rows = inv.map((d) => `<tr><td>${fdate(d.date)}</td><td>${esc(d.number)}</td><td class="r">${money(docTotals(d).total, d.currency)}</td><td class="r">${money(invoiceBalance(d), d.currency)}</td></tr>`).join('');
  const total = sum(inv, (d) => toZMW(invoiceBalance(d), d.currency));
  printHTML(letterhead(co, `<div class="meta"><div><span class="k">Statement for</span><b>${esc(c.name)}</b></div><div class="meta-r"><span><i>Date</i>${fdate(today())}</span></div></div>
    <table class="lines"><thead><tr><th>Date</th><th>Invoice</th><th class="r">Amount</th><th class="r">Balance</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No invoices</td></tr>'}</tbody></table>
    <div class="totals"><span class="grand">Total outstanding</span><b class="grand">${money(total)}</b></div>`, 'Customer Statement'));
}
export { addDays };
