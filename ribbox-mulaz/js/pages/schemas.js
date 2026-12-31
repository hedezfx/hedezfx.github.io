// Field lists and table columns for the simple record screens.
import { coOptions, coChip, status } from './kit.js';
import { CATEGORIES } from '../core/ledger.js';
import { daysFromToday, money, esc } from '../core/util.js';

const days = (iso) => { const d = daysFromToday(iso); if (d == null) return '<span class="badge green">No expiry</span>'; return d < 0 ? `<span class="badge red">Expired ${-d} days ago</span>` : d <= 30 ? `<span class="badge amber">${d} days left</span>` : `<span class="badge green">${d} days left</span>`; };

export const SCHEMAS = {
  customers: {
    title: 'Customers', one: 'customer', sub: 'One customer list shared by both companies.', shared: true,
    fields: [{ name: 'name', label: 'Name', required: true }, { name: 'type', label: 'Type', type: 'select', options: ['Government', 'NGO', 'Private', 'Individual', 'Donor programme'] },
      { name: 'contact', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'tpin', label: 'TPIN' },
      { name: 'address', label: 'Address', full: true }, { name: 'companies', label: 'Buys from', type: 'companies' }, { name: 'notes', label: 'Notes', type: 'textarea', full: true }],
    cols: [{ key: 'name', label: 'Name' }, { key: 'type', label: 'Type' }, { key: (r) => (r.companies || []).map(coChip).join(' '), label: 'Company', html: true }, { key: 'contact', label: 'Contact' }, { key: 'phone', label: 'Phone' }],
  },
  suppliers: {
    title: 'Suppliers', one: 'supplier', sub: 'Who you buy from, including AutoZone for ambulances.', shared: true,
    fields: [{ name: 'name', label: 'Name', required: true }, { name: 'category', label: 'What they supply' }, { name: 'country', label: 'Country' },
      { name: 'contact', label: 'Contact or email' }, { name: 'phone', label: 'Phone' }, { name: 'companies', label: 'Supplies', type: 'companies' }, { name: 'notes', label: 'Notes', type: 'textarea', full: true }],
    cols: [{ key: 'name', label: 'Name' }, { key: 'category', label: 'Supplies' }, { key: (r) => (r.companies || []).map(coChip).join(' '), label: 'Company', html: true }, { key: 'country', label: 'Country' }, { key: 'contact', label: 'Contact' }],
  },
  items: {
    title: 'Catalogue & stock', one: 'item', sub: 'Products and services with prices, costs and stock levels.',
    fields: [{ name: 'company', label: 'Company', type: 'select', options: coOptions }, { name: 'name', label: 'Name', required: true }, { name: 'sku', label: 'Code' },
      { name: 'category', label: 'Category' }, { name: 'brand', label: 'Brand / manufacturer', list: 'brand-list' }, { name: 'unit', label: 'Unit', placeholder: 'unit, box, metre' }, { name: 'price', label: 'Selling price (ZMW)', type: 'number' },
      { name: 'cost', label: 'Cost price (ZMW)', type: 'number' }, { name: 'stock', label: 'In stock', type: 'number' }, { name: 'reorder', label: 'Reorder when at or below', type: 'number' }],
    cols: [{ key: 'name', label: 'Item' }, { key: (r) => coChip(r.company), label: 'Company', html: true }, { key: 'brand', label: 'Brand' }, { key: 'category', label: 'Category' },
      { key: (r) => (r.price ? money(r.price) : '<span class="badge amber">Set price</span>'), label: 'Price', html: true, cls: 'r' }, { key: (r) => (r.price && r.cost ? Math.round(((r.price - r.cost) / r.price) * 100) + '%' : '—'), label: 'Margin', cls: 'r' },
      { key: (r) => (r.reorder > 0 && r.stock <= r.reorder ? `<span class="badge amber">${esc(r.stock)} · low</span>` : esc(r.stock ?? '')), label: 'Stock', html: true, cls: 'r' }],
  },
  staff: {
    title: 'Staff', one: 'staff member', sub: 'Employee records used by payroll and leave.',
    fields: [{ name: 'company', label: 'Company', type: 'select', options: coOptions }, { name: 'name', label: 'Full name', required: true }, { name: 'position', label: 'Position' },
      { name: 'start', label: 'Start date', type: 'date' }, { name: 'basic', label: 'Basic pay (ZMW)', type: 'number', required: true }, { name: 'housing', label: 'Housing allowance', type: 'number' },
      { name: 'transport', label: 'Transport allowance', type: 'number' }, { name: 'other', label: 'Other allowances', type: 'number' }, { name: 'advance', label: 'Advance to deduct this month', type: 'number' },
      { name: 'napsaNo', label: 'NAPSA number' }, { name: 'tpin', label: 'TPIN' }, { name: 'bank', label: 'Bank account' }, { name: 'leave', label: 'Leave days per year', type: 'number', default: 24 }],
    cols: [{ key: 'name', label: 'Name' }, { key: (r) => coChip(r.company), label: 'Company', html: true }, { key: 'position', label: 'Position' },
      { key: (r) => money((+r.basic || 0) + (+r.housing || 0) + (+r.transport || 0) + (+r.other || 0)), label: 'Gross pay', cls: 'r' }],
  },
  compliance: {
    title: 'Certificates & licences', one: 'certificate', sub: 'Every certificate a tender asks for, with expiry alerts before they lapse.',
    fields: [{ name: 'company', label: 'Company', type: 'select', options: coOptions }, { name: 'name', label: 'Certificate', required: true }, { name: 'issuer', label: 'Issued by' },
      { name: 'ref', label: 'Number' }, { name: 'issued', label: 'Issued', type: 'date' }, { name: 'expires', label: 'Expires', type: 'date', hint: 'Leave blank if it never expires' },
      { name: 'addressOk', label: 'Shows our current address?', type: 'select', options: [['', 'Not checked yet'], ['yes', 'Yes'], ['no', 'No, old address']], hint: 'Tenders can be rejected when addresses don’t match' }],
    cols: [{ key: 'name', label: 'Certificate' }, { key: (r) => coChip(r.company), label: 'Company', html: true }, { key: 'issuer', label: 'Issuer' }, { key: 'ref', label: 'Number' },
      { key: 'expires', label: 'Expires', fmt: 'date' }, { key: (r) => days(r.expires), label: 'Status', html: true },
      { key: (r) => (r.addressOk === 'yes' ? '<span class="badge green">Current</span>' : r.addressOk === 'no' ? '<span class="badge red">Old address</span>' : '<span class="badge">Check</span>'), label: 'Address', html: true }],
  },
  recurring: {
    title: 'Recurring costs', one: 'recurring cost', sub: 'Rent, salaries, subscriptions: the system reminds you and records them in one click.',
    fields: [{ name: 'company', label: 'Company', type: 'select', options: coOptions }, { name: 'desc', label: 'Description', required: true }, { name: 'category', label: 'Category', type: 'select', options: CATEGORIES },
      { name: 'amount', label: 'Amount', type: 'number', required: true }, { name: 'currency', label: 'Currency', type: 'select', options: ['ZMW', 'USD'] }, { name: 'next', label: 'Next due', type: 'date', required: true },
      { name: 'active', label: 'Active', type: 'check', default: true }],
    cols: [{ key: 'desc', label: 'Cost' }, { key: (r) => coChip(r.company), label: 'Company', html: true }, { key: 'category', label: 'Category' }, { key: 'amount', label: 'Amount', fmt: 'money', cls: 'r' },
      { key: 'next', label: 'Next due', fmt: 'date' }, { key: (r) => status(r.active ? 'open' : 'cancelled').replace('Open', 'Active').replace('Cancelled', 'Paused'), label: 'Status', html: true }],
  },
};
