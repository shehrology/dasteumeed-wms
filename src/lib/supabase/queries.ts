import { isValidIsoDate, parsePositiveAmount, requireCleanText } from '../security/validation';
import { dispatchBatchedNotification, getUserIdsByRoles } from './notifications';
export { uploadFile } from "./client";
import { supabase } from './client';
import type {
  Profile,
  Donation,
  WelfareAid,
  Statement,
  ExpenseCategory,
  ConfigSetting,
  AuditLog,
  DeletionLog,
  PublicDonation,
  PublicWelfareAid,
  PublicStatement,
  PaginatedResponse,
  DateRangeFilter,
  PaginationParams,
} from '../../types';

// ============================================================================
// PROFILES
// ============================================================================

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function getAllProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    throw error;
  }
  return data;
}

export async function updateProfile(userId: string, updates: Partial<Profile>): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function createProfile(profile: Omit<Profile, 'created_at' | 'updated_at' | 'last_login_at'>): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .upsert(profile, { onConflict: 'id' })
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

// ============================================================================
// CONFIG SETTINGS
// ============================================================================

export async function getConfigSettings(category: string): Promise<ConfigSetting[]> {
  const { data, error } = await supabase
    .from('config_settings')
    .select('*')
    .eq('category', category)
    .order('sort_order', { ascending: true });
  if (error) {
    throw error;
  }
  return data;
}

export async function getAllConfigSettings(): Promise<ConfigSetting[]> {
  const { data, error } = await supabase
    .from('config_settings')
    .select('*')
    .order('category', { ascending: true })
    .order('sort_order', { ascending: true });
  if (error) {
    throw error;
  }
  return data;
}

// ============================================================================
// EXPENSE CATEGORIES
// ============================================================================

export async function getActiveExpenseCategories(): Promise<ExpenseCategory[]> {
  const { data, error } = await supabase
    .from('expense_categories')
    .select('*')
    .eq('is_active', true)
    .order('name', { ascending: true });
  if (error) {
    throw error;
  }
  return data;
}

export async function getAllExpenseCategories(): Promise<ExpenseCategory[]> {
  const { data, error } = await supabase
    .from('expense_categories')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    throw error;
  }
  return data;
}

export async function createExpenseCategory(category: Omit<ExpenseCategory, 'id' | 'created_at' | 'updated_at'>): Promise<ExpenseCategory> {
  const { data, error } = await supabase
    .from('expense_categories')
    .insert(category)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function updateExpenseCategory(id: string, updates: Partial<ExpenseCategory>): Promise<ExpenseCategory> {
  const { data, error } = await supabase
    .from('expense_categories')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

// ============================================================================
// DONATIONS
// ============================================================================

export async function getDonations(
  filters: DateRangeFilter & { status?: string; created_by?: string } & PaginationParams
): Promise<PaginatedResponse<Donation>> {
  let query = supabase
    .from('donations')
    .select(`
      *,
      created_by_profile:profiles!donations_created_by_fkey(*),
      approved_by_profile:profiles!donations_approved_by_fkey(*)
    `, { count: 'exact' })
    .order('received_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (!(filters as { includeDeleted?: boolean }).includeDeleted) query = query.is('deleted_at', null);

  // Apply filters
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.created_by) query = query.eq('created_by', filters.created_by);
  if (filters.month) query = query.eq('month', filters.month);
  if (filters.year) query = query.eq('year', filters.year);
  if (filters.start_date) query = query.gte('received_date', filters.start_date);
  if (filters.end_date) query = query.lte('received_date', filters.end_date);

  // Pagination
  const from = (filters.page - 1) * filters.page_size;
  const to = from + filters.page_size - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    count: count || 0,
    page: filters.page,
    page_size: filters.page_size,
    total_pages: Math.ceil((count || 0) / filters.page_size),
  };
}


const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function resolveByIdOrRef(sb: any, table: string, idOrRef: string, refCols: string[] = []): Promise<string> {
  const val = String(idOrRef || "").trim();
  if (!val || /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val)) return val;
  for (const col of refCols) {
    try {
      const exact = await sb.from(table).select("id").eq(col, val).maybeSingle();
      if (!exact?.error && exact?.data?.id) return String(exact.data.id);
      if (exact?.error) continue;
      const ci = await sb.from(table).select("id").ilike(col, val).maybeSingle();
      if (!ci?.error && ci?.data?.id) return String(ci.data.id);
    } catch {
      // ignore missing column or RLS mismatch
    }
  }
  return val;
}

