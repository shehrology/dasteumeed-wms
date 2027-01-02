export type StandardRole =
  | 'admin'
  | 'president'
  | 'finance_officer'
  | 'verification'
  | 'information_secretary'
  | 'chairman_committee';

export function normalizeRole(role?: string | null): StandardRole | null {
  if (!role) return null;
  const r = String(role).trim().toLowerCase();
  if (r.includes('admin')) return 'admin';
  if (r.includes('president') || r.includes('sadar')) return 'president';
  if (r.includes('finance_officer')) return 'finance_officer';
  if (r.includes('information') || r.includes('secretary')) return 'information_secretary';
  if (r.includes('chairman') || r.includes('committee')) return 'chairman_committee';
  if (r.includes('verif')) return 'verification';
  return null;
}

export function getRoleDisplayName(role?: string | null): string {
  const norm = normalizeRole(role);
  switch (norm) {
    case 'admin': return 'Administrator';
    case 'president': return 'President';
    case 'finance_officer': return 'Finance Officer';
    case 'verification': return 'Verification';
    case 'information_secretary': return 'Information Secretary';
    case 'chairman_committee': return 'Chairman Committee';
    default: return role ? String(role).replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'System';
  }
}

export function getRoleBadgeClasses(role?: string | null): string {
  const norm = normalizeRole(role);
  switch (norm) {
    case 'admin': return 'bg-purple-50 text-purple-800 border border-purple-200';
    case 'president': return 'bg-emerald-50 text-emerald-800 border border-emerald-200';
    case 'finance_officer': return 'bg-yellow-50 text-yellow-900 border border-yellow-300';
    case 'verification': return 'bg-orange-50 text-orange-800 border border-orange-200';
    case 'information_secretary': return 'bg-slate-100 text-slate-800 border border-slate-300';
    case 'chairman_committee': return 'bg-amber-100/70 text-stone-800 border border-amber-300';
    default: return 'bg-gray-100 text-gray-700 border border-gray-200';
  }
}
