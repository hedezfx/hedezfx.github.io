// Ribbox's manufacturing partners and their products (December 2026 profile update),
// plus the upgrade that adds them to data already saved on a device.
export const BRANDS = [
  { id: 'br_ahn', company: 'rbx', name: 'AHN Biotechnologie GmbH', country: 'Germany', supplies: 'Lab consumables and benchtop equipment (pipettes, tips, PCR plastics, centrifuges, vortex mixers)', status: 'Authorised distributor', territory: 'Zambia', since: '2025-03-06', expires: '', letterId: 'k9' },
  { id: 'br_delagua', company: 'rbx', name: 'DelAgua', country: 'United Kingdom', supplies: 'Portable bacteriological water testing kits and incubators', status: 'Supplier', territory: '', since: '', expires: '', letterId: '' },
  { id: 'br_arkray', company: 'rbx', name: 'ARKRAY', country: 'Japan / India', supplies: 'Malaria rapid diagnostic tests (ParaHIT range)', status: 'Supplier', territory: '', since: '', expires: '', letterId: '' },
  { id: 'br_thermo', company: 'rbx', name: 'Thermo Fisher Scientific', country: 'USA', supplies: 'Laboratory instruments, reagents and consumables', status: 'Supplier', territory: '', since: '', expires: '', letterId: '' },
  { id: 'br_biobase', company: 'rbx', name: 'BIOBASE', country: 'China', supplies: 'Biosafety cabinets, lab and medical refrigerators, analysers', status: 'Supplier', territory: '', since: '', expires: '', letterId: '' },
  { id: 'br_scitek', company: 'rbx', name: 'Scitek', country: 'China', supplies: 'Autoclaves, incubators, centrifuges, cold storage', status: 'Supplier', territory: '', since: '', expires: '', letterId: '' },
];

export const AHN_LETTER = { id: 'k9', company: 'rbx', name: 'Letter of Authorization (AHN distributor)', issuer: 'AHN Biotechnologie GmbH', ref: 'Authorized Distributor, Zambia', issued: '2025-03-06', expires: '', addressOk: 'no' };

const item = (id, sku, name, category, unit, brand) => ({ id, company: 'rbx', sku, name, category, unit, price: 0, cost: 0, stock: 0, reorder: 0, brand });
export const PARTNER_ITEMS = [
  item('i_ahn1', 'AHN-MYPETTE', 'AHN myPette manual pipette', 'Laboratory', 'unit', 'AHN Biotechnologie GmbH'),
  item('i_ahn2', 'AHN-PIPET4U', 'AHN pipet4u electronic pipette', 'Laboratory', 'unit', 'AHN Biotechnologie GmbH'),
  item('i_ahn3', 'AHN-MC01', 'AHN myLab microcentrifuge', 'Laboratory', 'unit', 'AHN Biotechnologie GmbH'),
  item('i_ahn4', 'AHN-CLC01', 'AHN myLab clinical centrifuge', 'Laboratory', 'unit', 'AHN Biotechnologie GmbH'),
  item('i_ahn5', 'AHN-VT02', 'AHN myLab vortex mixer', 'Laboratory', 'unit', 'AHN Biotechnologie GmbH'),
  item('i_ahn6', 'AHN-TIPS', 'AHN myTip pipette tips (rack)', 'Laboratory', 'rack', 'AHN Biotechnologie GmbH'),
  item('i_dg1', 'DG-BTK1', 'DelAgua Bacteriological Test Kit No.1', 'Water testing', 'kit', 'DelAgua'),
  item('i_dg2', 'DG-BTK2', 'DelAgua Bacteriological Test Kit No.2', 'Water testing', 'kit', 'DelAgua'),
  item('i_dg3', 'DG-BTK3', 'DelAgua Bacteriological Test Kit No.3', 'Water testing', 'kit', 'DelAgua'),
  item('i_ark1', 'ARK-PARAHIT', 'ARKRAY ParaHIT malaria P. falciparum rapid test (kit)', 'Laboratory', 'kit', 'ARKRAY'),
];

export const PARTNER_SUPPLIERS = BRANDS.map((b) => ({ id: 's_' + b.id.slice(3), name: b.name, category: b.supplies, country: b.country, contact: '', phone: '', companies: ['rbx'] }));

export const NEW_ADDRESS = 'Plot 213, Lukanga Road, off Zambezi Road, Lusaka, Zambia';

// Bring data saved before this update up to date, without touching the user's own records.
export function migrate(db) {
  if ((db.meta.version || 1) >= 2) return false;
  const rbx = db.companies.find((c) => c.id === 'rbx');
  if (rbx && /Libala/i.test(rbx.address)) rbx.address = NEW_ADDRESS;
  db.brands = db.brands || [];
  const add = (col, recs) => recs.forEach((r) => { if (!db[col].some((x) => x.id === r.id)) db[col].push(structuredClone(r)); });
  add('brands', BRANDS); add('items', PARTNER_ITEMS); add('suppliers', PARTNER_SUPPLIERS); add('compliance', [AHN_LETTER]);
  const zamra = db.compliance.find((k) => k.id === 'k5'); if (zamra && !zamra.addressOk) zamra.addressOk = 'yes';
  const nhima = db.compliance.find((k) => k.id === 'k3'); if (nhima && !nhima.addressOk) nhima.addressOk = 'no';
  db.tenders.forEach((t) => (t.docs || []).forEach((d) => { if (/Manufacturer/i.test(d.name) && !d.complianceId && t.company === 'rbx') d.complianceId = 'k9'; }));
  db.audit.unshift({ id: 'log_mig2', ts: new Date().toISOString(), user: 'System', action: 'Updated', detail: 'New Ribbox address, AHN authorisation and partner brands added' });
  db.meta.version = 2;
  return true;
}