export async function getDonation(id: string): Promise<Donation | null> {
  id = await resolveByIdOrRef(supabase, "donations", id, ["donation_number"]);

  const { data, error } = await supabase
    .from('donations')
    .select(`
      *,
      created_by_profile:profiles!donations_created_by_fkey(*),
      approved_by_profile:profiles!donations_approved_by_fkey(*)
    `)
    .eq('id', id)
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function createDonation(donation: Omit<Donation, 'id' | 'donation_number' | 'created_at' | 'updated_at' | 'approved_at' | 'created_by_profile' | 'approved_by_profile'>): Promise<Donation> {
  
  donation.amount = parsePositiveAmount(donation.amount);
  if (donation.received_date && !isValidIsoDate(String(donation.received_date))) throw new Error('Invalid donation date.');
const { data, error } = await supabase
    .from('donations')
    .insert(donation)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function updateDonation(id: string, updates: Partial<Donation>): Promise<Donation> {
  
  if (updates.amount !== undefined) updates.amount = parsePositiveAmount(updates.amount);
  if (updates.received_date && !isValidIsoDate(String(updates.received_date))) throw new Error('Invalid donation date.');
const { data, error } = await supabase
    .from('donations')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function getDonationStats(): Promise<{ total: number; monthly: number; yearly: number; pending: number }> {
  const { count: totalCount, error: totalError } = await supabase
    .from('donations')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'approved')
    .is('deleted_at', null);
  if (totalError) throw totalError;

  const { data: monthlyData } = await supabase
    .from('donations')
    .select('amount')
    .eq('status', 'approved')
    .is('deleted_at', null)
    .eq('month', new Date().getMonth() + 1)
    .eq('year', new Date().getFullYear());

  const { data: yearlyData } = await supabase
    .from('donations')
    .select('amount')
    .eq('status', 'approved')
    .is('deleted_at', null)
    .eq('year', new Date().getFullYear());

  const { count: pendingCount, error: pendingError } = await supabase
    .from('donations')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending')
    .is('deleted_at', null);
  if (pendingError) throw pendingError;

  const monthlyTotal = monthlyData?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;
  const yearlyTotal = yearlyData?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;

  return {
    total: totalCount || 0,
    monthly: monthlyTotal,
    yearly: yearlyTotal,
    pending: pendingCount || 0,
  };
}

// ============================================================================
// WELFARE AID
// ============================================================================

export async function getWelfareAid(
  filters: DateRangeFilter & { status?: string; created_by?: string; category_id?: string } & PaginationParams
): Promise<PaginatedResponse<WelfareAid>> {
  let query = supabase
    .from('welfare_aid')
    .select(`
      *,
      category:expense_categories(*),
      created_by_profile:profiles!welfare_aid_created_by_fkey(*),
      approved_by_profile:profiles!welfare_aid_approved_by_fkey(*),
      beneficiary:beneficiaries(*)
    `, { count: 'exact' })
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });
  if (!(filters as { includeDeleted?: boolean }).includeDeleted) query = query.is('deleted_at', null);

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.created_by) query = query.eq('created_by', filters.created_by);
  if (filters.category_id) query = query.eq('category_id', filters.category_id);
  if (filters.month) query = query.eq('month', filters.month);
  if (filters.year) query = query.eq('year', filters.year);
  if (filters.start_date) query = query.gte('date', filters.start_date);
  if (filters.end_date) query = query.lte('date', filters.end_date);

  const from = (filters.page - 1) * filters.page_size;
  const to = from + filters.page_size - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    count: count || 0,
    page: filters.page,
    page_size: filters.page_size,
    total_pages: Math.ceil((count || 0) / filters.page_size),
  };
}

export async function getWelfareAidById(id: string): Promise<WelfareAid | null> {
  id = await resolveByIdOrRef(supabase, "welfare_aid", id, ["aid_number"]);

  const { data, error } = await supabase
    .from('welfare_aid')
    .select(`
      *,
      category:expense_categories(*),
      created_by_profile:profiles!welfare_aid_created_by_fkey(*),
      approved_by_profile:profiles!welfare_aid_approved_by_fkey(*),
      beneficiary:beneficiaries(*)
    `)
    .eq('id', id)
    .single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  return data;
}

