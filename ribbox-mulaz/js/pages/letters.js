// Letterheads and letters: preview each company's letterhead and write letters on it,
// with ready templates (tender cover letter, payment reminder, introduction).
import { list, inScope, save, get, remove, company, data, nextNumber } from '../core/store.js';
import { formGrid, validate, table } from '../core/form.js';
import { modal, toast, shake, dropdown, confirmBox } from '../core/ui.js';
import { formData, today, esc } from '../core/util.js';
import { letterhead, renderLetter, printHTML } from '../core/docs.js';
import { head, coChip, coOptions, defaultCo } from './kit.js';

const TEMPLATES = {
  blank: { subject: '', body: '' },
  cover: { subject: 'RE: SUBMISSION OF BID FOR [TENDER NUMBER AND TITLE]', body: 'We are pleased to submit our bid for the above tender, in line with the bidding documents issued on the ZPPA e-GP system.\n\nOur bid includes the signed bid form, price schedule, technical compliance sheet and copies of our statutory certificates. We confirm that our bid remains valid for the period stated in the bidding documents.\n\nWe look forward to a favourable response.' },
  reminder: { subject: 'RE: PAYMENT REMINDER FOR INVOICE [NUMBER]', body: 'We write to remind you that invoice [number] dated [date] for [amount] remains unpaid and is now past its due date.\n\nKindly arrange payment at your earliest convenience using the bank details below. If payment has already been made, please share the proof of payment so we can update our records.\n\nThank you for your continued business.' },
  intro: { subject: 'RE: INTRODUCTION OF OUR COMPANY', body: 'We are writing to introduce our company and the services we offer.\n\nWe would welcome the opportunity to be considered for your upcoming requirements, and our company profile is attached for your reference.\n\nWe look forward to working with you.' },
};

export function render(el) {
  el.innerHTML = `${head('Letterheads & letters', 'Each company prints on its own letterhead, in its own colours. Write letters on them here.', '<button class="btn" id="add">＋ New letter</button>')}
    <section class="lh-previews">${data().companies.map((c) => `<div class="card pad lh-card"><div class="card-h"><h2>${esc(c.short)} letterhead</h2><button class="btn ghost sm" data-blank="${c.id}">Print blank</button></div>
      <div class="lh-mini">${letterhead(c, '<p style="color:#8a93a3">Dear Sir or Madam,</p><p style="color:#b4bcc8">Your letter text goes here, printed on the company letterhead with its own colours, logo, registration details and bank details in the footer.</p>')}</div></div>`).join('')}</section>
    <section class="card pad" id="t"></section>`;
  const draw = () => { el.querySelector('#t').innerHTML = `<div class="card-h"><h2>Letters</h2></div>` + table([{ key: 'date', label: 'Date', fmt: 'date' }, { key: 'ref', label: 'Ref' }, { key: 'subject', label: 'Subject' }, { key: (r) => coChip(r.company), label: 'Company', html: true }],
    list('letters').filter(inScope).sort((a, b) => (a.date < b.date ? 1 : -1)), { rowAttr: (r) => `data-open="${r.id}"`, emptyText: 'No letters yet. Start from a template.' }); };
  el.querySelectorAll('[data-blank]').forEach((b) => b.onclick = () => printHTML(letterhead(company(b.dataset.blank), '')));
  el.querySelector('#add').onclick = () => edit({});
  el.querySelector('#t').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-open]'); if (!tr) return; const l = get('letters', tr.dataset.open);
    dropdown(tr.querySelector('td:last-child'), [{ label: 'Print', run: () => printHTML(renderLetter(l)) }, { label: 'Edit', run: () => edit(l) }, { label: 'Delete', run: async () => { if (await confirmBox('Delete this letter?')) { remove('letters', l.id, 'Letter'); draw(); } } }]); });

  function edit(rec) {
    const v0 = rec.id ? rec : { company: defaultCo(), date: today(), signName: data().settings.user.name, signTitle: 'Managing Director', template: 'blank' };
    const dlg = modal({ title: rec.id ? 'Edit letter' : 'New letter', wide: true, body: formGrid([
      { name: 'company', label: 'Letterhead', type: 'select', options: coOptions }, ...(rec.id ? [] : [{ name: 'template', label: 'Start from', type: 'select', options: [['blank', 'Blank letter'], ['cover', 'Tender cover letter'], ['reminder', 'Payment reminder'], ['intro', 'Company introduction']] }]),
      { name: 'date', label: 'Date', type: 'date' }, { name: 'to', label: 'To (name and address)', type: 'textarea', rows: 3, required: true },
      { name: 'subject', label: 'Subject', full: true, required: true }, { name: 'body', label: 'Letter', type: 'textarea', rows: 10, full: true, required: true },
      { name: 'signName', label: 'Signed by' }, { name: 'signTitle', label: 'Title' }], v0),
    actions: '<button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok" id="ok">Save and print</button>' });
    const f = dlg.querySelector('form');
    f.elements.template?.addEventListener('change', () => { const t = TEMPLATES[f.elements.template.value]; f.elements.subject.value = t.subject; f.elements.body.value = t.body; });
    dlg.querySelector('#ok').addEventListener('click', (e) => { if (!validate(f, shake)) { e.preventDefault(); return; } const v = formData(f); delete v.template;
      const l = save('letters', { ...rec, ...v, ref: rec.ref || nextNumber(v.company, 'letter') }, 'Letter'); toast('Letter saved'); draw(); setTimeout(() => printHTML(renderLetter(l)), 400); });
  }
  draw();
}
