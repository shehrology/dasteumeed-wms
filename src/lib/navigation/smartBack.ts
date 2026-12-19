const ROUTES = {
  financeAid: "/finance/dashboard",
  financeDonations: "/finance/donations",
  financeStatements: "/finance/statements",
  financePending: "/finance/pending",

  adminAid: "/admin/welfare-aid",
  adminDonations: "/admin/donations",
  adminStatements: "/admin/statements",
  adminDeletions: "/admin/deletions",
  adminPending: "/admin/pending-approvals",

  presidentAid: "/president/welfare-aid",
  presidentDonations: "/president/donations",
  presidentStatements: "/president/statements",
  presidentPending: "/president/pending",
} as const;

export function getDashboardFallback(pathname: string): string {
  if (pathname.startsWith("/president")) return "/president";
  if (pathname.startsWith("/finance")) return "/finance/dashboard";
  if (pathname.startsWith("/admin")) return "/admin";
  return "/";
}

export function resolveBackTarget(
  pathname: string,
  stateFrom?: unknown,
  storageKey = "wms_last_list_path"
): string {
  if (typeof stateFrom === "string" && stateFrom.startsWith("/") && stateFrom !== pathname) {
    return stateFrom;
  }

  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved && saved.startsWith("/") && saved !== pathname) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }

  if (pathname.startsWith("/admin")) {
    if (pathname.includes("/deletions")) return ROUTES.adminDeletions;
    if (pathname.includes("/pending")) return ROUTES.adminPending;
    if (pathname.includes("/donations")) return ROUTES.adminDonations;
    if (pathname.includes("/welfare-aid") || pathname.includes("/aid")) return ROUTES.adminAid;
    if (pathname.includes("/statements")) return ROUTES.adminStatements;
  }

  if (pathname.startsWith("/finance")) {
    if (pathname.includes("/pending")) return ROUTES.financePending;
    if (pathname.includes("/donations")) return ROUTES.financeDonations;
    if (pathname.includes("/dashboard/aid") || pathname.includes("/welfare-aid") || pathname.includes("/aid")) {
      return ROUTES.financeAid;
    }
    if (pathname.includes("/statements")) return ROUTES.financeStatements;
  }

  if (pathname.startsWith("/president")) {
    if (pathname.includes("/pending") || pathname.includes("/approvals")) return ROUTES.presidentPending;
    if (pathname.includes("/donations")) return ROUTES.presidentDonations;
    if (pathname.includes("/welfare-aid") || pathname.includes("/aid")) return ROUTES.presidentAid;
    if (pathname.includes("/statements")) return ROUTES.presidentStatements;
  }

  return getDashboardFallback(pathname);
}

export function recordOriginPath(pathname: string, search = "", storageKey = "wms_last_list_path"): void {
  const full = `${pathname}${search}`;
  if (!full.startsWith("/")) return;
  try {
    sessionStorage.setItem(storageKey, full);
  } catch {
    // ignore storage errors
  }
}
