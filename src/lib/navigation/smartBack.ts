const STORAGE_KEY = "wms_last_list_path";

export function recordOriginPath(pathname: string, search = "", storageKey = STORAGE_KEY): void {
  const full = `${pathname}${search}`;
  if (!full.startsWith("/")) return;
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
  // 1. Exact origin passed via navigate(..., { state: { from } })
  if (typeof stateFrom === "string" && stateFrom.startsWith("/") && stateFrom !== pathname) {
    return stateFrom;
  }

  // 2. Last visited list/tab path stored in sessionStorage
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved && saved.startsWith("/") && saved !== pathname) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }

  // 3. Fallback to real list tabs (NEVER dashboard root if a tab exists)
  if (pathname.startsWith("/admin")) {
    if (pathname.includes("/deletions")) return "/admin/deletions";
    if (pathname.includes("/pending")) return "/admin/pending-approvals";
    if (pathname.includes("/donations")) return "/admin/donations";
    if (pathname.includes("/welfare-aid") || pathname.includes("/aid")) return "/admin/welfare-aid";
    if (pathname.includes("/statements")) return "/admin/statements";
    return "/admin";
  }

  if (pathname.startsWith("/finance")) {
    if (pathname.includes("/pending")) return "/finance/pending";
    if (pathname.includes("/donations")) return "/finance/donations";
    if (pathname.includes("/welfare-aid") || pathname.includes("/aid")) return "/finance/aid";
    if (pathname.includes("/statements")) return "/finance/statements";
    return "/finance/dashboard";
  }

  if (pathname.startsWith("/president")) {
    if (pathname.includes("/pending") || pathname.includes("/approvals")) return "/president/pending";
    if (pathname.includes("/donations")) return "/president/donations";
    if (pathname.includes("/welfare-aid") || pathname.includes("/aid")) return "/president/welfare-aid";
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
  const target = resolveBackTarget(pathname, stateFrom);
  // If we have a real browser history entry and no explicit state/storage target, go back 1 step
  const hasExplicitState = typeof stateFrom === "string" && stateFrom.startsWith("/") && stateFrom !== pathname;
  let hasSaved = false;
  try {
    const s = sessionStorage.getItem(STORAGE_KEY);
    hasSaved = Boolean(s && s.startsWith("/") && s !== pathname);
  } catch {}

  if (!hasExplicitState && !hasSaved && window.history.length > 1) {
    navigate(-1);
    return;
  }
  navigate(target);
}
