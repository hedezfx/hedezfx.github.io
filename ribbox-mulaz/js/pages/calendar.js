// Deadlines: one month calendar of everything due, plus a list.
import { deadlines } from '../core/alerts.js';
import { esc, today, fdate } from '../core/util.js';
import { head, coChip } from './kit.js';

export function render(el) {
  let base = new Date(today() + 'T00:00:00'); base.setDate(1);
  const draw = () => {
    const all = deadlines();
    const y = base.getFullYear(); const m = base.getMonth();
    const first = (new Date(y, m, 1).getDay() + 6) % 7; const days = new Date(y, m + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < first; i++) cells.push('<div class="cal-c off"></div>');
    for (let d = 1; d <= days; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const ev = all.filter((x) => x.date === iso);
      cells.push(`<div class="cal-c${iso === today() ? ' today' : ''}"><b>${d}</b>${ev.slice(0, 3).map((x) => `<a class="ev ${x.tone}" href="${x.href}" title="${esc(x.title)}">${esc(x.title)}</a>`).join('')}${ev.length > 3 ? `<small>+${ev.length - 3} more</small>` : ''}</div>`);
    }
    const up = all.filter((x) => x.days >= 0).slice(0, 20);
    el.innerHTML = `${head('Deadlines', 'Tender closings, certificate expiry, bills, invoices, jobs and tax returns in one place.')}
    <div class="cal-grid"><section class="card pad"><div class="card-h"><button class="icon-btn" id="prev" aria-label="Previous month">‹</button><h2>${base.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</h2><button class="icon-btn" id="next" aria-label="Next month">›</button></div>
      <div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="cal-hd">${d}</div>`).join('')}${cells.join('')}</div>
      <div class="legend cal-legend"><span class="tender">Tenders</span><span class="cert">Certificates</span><span class="money-in">Money in</span><span class="money-out">Money out</span><span class="job">Jobs</span><span class="tax">Tax</span></div></section>
    <section class="card pad"><div class="card-h"><h2>Next 20</h2></div><ul class="dl">${up.map((x, i) => `<li style="--i:${i}"><span class="dl-d"><b>${x.days === 0 ? 'Today' : x.days}</b>${x.days === 0 ? '' : 'days'}</span><a href="${x.href}">${esc(x.title)}<small>${fdate(x.date)} · ${esc(x.kind)}</small></a>${x.company !== 'all' ? coChip(x.company) : ''}</li>`).join('')}</ul></section></div>`;
    el.querySelector('#prev').onclick = () => { base.setMonth(base.getMonth() - 1); draw(); };
    el.querySelector('#next').onclick = () => { base.setMonth(base.getMonth() + 1); draw(); };
  };
  draw();
}
