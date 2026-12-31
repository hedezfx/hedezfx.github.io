// Automatic bookkeeping. Every invoice, receipt, bill, bill payment, expense and payroll run
// posts itself to the ledger, so the books are always up to date without manual entries.
import { data, list, inScope } from './store.js';
import { docTotals, toZMW } from './calc.js';
import { round2, sum } from './util.js';

export const ACCOUNTS = [
  ['1000', 'Cash on hand', 'asset'], ['1010', 'Bank', 'asset'], ['1020', 'Mobile money', 'asset'], ['1100', 'Debtors (customers owe us)', 'asset'], ['1150', 'Staff advances', 'asset'],
  ['2000', 'Creditors (we owe suppliers)', 'liability'], ['2100', 'VAT output', 'liability'], ['2200', 'PAYE payable', 'liability'],
  ['2210', 'NAPSA payable', 'liability'], ['2220', 'NHIMA payable', 'liability'], ['2230', 'Skills levy payable', 'liability'],
  ['3000', 'Owner’s equity', 'equity'], ['4000', 'Sales', 'income'], ['4100', 'Other income', 'income'],
  ['5000', 'Cost of sales', 'expense'], ['6100', 'Rent', 'expense'], ['6200', 'Salaries and wages', 'expense'],
  ['6210', 'Employer NAPSA, NHIMA and levy', 'expense'], ['6300', 'Utilities', 'expense'], ['6400', 'Fuel & transport', 'expense'],
  ['6500', 'Office & stationery', 'expense'], ['6600', 'Repairs & maintenance', 'expense'], ['6700', 'Marketing', 'expense'],
  ['6800', 'Bank charges', 'expense'], ['6900', 'Professional fees', 'expense'], ['6950', 'Tender costs', 'expense'],
  ['6960', 'Licences & compliance', 'expense'], ['6970', 'Communication', 'expense'], ['6990', 'Other expenses', 'expense'],
];
export const accName = (code) => (ACCOUNTS.find((a) => a[0] === code) || [code, code])[1];
export const accType = (code) => (ACCOUNTS.find((a) => a[0] === code) || [])[2];

export const CATEGORIES = ['Cost of sales', 'Rent', 'Utilities', 'Fuel & transport', 'Office & stationery', 'Repairs & maintenance',
  'Marketing', 'Bank charges', 'Professional fees', 'Tender costs', 'Licences & compliance', 'Communication', 'Salaries and wages', 'Other expenses'];
const CAT_ACC = { 'Cost of sales': '5000', Rent: '6100', Utilities: '6300', 'Fuel & transport': '6400', 'Office & stationery': '6500',
  'Repairs & maintenance': '6600', Marketing: '6700', 'Bank charges': '6800', 'Professional fees': '6900', 'Tender costs': '6950',
  'Licences & compliance': '6960', Communication: '6970', 'Salaries and wages': '6200', 'Other expenses': '6990' };
export const catAccount = (c) => CAT_ACC[c] || '6990';

// Suggest a category from the words in a description, so staff don't have to know accounting.
const HINTS = [
  [/rent|lease/i, 'Rent'], [/zesco|electric|water|lwsc|utility/i, 'Utilities'], [/fuel|petrol|diesel|taxi|transport|bus fare|toll/i, 'Fuel & transport'],
  [/paper|toner|stationery|printing|office/i, 'Office & stationery'], [/repair|service|maintenance|spares/i, 'Repairs & maintenance'],
  [/advert|facebook|flyer|marketing|branding/i, 'Marketing'], [/bank charge|ledger fee|transfer fee|commission/i, 'Bank charges'],
  [/accountant|audit|legal|lawyer|consult/i, 'Professional fees'], [/tender|bid|zppa|bid bond|security/i, 'Tender costs'],
  [/licence|license|zamra|pacra|napsa|nhima|certificate|council/i, 'Licences & compliance'], [/airtime|internet|data bundle|phone|wifi/i, 'Communication'],
  [/stock|timber|mdf|board|kits|supplies|materials|purchase/i, 'Cost of sales'],
];
export function suggestCategory(text) {
  const hit = HINTS.find(([re]) => re.test(text || ''));
  return hit ? hit[1] : '';
}

const payAcc = (method) => (/cash/i.test(method) ? '1000' : /mobile|airtel|mtn|zamtel/i.test(method) ? '1020' : '1010');

