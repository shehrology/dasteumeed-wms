export const PKT_TIMEZONE = 'Asia/Karachi';

import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Tailwind merge helper
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Format currency (PKR)
export function formatCurrency(amount: number | string): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return 'PKR 0';
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

// Format number with commas
export function formatNumber(num: number | string): string {
  const n = typeof num === 'string' ? parseFloat(num) : num;
  if (isNaN(n)) return '0';
  return new Intl.NumberFormat('en-PK').format(n);
}

// Format date (DD MMM YYYY)
export function formatDate(dateString: string | Date): string {
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('en-GB', {
    timeZone: PKT_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// Format date for input (YYYY-MM-DD)
export function formatDateForInput(dateString: string | Date): string {
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '';
  return date.toISOString().split('T')[0];
}

// Format date time
export function formatDateTime(dateString: string | Date): string {
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '-';
  return date.toLocaleString('en-US', {
    timeZone: PKT_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

// Get status badge class
export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'approved':
      return 'badge-approved';
    case 'rejected':
      return 'badge-rejected';
    case 'correction_requested':
      return 'badge-correction';
    case 'pending':
    default:
      return 'badge-pending';
  }
}

// Get status label
export function getStatusLabel(status: string): string {
  switch (status) {
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'correction_requested':
      return 'Correction Requested';
    case 'pending':
    default:
      return 'Pending Review';
  }
}

// Get role label
export function getRoleLabel(role: string): string {
  switch (role) {
    case 'admin':
      return 'Administrator';
    case 'finance_officer':
      return 'Finance Officer';
    case 'president':
      return 'President';
    default:
      return role;
  }
}

// Get role badge class
export function getRoleBadgeClass(role: string): string {
  switch (role) {
    case 'admin':
      return 'bg-purple-100 text-purple-800';
    case 'finance_officer':
      return 'bg-blue-100 text-blue-800';
    case 'president':
      return 'bg-green-100 text-green-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

// Truncate text
export function truncate(text: string, length: number): string {
  if (text.length <= length) return text;
  return text.slice(0, length) + '...';
}

// Generate initials from name
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(part => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

// Debounce function
export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

// Sleep function
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// File size formatter
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Validate file type
export function isValidFileType(file: File, allowedTypes: string[]): boolean {
  return allowedTypes.includes(file.type);
}

// Validate file size (max 10MB default)
export function isValidFileSize(file: File, maxSizeMB = 10): boolean {
  return file.size <= maxSizeMB * 1024 * 1024;
}

// Generate random ID
export function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}

// Deep clone
export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

// Check if object is empty
export function isEmpty(obj: Record<string, unknown>): boolean {
  return Object.keys(obj).length === 0;
}

// Group array by key
export function groupBy<T>(array: T[], key: keyof T): Record<string, T[]> {
  return array.reduce((result, item) => {
    const groupKey = String(item[key]);
    if (!result[groupKey]) result[groupKey] = [];
    result[groupKey].push(item);
    return result;
  }, {} as Record<string, T[]>);
}

// Sort array by key
export function sortBy<T>(array: T[], key: keyof T, direction: 'asc' | 'desc' = 'asc'): T[] {
  return [...array].sort((a, b) => {
    const aVal = a[key];
    const bVal = b[key];
    if (aVal < bVal) return direction === 'asc' ? -1 : 1;
    if (aVal > bVal) return direction === 'asc' ? 1 : -1;
    return 0;
  });
}

export function formatPaymentMethod(method?: string | null): string {
  if (!method) return "-";
  const map: Record<string, string> = {
    cash: "Cash",
    bank_transfer: "Bank Transfer",
    bank: "Bank Transfer",
    online: "Online Transfer",
    jazzcash: "JazzCash",
    easypaisa: "Easypaisa",
    cheque: "Cheque",
    other: "Other",
  };
  return map[method.toLowerCase()] || method.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatMonth(value?: string | Date | null): string {
  if (!value) return '-';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', {
    timeZone: PKT_TIMEZONE,
    month: 'short',
    year: 'numeric',
  });
}

export function formatStatementType(type?: string | null): string {
  if (!type) return "-";
  const map: Record<string, string> = {
    official: "Official Statement",
    public: "Public Statement",
    donation: "Donation Statement",
    bank: "Bank Statement",
    closing: "Monthly Closing",
  };
  return map[type.toLowerCase()] || type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getActionLabel(action?: string | null): string {
  if (!action) return "-";
  return action.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getEntityLabel(entity?: string | null): string {
  if (!entity) return "-";
  return entity.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getMonthOptions(): Array<{ value: number; label: string }> {
  return [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" },
  ];
}

export function getYearOptions(startYear = 2024): number[] {
  const current = new Date().getFullYear();
  const end = Math.max(current, startYear);
  const years: number[] = [];
  for (let y = end; y >= startYear; y--) years.push(y);
  return years;
}

export function isStaff(role?: string | null): boolean {
  return role === "admin" || role === "finance_officer" || role === "president";
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidMobile(mobile: string): boolean {
  return /^((\+92)|(0092)|(0))3\d{9}$/.test(mobile.replace(/[\s-]/g, ""));
}

export function getCurrentMonthYear(): { month: number; year: number } {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}


