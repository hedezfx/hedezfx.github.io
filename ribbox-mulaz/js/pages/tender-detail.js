// One tender: countdown, key dates, document readiness, bid/no-bid check, pricing and outcome.
import { get, save, remove, list, nextNumber } from '../core/store.js';
import { formGrid, validate } from '../core/form.js';
import { modal, toast, shake, confirmBox, confetti } from '../core/ui.js';
import { formData, esc, fdate, daysFromToday, money, today, uid } from '../core/util.js';
import { head, coChip, status } from './kit.js';
import { STAGES, readiness, expiredDocs, tenderFields } from './tenders.js';

const QUESTIONS = ['We meet every eligibility rule (registration, licences, experience)', 'All certificates will still be valid on the closing day',
  'We can source the goods from an accredited manufacturer in time', 'We can deliver to the sites and timeline asked', 'Our price leaves at least a 15% margin',
  'We can raise the bid security if one is required', 'We have done similar work and can show references'];

export function render(el, { args }) {
  const t = get('tenders', args[0]);
  if (!t) { el.innerHTML = '<p>Tender not found. <a href="#tenders">Back to the tender centre</a></p>'; return; }
  const d = daysFromToday(t.closing); const r = readiness(t); const exp = expiredDocs(t);
  const score = (t.bid || []).filter(Boolean).length;
  const dates = [['Published', t.published], ['Clarification deadline', t.clarify], ['Pre-bid meeting / site visit', t.siteVisit], ['Closing', t.closing], ['Bid security valid until', t.securityExpiry]].filter((x) => x[1]);

  el.innerHTML = `${head(t.title, `${t.entity}${t.ref ? ' · ' + t.ref : ''}`, `<a class="btn ghost" href="#tenders">Back</a><button class="btn ghost" id="edit">Edit</button><button class="btn" id="quote">Price it as a quotation</button>`)}
  <div class="td-grid">
    <section class="grad-card td-hero">
      <div class="td-row">${coChip(t.company)}${status(t.status)}<span class="glass-tile mini">${esc(t.source || '')}</span><span class="glass-tile mini">${esc(t.method || '')}</span></div>
      <div class="td-count"><b>${['identified', 'preparing'].includes(t.status) ? (d < 0 ? 'Closed' : d === 0 ? 'Today' : d) : fdate(t.closing)}</b><span>${['identified', 'preparing'].includes(t.status) && d > 0 ? 'days to closing' : 'closing date'}</span></div>
      <div class="td-tiles"><div class="glass-tile"><span>Bid value</span><b>${t.value ? money(t.value, t.currency) : '—'}</b></div><div class="glass-tile"><span>Bid security</span><b>${t.securityAmount ? money(t.securityAmount, t.currency) : esc(t.security || 'None')}</b></div><div class="glass-tile"><span>Ready</span><b>${r}%</b></div></div>
      <div class="seg glass-seg" id="stage">${STAGES.map(([s, l]) => `<button data-s="${s}" class="${t.status === s ? 'on' : ''}">${l}</button>`).join('')}</div>
    </section>
    <section class="card pad"><div class="card-h"><h2>Key dates</h2></div><ol class="timeline">${dates.map(([k, v]) => { const dd = daysFromToday(v); return `<li class="${dd < 0 ? 'past' : ''}"><b>${k}</b><span>${fdate(v)}${dd >= 0 ? ` · in ${dd} days` : ''}</span></li>`; }).join('')}</ol></section>
    <section class="card pad td-docs"><div class="card-h"><h2>Bid documents</h2><span class="count">${r}%</span></div>
      ${exp.length ? `<div class="banner red">Expired by closing: ${exp.map((x) => esc(x.name)).join(', ')}. <a href="#compliance">Renew in Certificates</a>.</div>` : ''}
      <ul class="docs" id="docs">${(t.docs || []).map((x, i) => { const k = x.complianceId && get('compliance', x.complianceId); const ok = k ? (!k.expires || k.expires >= t.closing) : x.done;
        return `<li>${k ? `<span class="auto ${ok ? 'ok' : 'bad'}">${ok ? '✓' : '!'}</span><span>${esc(x.name)}<small>${ok ? `Linked: ${esc(k.ref)}${k.expires ? ', valid to ' + fdate(k.expires) : ''}` : `Expires ${fdate(k.expires)}, before closing`}</small></span>`
          : `<label class="check"><input type="checkbox" data-i="${i}"${x.done ? ' checked' : ''}><span class="box"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></span>${esc(x.name)}</label>`}</li>`; }).join('')}</ul>
      <div class="add-doc"><input id="newdoc" placeholder="Add a required document"><button class="btn ghost sm" id="adddoc">Add</button></div></section>
    <section class="card pad glow-edge"><div class="card-h"><h2>Should we bid?</h2><span class="count">${score}/${QUESTIONS.length}</span></div>
      <ul class="docs" id="bid">${QUESTIONS.map((q, i) => `<li><label class="check"><input type="checkbox" data-i="${i}"${(t.bid || [])[i] ? ' checked' : ''}><span class="box"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></span>${esc(q)}</label></li>`).join('')}</ul>
      <p class="verdict ${score >= 6 ? 'go' : score >= 4 ? 'maybe' : 'no'}">${score >= 6 ? 'Strong bid. Go for it.' : score >= 4 ? 'Possible, but fix the unticked points first.' : 'Risky. Consider skipping this one.'}</p></section>
    <section class="card pad"><div class="card-h"><h2>Outcome</h2></div>${t.status === 'awarded' ? `<p><b>Won.</b> Contract value ${money(t.awardValue || t.value || 0, t.currency)}${t.contractRef ? ` · contract ${esc(t.contractRef)}` : ''}.</p><div class="row-btns"><button class="btn sm" id="toinv">Create invoice</button><button class="btn ghost sm" id="topo">Order from supplier</button></div>`
      : t.status === 'lost' ? `<p><b>Lost.</b> ${esc(t.lostReason || 'No reason recorded.')}</p>` : '<p class="muted">Record the result once the evaluation is out.</p>'}
      <div class="row-btns"><button class="btn ghost sm" id="won">Record win</button><button class="btn ghost sm" id="lost">Record loss</button><button class="btn ghost sm" id="del">Delete tender</button></div>
      ${t.notes ? `<p class="note-box">${esc(t.notes)}</p>` : ''}</section>
  </div>`;

  const rerender = () => render(el, { args });
  el.querySelector('#stage').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; save('tenders', { id: t.id, status: b.dataset.s }, 'Tender stage'); if (b.dataset.s === 'awarded') confetti(b); toast('Stage updated'); rerender(); };
  el.querySelector('#docs').addEventListener('change', (e) => { const i = e.target.dataset.i; if (i == null) return; t.docs[i].done = e.target.checked; save('tenders', { id: t.id, docs: t.docs }, 'Tender documents'); setTimeout(rerender, 260); });
  el.querySelector('#bid').addEventListener('change', (e) => { const b = t.bid || []; b[e.target.dataset.i] = e.target.checked; save('tenders', { id: t.id, bid: b }, 'Bid decision'); setTimeout(rerender, 260); });
  el.querySelector('#adddoc').onclick = () => { const v = el.querySelector('#newdoc').value.trim(); if (!v) { shake(el.querySelector('#newdoc'), 'Type the document name'); return; } save('tenders', { id: t.id, docs: [...t.docs, { name: v, done: false, complianceId: '' }] }, 'Tender documents'); rerender(); };
  el.querySelector('#edit').onclick = () => {
    const dlg = modal({ title: 'Edit tender', wide: true, body: formGrid(tenderFields, t), actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save</button>' });
    dlg.querySelector('#ok').addEventListener('click', (e) => { const f = dlg.querySelector('form'); if (!validate(f, shake)) { e.preventDefault(); return; } save('tenders', { id: t.id, ...formData(f) }, 'Tender'); toast('Tender saved'); rerender(); });
  };
  el.querySelector('#quote').onclick = () => {
    const q = save('documents', { id: uid('doc'), company: t.company, type: 'quote', number: nextNumber(t.company, 'quote'), date: today(), due: t.closing, partyId: findCustomer(t), currency: t.currency || 'ZMW', vat: false, ref: t.ref || t.title,
      status: 'draft', lines: [{ itemId: '', desc: t.title, qty: 1, price: t.value || 0 }], notes: `Bid for ${t.entity}`, terms: 'Prices valid for the bid validity period.' }, 'Quotation');
    toast('Draft price schedule created as a quotation'); location.hash = `#doc-quote-${q.id}`;
  };
  el.querySelector('#won').onclick = () => {
    const dlg = modal({ title: 'Record a win', body: formGrid([{ name: 'awardValue', label: 'Contract value', type: 'number', default: t.value }, { name: 'contractRef', label: 'Contract or LPO number' }]),
      actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save win</button>' });
    dlg.querySelector('#ok').addEventListener('click', (e) => { save('tenders', { id: t.id, status: 'awarded', ...formData(dlg.querySelector('form')) }, 'Tender won'); confetti(e.currentTarget); toast('Congratulations on the win'); rerender(); });
  };
  el.querySelector('#lost').onclick = () => {
    const dlg = modal({ title: 'Record a loss', body: formGrid([{ name: 'lostReason', label: 'Why did we lose? (price, documents, specs…)', type: 'textarea', full: true }]),
      actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save</button>' });
    dlg.querySelector('#ok').addEventListener('click', () => { save('tenders', { id: t.id, status: 'lost', ...formData(dlg.querySelector('form')) }, 'Tender lost'); toast('Saved. The lesson is kept for next time.'); rerender(); });
  };
  el.querySelector('#toinv')?.addEventListener('click', () => { const n = save('documents', { id: uid('doc'), company: t.company, type: 'invoice', number: nextNumber(t.company, 'invoice'), date: today(), due: today(), partyId: findCustomer(t), currency: t.currency, vat: false, ref: t.contractRef || t.ref, status: 'draft', lines: [{ desc: t.title, qty: 1, price: t.awardValue || t.value || 0 }], notes: '', terms: 'Payment as per contract.' }, 'Invoice'); location.hash = `#doc-invoice-${n.id}`; });
  el.querySelector('#topo')?.addEventListener('click', () => { location.hash = '#doc-po-new'; });
  el.querySelector('#del').onclick = async () => { if (await confirmBox('Delete this tender?')) { remove('tenders', t.id, 'Tender'); location.hash = '#tenders'; } };
}

function findCustomer(t) {
  const hit = list('customers').find((c) => c.name.toLowerCase() === (t.entity || '').toLowerCase());
  if (hit) return hit.id;
  return save('customers', { name: t.entity, type: 'Government', contact: '', phone: '', email: '', address: '', tpin: '', companies: [t.company] }, 'Customer').id;
}
