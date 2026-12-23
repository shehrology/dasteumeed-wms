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
  { version: '2.1.80', date: '2026-12-23' },
  { version: '2.1.79', date: '2026-12-23' },
  { version: '2.1.78', date: '2026-12-23' },
  { version: '2.1.77', date: '2026-12-23' },
  { version: '2.1.76', date: '2026-12-23' },
  { version: '2.1.75', date: '2026-12-23' },
  { version: '2.1.74', date: '2026-12-23' },
  { version: '2.1.73', date: '2026-12-23' },
  { version: '2.1.72', date: '2026-12-23' },
  { version: '2.1.71', date: '2026-12-23' },
  { version: '2.1.70', date: '2026-12-23' },
  { version: '2.1.69', date: '2026-12-23' },
  { version: '2.1.68', date: '2026-12-22' },
  { version: '2.1.67', date: '2026-12-22' },
  { version: '2.1.66', date: '2026-12-22' },
  { version: '2.1.65', date: '2026-12-22' },
  { version: '2.1.64', date: '2026-12-22' },
  { version: '2.1.63', date: '2026-12-22' },
  { version: '2.1.62', date: '2026-12-22' },
  { version: '2.1.61', date: '2026-12-22' },
  { version: '2.1.60', date: '2026-12-22' },
  { version: '2.1.59', date: '2026-12-22' },
  { version: '2.1.58', date: '2026-12-22' },
  { version: '2.1.57', date: '2026-12-22' },
  { version: '2.1.56', date: '2026-12-22' },
  { version: '2.1.55', date: '2026-12-22' },
  { version: '2.1.54', date: '2026-12-22' },
  { version: '2.1.53', date: '2026-12-22' },
  { version: '2.1.52', date: '2026-12-22' },
  { version: '2.1.51', date: '2026-12-22' },
  { version: '2.1.50', date: '2026-12-22' },
  { version: '2.1.49', date: '2026-12-22' },
  { version: '2.1.48', date: '2026-12-22' },
  { version: '2.1.47', date: '2026-12-22' },
  { version: '2.1.46', date: '2026-12-22' },
  { version: '2.1.45', date: '2026-12-22' },
  { version: '2.1.44', date: '2026-12-22' },
  { version: '2.1.43', date: '2026-12-22' },
  { version: '2.1.42', date: '2026-12-22' },
  { version: '2.1.41', date: '2026-12-22' },
  { version: '2.1.40', date: '2026-12-22' },
  { version: '2.1.39', date: '2026-12-22' },
  { version: '2.1.38', date: '2026-12-22' },
  { version: '2.1.37', date: '2026-12-22' },
  { version: '2.1.36', date: '2026-12-22' },
  { version: '2.1.35', date: '2026-12-22' },
  { version: '2.1.34', date: '2026-12-22' },
  { version: '2.1.33', date: '2026-12-22' },
  { version: '2.1.32', date: '2026-12-22' },
  { version: '2.1.31', date: '2026-12-22' },
  { version: '2.1.30', date: '2026-12-22' },
  { version: '2.1.29', date: '2026-12-22' },
  { version: '2.1.28', date: '2026-12-22' },
  { version: '2.1.27', date: '2026-12-22' },
  { version: '2.1.26', date: '2026-12-22' },
  { version: '2.1.25', date: '2026-12-22' },
  { version: '2.1.24', date: '2026-12-22' },
  { version: '2.1.23', date: '2026-12-22' },
  { version: '2.1.22', date: '2026-12-22' },
  { version: '2.1.21', date: '2026-12-22' },
  { version: '2.1.20', date: '2026-12-22' },
  { version: '2.1.19', date: '2026-12-22' },
  { version: '2.1.18', date: '2026-12-22' },
  { version: '2.1.17', date: '2026-12-22' },
  { version: '2.1.16', date: '2026-12-21' },
  { version: '2.1.15', date: '2026-12-21' },
  { version: '2.1.14', date: '2026-12-21' },
  { version: '2.1.13', date: '2026-12-21' },
  { version: '2.1.12', date: '2026-12-21' },
  { version: '2.1.11', date: '2026-12-21' },
  { version: '2.1.10', date: '2026-12-21' },
  { version: '2.1.9', date: '2026-12-21' },
  { version: '2.1.8', date: '2026-12-21' },
  { version: '2.1.7', date: '2026-12-21' },
  { version: '2.1.6', date: '2026-12-21' },
  { version: '2.1.5', date: '2026-12-21' },
  { version: '2.1.4', date: '2026-12-21' },
  { version: '2.1.3', date: '2026-12-21' },
  { version: '2.1.2', date: '2026-12-21' },
  { version: '2.1.1', date: '2026-12-21' },
  { version: '1.0.23', date: '2026-12-21' },
  { version: '1.0.22', date: '2026-12-21' },
  { version: '1.0.21', date: '2026-12-21' },
  { version: '1.0.20', date: '2026-12-21' },
  { version: '1.0.19', date: '2026-12-21' },
  { version: '1.0.18', date: '2026-12-21' },
  { version: '1.0.17', date: '2026-12-21' },
  { version: '1.0.16', date: '2026-12-21' },
  { version: '1.0.15', date: '2026-12-21' },
  { version: '1.0.14', date: '2026-12-21' },
  { version: '1.0.13', date: '2026-12-21' },
  { version: '1.0.12', date: '2026-12-21' },
  { version: '1.0.11', date: '2026-12-21' },
  { version: '1.0.10', date: '2026-12-21' },
  { version: '1.0.9', date: '2026-12-21' },
  { version: '1.0.8', date: '2026-12-21' },
  { version: '1.0.7', date: '2026-12-21' },
  { version: '1.0.6', date: '2026-12-21' },
  { version: '1.0.5', date: '2026-12-21' },
  { version: '1.0.4', date: '2026-12-21' },
  { version: '1.0.3', date: '2026-12-21' },
  { version: '1.0.2', date: '2026-12-21' },
  { version: '1.0.1', date: '2026-12-21' },
  { version: '1.0.0', date: '2026-12-21' },
];

export const CURRENT_VERSION = VERSION_HISTORY[0].version;
export const LAST_UPDATED = VERSION_HISTORY[0].date;