function entry(company, date, memo, source, lines) {
  return { company, date, memo, source, lines: lines.filter((l) => Math.abs(l.debit - l.credit) > 0.004).map((l) => ({ ...l, debit: round2(l.debit), credit: round2(l.credit) })) };
}
const dr = (account, v) => ({ account, debit: v, credit: 0 });
const cr = (account, v) => ({ account, debit: 0, credit: v });

export function journal() {
  const out = [];
  for (const doc of list('documents')) {
    if (doc.status === 'draft' || doc.status === 'void') continue;
    const t = docTotals(doc); const k = (v) => toZMW(v, doc.currency);
    if (doc.type === 'invoice') out.push(entry(doc.company, doc.date, `Invoice ${doc.number}`, doc.id, [dr('1100', k(t.total)), cr('4000', k(t.sub)), cr('2100', k(t.vat))]));
    if (doc.type === 'credit') out.push(entry(doc.company, doc.date, `Credit note ${doc.number}`, doc.id, [dr('4000', k(t.sub)), dr('2100', k(t.vat)), cr('1100', k(t.total))]));
  }
  for (const r of list('receipts')) out.push(entry(r.company, r.date, `Receipt ${r.number}`, r.id, [dr(payAcc(r.method), toZMW(r.amount, r.currency)), cr(r.invoiceId ? '1100' : '4100', toZMW(r.amount, r.currency))]));
  for (const b of list('bills')) {
    out.push(entry(b.company, b.date, `Bill ${b.ref || ''} ${b.desc}`, b.id, [dr(catAccount(b.category), toZMW(b.amount, b.currency)), cr('2000', toZMW(b.amount, b.currency))]));
    for (const p of b.payments || []) out.push(entry(b.company, p.date, `Paid bill ${b.ref || b.desc}`, b.id, [dr('2000', toZMW(p.amount, b.currency)), cr(payAcc(p.method), toZMW(p.amount, b.currency))]));
  }
  for (const e of list('expenses')) out.push(entry(e.company, e.date, e.desc, e.id, [dr(catAccount(e.category), toZMW(e.amount, e.currency)), cr(payAcc(e.method), toZMW(e.amount, e.currency))]));
  for (const pr of list('payruns')) {
    if (pr.status !== 'posted') continue;
    const L = pr.lines; const s = (f) => sum(L, f);
    out.push(entry(pr.company, pr.date, `Payroll ${pr.period}`, pr.id, [
      dr('6200', s((l) => l.gross)), dr('6210', s((l) => l.empNapsa + l.empNhima + l.sdl)),
      cr('2200', s((l) => l.paye)), cr('2210', s((l) => l.napsa + l.empNapsa)), cr('2220', s((l) => l.nhima + l.empNhima)),
      cr('2230', s((l) => l.sdl)), cr('1010', s((l) => l.net)), cr('1150', s((l) => l.advance || 0)),
    ]));
  }
  for (const j of list('journals')) out.push(entry(j.company, j.date, j.memo, j.id, j.lines.map((l) => ({ account: l.account, debit: +l.debit || 0, credit: +l.credit || 0 }))));
  return out.filter((e) => inScope(e)).sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function balances(from, to) {
  const bal = {};
  for (const e of journal()) {
    if ((from && e.date < from) || (to && e.date > to)) continue;
    for (const l of e.lines) {
      bal[l.account] = bal[l.account] || { debit: 0, credit: 0 };
      bal[l.account].debit += l.debit; bal[l.account].credit += l.credit;
    }
  }
  return bal;
}

export function profitAndLoss(from, to) {
  const b = balances(from, to);
  const rows = (type) => ACCOUNTS.filter((a) => a[2] === type && b[a[0]]).map((a) => ({ code: a[0], name: a[1],
    amount: round2(type === 'income' ? b[a[0]].credit - b[a[0]].debit : b[a[0]].debit - b[a[0]].credit) }));
  const income = rows('income'); const expenses = rows('expense');
  const ti = sum(income, (r) => r.amount); const te = sum(expenses, (r) => r.amount);
  return { income, expenses, totalIncome: round2(ti), totalExpenses: round2(te), profit: round2(ti - te) };
}

export function cashPosition() {
  const b = balances();
  const v = (c) => round2((b[c]?.debit || 0) - (b[c]?.credit || 0));
  return { cash: v('1000'), bank: v('1010'), mobile: v('1020'), debtors: v('1100'), creditors: -v('2000'),
    taxes: -(v('2100') + v('2200') + v('2210') + v('2220') + v('2230')) };
}
