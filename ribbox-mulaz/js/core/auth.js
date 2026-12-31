// Worker accounts and roles. Accounts live on the server: the admin creates them, and
// the database itself checks each worker's role and companies on every read and write.
import * as cloud from './cloud.js';
import { pendingCount } from './sync.js';

export const ROLES = {
  Admin: { label: 'Admin (everything, manages users)', pages: '*' },
  Accountant: { label: 'Accountant', pages: ['dashboard', 'calendar', 'invoices', 'receipts', 'credits', 'bills', 'expenses', 'recurring', 'suppliers', 'brands', 'customers', 'payroll', 'staff', 'leave', 'books', 'reports', 'compliance', 'pos', 'doc'] },
  Sales: { label: 'Sales officer', pages: ['dashboard', 'calendar', 'quotes', 'invoices', 'receipts', 'deliveries', 'customers', 'items', 'brands', 'letters', 'doc'] },
  'Tender officer': { label: 'Tender officer', pages: ['dashboard', 'calendar', 'tenders', 'tender', 'compliance', 'brands', 'quotes', 'customers', 'letters', 'items', 'doc'] },
  'Store keeper': { label: 'Store keeper', pages: ['dashboard', 'items', 'deliveries', 'pos', 'suppliers', 'brands', 'doc'] },
  'Workshop manager': { label: 'Workshop manager (Mulaz)', pages: ['dashboard', 'calendar', 'jobs', 'items', 'pos', 'suppliers', 'quotes', 'customers', 'doc'] },
  Viewer: { label: 'Viewer (read only reports)', pages: ['dashboard', 'calendar', 'reports'] },
};

export const currentUser = () => cloud.profile();
export const signIn = (login, password) => cloud.signIn(login, password);

export async function signOut() {
  const waiting = pendingCount();
  if (waiting) {
    const { confirmBox } = await import('./ui.js');
    const sure = await confirmBox(`${waiting} change${waiting === 1 ? ' has' : 's have'} not reached the server yet. Signing out now loses ${waiting === 1 ? 'it' : 'them'}. Connect to the internet first if you can.`, 'Sign out anyway');
    if (!sure) return;
  }
  await cloud.signOut();
  location.hash = '#dashboard'; location.reload();
}

export function can(page) {
  const u = currentUser(); if (!u) return false;
  const r = ROLES[u.role]; if (!r) return false;
  return page === 'settings' || r.pages === '*' || r.pages.includes(page);
}
export const isAdmin = () => currentUser()?.role === 'Admin';
export const allowedCompanies = () => currentUser()?.companies || [];

export const listUsers = () => cloud.listProfiles();
export const createUser = (v) => cloud.manage({ action: 'create', ...v });
export const resetPassword = (id, password) => cloud.manage({ action: 'reset', user_id: id, password });
export const setActive = (id, active) => cloud.manage({ action: 'set_active', user_id: id, active });
export const updateUser = (id, patch) => cloud.updateProfile(id, patch);
export const changeMyPassword = (pw) => cloud.changePassword(pw);
export const bootstrap = (v) => cloud.manage({ action: 'bootstrap', ...v });
