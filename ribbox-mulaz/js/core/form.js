// Builds forms and tables from simple field lists, so each page stays small.
import { esc, money, fdate } from './util.js';
import { data } from './store.js';

// field: { name, label, type: text|number|date|select|textarea|check|companies, options, required, full, hint, step }
export function field(f, value) {
  const v = value ?? f.default ?? '';
  const req = f.required ? ' required' : '';
  const id = `f_${f.name}`;
  let input;
  if (f.type === 'select') {
    const opts = (typeof f.options === 'function' ? f.options() : f.options).map((o) => {
      const [val, lab] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`;
    }).join('');
    input = `<select id="${id}" name="${f.name}"${req}>${f.blank ? '<option value="">—</option>' : ''}${opts}</select>`;
  } else if (f.type === 'textarea') {
    input = `<textarea id="${id}" name="${f.name}" rows="${f.rows || 3}"${req}>${esc(v)}</textarea>`;
  } else if (f.type === 'check') {
    return `<label class="check${f.full ? ' full' : ''}"><input type="checkbox" name="${f.name}"${v ? ' checked' : ''}><span class="box"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></span>${esc(f.label)}</label>`;
  } else if (f.type === 'companies') {
    const sel = Array.isArray(v) ? v : [data().settings.scope === 'all' ? 'rbx' : data().settings.scope];
    return `<fieldset class="fld full"><legend>${esc(f.label)}</legend><div class="row">${data().companies.map((c) =>
      `<label class="check"><input type="checkbox" name="co_${c.id}"${sel.includes(c.id) ? ' checked' : ''}><span class="box"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></span>${esc(c.short)}</label>`).join('')}</div></fieldset>`;
  } else {
    const t = f.type || 'text';
    input = `<input id="${id}" name="${f.name}" type="${t}" value="${esc(v)}"${t === 'number' ? ` step="${f.step || 'any'}"` : ''}${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}${req}${f.list ? ` list="${f.list}"` : ''}>`;
    if (f.clearable) input = `<div class="clear-wrap">${input}<button type="button" class="clear-x" aria-label="Clear">×</button></div>`;
  }
  return `<div class="fld${f.full ? ' full' : ''}"><label for="${id}">${esc(f.label)}${f.required ? ' <b>*</b>' : ''}</label>${input}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</div>`;
}
export const formGrid = (fields, rec = {}) => `<div class="grid-form">${fields.map((f) => field(f, rec[f.name])).join('')}</div>`;

export function readCompanies(form) {
  return data().companies.filter((c) => form.elements[`co_${c.id}`]?.checked).map((c) => c.id);
}

// Validate required fields, shaking the first bad one.
export function validate(form, shakeFn) {
  const bad = [...form.querySelectorAll('[required]')].find((el) => !String(el.value).trim());
  if (bad) { shakeFn(bad.closest('.fld') || bad, 'Please fill in ' + (bad.labels?.[0]?.textContent.replace('*', '').trim() || 'the required field')); bad.focus(); return false; }
  return true;
}

// cols: { key, label, fmt: 'money'|'date'|fn, cls }
export function table(cols, rows, { rowAttr = () => '', emptyText = 'Nothing here yet.' } = {}) {
  if (!rows.length) return `<div class="empty"><div class="empty-art"></div><p>${esc(emptyText)}</p></div>`;
  const cell = (c, r) => {
    const v = typeof c.key === 'function' ? c.key(r) : r[c.key];
    if (c.fmt === 'money') return money(v, r.currency);
    if (c.fmt === 'zmw') return money(v);
    if (c.fmt === 'date') return fdate(v);
    if (c.html) return v ?? '';
    return esc(v ?? '');
  };
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${cols.map((c) => `<th class="${c.cls || ''}">${esc(c.label)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((r, i) => `<tr style="--i:${Math.min(i, 12)}" ${rowAttr(r)}>${cols.map((c) => `<td class="${c.cls || ''}" data-l="${esc(c.label)}">${cell(c, r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
