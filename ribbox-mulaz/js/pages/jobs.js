// Mulaz workshop jobs: consultation → 3D design → materials → production → installation → done.
import { list, inScope, save, get, remove } from '../core/store.js';
import { formGrid, validate } from '../core/form.js';
import { modal, toast, shake, confirmBox, dropdown, confetti } from '../core/ui.js';
import { formData, today, addDays, money, esc, fdate, daysFromToday, sum } from '../core/util.js';
import { head, stat, popAll } from './kit.js';

const STAGES = [['consult', 'Consultation'], ['design', '3D design'], ['materials', 'Materials'], ['production', 'Production'], ['install', 'Installation'], ['done', 'Handed over']];

export function render(el) {
  const jobs = () => list('jobs').filter((j) => j.company === 'mwc' && inScope({ company: 'mwc' }));
  const open = jobs().filter((j) => j.stage !== 'done');
  el.innerHTML = `${head('Mulaz jobs', 'Every furniture and fit-out job from first meeting to handover.', '<button class="btn" id="add">＋ New job</button>')}
    <section class="stats">${stat('Open jobs', String(open.length), `${money(sum(open, (j) => j.value))} in work`)}${stat('Due in 7 days', String(open.filter((j) => daysFromToday(j.due) <= 7).length), 'Keep the workshop on time')}${stat('Awaiting design approval', String(open.filter((j) => j.stage === 'design').length), 'Send the 3D renders')}</section>
    ${inScope({ company: 'mwc' }) ? '' : '<div class="banner">Switch to Mulaz or Both companies to see workshop jobs.</div>'}
    <section class="stage-board">${STAGES.map(([s, l], si) => `<div class="stage"><div class="stage-h"><span class="dot-n">${si + 1}</span><b>${l}</b><span class="count">${jobs().filter((j) => j.stage === s).length}</span></div>
      ${jobs().filter((j) => j.stage === s).map((j, i) => `<div class="job card tilt" data-id="${j.id}" style="--i:${i}"><b>${esc(j.title)}</b><small>${esc(get('customers', j.customerId)?.name || '')}</small>
        <div class="job-f"><span>${money(j.value)}</span><span class="badge ${daysFromToday(j.due) < 0 ? 'red' : daysFromToday(j.due) <= 7 ? 'amber' : ''}">${fdate(j.due)}</span></div>
        <div class="job-b">${si > 0 ? '<button class="icon-btn sm" data-mv="-1" aria-label="Back a stage">‹</button>' : ''}${si < 5 ? '<button class="btn sm" data-mv="1">Next stage ›</button>' : ''}</div></div>`).join('')}</div>`).join('')}</section>`;
  popAll(el);
  el.querySelector('#add').onclick = () => edit({});
  el.querySelector('.stage-board').addEventListener('click', (e) => {
    const card = e.target.closest('.job'); if (!card) return; const j = get('jobs', card.dataset.id);
    const mv = e.target.closest('[data-mv]');
    if (mv) { const i = STAGES.findIndex((s) => s[0] === j.stage) + Number(mv.dataset.mv); save('jobs', { id: j.id, stage: STAGES[i][0] }, 'Job stage'); if (STAGES[i][0] === 'done') confetti(mv); toast(`Moved to ${STAGES[i][1]}`); render(el); return; }
    dropdown(card, [{ label: 'Edit job', run: () => edit(j) }, { label: 'Create quotation', run: () => { location.hash = '#doc-quote-new'; } }, { label: 'Delete', run: async () => { if (await confirmBox('Delete this job?')) { remove('jobs', j.id, 'Job'); render(el); } } }]);
  });
  function edit(rec) {
    const dlg = modal({ title: rec.id ? 'Edit job' : 'New job', body: formGrid([
      { name: 'title', label: 'Job', required: true, full: true, placeholder: 'e.g. Kitchen units for Kabulonga house' },
      { name: 'customerId', label: 'Client', type: 'select', blank: true, options: () => list('customers').filter((c) => (c.companies || []).includes('mwc')).map((c) => [c.id, c.name]) },
      { name: 'stage', label: 'Stage', type: 'select', options: STAGES }, { name: 'value', label: 'Job value (ZMW)', type: 'number' }, { name: 'start', label: 'Start', type: 'date' },
      { name: 'due', label: 'Handover date', type: 'date', required: true }, { name: 'notes', label: 'Notes (materials, finish, sizes)', type: 'textarea', full: true }], rec.id ? rec : { stage: 'consult', start: today(), due: addDays(today(), 21) }),
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save job</button>' });
    dlg.querySelector('#ok').addEventListener('click', (e) => { const f = dlg.querySelector('form'); if (!validate(f, shake)) { e.preventDefault(); return; } save('jobs', { ...rec, company: 'mwc', ...formData(f) }, 'Job'); toast('Job saved'); render(el); });
  }
}
