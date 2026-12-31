// Bookkeeping: everything is posted automatically. Shows the accountant's checklist,
// profit and loss, balance sheet, trial balance, ledger and manual journals.
import { list, inScope, save, data, company } from '../core/store.js';
import { journal, balances, profitAndLoss, cashPosition, ACCOUNTS, accName, accType } from '../core/ledger.js';
import { invoiceStatus, billBalance } from '../core/calc.js';
import { table } from '../core/form.js';
import { modal, toast, shake, offerFile } from '../core/ui.js';
import { money, esc, fdate, today, round2, sum, daysFromToday, formData } from '../core/util.js';
import { head, stat, coOptions, defaultCo, popAll } from './kit.js';

export function render(el) {
  let tab = 'check'; let from = today().slice(0, 4) + '-01-01'; let to = today();
  const draw = () => {
    const cp = cashPosition(); const pl = profitAndLoss(from, to);
    el.innerHTML = `${head('Bookkeeping', 'Your books keep themselves: every invoice, receipt, bill, expense and pay run posts automatically.', '<button class="btn ghost" id="jr">＋ Manual journal</button><button class="btn" id="exp">Export for accountant</button>')}
    <section class="stats">${stat('Cash, bank & mobile', money(cp.cash + cp.bank + cp.mobile), `Bank ${money(cp.bank)} · Cash ${money(cp.cash)}`)}${stat('Customers owe', money(cp.debtors), 'Debtors')}
      ${stat('We owe suppliers', money(cp.creditors), 'Creditors')}${stat('Taxes to pay', money(cp.taxes), 'PAYE, NAPSA, NHIMA, VAT')}${stat('Profit, period', money(pl.profit), `${fdate(from)} to ${fdate(to)}`, pl.profit < 0 ? 'bad' : 'good')}</section>
    <div class="filters"><div class="seg" id="tabs">${[['check', 'Checklist'], ['pl', 'Profit & loss'], ['bs', 'Balance sheet'], ['tb', 'Trial balance'], ['gl', 'Ledger']].map(([k, l]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <span class="lbl">From</span><input type="date" id="from" value="${from}"><span class="lbl">To</span><input type="date" id="to" value="${to}"></div>
    <section class="card pad" id="body"></section>`;
    popAll(el);
    const body = el.querySelector('#body');
    if (tab === 'check') body.innerHTML = checklist();
    if (tab === 'pl') body.innerHTML = plView(pl);
    if (tab === 'bs') body.innerHTML = bsView();
    if (tab === 'tb') body.innerHTML = tbView(from, to);
    if (tab === 'gl') body.innerHTML = glView(from, to);
    el.querySelector('#tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); } };
    el.querySelector('#from').onchange = (e) => { from = e.target.value; draw(); };
    el.querySelector('#to').onchange = (e) => { to = e.target.value; draw(); };
    el.querySelector('#jr').onclick = manualJournal;
    el.querySelector('#exp').onclick = () => exportCSV(from, to);
  };
  function manualJournal() {
    const opts = ACCOUNTS.map((a) => `<option value="${a[0]}">${a[0]} · ${esc(a[1])}</option>`).join('');
    const row = () => `<div class="jl"><select name="account">${opts}</select><input name="debit" type="number" step="any" placeholder="Debit"><input name="credit" type="number" step="any" placeholder="Credit"></div>`;
    const dlg = modal({ title: 'Manual journal', wide: true, body: `<div class="grid-form"><div class="fld"><label>Company</label><select name="company">${coOptions().map(([v, l]) => `<option value="${v}"${v === defaultCo() ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="fld"><label>Date</label><input type="date" name="date" value="${today()}"></div><div class="fld full"><label>Description</label><input name="memo" required placeholder="e.g. Owner put money into the business"></div></div>
      <div id="jls" class="jls">${row()}${row()}</div><button type="button" class="btn ghost sm" id="addl">＋ Line</button><p class="note">Debits must equal credits. Most entries are automatic; use this only for things like owner’s capital or corrections.</p>`,
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Post journal</button>' });
    dlg.querySelector('#addl').onclick = () => dlg.querySelector('#jls').insertAdjacentHTML('beforeend', row());
    dlg.querySelector('#ok').addEventListener('click', (e) => {
      const f = dlg.querySelector('form');
      const lines = [...f.querySelectorAll('.jl')].map((r) => ({ account: r.querySelector('[name=account]').value, debit: +r.querySelector('[name=debit]').value || 0, credit: +r.querySelector('[name=credit]').value || 0 })).filter((l) => l.debit || l.credit);
      const dr = round2(sum(lines, (l) => l.debit)); const cr = round2(sum(lines, (l) => l.credit));
      if (!f.memo.value.trim()) { e.preventDefault(); shake(f.memo.closest('.fld'), 'Add a description'); return; }
      if (!lines.length || dr !== cr) { e.preventDefault(); shake(dlg.querySelector('#jls'), `Debits (${money(dr)}) and credits (${money(cr)}) must match`); return; }
      save('journals', { company: f.company.value, date: f.date.value, memo: f.memo.value.trim(), lines }, 'Journal'); toast('Journal posted'); draw();
    });
  }
  draw();
}

function checklist() {
  const items = [];
  const overdueInv = list('documents').filter(inScope).filter((d) => d.type === 'invoice' && invoiceStatus(d).startsWith('overdue'));
  const overdueBills = list('bills').filter(inScope).filter((b) => billBalance(b) > 0 && daysFromToday(b.due) < 0);
  const noPhoto = list('expenses').filter(inScope).filter((e) => !e.photo && e.amount >= 500);
  const lastMonth = new Date(); lastMonth.setMonth(lastMonth.getMonth() - 1); const lm = lastMonth.toISOString().slice(0, 7);
  const cos = data().settings.scope === 'all' ? data().companies : [company(data().settings.scope)];
  const noPay = cos.filter((c) => list('staff').some((s) => s.company === c.id) && !list('payruns').some((p) => p.company === c.id && p.period === lm));
  const recDue = list('recurring').filter(inScope).filter((r) => r.active && daysFromToday(r.next) <= 0);
  const tb = balances(); const diff = round2(sum(Object.values(tb), (b) => b.debit - b.credit));
  const add = (ok, text, href) => items.push(`<li class="${ok ? 'ok' : 'todo'}"><span class="auto ${ok ? 'ok' : 'bad'}">${ok ? '✓' : '!'}</span><span>${text}</span>${href && !ok ? `<a class="more" href="${href}">Fix<svg viewBox="0 0 24 24"><path class="shaft" d="M4 12h14"/><path d="M13 6l6 6-6 6"/></svg></a>` : ''}</li>`);
  add(diff === 0, diff === 0 ? 'Books balance: total debits equal total credits.' : `Books are out of balance by ${money(diff)}. Check manual journals.`, '#books');
  add(!overdueInv.length, overdueInv.length ? `${overdueInv.length} overdue invoice${overdueInv.length > 1 ? 's' : ''}: chase payment.` : 'No overdue customer invoices.', '#invoices');
  add(!overdueBills.length, overdueBills.length ? `${overdueBills.length} supplier bill${overdueBills.length > 1 ? 's are' : ' is'} overdue.` : 'No overdue supplier bills.', '#bills');
  add(!noPay.length, noPay.length ? `Payroll for ${lm} not run for ${noPay.map((c) => c.short).join(' and ')}.` : `Payroll for ${lm} is done.`, '#payroll');
  add(!recDue.length, recDue.length ? `${recDue.length} recurring cost${recDue.length > 1 ? 's are' : ' is'} due to be recorded.` : 'Recurring costs are up to date.', '#recurring');
  add(!noPhoto.length, noPhoto.length ? `${noPhoto.length} expenses of K500 or more have no receipt photo. Snap them for the accountant.` : 'Every larger expense has a receipt photo.', '#expenses');
  return `<div class="card-h"><h2>Month-end checklist</h2><span class="muted">Checked automatically</span></div><ul class="checklist">${items.join('')}</ul>`;
}

const amtRows = (rows) => rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="r">${money(r.amount)}</td></tr>`).join('');
function plView(pl) {
  return `<div class="report"><h3>Income</h3><table class="tbl"><tbody>${amtRows(pl.income) || '<tr><td class="muted">No income in this period</td><td></td></tr>'}<tr class="tot"><td>Total income</td><td class="r">${money(pl.totalIncome)}</td></tr></tbody></table>
    <h3>Costs</h3><table class="tbl"><tbody>${amtRows(pl.expenses) || '<tr><td class="muted">No costs in this period</td><td></td></tr>'}<tr class="tot"><td>Total costs</td><td class="r">${money(pl.totalExpenses)}</td></tr></tbody></table>
    <div class="bottom-line ${pl.profit < 0 ? 'neg' : ''}"><span>${pl.profit < 0 ? 'Loss' : 'Profit'}</span><b>${money(pl.profit)}</b></div></div>`;
}
function bsView() {
  const b = balances(); const v = (c) => round2((b[c]?.debit || 0) - (b[c]?.credit || 0));
  const pick = (t) => ACCOUNTS.filter((a) => a[2] === t && b[a[0]]).map((a) => ({ name: a[1], amount: t === 'asset' ? v(a[0]) : -v(a[0]) }));
  const assets = pick('asset'); const liab = pick('liability'); const eq = pick('equity');
  const pl = profitAndLoss(); const ta = sum(assets, (r) => r.amount); const tl = sum(liab, (r) => r.amount);
  return `<div class="report two"><div><h3>What the business has</h3><table class="tbl"><tbody>${amtRows(assets)}<tr class="tot"><td>Total assets</td><td class="r">${money(ta)}</td></tr></tbody></table></div>
    <div><h3>What it owes and owns</h3><table class="tbl"><tbody>${amtRows(liab)}${amtRows(eq)}<tr><td>Profit to date</td><td class="r">${money(pl.profit)}</td></tr><tr class="tot"><td>Total</td><td class="r">${money(tl + sum(eq, (r) => r.amount) + pl.profit)}</td></tr></tbody></table></div></div>`;
}
function tbView(from, to) {
  const b = balances(from, to);
  const rows = ACCOUNTS.filter((a) => b[a[0]]).map((a) => { const n = b[a[0]].debit - b[a[0]].credit; return { code: a[0], name: a[1], dr: n > 0 ? n : 0, cr: n < 0 ? -n : 0 }; });
  return table([{ key: 'code', label: 'Code' }, { key: 'name', label: 'Account' }, { key: 'dr', label: 'Debit', fmt: 'zmw', cls: 'r' }, { key: 'cr', label: 'Credit', fmt: 'zmw', cls: 'r' }],
    [...rows, { code: '', name: 'Totals', dr: sum(rows, (r) => r.dr), cr: sum(rows, (r) => r.cr) }]);
}
function glView(from, to) {
  const rows = journal().filter((e) => e.date >= from && e.date <= to).flatMap((e) => e.lines.map((l) => ({ date: e.date, memo: e.memo, account: `${l.account} · ${accName(l.account)}`, debit: l.debit, credit: l.credit, co: e.company }))).reverse();
  return table([{ key: 'date', label: 'Date', fmt: 'date' }, { key: 'memo', label: 'Entry' }, { key: 'account', label: 'Account' }, { key: (r) => (r.debit ? money(r.debit) : ''), label: 'Debit', cls: 'r' }, { key: (r) => (r.credit ? money(r.credit) : ''), label: 'Credit', cls: 'r' }], rows.slice(0, 300));
}
function exportCSV(from, to) {
  const rows = [['Date', 'Company', 'Entry', 'Account code', 'Account', 'Debit (ZMW)', 'Credit (ZMW)']];
  journal().filter((e) => e.date >= from && e.date <= to).forEach((e) => e.lines.forEach((l) => rows.push([e.date, company(e.company)?.short, e.memo, l.account, accName(l.account), l.debit, l.credit])));
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  offerFile(`general-ledger-${from}-to-${to}.csv`, csv, 'text/csv', 'The general ledger as a CSV file. Open it in Excel or send it to the accountant.');
}
export { accType };
