// Quotations, invoices, credit notes, delivery notes and purchase orders share this screen:
// stats, filters, then a dark list with a gradient detail card (like the reference design).
import { list, inScope, get, company, data } from '../core/store.js';
import { docTotals, invoiceBalance, invoiceStatus, toZMW } from '../core/calc.js';
import { renderDoc, printHTML, TITLES } from '../core/docs.js';
import { money, esc, fdate, daysFromToday, sum, today, daysBetween } from '../core/util.js';
import { head, stat, status, coChip, popAll, coGrad } from './kit.js';
import { docActions } from './doc-actions.js';

const TYPE = { quotes: 'quote', invoices: 'invoice', credits: 'credit', deliveries: 'delivery', pos: 'po' };
const PLURAL = { quote: 'Quotations', invoice: 'Invoices', credit: 'Credit notes', delivery: 'Delivery notes', po: 'Purchase orders' };
const SUB = { quote: 'Price up work for clients and turn accepted quotes into invoices.', invoice: 'Bill customers, track what is owed and record payments.',
  credit: 'Refunds and corrections against invoices.', delivery: 'Proof of delivery for goods sent to clients.', po: 'Orders you place with suppliers.' };

export const docStatus = (d) => (d.type === 'invoice' ? invoiceStatus(d) : d.type === 'quote' && d.status === 'sent' && d.due && d.due < today() ? 'expired' : d.status);
const partyName = (d) => (d.type === 'po' ? get('suppliers', d.partyId) : get('customers', d.partyId))?.name || '—';

function stats(type, docs) {
  if (type === 'invoice') {
    const overdue = docs.filter((d) => docStatus(d).startsWith('overdue'));
    const soon = docs.filter((d) => invoiceBalance(d) > 0 && d.due >= today() && daysFromToday(d.due) <= 30);
    const paid = list('receipts').filter((r) => inScope(r) && r.invoiceId);
    const days = paid.map((r) => { const inv = get('documents', r.invoiceId); return inv ? daysBetween(inv.date, r.date) : null; }).filter((x) => x != null);
    const recv = sum(list('receipts').filter((r) => inScope(r) && r.date >= today().slice(0, 8) + '01'), (r) => toZMW(r.amount, r.currency));
    return stat('Overdue', money(sum(overdue, (d) => toZMW(invoiceBalance(d), d.currency))), `${overdue.length} invoice${overdue.length === 1 ? '' : 's'}`, overdue.length ? 'warn' : '')
      + stat('Due within next month', money(sum(soon, (d) => toZMW(invoiceBalance(d), d.currency))), `${soon.length} invoices`)
      + stat('Average time to get paid', days.length ? (() => { const n = Math.round(sum(days, (x) => x) / days.length); return `${n} day${n === 1 ? '' : 's'}`; })() : '—', 'From invoice to receipt')
      + stat('Received this month', money(recv), '<a href="#receipts">See receipts</a>');
  }
  const open = docs.filter((d) => ['draft', 'sent', 'ordered', 'open'].includes(docStatus(d)));
  const won = docs.filter((d) => ['accepted', 'converted'].includes(d.status));
  return stat(`Open ${PLURAL[type].toLowerCase()}`, String(open.length), money(sum(open, (d) => toZMW(docTotals(d).total, d.currency))))
    + stat('Total value', money(sum(docs, (d) => toZMW(docTotals(d).total, d.currency))), `${docs.length} documents`)
    + (type === 'quote' ? stat('Win rate', docs.length ? Math.round((won.length / docs.length) * 100) + '%' : '—', `${won.length} accepted or invoiced`) : stat('This month', String(docs.filter((d) => d.date >= today().slice(0, 8) + '01').length), 'Documents raised'));
}

