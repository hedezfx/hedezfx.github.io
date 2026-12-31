// Payroll: monthly pay run per company with PAYE, NAPSA, NHIMA and skills levy worked out,
// payslips on letterhead, and automatic posting to the books.
import { list, save, get, company, data, inScope, remove } from '../core/store.js';
import { payslip } from '../core/calc.js';
import { renderPayslip, printHTML, letterhead } from '../core/docs.js';
import { table } from '../core/form.js';
import { toast, confirmBox, confetti } from '../core/ui.js';
import { money, monthLabel, today, sum, esc, fdate } from '../core/util.js';
import { head, stat, coChip, coOptions, defaultCo, popAll } from './kit.js';

export function render(el) {
  let co = defaultCo(); let period = today().slice(0, 7);
  const draw = () => {
    const staff = list('staff').filter((s) => s.company === co);
    const lines = staff.map(payslip);
    const run = list('payruns').find((p) => p.company === co && p.period === period);
    const L = run ? run.lines : lines; const s = (f) => sum(L, f);
    el.innerHTML = `${head('Payroll', 'Pay runs with Zambian PAYE, NAPSA, NHIMA and skills levy worked out for you.', `<a class="btn ghost" href="#staff">Manage staff</a>`)}
    <div class="filters"><span class="lbl">Company</span><select id="co">${coOptions().map(([v, l]) => `<option value="${v}"${v === co ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <span class="lbl">Month</span><input type="month" id="period" value="${period}"></div>
    <section class="stats">${stat('Gross pay', money(s((l) => l.gross)), `${L.length} staff`)}${stat('Net pay to staff', money(s((l) => l.net)), 'Paid from the bank')}
      ${stat('PAYE to ZRA', money(s((l) => l.paye)), 'Due by the 10th')}${stat('NAPSA (both shares)', money(s((l) => l.napsa + l.empNapsa)), 'Due by the 10th')}
      ${stat('NHIMA (both shares)', money(s((l) => l.nhima + l.empNhima)), 'Due by the 10th')}${stat('Total cost to company', money(s((l) => l.gross + l.empNapsa + l.empNhima + l.sdl)), 'Incl. employer share and levy')}</section>
    <section class="card pad"><div class="card-h"><h2>${monthLabel(period)} · ${esc(company(co).short)} ${run ? '<span class="badge green">Posted</span>' : '<span class="badge amber">Not yet run</span>'}</h2>
      <div class="row-btns">${run ? '<button class="btn ghost sm" id="slips">Print all payslips</button><button class="btn ghost sm" id="undo">Undo run</button>' : `<button class="btn sm" id="runbtn"${L.length ? '' : ' disabled'}>Run payroll and post to books</button>`}<button class="btn ghost sm" id="sched">Print returns summary</button></div></div>
      ${table([{ key: 'name', label: 'Employee' }, { key: 'gross', label: 'Gross', fmt: 'zmw', cls: 'r' }, { key: 'paye', label: 'PAYE', fmt: 'zmw', cls: 'r' }, { key: 'napsa', label: 'NAPSA', fmt: 'zmw', cls: 'r' },
        { key: 'nhima', label: 'NHIMA', fmt: 'zmw', cls: 'r' }, { key: 'advance', label: 'Advance', fmt: 'zmw', cls: 'r' }, { key: 'net', label: 'Net pay', fmt: 'zmw', cls: 'r' },
        { key: (l) => (run ? `<button class="link-btn" data-slip="${l.staffId}">Payslip</button>` : ''), label: '', html: true, cls: 'act' }], L, { emptyText: 'Add staff to run payroll for this company.' })}
      <p class="note">Rates in use: PAYE bands ${data().settings.payroll.bands.map(([u, r]) => `${Math.round(r * 100)}%${u ? ' to K' + u.toLocaleString() : ' above'}`).join(', ')} · NAPSA ${data().settings.payroll.napsaRate * 100}% each, ceiling K${data().settings.payroll.napsaCeiling.toLocaleString()} · NHIMA ${data().settings.payroll.nhimaRate * 100}% of basic each · Skills levy ${data().settings.payroll.sdlRate * 100}%. Change these in Settings when the law changes.</p></section>`;
    popAll(el);
    el.querySelector('#co').onchange = (e) => { co = e.target.value; draw(); };
    el.querySelector('#period').onchange = (e) => { period = e.target.value; draw(); };
    el.querySelector('#runbtn')?.addEventListener('click', (e) => {
      save('payruns', { company: co, period, date: today(), status: 'posted', lines }, 'Payroll');
      staff.filter((x) => x.advance).forEach((x) => save('staff', { id: x.id, advance: 0 }, 'Staff advance cleared'));
      confetti(e.currentTarget); toast(`Payroll for ${monthLabel(period)} posted to the books`); draw();
    });
    el.querySelector('#undo')?.addEventListener('click', async () => { if (await confirmBox('Undo this pay run? It will be removed from the books.', 'Undo')) { remove('payruns', run.id, 'Payroll'); draw(); } });
    el.querySelector('#slips')?.addEventListener('click', () => printHTML(run.lines.map((l) => renderPayslip(run, l)).join('')));
    el.querySelectorAll('[data-slip]').forEach((b) => b.onclick = () => printHTML(renderPayslip(run, run.lines.find((l) => l.staffId === b.dataset.slip))));
    el.querySelector('#sched').onclick = () => printHTML(letterhead(company(co), `<p>Statutory summary for ${monthLabel(period)}. Pay and file by the 10th of the following month.</p>
      <table class="lines"><thead><tr><th>Employee</th><th class="r">Gross</th><th class="r">PAYE</th><th class="r">NAPSA (EE+ER)</th><th class="r">NHIMA (EE+ER)</th></tr></thead><tbody>${L.map((l) => `<tr><td>${esc(l.name)}</td><td class="r">${money(l.gross)}</td><td class="r">${money(l.paye)}</td><td class="r">${money(l.napsa + l.empNapsa)}</td><td class="r">${money(l.nhima + l.empNhima)}</td></tr>`).join('')}</tbody></table>
      <div class="totals"><span>PAYE to ZRA</span><b>${money(s((l) => l.paye))}</b><span>NAPSA</span><b>${money(s((l) => l.napsa + l.empNapsa))}</b><span>NHIMA</span><b>${money(s((l) => l.nhima + l.empNhima))}</b><span>Skills levy</span><b>${money(s((l) => l.sdl))}</b></div>`, 'Payroll Returns Summary'));
  };
  draw();
}