export async function createWelfareAid(aid: Omit<WelfareAid, 'id' | 'aid_number' | 'created_at' | 'updated_at' | 'approved_at' | 'category' | 'created_by_profile' | 'approved_by_profile'>): Promise<WelfareAid> {
  
  aid.amount = parsePositiveAmount(aid.amount);
  if (aid.date && !isValidIsoDate(String(aid.date))) throw new Error('Invalid aid date.');
const { data, error } = await supabase
    .from('welfare_aid')
    .insert(aid)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function updateWelfareAid(id: string, updates: Partial<WelfareAid>): Promise<WelfareAid> {
  
  if (updates.amount !== undefined) updates.amount = parsePositiveAmount(updates.amount);
  if (updates.date && !isValidIsoDate(String(updates.date))) throw new Error('Invalid aid date.');
id = await resolveByIdOrRef(supabase, "welfare_aid", id, ["aid_number"]);
  const { data, error } = await supabase
    .from('welfare_aid')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function getWelfareAidStats(): Promise<{ total: number; monthly: number; yearly: number; pending: number }> {
  const { count: totalCount, error: totalError } = await supabase
    .from('welfare_aid')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'approved')
    .is('deleted_at', null);
  if (totalError) throw totalError;

  const { data: monthlyData } = await supabase
    .from('welfare_aid')
    .select('amount')
    .eq('status', 'approved')
    .is('deleted_at', null)
    .eq('month', new Date().getMonth() + 1)
    .eq('year', new Date().getFullYear());

  const { data: yearlyData } = await supabase
    .from('welfare_aid')
    .select('amount')
    .eq('status', 'approved')
    .is('deleted_at', null)
    .eq('year', new Date().getFullYear());

  const { count: pendingCount, error: pendingError } = await supabase
    .from('welfare_aid')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending');
  if (pendingError) throw pendingError;

  const monthlyTotal = monthlyData?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;
  const yearlyTotal = yearlyData?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;

  return {
    total: totalCount || 0,
    monthly: monthlyTotal,
    yearly: yearlyTotal,
    pending: pendingCount || 0,
  };
}

// ============================================================================
// STATEMENTS
// ============================================================================

export async function getStatements(
  filters: DateRangeFilter & { status?: string; statement_type?: string; uploaded_by?: string } & PaginationParams
): Promise<PaginatedResponse<Statement>> {
  let query = supabase
    .from('statements')
    .select(`
      *,
      uploaded_by_profile:profiles!statements_uploaded_by_fkey(*),
      approved_by_profile:profiles!statements_approved_by_fkey(*)
    `, { count: 'exact' })
    .is('deleted_at', null)
    .order('period_end', { ascending: false })
    .order('created_at', { ascending: false });
  if (!(filters as { includeDeleted?: boolean }).includeDeleted) query = query.is('deleted_at', null);

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.statement_type) query = query.eq('statement_type', filters.statement_type);
  if (filters.uploaded_by) query = query.eq('uploaded_by', filters.uploaded_by);
  if (filters.start_date) query = query.gte('period_start', filters.start_date);
  if (filters.end_date) query = query.lte('period_end', filters.end_date);

  const from = (filters.page - 1) * filters.page_size;
  const to = from + filters.page_size - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    count: count || 0,
    page: filters.page,
    page_size: filters.page_size,
    total_pages: Math.ceil((count || 0) / filters.page_size),
  };
}

