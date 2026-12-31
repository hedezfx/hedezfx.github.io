// Reports: compare the two companies, sales by customer, aged debtors, VAT, tenders, costs.
import { list, inScope, data, company, get } from '../core/store.js';
import { docTotals, toZMW, invoiceBalance } from '../core/calc.js';
import { profitAndLoss } from '../core/ledger.js';
import { table } from '../core/form.js';
import { printHTML, letterhead } from '../core/docs.js';
import { money, esc, today, sum, daysFromToday, fdate } from '../core/util.js';
import { head, stat, popAll } from './kit.js';

export function render(el) {
  const y0 = today().slice(0, 4) + '-01-01';
  const inv = list('documents').filter((d) => d.type === 'invoice' && d.status !== 'draft' && inScope(d));
  const compare = data().companies.map((c) => {
    const ci = list('documents').filter((d) => d.type === 'invoice' && d.status !== 'draft' && d.company === c.id && d.date >= y0);
    const sales = sum(ci, (d) => toZMW(docTotals(d).total, d.currency));
    const costs = sum(list('expenses').filter((e) => e.company === c.id && e.date >= y0), (e) => toZMW(e.amount, e.currency)) + sum(list('bills').filter((b) => b.company === c.id && b.date >= y0), (b) => toZMW(b.amount, b.currency));
    return { c, sales, costs };
  });
  const maxv = Math.max(1, ...compare.flatMap((x) => [x.sales, x.costs]));
  const byCust = {}; inv.forEach((d) => { const n = get('customers', d.partyId)?.name || '—'; byCust[n] = (byCust[n] || 0) + toZMW(docTotals(d).total, d.currency); });
  const aged = inv.filter((d) => invoiceBalance(d) > 0).map((d) => { const late = -daysFromToday(d.due || d.date); return { n: d.number, cust: get('customers', d.partyId)?.name, bal: toZMW(invoiceBalance(d), d.currency), b: late <= 0 ? 'Not due' : late <= 30 ? '1–30 days' : late <= 60 ? '31–60 days' : late <= 90 ? '61–90 days' : '90+ days' }; });
  const buckets = ['Not due', '1–30 days', '31–60 days', '61–90 days', '90+ days'].map((b) => ({ b, v: sum(aged.filter((a) => a.b === b), (a) => a.bal) }));
  const vatOut = sum(inv.filter((d) => d.vat && d.date >= y0), (d) => toZMW(docTotals(d).vat, d.currency));
  const tenders = list('tenders').filter(inScope); const decided = tenders.filter((t) => ['awarded', 'lost'].includes(t.status));
  const pl = profitAndLoss(y0, today());

  el.innerHTML = `${head('Reports', `Year to date, from ${fdate(y0)}.`, '<button class="btn ghost" id="print">Print summary</button>')}
  <section class="stats">${stat('Sales this year', money(sum(compare, (x) => x.sales)), 'Both companies')}${stat('Profit this year', money(pl.profit), 'From the books', pl.profit < 0 ? 'bad' : 'good')}
    ${stat('VAT charged', money(vatOut), 'On invoices with VAT')}${stat('Tender win rate', decided.length ? Math.round((decided.filter((t) => t.status === 'awarded').length / decided.length) * 100) + '%' : '—', `${decided.length} decided`)}</section>
  <div class="dash-grid">
    <section class="card pad wide"><div class="card-h"><h2>Ribbox vs Mulaz</h2><div class="legend"><span style="--c:var(--accent)">Sales</span><span style="--c:#9AA6B6">Costs</span></div></div>
      <div class="compare">${compare.map((x) => `<div class="cmp"><img src="${x.c.logo}" alt="${esc(x.c.short)}"><div class="cmp-bars"><i style="--w:${(x.sales / maxv) * 100}%;--c:${x.c.color}"><span>${money(x.sales)}</span></i><i style="--w:${(x.costs / maxv) * 100}%;--c:#9AA6B6"><span>${money(x.costs)}</span></i></div></div>`).join('')}</div></section>
    <section class="card pad"><div class="card-h"><h2>Who owes, by age</h2></div>${buckets.map((b) => `<div class="pipe"><span>${b.b}</span><i style="--w:${Math.max(3, (b.v / Math.max(1, ...buckets.map((x) => x.v))) * 100)}%"></i><b>${money(b.v)}</b></div>`).join('')}</section>
    <section class="card pad"><div class="card-h"><h2>Top customers</h2></div>${table([{ key: 0, label: 'Customer' }, { key: (r) => money(r[1]), label: 'Sales', cls: 'r' }], Object.entries(byCust).sort((a, b) => b[1] - a[1]).slice(0, 8))}</section>
    <section class="card pad wide"><div class="card-h"><h2>Costs by type, this year</h2></div>${table([{ key: 'name', label: 'Cost' }, { key: 'amount', label: 'Amount', fmt: 'zmw', cls: 'r' }], pl.expenses.sort((a, b) => b.amount - a.amount))}</section>
  </div>`;
  popAll(el);
  el.querySelector('#print').onclick = () => {
    const c = data().settings.scope === 'all' ? data().companies[0] : company(data().settings.scope);
    printHTML(letterhead(c, `<table class="lines"><thead><tr><th>Company</th><th class="r">Sales</th><th class="r">Costs</th></tr></thead><tbody>${compare.map((x) => `<tr><td>${esc(x.c.name)}</td><td class="r">${money(x.sales)}</td><td class="r">${money(x.costs)}</td></tr>`).join('')}</tbody></table>
      <div class="totals"><span>Profit (books)</span><b>${money(pl.profit)}</b><span>VAT charged</span><b>${money(vatOut)}</b></div>`, `Management Summary ${today().slice(0, 4)}`));
  };
}
