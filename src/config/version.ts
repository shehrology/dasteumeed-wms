export interface VersionHistoryEntry {
  version: string; // Semantic Versioning: MAJOR.MINOR.PATCH
  date: string;    // YYYY-MM-DD
}

export const SYSTEM_NAME = 'Dast-e-Umeed Welfare Management System';
export const COPYRIGHT_HOLDER = 'Dast-e-Umeed Welfare';
export const COPYRIGHT_YEAR = new Date().getFullYear();

export const DEVELOPER_NAME = 'Shehryar Khan';
export const DEVELOPER_URL = 'https://www.instagram.com/shehrology';

export const VERSION_HISTORY: VersionHistoryEntry[] = [
  { version: '1.0.17', date: '2026-12-31' },
];

export const CURRENT_VERSION = VERSION_HISTORY[0].version;
export const LAST_UPDATED = VERSION_HISTORY[0].date;