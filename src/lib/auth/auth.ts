import { supabase } from '../supabase/client';
import type { Profile, UserRole, AccountStatus } from '../../types';

// Get user profile with role
export async function getUserProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    throw error;
  }
  return data;
}

// Check if user has required role
export function hasRole(userRole: UserRole | null, allowedRoles: UserRole[]): boolean {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
}

// Check if user is admin
export function isAdmin(userRole: UserRole | null): boolean {
  return userRole === 'admin';
}

// Check if user is finance
export function isFinance(userRole: UserRole | null): boolean {
  return userRole === 'finance_officer';
}

// Check if user is president
export function isPresident(userRole: UserRole | null): boolean {
  return userRole === 'president';
}

// Check if user is staff (finance or president)
export function isStaff(userRole: UserRole | null): boolean {
  return userRole === 'finance_officer' || userRole === 'president';
}

// Check if user is management (admin or president)
export function isManagement(userRole: UserRole | null): boolean {
  return userRole === 'admin' || userRole === 'president';
}

// Get dashboard route for role
export function getDashboardRoute(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'finance_officer':
      return '/finance_officer/dashboard';
    case 'president':
      return '/president/dashboard';
    default:
      return '/login';
  }
}

// Get role label
export function getRoleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    admin: 'Administrator',
    finance_officer: 'Finance Officer',
    president: 'President',
    verification: '/verification/dashboard',
    information_secretary: 'Information Secretary',
    chairman_committee: 'Chairman Committee',
  };
  return labels[role];
}

// Get status label
export function getStatusLabel(status: AccountStatus): string {
  const labels: Record<AccountStatus, string> = {
    active: 'Active',
    disabled: 'Disabled',
  };
  return labels[status];
}

// Format currency (PKR)
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

// Format date
export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
   });
}

// Format date for input (YYYY-MM-DD)
export function formatDateForInput(dateString: string): string {
  return dateString.split('T')[0];
}

// Get current month and year
export function getCurrentMonthYear(): { month: number; year: number } {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

// Generate month options for dropdown
export function getMonthOptions(): { value: number; label: string }[] {
  return [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
  ];
}

// Generate year options (current year - 5 to current year + 1)
export function getYearOptions(): number[] {
  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = currentYear - 5; y <= currentYear + 1; y++) {
    years.push(y);
  }
  return years.reverse(); // Newest first
}

// Validate email
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Validate Pakistani mobile (03XX-XXXXXXX)
export function isValidMobile(mobile: string): boolean {
  return /^03\d{2}-\d{7}$/.test(mobile);
}

// Classnames helper
export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

// Re-export types for use in other modules
export { type Profile, type UserRole, type AccountStatus } from '../../types';

