export interface VersionHistoryEntry {
  version: string; // Semantic Versioning: MAJOR.MINOR.PATCH
  date: string;    // YYYY-MM-DD
}

export const SYSTEM_NAME = 'Dast-e-Umeed Welfare Management System';
export const COPYRIGHT_HOLDER = 'Dast-e-Umeed Welfare';
export const COPYRIGHT_YEAR = new Date().getFullYear();

export const DEVELOPER_NAME = 'Shehryar Khan';
export const DEVELOPER_URL = 'https://www.instagram.com/shehrology';

/**
 * Versioning guide:
 * - Major (1.0.0 -> 2.0.0): Breaking changes, major redesigns, or architectural overhauls
 * - Minor (1.0.0 -> 1.1.0): New features or cross-dashboard enhancements (backward-compatible)
 * - Patch (1.0.0 -> 1.0.1): Bug fixes, UI polish, or minor adjustments
 *
 * Keep the newest entry at index 0 — CURRENT_VERSION and LAST_UPDATED update automatically.
 */
export const VERSION_HISTORY: VersionHistoryEntry[] = [
  { version: '1.0.43', date: '2026-12-30' },
  { version: '1.0.42', date: '2026-12-30' },
  { version: '1.0.41', date: '2026-12-30' },
  { version: '1.0.40', date: '2026-12-30' },
  { version: '1.0.39', date: '2026-12-30' },
  { version: '1.0.38', date: '2026-12-30' },
  { version: '1.0.37', date: '2026-12-30' },
  { version: '1.0.36', date: '2026-12-30' },
  { version: '1.0.35', date: '2026-12-29' },
  { version: '1.0.34', date: '2026-12-29' },
  { version: '1.0.33', date: '2026-12-29' },
  { version: '1.0.32', date: '2026-12-29' },
  { version: '1.0.31', date: '2026-12-29' },
  { version: '1.0.30', date: '2026-12-29' },
  { version: '1.0.29', date: '2026-12-29' },
  { version: '1.0.28', date: '2026-12-29' },
  { version: '1.0.27', date: '2026-12-29' },
  { version: '1.0.26', date: '2026-12-29' },
  { version: '1.0.25', date: '2026-12-29' },
  { version: '1.0.24', date: '2026-12-29' },
  { version: '1.0.23', date: '2026-12-29' },
  { version: '1.0.22', date: '2026-12-29' },
  { version: '1.0.21', date: '2026-12-28' },
  { version: '1.0.20', date: '2026-12-28' },
  { version: '1.0.19', date: '2026-12-28' },
  { version: '1.0.18', date: '2026-12-24' },
  { version: '1.0.17', date: '2026-12-24' },
  { version: '1.0.16', date: '2026-12-24' },
  { version: '1.0.15', date: '2026-12-24' },
  { version: '1.0.14', date: '2026-12-23' },
  { version: '1.0.13', date: '2026-12-23' },
  { version: '1.0.12', date: '2026-12-23' },
  { version: '1.0.11', date: '2026-12-23' },
  { version: '1.0.10', date: '2026-12-23' },
  { version: '1.0.9', date: '2026-12-23' },
  { version: '1.0.8', date: '2026-12-23' },
  { version: '1.0.7', date: '2026-12-23' },
  { version: '1.0.6', date: '2026-12-23' },
  { version: '1.0.5', date: '2026-12-23' },
  { version: '1.0.4', date: '2026-12-23' },
  { version: '1.0.3', date: '2026-12-23' },
  { version: '1.0.2', date: '2026-12-23' },
  { version: '1.0.1', date: '2026-12-23' },
  { version: '1.0.0', date: '2026-12-23' },
];

export const CURRENT_VERSION = VERSION_HISTORY[0].version;
export const LAST_UPDATED = VERSION_HISTORY[0].date;
