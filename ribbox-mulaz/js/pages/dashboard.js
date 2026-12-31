import { data, list, inScope, company } from '../core/store.js';
import { docTotals, toZMW, invoiceBalance, billBalance } from '../core/calc.js';
import { cashPosition, profitAndLoss } from '../core/ledger.js';
import { alerts, deadlines } from '../core/alerts.js';
import { money, esc, today, fdate, sum } from '../core/util.js';
import { head, stat, popAll, linkMore, coChip, tilt } from './kit.js';
import { can } from '../core/auth.js';

const monthStart = () => today().slice(0, 8) + '01';

function salesByMonth() {
  const months = [];
  const t = new Date();
  for (let i = 5; i >= 0; i--) { const d = new Date(t.getFullYear(), t.getMonth() - i, 1); months.push(d.toISOString().slice(0, 7)); }
  return months.map((m) => ({ m, v: data().companies.map((c) => sum(list('documents').filter((d) => d.type === 'invoice' && d.status !== 'draft' && d.company === c.id && inScope(d) && d.date.startsWith(m)), (d) => toZMW(docTotals(d).total, d.currency))) }));
}

export function render(el) {
  const d = data(); const scope = d.settings.scope;
  const inv = list('documents').filter((x) => x.type === 'invoice' && x.status !== 'draft' && inScope(x));
  const salesMonth = sum(inv.filter((x) => x.date >= monthStart()), (x) => toZMW(docTotals(x).total, x.currency));
  const owed = sum(inv, (x) => toZMW(invoiceBalance(x), x.currency));
  const toPay = sum(list('bills').filter(inScope), (b) => toZMW(billBalance(b), b.currency));
  const cp = cashPosition(); const pl = profitAndLoss(monthStart(), today());
  const live = list('tenders').filter(inScope).filter((t) => ['identified', 'preparing', 'submitted', 'evaluation'].includes(t.status));
  const jobs = list('jobs').filter(inScope).filter((j) => j.stage !== 'done');
  const al = alerts(); const dl = deadlines().filter((x) => x.days >= 0).slice(0, 6);
  const chart = salesByMonth(); const max = Math.max(1, ...chart.map((r) => sum(r.v, (x) => x)));
  const who = scope === 'all' ? 'both companies' : company(scope).short;
  const hour = new Date().getHours();

  el.innerHTML = `${head(`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${d.settings.user.name.split(' ')[0]}`, `Here is how ${who} ${scope === 'all' ? 'are' : 'is'} doing today, ${fdate(today())}.`,
    `<a class="btn" href="#doc-invoice-new">New invoice</a><a class="btn ghost" href="#doc-quote-new">New quotation</a>`)}
  <section class="stats">
    ${stat('Sales this month', money(salesMonth), 'Invoices raised')}
    ${stat('Customers owe you', money(owed), `<a href="#invoices">See invoices</a>`, owed > 0 ? 'warn' : '')}
    ${stat('Bills to pay', money(toPay), `<a href="#bills">See bills</a>`)}
    ${stat('Cash, bank and mobile money', money(cp.cash + cp.bank + cp.mobile), 'From the books')}
    ${stat('Profit this month', money(pl.profit), 'Income minus costs', pl.profit < 0 ? 'bad' : 'good')}
    ${stat('Live tenders', String(live.length), `${money(sum(live, (t) => toZMW(t.value, t.currency)))} in play`)}
  </section>
  <div class="dash-grid">
    <section class="card pad"><div class="card-h"><h2>Needs your attention</h2><span class="count">${al.length}</span></div>
      ${al.length ? `<ul class="alerts">${al.slice(0, 8).map((a, i) => `<li class="${a.tone}" style="--i:${i}"><a href="${a.href}">${esc(a.text)}</a></li>`).join('')}</ul>` : '<p class="muted">All clear. Nothing overdue or expiring.</p>'}
    </section>
    <section class="card pad"><div class="card-h"><h2>Coming up</h2>${linkMore('#calendar', 'All deadlines')}</div>
      <ul class="dl">${dl.map((x, i) => `<li style="--i:${i}"><span class="dl-d"><b>${x.days === 0 ? 'Today' : x.days}</b>${x.days === 0 ? '' : 'days'}</span><a href="${x.href}">${esc(x.title)}</a>${x.company !== 'all' ? coChip(x.company) : ''}</li>`).join('') || '<li class="muted">No upcoming deadlines</li>'}</ul>
    </section>
    <section class="grad-card quick"><span class="dt-k">Quick actions</span><h2>What do you need to do?</h2>
      <div class="qa">${[['#doc-quote-new', 'New quotation'], ['#doc-invoice-new', 'New invoice'], ['#receipts', 'Record payment'], ['#expenses', 'Record expense'], ['#tenders', 'Add tender'], ['#payroll', 'Run payroll'], ['#letters', 'Write letter'], ['#books', 'Check the books']].filter(([h]) => can(h.slice(1).split('-')[0] === 'doc' ? 'doc' : h.slice(1))).map(([h, l], i) => `<a class="glass-tile list-item" style="--i:${i}" href="${h}">${l}</a>`).join('')}</div></section>
    <section class="card pad wide"><div class="card-h"><h2>Sales, last six months</h2><div class="legend">${d.companies.map((c) => `<span style="--c:${c.color}">${esc(c.short)}</span>`).join('')}</div></div>
      <div class="bars">${chart.map((r, i) => `<div class="bar-col" style="--i:${i}"><div class="bar-stack">${r.v.map((v, k) => `<i style="height:${(v / max) * 100}%;--c:${d.companies[k].color}" title="${esc(d.companies[k].short)}: ${money(v)}"></i>`).join('')}</div><span>${new Date(r.m + '-01').toLocaleString('en-GB', { month: 'short' })}</span></div>`).join('')}</div>
    </section>
    <section class="card pad tilt"><div class="card-h"><h2>Tender pipeline</h2>${linkMore('#tenders', 'Tender centre')}</div>
      ${['identified', 'preparing', 'submitted', 'evaluation'].map((s) => { const n = live.filter((t) => t.status === s).length; return `<div class="pipe"><span>${{ identified: 'Found', preparing: 'Preparing', submitted: 'Submitted', evaluation: 'Under evaluation' }[s]}</span><i style="--w:${Math.max(4, n * 22)}%"></i><b>${n}</b></div>`; }).join('')}
    </section>
    <section class="card pad tilt"><div class="card-h"><h2>Mulaz workshop</h2>${linkMore('#jobs', 'All jobs')}</div>
      ${jobs.length ? jobs.slice(0, 4).map((j) => `<div class="job-mini"><b>${esc(j.title)}</b><span>${esc(j.stage)} · due ${fdate(j.due)}</span></div>`).join('') : '<p class="muted">No open jobs.</p>'}
    </section>
    <section class="card pad"><div class="card-h"><h2>Recent activity</h2>${linkMore('#settings', 'Activity log')}</div>
      <ul class="activity">${d.audit.slice(0, 6).map((a) => `<li><b>${esc(a.action)}</b> ${esc(a.detail)}<small>${esc(a.user)} · ${new Date(a.ts).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</small></li>`).join('')}</ul>
    </section>
  </div>`;
  popAll(el); tilt(el);
}
