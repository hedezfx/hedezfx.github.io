// Global search across customers, suppliers, documents, tenders, jobs, staff and items.
import { list, company } from '../core/store.js';

export function searchAll(q) {
  const s = q.toLowerCase();
  const has = (...v) => v.some((x) => String(x || '').toLowerCase().includes(s));
  const out = [];
  list('customers').forEach((c) => has(c.name, c.contact, c.email) && out.push({ title: c.name, kind: 'Customer', sub: c.type, href: '#customers' }));
  list('suppliers').forEach((c) => has(c.name, c.category) && out.push({ title: c.name, kind: 'Supplier', sub: c.category, href: '#suppliers' }));
  const kinds = { quote: 'Quotation', invoice: 'Invoice', credit: 'Credit note', delivery: 'Delivery note', po: 'Purchase order' };
  list('documents').forEach((d) => has(d.number, d.notes, ...d.lines.map((l) => l.desc)) && out.push({ title: d.number, kind: kinds[d.type], sub: company(d.company)?.short, href: `#doc-${d.type}-${d.id}` }));
  list('receipts').forEach((r) => has(r.number, r.ref) && out.push({ title: r.number, kind: 'Receipt', sub: company(r.company)?.short, href: '#receipts' }));
  list('tenders').forEach((t) => has(t.title, t.entity, t.ref) && out.push({ title: t.title, kind: 'Tender', sub: t.entity, href: `#tender-${t.id}` }));
  list('jobs').forEach((j) => has(j.title, j.notes) && out.push({ title: j.title, kind: 'Mulaz job', sub: j.stage, href: '#jobs' }));
  list('staff').forEach((p) => has(p.name, p.position) && out.push({ title: p.name, kind: 'Staff', sub: p.position, href: '#staff' }));
  list('items').forEach((i) => has(i.name, i.sku) && out.push({ title: i.name, kind: 'Item', sub: i.sku, href: '#items' }));
  list('expenses').forEach((e) => has(e.desc, e.supplier) && out.push({ title: e.desc, kind: 'Expense', sub: e.category, href: '#expenses' }));
  list('bills').forEach((b) => has(b.desc, b.ref) && out.push({ title: b.desc, kind: 'Bill', sub: b.ref, href: '#bills' }));
  (list('brands') || []).forEach((b) => has(b.name, b.supplies) && out.push({ title: b.name, kind: 'Brand', sub: b.status, href: '#brands' }));
  return out;
}
