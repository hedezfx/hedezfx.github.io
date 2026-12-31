// Staff leave: requests, approvals and days remaining.
import { list, save, get, inScope } from '../core/store.js';
import { formGrid, validate, table } from '../core/form.js';
import { modal, toast, shake, dropdown } from '../core/ui.js';
import { formData, today, addDays, daysBetween, sum, esc } from '../core/util.js';
import { head, coChip, status } from './kit.js';

const taken = (st) => sum(list('leave').filter((l) => l.staffId === st.id && l.status === 'approved' && l.from.slice(0, 4) === today().slice(0, 4)), (l) => l.days);

export function render(el) {
  const staff = list('staff').filter(inScope);
  el.innerHTML = `${head('Leave', 'Leave requests and how many days each person has left this year.', '<button class="btn" id="add">＋ Record leave</button>')}
    <section class="leave-cards">${staff.map((s, i) => { const left = (+s.leave || 24) - taken(s); return `<div class="card pad list-item" style="--i:${i}"><b>${esc(s.name)}</b>${coChip(s.company)}<div class="ring big" style="--p:${Math.max(0, Math.round((left / (+s.leave || 24)) * 100))}"><i>${left}</i></div><small>days left of ${+s.leave || 24}</small></div>`; }).join('') || '<p class="muted">Add staff first.</p>'}</section>
    <section class="card pad" id="t"></section>`;
  const draw = () => { el.querySelector('#t').innerHTML = table([{ key: (l) => get('staff', l.staffId)?.name, label: 'Employee' }, { key: 'type', label: 'Type' }, { key: 'from', label: 'From', fmt: 'date' }, { key: 'to', label: 'To', fmt: 'date' },
    { key: 'days', label: 'Days', cls: 'r' }, { key: (l) => status(l.status === 'approved' ? 'paid' : l.status === 'declined' ? 'declined' : 'open').replace('Paid', 'Approved').replace('Open', 'Pending'), label: 'Status', html: true }],
  list('leave').filter((l) => staff.some((s) => s.id === l.staffId)).sort((a, b) => (a.from < b.from ? 1 : -1)), { rowAttr: (r) => `data-open="${r.id}"`, emptyText: 'No leave recorded yet.' }); };
  el.querySelector('#t').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-open]'); if (!tr) return; const l = get('leave', tr.dataset.open);
    dropdown(tr.querySelector('td:last-child'), [{ label: 'Approve', run: () => { save('leave', { id: l.id, status: 'approved' }, 'Leave'); toast('Leave approved'); render(el); } }, { label: 'Decline', run: () => { save('leave', { id: l.id, status: 'declined' }, 'Leave'); render(el); } }]); });
  el.querySelector('#add').onclick = () => {
    const dlg = modal({ title: 'Record leave', body: formGrid([{ name: 'staffId', label: 'Employee', type: 'select', required: true, blank: true, options: () => staff.map((s) => [s.id, s.name]) },
      { name: 'type', label: 'Type', type: 'select', options: ['Annual', 'Sick', 'Maternity', 'Paternity', 'Compassionate', 'Unpaid'] }, { name: 'from', label: 'From', type: 'date', default: today(), required: true }, { name: 'to', label: 'To', type: 'date', default: addDays(today(), 4), required: true }]),
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save</button>' });
    dlg.querySelector('#ok').addEventListener('click', (e) => { const f = dlg.querySelector('form'); if (!validate(f, shake)) { e.preventDefault(); return; } const v = formData(f);
      if (v.to < v.from) { e.preventDefault(); shake(f.elements.to.closest('.fld'), 'The end date is before the start date'); return; }
      save('leave', { ...v, days: daysBetween(v.from, v.to) + 1, status: 'pending' }, 'Leave'); toast('Leave recorded'); render(el); });
  };
  draw();
}
