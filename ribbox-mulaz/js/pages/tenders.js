// Tender centre: find, prepare, submit and track government tenders on a drag-and-drop board.
import { list, inScope, save, get } from '../core/store.js';
import { formGrid, validate } from '../core/form.js';
import { modal, toast, shake } from '../core/ui.js';
import { formData, today, addDays, sum, money, esc, daysFromToday, fdate } from '../core/util.js';
import { toZMW } from '../core/calc.js';
import { defaultDocs } from '../core/seed.js';
import { head, stat, coChip, coOptions, defaultCo, popAll } from './kit.js';

export const STAGES = [['identified', 'Found'], ['preparing', 'Preparing bid'], ['submitted', 'Submitted'], ['evaluation', 'Under evaluation'], ['awarded', 'Won'], ['lost', 'Lost']];

export function readiness(t) {
  const docs = t.docs || [];
  const ok = docs.filter((d) => {
    if (d.complianceId) { const k = get('compliance', d.complianceId); return k && (!k.expires || k.expires >= (t.closing || today())); }
    return d.done;
  }).length;
  return docs.length ? Math.round((ok / docs.length) * 100) : 0;
}
export function expiredDocs(t) {
  return (t.docs || []).filter((d) => { const k = d.complianceId && get('compliance', d.complianceId); return k && k.expires && k.expires < (t.closing || today()); });
}

export const tenderFields = [
  { name: 'company', label: 'Bidding company', type: 'select', options: coOptions }, { name: 'title', label: 'Tender title', required: true, full: true },
  { name: 'entity', label: 'Procuring entity', required: true, placeholder: 'e.g. Ministry of Health' }, { name: 'ref', label: 'Tender number' },
  { name: 'source', label: 'Where you found it', type: 'select', options: ['ZPPA e-GP', 'Newspaper', 'Entity website', 'Direct invitation', 'Donor portal (UNGM, World Bank)', 'Other'] },
  { name: 'method', label: 'Method', type: 'select', options: ['Open National Bidding', 'Open International Bidding', 'Restricted Bidding', 'Request for Quotations', 'Direct Bidding', 'Framework Agreement'] },
  { name: 'published', label: 'Published', type: 'date' }, { name: 'clarify', label: 'Clarification deadline', type: 'date', hint: 'Often 10 days before closing' },
  { name: 'siteVisit', label: 'Pre-bid meeting or site visit', type: 'date' }, { name: 'closing', label: 'Closing date', type: 'date', required: true },
  { name: 'value', label: 'Your bid value', type: 'number' }, { name: 'currency', label: 'Currency', type: 'select', options: ['ZMW', 'USD'] },
  { name: 'fee', label: 'Participation fee', type: 'number', hint: 'Paid on the e-GP system, often K500–K1,000' },
  { name: 'security', label: 'Bid security required', placeholder: 'e.g. 2% bank guarantee' }, { name: 'securityAmount', label: 'Bid security amount', type: 'number' },
  { name: 'securityExpiry', label: 'Bid security valid until', type: 'date' }, { name: 'notes', label: 'Notes', type: 'textarea', full: true },
];

