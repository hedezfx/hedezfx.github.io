// Printable documents on each company's letterhead: quotations, invoices, receipts,
// credit notes, delivery notes, purchase orders, letters and payslips.
import { company, get, data } from './store.js';
import { docTotals, invoiceBalance } from './calc.js';
import { esc, money, fdate, monthLabel } from './util.js';

export const TITLES = { quote: 'Quotation', invoice: 'Invoice', credit: 'Credit Note', delivery: 'Delivery Note', po: 'Purchase Order', receipt: 'Receipt' };

export function letterhead(c, body, title = '') {
  return `<article class="sheet" data-co="${c.id}" style="--co:${c.color};--ink:${c.ink}">
    <header class="lh"><img src="${c.logo}" alt="${esc(c.short)}"><div class="lh-r"><b>${esc(c.name)}</b><span>${esc(c.address)}</span><span>${esc(c.phone)} · ${esc(c.email)}</span><span>${esc(c.regNo)}${c.tpin ? ' · TPIN ' + esc(c.tpin) : ''}</span></div></header>
    <div class="lh-bar"></div>
    ${title ? `<h1 class="sheet-title">${esc(title)}</h1>` : ''}
    <div class="sheet-body">${body}</div>
    <footer class="lh-foot"><span>${esc(c.footer || c.tagline)}</span><span>${esc(c.bank)}</span></footer>
  </article>`;
}

const party = (doc) => (doc.type === 'po' ? get('suppliers', doc.partyId) : get('customers', doc.partyId)) || { name: '—' };

export function renderDoc(doc) {
  const c = company(doc.company); const p = party(doc); const t = docTotals(doc);
  const showPrice = doc.type !== 'delivery';
  const rows = doc.lines.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.desc)}</td><td class="r">${esc(l.qty)}</td>${showPrice ? `<td class="r">${money(l.price, doc.currency)}</td><td class="r">${l.disc ? esc(l.disc) + '%' : ''}</td><td class="r">${money(l.qty * l.price * (1 - (l.disc || 0) / 100), doc.currency)}</td>` : ''}</tr>`).join('');
  const bal = doc.type === 'invoice' ? invoiceBalance(doc) : null;
  const body = `
    <div class="meta"><div><span class="k">${doc.type === 'po' ? 'Supplier' : 'Bill to'}</span><b>${esc(p.name)}</b><span>${esc(p.address || '')}</span>${p.tpin ? `<span>TPIN ${esc(p.tpin)}</span>` : ''}</div>
      <div class="meta-r"><span><i>Number</i>${esc(doc.number)}</span><span><i>Date</i>${fdate(doc.date)}</span>${doc.due ? `<span><i>${doc.type === 'quote' ? 'Valid until' : doc.type === 'po' ? 'Deliver by' : 'Due'}</i>${fdate(doc.due)}</span>` : ''}${doc.ref ? `<span><i>Reference</i>${esc(doc.ref)}</span>` : ''}</div></div>
    <table class="lines"><thead><tr><th>#</th><th>Description</th><th class="r">Qty</th>${showPrice ? '<th class="r">Unit price</th><th class="r">Disc.</th><th class="r">Amount</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
    ${showPrice ? `<div class="totals"><span>Subtotal</span><b>${money(t.sub, doc.currency)}</b>${doc.vat ? `<span>VAT ${data().settings.vatRate}%</span><b>${money(t.vat, doc.currency)}</b>` : ''}<span class="grand">Total</span><b class="grand">${money(t.total, doc.currency)}</b>${bal != null && bal !== t.total ? `<span>Balance due</span><b>${money(bal, doc.currency)}</b>` : ''}</div>` : ''}
    ${doc.terms ? `<div class="terms"><span class="k">Terms</span><p>${esc(doc.terms)}</p></div>` : ''}
    ${doc.notes ? `<div class="terms"><span class="k">Notes</span><p>${esc(doc.notes)}</p></div>` : ''}
    <div class="signs"><div>Prepared by</div><div>${doc.type === 'delivery' ? 'Received by (name, signature, date)' : 'Authorised signature'}</div></div>`;
  return letterhead(c, body, TITLES[doc.type]);
}

export function renderReceipt(r) {
  const c = company(r.company); const p = get('customers', r.partyId) || { name: r.payer || '—' };
  const inv = r.invoiceId ? get('documents', r.invoiceId) : null;
  const body = `<div class="meta"><div><span class="k">Received from</span><b>${esc(p.name)}</b></div><div class="meta-r"><span><i>Receipt no.</i>${esc(r.number)}</span><span><i>Date</i>${fdate(r.date)}</span></div></div>
    <div class="receipt-amt"><span>Amount received</span><b>${money(r.amount, r.currency)}</b></div>
    <table class="lines"><tbody><tr><td>Payment method</td><td>${esc(r.method)}</td></tr><tr><td>For</td><td>${inv ? 'Invoice ' + esc(inv.number) : esc(r.ref || 'Payment')}</td></tr>
    ${inv ? `<tr><td>Balance after this payment</td><td>${money(invoiceBalance(inv), inv.currency)}</td></tr>` : ''}${r.ref ? `<tr><td>Reference</td><td>${esc(r.ref)}</td></tr>` : ''}</tbody></table>
    <div class="signs"><div>Received by</div><div>Customer signature</div></div>`;
  return letterhead(c, body, 'Receipt');
}

export function renderLetter(l) {
  const c = company(l.company);
  const body = `<div class="letter"><p class="ld">${fdate(l.date)}</p>${l.ref ? `<p class="ld">Our ref: ${esc(l.ref)}</p>` : ''}
    <p class="to">${esc(l.to).replace(/\n/g, '<br>')}</p><p class="subj">${esc(l.subject)}</p>
    ${esc(l.body).split(/\n{2,}/).map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`).join('')}
    <p class="sig">Yours faithfully,<br><br><br><b>${esc(l.signName)}</b><br>${esc(l.signTitle)}</p></div>`;
  return letterhead(c, body);
}