export async function getStatement(id: string): Promise<Statement | null> {
  id = await resolveByIdOrRef(supabase, "statements", id, ["statement_number"]);

  const { data, error } = await supabase
    .from('statements')
    .select(`
      *,
      uploaded_by_profile:profiles!statements_uploaded_by_fkey(*),
      approved_by_profile:profiles!statements_approved_by_fkey(*)
    `)
    .eq('id', id)
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function createStatement(statement: Omit<Statement, 'id' | 'statement_number' | 'created_at' | 'updated_at' | 'approved_at' | 'uploaded_by_profile' | 'approved_by_profile'>): Promise<Statement> {
  
  if (statement.period_start && statement.period_end && String(statement.period_end) < String(statement.period_start)) throw new Error('Statement period_end cannot be before period_start.');
const { data, error } = await supabase
    .from('statements')
    .insert(statement)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

export async function updateStatement(id: string, updates: Partial<Statement>): Promise<Statement> {
  
  if (updates.period_start && updates.period_end && String(updates.period_end) < String(updates.period_start)) throw new Error('Statement period_end cannot be before period_start.');
const { data, error } = await supabase
    .from('statements')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) {
    throw error;
  }
  return data;
}

// ============================================================================
// AUDIT LOGS
// ============================================================================

export async function getAuditLogs(
  filters: DateRangeFilter & { user_id?: string; user_role?: string; action?: string } & PaginationParams
): Promise<PaginatedResponse<AuditLog>> {
  let query = supabase
    .from('audit_logs')
    .select(`
      *,
      user_profile:profiles(*)
    `, { count: 'exact' })
    .order('created_at', { ascending: false });

  if (filters.user_id) query = query.eq('user_id', filters.user_id);
  if (filters.user_role) query = query.eq('user_role', filters.user_role);
  if (filters.action) query = query.ilike('action', `%${filters.action}%`);
  if (filters.start_date) query = query.gte('created_at', filters.start_date);
  if (filters.end_date) query = query.lte('created_at', filters.end_date);

  const from = (filters.page - 1) * filters.page_size;
  const to = from + filters.page_size - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    count: count || 0,
    page: filters.page,
    page_size: filters.page_size,
    total_pages: Math.ceil((count || 0) / filters.page_size),
  };
}

export async function getAuditStats(): Promise<{ total: number; thisMonth: number; thisYear: number; byRole: Record<string, number> }> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const startOfYear = new Date(now.getFullYear(), 0, 1).toISOString();

  const [{ count: total }, { count: thisMonth }, { count: thisYear }] = await Promise.all([
    supabase.from('audit_logs').select('*', { count: 'exact', head: true }),
    supabase.from('audit_logs').select('*', { count: 'exact', head: true }).gte('created_at', startOfMonth),
    supabase.from('audit_logs').select('*', { count: 'exact', head: true }).gte('created_at', startOfYear),
  ]);

  const { data: byRoleData } = await supabase
    .from('audit_logs')
    .select('user_role');

  const byRole: Record<string, number> = {};
  byRoleData?.forEach(log => {
    byRole[log.user_role] = (byRole[log.user_role] || 0) + 1;
  });

  return {
    total: total || 0,
    thisMonth: thisMonth || 0,
    thisYear: thisYear || 0,
    byRole,
  };
}

export async function getStatementStats(): Promise<{ total: number; monthly: number; yearly: number; pending: number }> {
  const { count: totalCount, error: totalError } = await supabase
    .from('statements')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'approved')
    .is('deleted_at', null);
  if (totalError) throw totalError;

  const now = new Date();
  const yr = now.getFullYear();
  const mo = now.getMonth() + 1;
  const monthStart = `${yr}-${String(mo).padStart(2, '0')}-01`;
  const nextMonthYr = mo === 12 ? yr + 1 : yr;
  const nextMonth = mo === 12 ? 1 : mo + 1;
  const monthEnd = `${nextMonthYr}-${String(nextMonth).padStart(2, '0')}-01`;
  const yearStart = `${yr}-01-01`;
  const yearEnd = `${yr + 1}-01-01`;

  const { data: monthlyData } = await supabase
    .from('statements')
    .select('id, period_start')
    .eq('status', 'approved')
    .is('deleted_at', null)
    .gte('period_start', monthStart)
    .lt('period_start', monthEnd);

  const { data: yearlyData } = await supabase
    .from('statements')
    .select('id, period_start')
    .eq('status', 'approved')
    .is('deleted_at', null)
    .gte('period_start', yearStart)
    .lt('period_start', yearEnd);

  const { count: pendingCount, error: pendingError } = await supabase
    .from('statements')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending')
    .is('deleted_at', null);
  if (pendingError) throw pendingError;

  const monthlyTotal = monthlyData?.length || 0;
  const yearlyTotal = yearlyData?.length || 0;

  return {
    total: totalCount || 0,
    monthly: monthlyTotal,
    yearly: yearlyTotal,
    pending: pendingCount || 0,
  };
}

// ============================================================================
// DELETION LOGS
// ============================================================================

