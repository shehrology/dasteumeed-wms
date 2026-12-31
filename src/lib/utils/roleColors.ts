export type StandardRole = 'admin' | 'president' | 'finance' | 'verification';

export function normalizeRole(role?: string | null): StandardRole | null {
  if (!role) return null;
  const r = String(role).trim().toLowerCase();
  if (r.includes('admin')) return 'admin';
  if (r.includes('president') || r.includes('sadar')) return 'president';
  if (r.includes('finance')) return 'finance';
  if (r.includes('verif')) return 'verification';
  return null;
}

export function getRoleDisplayName(role?: string | null): string {
  const norm = normalizeRole(role);
  switch (norm) {
    case 'admin': return 'Administrator';
    case 'president': return 'President';
    case 'finance': return 'Finance Officer';
    case 'verification': return 'Verification';
    default: return role ? String(role).replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'System';
  }
}

export function getRoleBadgeClasses(role?: string | null): string {
  const norm = normalizeRole(role);
  switch (norm) {
    case 'admin': return 'bg-purple-50 text-purple-800 border border-purple-200';
    case 'president': return 'bg-emerald-50 text-emerald-800 border border-emerald-200';
    case 'finance': return 'bg-yellow-50 text-yellow-900 border border-yellow-300';
    case 'verification': return 'bg-orange-50 text-orange-800 border border-orange-200';
    default: return 'bg-gray-100 text-gray-700 border border-gray-200';
  }
}