export function addTender(done) {
  const dlg = modal({ title: 'Add a tender', wide: true, body: formGrid(tenderFields, { company: defaultCo(), source: 'ZPPA e-GP', currency: 'ZMW', closing: addDays(today(), 21) }),
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save tender</button>' });
  dlg.querySelector('#ok').addEventListener('click', (e) => {
    const f = dlg.querySelector('form'); if (!validate(f, shake)) { e.preventDefault(); return; }
    const v = formData(f);
    const linked = list('compliance').filter((k) => k.company === v.company).map((k) => k.id);
    const t = save('tenders', { ...v, status: 'identified', docs: defaultDocs(linked) }, 'Tender');
    toast('Tender added with its document checklist'); done?.(t);
  });
}

export function render(el) {
  const all = () => list('tenders').filter(inScope);
  const live = all().filter((t) => ['identified', 'preparing', 'submitted', 'evaluation'].includes(t.status));
  const decided = all().filter((t) => ['awarded', 'lost'].includes(t.status));
  const won = decided.filter((t) => t.status === 'awarded');
  const soon = live.filter((t) => ['identified', 'preparing'].includes(t.status) && daysFromToday(t.closing) >= 0 && daysFromToday(t.closing) <= 14);
  const blocked = live.filter((t) => expiredDocs(t).length);

  el.innerHTML = `${head('Tender centre', 'Find, prepare, submit and track government tenders in one place.', '<a class="btn ghost" href="https://eprocure.zppa.org.zm/epps/home" target="_blank" rel="noopener">Open ZPPA e-GP ↗</a><button class="btn" id="add">＋ Add tender</button>')}
  <section class="stats">${stat('Live tenders', String(live.length), `${money(sum(live, (t) => toZMW(t.value || 0, t.currency)))} in play`)}
    ${stat('Closing in 14 days', String(soon.length), soon[0] ? `Next: ${esc(soon[0].title.slice(0, 38))}` : 'None', soon.length ? 'warn' : '')}
    ${stat('Win rate', decided.length ? Math.round((won.length / decided.length) * 100) + '%' : '—', `${won.length} won of ${decided.length} decided`)}
    ${stat('Value won', money(sum(won, (t) => toZMW(t.awardValue || t.value || 0, t.currency))), 'Dollar contracts counted at the rate in Settings')}</section>
  ${blocked.length ? `<div class="banner red">⚠ ${blocked.length} live tender${blocked.length > 1 ? 's need' : ' needs'} certificates that will have expired by closing: ${blocked.map((t) => `<a href="#tender-${t.id}">${esc(t.title)}</a>`).join(', ')}. Renew them in <a href="#compliance">Certificates</a>.</div>` : ''}
  <section class="kanban" id="kb">${STAGES.map(([s, label]) => `<div class="kcol" data-s="${s}"><div class="kcol-h"><b>${label}</b><span class="count">${all().filter((t) => t.status === s).length}</span></div>
    <div class="kcol-b">${all().filter((t) => t.status === s).sort((a, b) => (a.closing < b.closing ? -1 : 1)).map(card).join('') || '<p class="kempty">Drop tenders here</p>'}</div></div>`).join('')}</section>
  <section class="card pad tips"><div class="card-h"><h2>Bid checklist the system enforces</h2></div><ul class="ticks">
    <li>Bids on ZPPA e-GP are submitted online before the closing time; late, physical and emailed bids are rejected.</li>
    <li>Pay the participation fee on e-GP and quote the tender number on the deposit slip.</li>
    <li>Ask clarification questions on e-GP before the clarification deadline.</li>
    <li>Upload files that open: an unreadable attachment can make a bid non-responsive.</li>
    <li>Keep ZRA, NAPSA, NHIMA, Workers’ Compensation and ZAMRA certificates valid past the closing date.</li></ul></section>`;
  popAll(el);
  el.querySelector('#add').onclick = () => addTender((t) => { location.hash = `#tender-${t.id}`; });

  // Drag and drop between stages (desktop); tap a card to open it.
  let dragId = null;
  el.querySelectorAll('.tcard').forEach((c) => {
    c.addEventListener('dragstart', (e) => { dragId = c.dataset.id; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
    c.addEventListener('dragend', () => c.classList.remove('dragging'));
  });
  el.querySelectorAll('.kcol').forEach((col) => {
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', (e) => { e.preventDefault(); col.classList.remove('over'); if (!dragId) return; save('tenders', { id: dragId, status: col.dataset.s }, 'Tender stage'); toast(`Moved to ${STAGES.find((s) => s[0] === col.dataset.s)[1]}`); render(el); });
  });
}

function card(t) {
  const d = daysFromToday(t.closing); const r = readiness(t); const exp = expiredDocs(t).length;
  const due = ['identified', 'preparing'].includes(t.status) ? (d < 0 ? '<span class="badge red">Closed</span>' : `<span class="badge ${d <= 3 ? 'red' : d <= 10 ? 'amber' : 'blue'}">${d === 0 ? 'Closes today' : `${d} days left`}</span>`) : `<span class="badge grey">${fdate(t.closing)}</span>`;
  return `<a class="tcard" draggable="true" data-id="${t.id}" href="#tender-${t.id}"><div class="tc-top">${coChip(t.company)}${due}</div><b>${esc(t.title)}</b><small>${esc(t.entity)}</small>
    <div class="tc-meta"><span>${t.value ? money(t.value, t.currency) : 'Value not set'}</span>${['awarded', 'lost', 'cancelled'].includes(t.status) ? '' : `<span class="ring" style="--p:${r}" title="Documents ready"><i>${r}%</i></span>`}</div>${exp ? `<em class="tc-warn">${exp} certificate${exp > 1 ? 's' : ''} expired</em>` : ''}</a>`;
}