export async function getDeletionLogs(
  filters: DateRangeFilter & PaginationParams
): Promise<PaginatedResponse<DeletionLog>> {
  let query = supabase
    .from('deletion_logs')
    .select(`
      *,
      deleted_by_profile:profiles(*)
    `, { count: 'exact' })
    .order('created_at', { ascending: false });

  if (filters.start_date) query = query.gte('created_at', filters.start_date);
  if (filters.end_date) query = query.lte('created_at', filters.end_date);

  const from = (filters.page - 1) * filters.page_size;
  const to = from + filters.page_size - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    count: count || 0,
    page: filters.page,
    page_size: filters.page_size,
    total_pages: Math.ceil((count || 0) / filters.page_size),
  };
}

// ============================================================================
// PUBLIC VIEWS (For public website)
// ============================================================================

export async function getPublicDonations(
  filters: DateRangeFilter & PaginationParams
): Promise<PaginatedResponse<PublicDonation>> {
  let query = supabase
    .from('public_donations')
    .select('*', { count: 'exact' })
    .order('Date Received', { ascending: false });

  if (filters.month) query = query.eq('Month', new Date(2000, filters.month - 1).toLocaleString('default', { month: 'long' }));
  if (filters.year) {
    query = query.gte('Date Received', `${filters.year}-01-01`).lte('Date Received', `${filters.year}-12-31`);
  }
  if (filters.start_date) query = query.gte('Date Received', filters.start_date);
  if (filters.end_date) query = query.lte('Date Received', filters.end_date);

  const from = (filters.page - 1) * filters.page_size;
  const to = from + filters.page_size - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    count: count || 0,
    page: filters.page,
    page_size: filters.page_size,
    total_pages: Math.ceil((count || 0) / filters.page_size),
  };
}

export async function getPublicWelfareAid(
  filters: DateRangeFilter & PaginationParams
): Promise<PaginatedResponse<PublicWelfareAid>> {
  let query = supabase
    .from('public_welfare_aid')
    .select('*', { count: 'exact' })
    .order('Date', { ascending: false });

  if (filters.start_date) query = query.gte('Date', filters.start_date);
  if (filters.end_date) query = query.lte('Date', filters.end_date);

  const from = (filters.page - 1) * filters.page_size;
  const to = from + filters.page_size - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: data || [],
    count: count || 0,
    page: filters.page,
    page_size: filters.page_size,
    total_pages: Math.ceil((count || 0) / filters.page_size),
  };
}

export async function getPublicStatements(): Promise<PublicStatement[]> {
  const { data, error } = await supabase
    .from('public_statements')
    .select('*')
    .order('Period End', { ascending: false });
  if (error) throw error;
  return data || [];
}

// ============================================================================
// FINANCIAL SUMMARY
// ============================================================================

export async function getFinancialSummary(): Promise<{
  total_donations: number;
  total_aid: number;
  balance: number;
  monthly_donations: number;
  monthly_aid: number;
}> {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [
    { data: donationsData },
    { data: aidData },
    { data: monthlyDonations },
    { data: monthlyAid },
  ] = await Promise.all([
    supabase.from('donations').select('amount').eq('status', 'approved')
    .is('deleted_at', null),
    supabase.from('welfare_aid').select('amount').eq('status', 'approved')
    .is('deleted_at', null),
    supabase.from('donations').select('amount').eq('status', 'approved')
    .is('deleted_at', null).eq('month', currentMonth).eq('year', currentYear),
    supabase.from('welfare_aid').select('amount').eq('status', 'approved')
    .is('deleted_at', null).eq('month', currentMonth).eq('year', currentYear),
  ]);

  const totalDonations = donationsData?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;
  const totalAid = aidData?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;
  const monthlyDonationsTotal = monthlyDonations?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;
  const monthlyAidTotal = monthlyAid?.reduce((sum, d) => sum + Number(d.amount), 0) || 0;

  return {
    total_donations: totalDonations,
    total_aid: totalAid,
    balance: totalDonations - totalAid,
    monthly_donations: monthlyDonationsTotal,
    monthly_aid: monthlyAidTotal,
  };
}


export interface BeneficiaryRecord {
  id: string;
  beneficiary_code: string;
  name: string;
  village_area: string;
  contact_number?: string | null;
  created_at?: string;
}

export interface MemberRecord {
  id: string;
  member_code: string;
  name: string;
  father_name: string;
  mobile_number: string;
  role_designation?: string | null;
  notes?: string | null;
  created_at?: string;
}