export function render(el, { page }) {
  const type = TYPE[page];
  let tab = 'all'; let sel = null; let q = ''; let cust = '';
  const all = () => list('documents').filter((d) => d.type === type && inScope(d)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const tabs = type === 'invoice' ? [['all', 'All'], ['draft', 'Draft'], ['unpaid', 'Unpaid'], ['paid', 'Paid']]
    : type === 'quote' ? [['all', 'All'], ['draft', 'Draft'], ['sent', 'Sent'], ['accepted', 'Won']] : [['all', 'All'], ['draft', 'Draft']];
  const match = (d) => {
    const s = docStatus(d);
    if (tab === 'unpaid' && !(invoiceBalance(d) > 0 && s !== 'draft')) return false;
    if (tab !== 'all' && tab !== 'unpaid' && !(s === tab || (tab === 'accepted' && d.status === 'converted'))) return false;
    if (cust && d.partyId !== cust) return false;
    return !q || (d.number + partyName(d)).toLowerCase().includes(q.toLowerCase());
  };

  el.innerHTML = `${head(PLURAL[type], SUB[type], `<a class="btn" href="#doc-${type}-new">＋ Create ${TITLES[type].toLowerCase()}</a>`)}
    <section class="stats">${stats(type, all())}</section>
    <div class="filters"><span class="lbl">Filters</span>
      <select id="f-cust" aria-label="Customer"><option value="">All ${type === 'po' ? 'suppliers' : 'customers'}</option>${(type === 'po' ? list('suppliers') : list('customers')).filter(inScope).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
      <input id="f-q" type="search" placeholder="Number or name" aria-label="Search documents">
    </div>
    <section class="split panel-dark"><div class="split-l"><div class="split-h"><h2>${esc(PLURAL[type])}</h2><div class="seg" id="tabs"></div></div><div class="doc-list" id="dl"></div></div><div class="split-r" id="dd"></div></section>`;
  popAll(el);

  const draw = () => {
    const rows = all().filter(match);
    el.querySelector('#tabs').innerHTML = tabs.map(([k, l]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${l} <i>${all().filter((d) => { const t0 = tab; tab = k; const ok = match(d); tab = t0; return ok; }).length}</i></button>`).join('');
    if (!sel || !rows.find((r) => r.id === sel)) sel = rows[0]?.id || null;
    el.querySelector('#dl').innerHTML = rows.map((d, i) => `<button class="doc-row list-item${d.id === sel ? ' on' : ''}" data-id="${d.id}" style="--i:${i};--grad:${coGrad(d.company)}">
      <span class="dr-av" style="--c:${company(d.company).color}">${esc(partyName(d).slice(0, 2).toUpperCase())}</span>
      <span class="dr-main"><b># ${esc(d.number)}</b><small>${esc(partyName(d))}</small></span>${status(docStatus(d))}<b class="dr-amt">${money(type === 'invoice' ? invoiceBalance(d) || docTotals(d).total : docTotals(d).total, d.currency)}</b></button>`).join('')
      || `<p class="muted pad">No ${PLURAL[type].toLowerCase()} match.</p>`;
    detail();
  };
  const detail = () => {
    const d = sel && get('documents', sel); const box = el.querySelector('#dd');
    if (!d) { box.innerHTML = `<div class="grad-card empty-detail"><p>Select a document, or create your first one.</p></div>`; return; }
    const t = docTotals(d); const c = company(d.company);
    box.innerHTML = `<div class="grad-card detail" style="--grad:${coGrad(d.company)};--accent:${c.color}">
      <div class="dt-top"><div><span class="dt-k">${esc(TITLES[type])} details</span><h3># ${esc(d.number)} ${status(docStatus(d))}</h3></div>
        <div><span class="dt-k">Company</span><img class="dt-logo" src="${c.logoLight}" alt="${esc(c.short)}"></div>
        <div><span class="dt-k">${type === 'po' ? 'Supplier' : 'Customer'}</span><b>${esc(partyName(d))}</b><small>${fdate(d.date)}${d.due ? ' · due ' + fdate(d.due) : ''}</small></div></div>
      <div class="dt-tiles">${d.lines.slice(0, 3).map((l) => `<div class="glass-tile"><b>${money(l.qty * l.price, d.currency)}</b><span>${esc(l.desc)}</span></div>`).join('')}<a class="glass-tile add" href="#doc-${type}-${d.id}">＋<span>${d.lines.length > 3 ? `${d.lines.length - 3} more · ` : ''}Open &amp; edit</span></a></div>
      <div class="dt-foot"><div><span>Sub total</span><b>${money(t.sub, d.currency)}</b></div><div><span>Total</span><b>${money(t.total, d.currency)}</b></div>${type === 'invoice' ? `<div><span>Balance due</span><b>${money(invoiceBalance(d), d.currency)}</b></div>` : ''}
        <div class="dt-act" id="acts"></div></div></div>`;
    docActions(box.querySelector('#acts'), d, draw);
  };

  el.querySelector('#dl').addEventListener('click', (e) => { const b = e.target.closest('.doc-row'); if (b) { sel = b.dataset.id; draw(); if (innerWidth < 900) el.querySelector('#dd').scrollIntoView({ behavior: 'smooth' }); } });
  el.querySelector('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); } });
  el.querySelector('#f-q').addEventListener('input', (e) => { q = e.target.value; draw(); });
  el.querySelector('#f-cust').addEventListener('change', (e) => { cust = e.target.value; draw(); });
  draw();
}
export { renderDoc, printHTML };
