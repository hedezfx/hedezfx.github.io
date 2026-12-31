// Shared UI pieces with their motion: toasts, dialogs, success check, error shake,
// number pop-in, text swap, confetti and dropdown morph.
import { esc, reduced, $ } from './util.js';

const ICONS = {
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>',
};
export const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || name}</svg>`;

export function toast(msg, kind = 'ok') {
  const host = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.setAttribute('role', 'status');
  el.innerHTML = `${kind === 'ok' ? successCheck(18) : icon(kind === 'err' ? 'x' : 'info')}<span>${esc(msg)}</span>`;
  host.prepend(el);
  let x0 = null;
  el.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  el.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 40) close(); x0 = null; });
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 190); };
  setTimeout(close, 3600);
}

export const successCheck = (size = 44) => `<svg class="success-check" width="${size}" height="${size}" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg>`;

export function shake(el, msg) {
  if (!el) return;
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  el.setAttribute('aria-invalid', 'true');
  if (msg) toast(msg, 'err');
}

// Digits rise in one by one; only changed digits animate on update.
export function popNumber(el, text) {
  const old = el.dataset.v || '';
  el.dataset.v = text;
  el.innerHTML = [...text].map((ch, i) => {
    const same = old[i] === ch && old.length === text.length;
    return ch === ' ' ? '&nbsp;' : `<span class="dg${same ? '' : ' in'}" style="--i:${i}">${esc(ch)}</span>`;
  }).join('');
}

export function swapText(btn, text) {
  const span = btn.querySelector('.swap') || btn;
  span.classList.add('leaving');
  setTimeout(() => { span.textContent = text; span.classList.remove('leaving'); span.classList.add('entering'); setTimeout(() => span.classList.remove('entering'), 260); }, 140);
}

export function confetti(from) {
  if (reduced() || !from) return;
  const r = from.getBoundingClientRect();
  const colors = ['#1C8790', '#D9542B', '#F6B91A', '#1F7CC1', '#D8172B'];
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${colors[i % 5]}`;
    document.body.appendChild(p);
    const a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 120;
    p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v - 60}px) rotate(${360 * Math.random()}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${Math.cos(a) * v * 1.2}px, ${Math.sin(a) * v + 120}px) rotate(${540 * Math.random()}deg)`, opacity: 0 }],
    { duration: 1000 + Math.random() * 300, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => p.remove();
  }
}

// Modal dialog. Returns the dialog element; call close() to dismiss.
export function modal({ title, body, wide = false, actions = '' }) {
  const dlg = document.createElement('dialog');
  dlg.className = `modal${wide ? ' wide' : ''}`;
  dlg.innerHTML = `<form method="dialog" class="modal-in" novalidate>
    <header><h2>${esc(title)}</h2><button class="icon-btn" value="cancel" aria-label="Close">${icon('x')}</button></header>
    <div class="modal-body">${body}</div>${actions ? `<footer>${actions}</footer>` : ''}</form>`;
  document.body.appendChild(dlg);
  dlg.showModal();
  dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 200));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  return dlg;
}

export function confirmBox(text, okLabel = 'Delete') {
  return new Promise((res) => {
    const d = modal({ title: 'Please confirm', body: `<p>${esc(text)}</p>`,
      actions: `<button class="btn ghost" value="no">Cancel</button><button class="btn danger" value="yes">${esc(okLabel)}</button>` });
    d.addEventListener('close', () => res(d.returnValue === 'yes'));
  });
}

// Dropdown that grows from its trigger.
export function dropdown(trigger, items) {
  document.querySelectorAll('.menu-pop').forEach((m) => m.remove());
  const r = trigger.getBoundingClientRect();
  const m = document.createElement('div');
  m.className = 'menu-pop';
  m.style.cssText = `top:${r.bottom + 6}px;left:${Math.min(r.left, innerWidth - 230)}px`;
  m.innerHTML = items.map((it, i) => `<button style="--i:${i}" data-i="${i}">${esc(it.label)}</button>`).join('');
  document.body.appendChild(m);
  m.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { items[b.dataset.i].run(); m.remove(); } });
  setTimeout(() => document.addEventListener('click', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', off); } }), 0);
}

// Hand over a file: a Download button plus Copy, for places where downloads are blocked.
export function offerFile(name, text, mime, note = '') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const d = modal({ title: 'Your file is ready', body: `<p>${esc(note || name)}</p><p class="note">If the download does not start, use Copy and paste it into a file or an email.</p>`,
    actions: `<button class="btn ghost" type="button" id="cp">Copy</button><a class="btn" href="${url}" download="${esc(name)}">Download ${esc(name)}</a>` });
  d.querySelector('#cp').onclick = async () => { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Copy was blocked by the browser', 'err'); } };
  d.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 1000));
}

export const badge = (text, kind = '') => `<span class="badge ${kind}">${esc(text)}</span>`;
export const empty = (text, cta = '') => `<div class="empty"><div class="empty-art"></div><p>${esc(text)}</p>${cta}</div>`;
export const skeleton = (rows = 4) => `<div class="skel">${'<i></i>'.repeat(rows)}</div>`;