function formatOfficialBeneficiaryCode(dateInput: Date, existingCodes: string[]): string {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const yyyy = dateInput.getUTCFullYear();
  const mmm = months[dateInput.getUTCMonth()];
  const prefix = `DEU-${yyyy}-${mmm}-`;

  let maxSeq = 0;
  for (const code of existingCodes) {
    if (code && code.startsWith(prefix)) {
      const numPart = Number(code.slice(prefix.length));
      if (!Number.isNaN(numPart) && numPart > maxSeq) {
        maxSeq = numPart;
      }
    }
  }
  const nextSeq = String(maxSeq + 1).padStart(2, '0');
  return `${prefix}${nextSeq}`;
}

export async function getBeneficiaries(): Promise<BeneficiaryRecord[]> {
  const { data, error } = await supabase
    .from('beneficiaries')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    console.warn('Beneficiaries query fallback:', error.message);
    return [];
  }
  return (data || []) as BeneficiaryRecord[];
}

export async function getNextBeneficiaryCode(registrationDate?: Date): Promise<string> {
  const targetDate = registrationDate || new Date();
  const existing = await getBeneficiaries();
  const existingCodes = existing.map(b => b.beneficiary_code);

  const { data: rpcCode, error: rpcError } = await supabase.rpc('generate_beneficiary_code', {
    p_date: targetDate.toISOString(),
  });
  if (!rpcError && typeof rpcCode === 'string' && /^DEU-\d{4}-[A-Z]{3}-\d{2,}$/.test(rpcCode)) {
    if (!existingCodes.includes(rpcCode)) {
      return rpcCode;
    }
  }

  return formatOfficialBeneficiaryCode(targetDate, existingCodes);
}

export async function upsertBeneficiary(
  payload: Omit<BeneficiaryRecord, 'id' | 'beneficiary_code' | 'created_at'> & { beneficiary_code?: string }
): Promise<BeneficiaryRecord | null> {
  const cleanName = payload.name.trim();
  const cleanVillage = payload.village_area.trim();
  const cleanContact = (payload.contact_number || '').trim();

  const existing = await getBeneficiaries();
  const matched = existing.find(b => {
    const sameNameAndVillage =
      b.name.trim().toLowerCase() === cleanName.toLowerCase() &&
      b.village_area.trim().toLowerCase() === cleanVillage.toLowerCase();
    const sameContact =
      cleanContact.length > 0 &&
      (b.contact_number || '').trim() === cleanContact &&
      b.name.trim().toLowerCase() === cleanName.toLowerCase();
    return sameNameAndVillage || sameContact;
  });

  if (matched) {
    return matched;
  }

  const code = await getNextBeneficiaryCode(new Date());
  const { data, error } = await supabase
    .from('beneficiaries')
    .insert({
      beneficiary_id: code,
      beneficiary_code: code,
      name: cleanName,
      village_area: cleanVillage,
      contact_number: cleanContact || null,
    })
    .select()
    .single();

  if (error) {
      console.error('Beneficiary insert failed:', error);
      throw new Error(error.message || error.details || 'Failed to save beneficiary');
    }
  return data as BeneficiaryRecord;
}

export async function linkMembersToAid(welfareAidId: string, memberIds: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(memberIds.filter(Boolean)));

  const { error: delErr } = await supabase
    .from('welfare_aid_members')
    .delete()
    .eq('welfare_aid_id', welfareAidId);

  if (delErr) {
    throw new Error(`Failed to clear linked delivery persons: ${delErr.message}`);
  }

  if (uniqueIds.length === 0) return;

  const rows = uniqueIds.map(member_id => ({
    welfare_aid_id: welfareAidId,
    member_id,
  }));

  const { error } = await supabase
    .from('welfare_aid_members')
    .insert(rows);

  if (error) {
    throw new Error(`Failed to link delivery persons: ${error.message}`);
  }
}

export async function getMembers(): Promise<MemberRecord[]> {
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    console.warn('Members query fallback:', error.message);
    return [];
  }
  return (data || []) as MemberRecord[];
}

export async function createMember(payload: Omit<MemberRecord, 'id' | 'created_at'>): Promise<MemberRecord> {
  const { data, error } = await supabase
    .from('members')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data as MemberRecord;
}

export async function updateMember(id: string, updates: Partial<MemberRecord>): Promise<MemberRecord> {
  const { data, error } = await supabase
    .from('members')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as MemberRecord;
}

