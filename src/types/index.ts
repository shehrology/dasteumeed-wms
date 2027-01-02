// Database types (matching Supabase schema)
export type UserRole = 'admin' | 'finance_officer' | 'president' | 'verification' | 'information_secretary' | 'chairman_committee';
export type AccountStatus = 'active' | 'disabled';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'correction_requested';
export type StatementType = 'official' | 'public';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  mobile: string;
  role: UserRole;
  position: string | null;
  avatar_url: string | null;
  status: AccountStatus;
  created_at: string;
  last_login_at?: string | null;
  last_seen_at?: string | null;
  updated_at?: string | null;
}

export interface ConfigSetting {
  id: string;
  category: string;
  key: string;
  value: {
    label: string;
    enabled: boolean;
    [key: string]: unknown;
  };
  description: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  name_en: string;
  description: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
}

export interface Donation {
  id: string;
  donation_number: string;
  received_date: string;
  month: number;
  year: number;
  amount: number;
  payment_method: string;
  reference_number: string | null;
  note: string | null;
  status: ApprovalStatus;
  created_by: string;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  // Joined fields
  created_by_profile?: Profile;
  approved_by_profile?: Profile;
  deleted_at?: string | null;
  deleted_by?: string | null;
}

export interface WelfareAid {
  id: string;
  aid_number: string;
  date: string;
  month: number;
  year: number;
  category_id: string;
  description: string;
  amount: number;
  payment_method: string;
  reference_number: string | null;
  note: string | null;
  receipt_url: string | null;
  distribution_photo_url: string | null;
  status: ApprovalStatus;
  created_by: string;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  // Joined fields
  category?: ExpenseCategory;
  created_by_profile?: Profile;
  approved_by_profile?: Profile;
  proof_notes?: string | null;
  additional_proof_url?: string | null;
  deleted_at?: string | null;
  deleted_by?: string | null;
  beneficiary_id?: string | null;
}

export interface Statement {
  id: string;
  statement_number: string;
  statement_type: StatementType;
  title: string;
  period_start: string;
  period_end: string;
  file_url: string;
  file_size: number | null;
  file_mime_type: string | null;
  status: ApprovalStatus;
  uploaded_by: string;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  // Joined fields
  uploaded_by_profile?: Profile;
  approved_by_profile?: Profile;
  deleted_at?: string | null;
  deleted_by?: string | null;
}

export interface AuditLog {
  id: number;
  user_id: string | null;
  user_role: UserRole;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  // Joined fields
  user_profile?: Profile;
}

export interface DeletionLog {
  id: number;
  deleted_by: string;
  entity_type: 'donations' | 'welfare_aid' | 'statements';
  entity_id: string;
  deleted_data: Record<string, unknown>;
  reason: string | null;
  created_at: string;
  // Joined fields
  deleted_by_profile?: Profile;
}

// Public view types (for public website)
export interface PublicDonation {
  'Donation ID': string;
  'Date Received': string;
  'Month': string;
  'Amount': number;
  'Reference Number': string | null;
}

export interface PublicWelfareAid {
  'Aid ID': string;
  'Date': string;
  'Month': string;
  'Description': string;
  'Amount': number;
  'Original Receipt': string | null;
  'Distribution Photo': string | null;
}

export interface PublicStatement {
  'Statement ID': string;
  'Title': string;
  'Period Start': string;
  'Period End': string;
  'Download URL': string;
}

// Form types
export interface DonationFormData {
  received_date: string;
  amount: number;
  payment_method: string;
  reference_number: string;
  note: string;
}

export interface WelfareAidFormData {
  date: string;
  category_id: string;
  description: string;
  amount: number;
  payment_method: string;
  reference_number: string;
  note: string;
  receipt_file: File | null;
  distribution_photo_file: File | null;
}

export interface StatementFormData {
  statement_type: StatementType;
  title: string;
  period_start: string;
  period_end: string;
  file: File | null;
}

// Filter types
export interface DateRangeFilter {
  start_date: string | null;
  end_date: string | null;
  month: number | null;
  year: number | null;
}

export interface PaginationParams {
  page: number;
  page_size: number;
}

// API response types
export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

// Utility types
export type StatusBadgeVariant = 'pending' | 'approved' | 'rejected' | 'correction_requested';

export const STATUS_BADGE_VARIANTS: Record<ApprovalStatus, StatusBadgeVariant> = {
  pending: 'pending',
  approved: 'approved',
  rejected: 'rejected',
  correction_requested: 'correction_requested',
} as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  finance_officer: 'Finance Officer',
  president: 'President',
  verification: 'Verification Officer',
  information_secretary: 'Information Secretary',
  chairman_committee: 'Chairman Committee',
};

export const STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: 'Pending Review',
  approved: 'Approved',
  rejected: 'Rejected',
  correction_requested: 'Correction Requested',
};


