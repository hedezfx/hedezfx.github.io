// Money maths: document totals, currency, payroll (Zambia 2026 defaults, editable in Settings).
import { data, list } from './store.js';
import { round2, sum } from './util.js';

export function toZMW(amount, currency) {
  if (currency === 'USD') return round2(amount * (data().settings.fx.USD || 0));
  return round2(amount);
}

export function docTotals(doc) {
  const sub = round2(sum(doc.lines || [], (l) => (Number(l.qty) || 0) * (Number(l.price) || 0) * (1 - (Number(l.disc) || 0) / 100)));
  const vat = doc.vat ? round2(sub * (data().settings.vatRate / 100)) : 0;
  return { sub, vat, total: round2(sub + vat) };
}

export const paidOnInvoice = (inv) => round2(sum(list('receipts').filter((r) => r.invoiceId === inv.id), (r) => r.amount))
  + round2(sum(list('documents').filter((c) => c.type === 'credit' && c.refId === inv.id), (c) => docTotals(c).total));

export function invoiceBalance(inv) {
  return round2(docTotals(inv).total - paidOnInvoice(inv));
}

export function invoiceStatus(inv) {
  const bal = invoiceBalance(inv);
  if (bal <= 0.005) return 'paid';
  if (inv.status === 'draft') return 'draft';
  const paid = paidOnInvoice(inv);
  if (inv.due && inv.due < new Date().toISOString().slice(0, 10)) return paid > 0 ? 'overdue-part' : 'overdue';
  return paid > 0 ? 'part-paid' : 'sent';
}

export const billPaid = (b) => round2(sum(b.payments || [], (x) => x.amount));
export const billBalance = (b) => round2(b.amount - billPaid(b));

// PAYE on monthly taxable pay, banded.
export function paye(taxable, bands) {
  let tax = 0, lower = 0;
  for (const [upper, rate] of bands) {
    const top = upper == null ? Infinity : upper;
    if (taxable > lower) tax += (Math.min(taxable, top) - lower) * rate;
    lower = top;
  }
  return round2(tax);
}

export function payslip(st) {
  const p = data().settings.payroll;
  const gross = round2((+st.basic || 0) + (+st.housing || 0) + (+st.transport || 0) + (+st.other || 0));
  const napsa = round2(Math.min(gross, p.napsaCeiling) * p.napsaRate);
  const nhima = round2((+st.basic || 0) * p.nhimaRate);
  const tax = paye(gross, p.bands);
  const deductions = round2(napsa + nhima + tax + (+st.advance || 0));
  return {
    staffId: st.id, name: st.name, position: st.position, basic: +st.basic || 0, gross, napsa, nhima, paye: tax,
    advance: +st.advance || 0, net: round2(gross - deductions),
    empNapsa: napsa, empNhima: nhima, sdl: round2(gross * p.sdlRate),
  };
}