export function renderPayslip(pr, line) {
  const c = company(pr.company);
  const row = (k, v) => `<tr><td>${k}</td><td class="r">${money(v)}</td></tr>`;
  const body = `<div class="meta"><div><span class="k">Employee</span><b>${esc(line.name)}</b><span>${esc(line.position || '')}</span></div><div class="meta-r"><span><i>Pay period</i>${monthLabel(pr.period)}</span><span><i>Paid on</i>${fdate(pr.date)}</span></div></div>
    <div class="slip"><table class="lines"><thead><tr><th>Earnings</th><th class="r">Amount</th></tr></thead><tbody>${row('Gross pay', line.gross)}</tbody></table>
    <table class="lines"><thead><tr><th>Deductions</th><th class="r">Amount</th></tr></thead><tbody>${row('PAYE', line.paye)}${row('NAPSA (5%)', line.napsa)}${row('NHIMA (1%)', line.nhima)}${line.advance ? row('Salary advance', line.advance) : ''}</tbody></table></div>
    <div class="receipt-amt"><span>Net pay</span><b>${money(line.net)}</b></div>
    <p class="small">Employer contributions: NAPSA ${money(line.empNapsa)} · NHIMA ${money(line.empNhima)} · Skills levy ${money(line.sdl)}</p>`;
  return letterhead(c, body, 'Payslip');
}

// Opens a full-screen preview of the document(s); the Print button sends them to the printer or PDF.
export function printHTML(html) {
  const root = document.getElementById('print-root');
  root.innerHTML = `<div class="pp-bar"><b>Preview</b><span class="pp-hint">Choose “Save as PDF” in the print window to email it.</span><button class="btn white" id="pp-print">Print or save as PDF</button><button class="icon-btn" id="pp-close" aria-label="Close preview">×</button></div><div class="pp-pages">${html}</div>`;
  root.classList.add('open'); document.body.classList.add('previewing');
  const close = () => { root.classList.remove('open'); document.body.classList.remove('previewing'); root.innerHTML = ''; removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', esc);
  root.querySelector('#pp-close').onclick = close;
  root.querySelector('#pp-print').onclick = () => { try { window.print(); } catch { /* printing blocked by the host page */ } };
}
