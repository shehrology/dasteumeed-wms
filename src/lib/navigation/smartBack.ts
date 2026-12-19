export function getDashboardFallback(pathname: string): string {
  if (pathname.startsWith('/president')) return '/president';
  if (pathname.startsWith('/finance')) return '/finance';
  if (pathname.startsWith('/admin')) return '/admin';
  return '/';
}

export function resolveBackTarget(
  pathname: string,
  stateFrom?: unknown,
  storageKey = 'wms_last_list_path'
): string {
  if (typeof stateFrom === 'string' && stateFrom.startsWith('/') && stateFrom !== pathname) {
    return stateFrom;
  }

  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved && saved.startsWith('/') && saved !== pathname) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }

  if (pathname.includes('/deletions')) {
    return '/admin/deletions';
  }
  if (pathname.includes('/pending')) {
    if (pathname.startsWith('/president')) return '/president/approvals';
    if (pathname.startsWith('/finance')) return '/finance/pending';
    return '/admin/pending-approvals';
  }
  if (pathname.includes('/donations')) {
    if (pathname.startsWith('/president')) return '/president/donations';
    if (pathname.startsWith('/finance')) return '/finance/donations';
    return '/admin/donations';
  }
  if (pathname.includes('/welfare-aid') || pathname.includes('/aid')) {
    if (pathname.startsWith('/president')) return '/president/welfare-aid';
    if (pathname.startsWith('/finance')) return '/finance/welfare-aid';
    return '/admin/welfare-aid';
  }
  if (pathname.includes('/statements')) {
    if (pathname.startsWith('/president')) return '/president/statements';
    if (pathname.startsWith('/finance')) return '/finance/statements';
    return '/admin/statements';
  }

  return getDashboardFallback(pathname);
}

export function recordOriginPath(pathname: string, search = '', storageKey = 'wms_last_list_path'): void {
  const full = `${pathname}${search}`;
  if (!full.startsWith('/')) return;
  try {
    sessionStorage.setItem(storageKey, full);
  } catch {
    // ignore storage errors
  }
}
