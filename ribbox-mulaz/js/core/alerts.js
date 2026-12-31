// Everything with a date that needs attention: used by the dashboard and the deadlines calendar.
import { list, inScope, company, get } from './store.js';
import { invoiceBalance, invoiceStatus, billBalance } from './calc.js';
import { daysFromToday, money } from './util.js';

export function deadlines() {
  const out = [];
  const add = (date, title, kind, href, co, tone) => date && out.push({ date, title, kind, href, company: co, tone, days: daysFromToday(date) });
  list('compliance').filter(inScope).forEach((k) => add(k.expires, `${k.name} expires`, 'Certificate', '#compliance', k.company, 'cert'));
  list('tenders').filter(inScope).filter((t) => ['identified', 'preparing'].includes(t.status)).forEach((t) => {
    add(t.closing, `Tender closes: ${t.title}`, 'Tender', `#tender-${t.id}`, t.company, 'tender');
    add(t.clarify, `Clarification deadline: ${t.title}`, 'Tender', `#tender-${t.id}`, t.company, 'tender');
    add(t.siteVisit, `Site visit: ${t.title}`, 'Tender', `#tender-${t.id}`, t.company, 'tender');
  });
  list('tenders').filter(inScope).filter((t) => t.securityExpiry && ['submitted', 'evaluation'].includes(t.status)).forEach((t) => add(t.securityExpiry, `Bid security expires: ${t.title}`, 'Tender', `#tender-${t.id}`, t.company, 'tender'));
  list('documents').filter(inScope).filter((d) => d.type === 'invoice' && invoiceBalance(d) > 0 && d.status !== 'draft').forEach((d) =>
    add(d.due, `${d.number} due from ${get('customers', d.partyId)?.name || 'customer'} (${money(invoiceBalance(d), d.currency)})`, 'Invoice', `#doc-invoice-${d.id}`, d.company, 'money-in'));
  list('bills').filter(inScope).filter((b) => billBalance(b) > 0).forEach((b) => add(b.due, `Pay ${get('suppliers', b.supplierId)?.name || 'supplier'}: ${b.desc} (${money(billBalance(b), b.currency)})`, 'Bill', '#bills', b.company, 'money-out'));
  list('recurring').filter(inScope).filter((r) => r.active).forEach((r) => add(r.next, `Recurring: ${r.desc} (${money(r.amount, r.currency)})`, 'Recurring', '#recurring', r.company, 'money-out'));
  list('jobs').filter(inScope).filter((j) => j.stage !== 'done').forEach((j) => add(j.due, `Job due: ${j.title}`, 'Mulaz job', '#jobs', j.company, 'job'));
  // Statutory returns: PAYE, NAPSA and NHIMA are due by the 10th of each month.
  const t = new Date(); const tenth = new Date(t.getFullYear(), t.getMonth() + (t.getDate() > 10 ? 1 : 0), 10).toISOString().slice(0, 10);
  add(tenth, 'PAYE, NAPSA and NHIMA returns and payments due', 'Statutory', '#payroll', 'all', 'tax');
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function alerts() {
  const a = [];
  list('compliance').filter(inScope).forEach((k) => {
    const d = daysFromToday(k.expires);
    if (d == null) return;
    if (d < 0) a.push({ tone: 'red', text: `${k.name} (${company(k.company)?.short}) expired ${-d} days ago. Renew it before bidding.`, href: '#compliance' });
    else if (d <= 30) a.push({ tone: 'amber', text: `${k.name} (${company(k.company)?.short}) expires in ${d} days.`, href: '#compliance' });
  });
  const oldAddr = list('compliance').filter(inScope).filter((k) => k.addressOk === 'no');
  if (oldAddr.length) a.push({ tone: 'amber', text: `${oldAddr.length} document${oldAddr.length > 1 ? 's still show' : ' still shows'} an old address (${oldAddr.map((k) => k.issuer).join(', ')}). Ask the issuers to update them before the next tender.`, href: '#compliance' });
  list('tenders').filter(inScope).filter((t) => ['identified', 'preparing'].includes(t.status)).forEach((t) => {
    const d = daysFromToday(t.closing);
    if (d != null && d >= 0 && d <= 14) a.push({ tone: d <= 3 ? 'red' : 'amber', text: `Tender “${t.title}” closes in ${d} day${d === 1 ? '' : 's'}.`, href: `#tender-${t.id}` });
  });
  list('documents').filter(inScope).filter((d) => d.type === 'invoice' && invoiceStatus(d).startsWith('overdue')).forEach((d) =>
    a.push({ tone: 'red', text: `${d.number} is overdue: ${money(invoiceBalance(d), d.currency)} outstanding.`, href: `#doc-invoice-${d.id}` }));
  list('bills').filter(inScope).filter((b) => billBalance(b) > 0 && daysFromToday(b.due) < 0).forEach((b) =>
    a.push({ tone: 'red', text: `Overdue bill: ${b.desc} (${money(billBalance(b), b.currency)}).`, href: '#bills' }));
  list('items').filter(inScope).filter((i) => i.reorder > 0 && i.stock <= i.reorder).forEach((i) =>
    a.push({ tone: 'amber', text: `Low stock: ${i.name} (${i.stock} left).`, href: '#items' }));
  list('recurring').filter(inScope).filter((r) => r.active && daysFromToday(r.next) <= 0).forEach((r) =>
    a.push({ tone: 'amber', text: `Recurring cost due: ${r.desc}. Record it in one click.`, href: '#recurring' }));
  return a;
}