export async function deleteMember(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('members')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('No member row was deleted (check permissions or record ID).');
  }
}

export async function getWelfareAidLinkedMembers(welfareAidId: string): Promise<MemberRecord[]> {
  const { data: links, error: linkErr } = await supabase
    .from('welfare_aid_members')
    .select('member_id')
    .eq('welfare_aid_id', welfareAidId);

  if (linkErr || !links || links.length === 0) {
    return [];
  }

  const ids = Array.from(new Set(links.map((l: { member_id: string }) => l.member_id).filter(Boolean)));
  if (ids.length === 0) return [];

  const { data: persons, error: dpErr } = await supabase
    .from('members')
    .select('*')
    .in('id', ids);

  if (dpErr || !persons) {
    return [];
  }

  return persons as MemberRecord[];
}

export async function getWelfareAidApprovalHistory(welfareAidId: string): Promise<Array<{
  id: string;
  action: string;
  actor_name: string;
  actor_role: string;
  created_at: string;
  reason?: string | null;
}>> {
  try {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .eq('entity_id', welfareAidId)
      .order('created_at', { ascending: false });

    if (error || !data) {
      return [];
    }

    return data.map((row: any) => ({
      id: String(row.id),
      action: String(row.action || row.event_type || 'Updated'),
      actor_name: String(row.user_name || row.actor_name || row.user_email || 'System User'),
      actor_role: String(row.user_role || row.role || 'Staff'),
      created_at: String(row.created_at || ''),
      reason: row.reason || row.details || null,
    }));
  } catch {
    return [];
  }
}


const MONTH_ABBRS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function formatStatementCode(month: number, year: number, seq: number): string {
  const mIdx = Math.min(Math.max(Number(month) - 1, 0), 11);
  const mmm = MONTH_ABBRS[mIdx];
  const yyyy = String(Number(year) || new Date().getFullYear()).padStart(4, '0');
  const nn = String(Math.max(Number(seq) || 1, 1)).padStart(2, '0');
  return `STM-${mmm}-${yyyy}-${nn}`;
}

export async function generateNextStatementNumber(month: number, year: number): Promise<string> {
  const mIdx = Math.min(Math.max(Number(month) - 1, 0), 11);
  const mmm = MONTH_ABBRS[mIdx];
  const yyyy = String(Number(year) || new Date().getFullYear()).padStart(4, '0');
  const prefix = `STM-${mmm}-${yyyy}-`;

  const yrNum = Number(year);
  const moNum = Number(month);
  const mStart = `${yrNum}-${String(moNum).padStart(2, '0')}-01`;
  const nYr = moNum === 12 ? yrNum + 1 : yrNum;
  const nMo = moNum === 12 ? 1 : moNum + 1;
  const mEnd = `${nYr}-${String(nMo).padStart(2, '0')}-01`;

  const { data: rows, error } = await supabase
    .from('statements')
    .select('statement_number, period_start')
    .gte('period_start', mStart)
    .lt('period_start', mEnd);

  let maxSeq = 0;
  if (!error && Array.isArray(rows)) {
    for (const r of rows as Array<{ statement_number?: string }>) {
      const code = String(r.statement_number || '');
      if (code.startsWith(prefix)) {
        const tail = code.slice(prefix.length);
        const parsed = parseInt(tail, 10);
        if (!Number.isNaN(parsed) && parsed > maxSeq) {
          maxSeq = parsed;
        }
      }
    }
  }

  return formatStatementCode(Number(month), Number(year), maxSeq + 1);
}

export async function getAllApprovedDonationsForExport(): Promise<Donation[]> {
  const all: Donation[] = [];
  const batchSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('donations')
      .select(`
        *,
        category:expense_categories(*),
        created_by_profile:profiles!donations_created_by_fkey(*),
        approved_by_profile:profiles!donations_approved_by_fkey(*)
      `)
      .eq('status', 'approved')
    .is('deleted_at', null)
      .order('received_date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, from + batchSize - 1);

    if (error) throw error;
    const rows = (data || []) as Donation[];
    all.push(...rows);
    if (rows.length < batchSize) break;
    from += batchSize;
  }

  return all;
}

