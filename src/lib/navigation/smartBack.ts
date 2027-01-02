const STORAGE_KEY = "wms_last_list_path";

function isDashboardRoot(p: string): boolean {
  return (
    p === "/admin" ||
    p === "/admin/dashboard" ||
    p === "/finance_officer" ||
    p === "/finance_officer/dashboard" ||
    p === "/president" ||
    p === "/president/dashboard"
  );
}

export function recordOriginPath(pathname: string, search = "", storageKey = STORAGE_KEY): void {
  const full = `${pathname}${search}`;
  if (!full.startsWith("/")) return;
  if (isDashboardRoot(pathname)) return;
  try {
    sessionStorage.setItem(storageKey, full);
  } catch {
    // ignore storage errors
  }
}

export function resolveBackTarget(
  pathname: string,
  stateFrom?: unknown,
  storageKey = STORAGE_KEY
): string {
  if (
    typeof stateFrom === "string" &&
    stateFrom.startsWith("/") &&
    stateFrom !== pathname &&
    !isDashboardRoot(stateFrom)
  ) {
    return stateFrom;
  }

  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved && saved.startsWith("/") && saved !== pathname && !isDashboardRoot(saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }

  if (pathname.startsWith("/admin")) {
    if (pathname.includes("/deletions")) return "/admin/deletions";
    if (pathname.includes("/pending")) return "/admin/pending-approvals";
    if (pathname.includes("/donations")) return "/admin/donations";
    if (pathname.includes("/welfare-aid") || pathname.includes("/aid")) return "/admin/welfare-aid";
    if (pathname.includes("/statements")) return "/admin/statements";
    return "/admin";
  }

  if (pathname.startsWith("/finance_officer")) {
    if (pathname.includes("/pending")) return "/finance_officer/pending";
    if (pathname.includes("/donations")) return "/finance_officer/donations";
    if (pathname.includes("/dashboard/aid") || pathname.includes("/welfare-aid") || pathname.includes("/aid")) {
      return "/finance_officer/aid";
    }
    if (pathname.includes("/statements")) return "/finance_officer/statements";
    return "/finance_officer/dashboard";
  }

  if (pathname.startsWith("/president")) {
    if (pathname.includes("/pending") || pathname.includes("/approvals")) return "/president/pending";
    if (pathname.includes("/donations")) return "/president/donations";
    if (pathname.includes("/welfare-aid") || pathname.includes("/aid")) return "/president/aid";
    if (pathname.includes("/statements")) return "/president/statements";
    return "/president";
  }

  return "/";
}

export function goSmartBack(
  navigate: (to: any) => void,
  pathname: string,
  stateFrom?: unknown
): void {
  navigate(resolveBackTarget(pathname, stateFrom));
}

