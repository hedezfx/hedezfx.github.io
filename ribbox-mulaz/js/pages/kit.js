// Page building blocks shared by every screen.
import { esc } from '../core/util.js';
import { data, company } from '../core/store.js';

export const head = (title, sub = '', actions = '') => `<header class="page-head">
  <div><h1 class="reveal"><span>${esc(title)}</span></h1>${sub ? `<p class="reveal-2">${esc(sub)}</p>` : ''}</div>
  <div class="page-actions">${actions}</div></header>`;

export const coChip = (id) => { const c = company(id); return c ? `<span class="co-chip" style="--c:${c.color}">${esc(c.short)}</span>` : ''; };
export const coGrad = (id) => (id === 'mwc' ? 'linear-gradient(135deg,#E2683C 0%,#C9472A 55%,#8E2E18 100%)' : 'linear-gradient(135deg,#1C8790 0%,#1F6FB8 65%,#123F7A 100%)');
export const coOptions = () => data().companies.map((c) => [c.id, c.short]);
export const defaultCo = () => (data().settings.scope === 'all' ? 'rbx' : data().settings.scope);
export const btn = (label, attrs = '', cls = 'btn') => `<button class="${cls}" ${attrs}><span class="swap">${esc(label)}</span></button>`;
export const linkMore = (href, label) => `<a class="more" href="${href}">${esc(label)}<svg viewBox="0 0 24 24"><path class="shaft" d="M4 12h14"/><path d="M13 6l6 6-6 6"/></svg></a>`;
export const stat = (label, value, sub = '', tone = '') => `<div class="stat ${tone}"><span class="stat-l">${esc(label)}</span><b class="stat-v" data-pop="${esc(value)}">${esc(value)}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;

const STATUS = { draft: '', sent: 'blue', 'part-paid': 'amber', paid: 'green', overdue: 'red', 'overdue-part': 'red', accepted: 'green', declined: 'red', expired: 'grey', converted: 'green', void: 'grey',
  identified: 'grey', preparing: 'amber', submitted: 'blue', evaluation: 'purple', awarded: 'green', lost: 'red', cancelled: 'grey', open: 'amber', delivered: 'green', received: 'green', ordered: 'blue', posted: 'green' };
const LABEL = { 'part-paid': 'Part paid', 'overdue-part': 'Overdue (part paid)', evaluation: 'Under evaluation' };
export const status = (s) => `<span class="badge ${STATUS[s] || ''}">${esc(LABEL[s] || (s ? s[0].toUpperCase() + s.slice(1) : ''))}</span>`;

// Animate any [data-pop] numbers on the page with the digit pop-in.
export function popAll(root) {
  root.querySelectorAll('[data-pop]').forEach((el, k) => {
    const text = el.dataset.pop;
    el.innerHTML = [...text].map((ch, i) => (ch === ' ' ? '&nbsp;' : `<span class="dg in" style="--i:${i + k * 2}">${esc(ch)}</span>`)).join('');
  });
}

// 3D tilt with glare on cards that carry .tilt (fine pointers only).
export function tilt(root) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.querySelectorAll('.tilt').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5; const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(800px) rotateX(${-y * 7}deg) rotateY(${x * 8}deg)`;
      card.style.setProperty('--gx', `${(x + 0.5) * 100}%`); card.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });
}