export async function getBeneficiaryApprovedAidTotal(beneficiaryCodeOrName: string): Promise<{
  totalApprovedAmount: number;
  approvedRecords: WelfareAid[];
}> {
  const { data, error } = await supabase
    .from('welfare_aid')
    .select(`
      *,
      category:expense_categories(*)
    `)
    .eq('status', 'approved')
    .is('deleted_at', null)
    .order('date', { ascending: false });

  if (error || !data) {
    return { totalApprovedAmount: 0, approvedRecords: [] };
  }

  const needle = beneficiaryCodeOrName.trim().toLowerCase();
  const matching = (data as WelfareAid[]).filter(a => {
    const haystack = `${a.note || ''} ${a.description || ''}`.toLowerCase();
    return needle.length > 0 && haystack.includes(needle);
  });

  const totalApprovedAmount = matching.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  return { totalApprovedAmount, approvedRecords: matching };
}

export async function generateNextMemberCode(): Promise<string> {
  const { data } = await supabase.from('members').select('member_code');
  let maxNum = 0;
  for (const row of (data || []) as Array<{ member_code?: string | null }>) {
    const m = /^M-(\d+)$/i.exec(row.member_code || '');
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `M-${String(maxNum + 1).padStart(4, '0')}`;
}

export async function notifySubmissionBatch(entityType: 'donation' | 'welfare_aid', count: number, actorId?: string | null) {
  const recipients = await getUserIdsByRoles(['president', 'admin']);
  const label = entityType === 'donation' ? 'Donation' : 'Welfare Aid';
  const link = entityType === 'donation' ? '/president/pending' : '/president/pending';
  await dispatchBatchedNotification({
    recipientIds: recipients,
    actorId,
    eventType: 'submitted_batch',
    entityType,
    title: count === 1 ? `New ${label} Record Awaiting Your Review` : `New ${label} Records Awaiting Your Review`,
    message: count === 1 ? `Finance Officer has submitted 1 ${label.toLowerCase()} record for your approval.` : `Finance Officer has submitted ${count} ${label.toLowerCase()} records for your approval.`,
    link,
    windowMinutes: 10,
  });
}

export async function notifyApprovalDecision(entityType: 'donation' | 'welfare_aid' | 'statement', decision: 'approved' | 'rejected' | 'correction_requested', creatorId?: string | null, actorId?: string | null) {
  const staffIds = await getUserIdsByRoles(['finance_officer', 'admin']);
  const recipients = Array.from(new Set([...staffIds, ...(creatorId ? [creatorId] : [])]));
  const label = entityType === 'donation' ? 'Donation' : entityType === 'welfare_aid' ? 'Welfare Aid' : 'Statement';
  const word = decision === 'approved' ? 'Approved' : decision === 'rejected' ? 'Rejected' : 'Correction Requested';
  await dispatchBatchedNotification({
    recipientIds: recipients,
    actorId,
    eventType: `decision_${decision}`,
    entityType,
    title: `${label} ${word}`,
    message: `The President has marked ${label.toLowerCase()} record(s) as ${word.toLowerCase()}.`,
    link: entityType === 'statement' ? '/president/statements' : '/president/pending',
    windowMinutes: 10,
  });
}


export async function updateConfigSetting(
  category: string,
  key: string,
  value: Record<string, any>
): Promise<void> {
  const { error } = await supabase
    .from('config_settings')
    .update({ value, is_active: typeof value?.enabled === 'boolean' ? value.enabled : true })
    .eq('category', category)
    .eq('key', key);
  if (error) throw error;
}


export async function upsertConfigSetting(
  category: string,
  key: string,
  value: Record<string, any>,
  sortOrder = 99
): Promise<ConfigSetting> {
  const isActive = typeof value?.enabled === 'boolean' ? value.enabled : true;
  const { data, error } = await supabase
    .from('config_settings')
    .upsert(
      { category, key, value, is_active: isActive, sort_order: sortOrder },
      { onConflict: 'category,key' }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}


export async function deleteExpenseCategory(id: string): Promise<void> {
  const { error } = await supabase
    .from('expense_categories')
    .delete()
    .eq('id', id);
  if (!error) return;

  const { error: rpcError } = await supabase.rpc('admin_delete_expense_category', { p_id: id });
  if (rpcError) throw error;
}


export async function deleteConfigSetting(category: string, key: string): Promise<void> {
  const { error } = await supabase
    .from('config_settings')
    .delete()
    .eq('category', category)
    .eq('key', key);
  if (error) throw error;
}

