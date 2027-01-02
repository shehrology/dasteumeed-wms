import { supabase } from './client';
import { requireCleanText } from '../security/validation';

export type VerificationRecordType = 'donation' | 'welfare_aid' | 'statement';
export type VerificationQueryStatus = 'open' | 'responded' | 'cleared';

export interface VerificationQuery {
  id: string;
  query_code: string;
  created_by: string;
  record_type: VerificationRecordType;
  record_id: string;
  record_ref: string;
  description: string;
  status: VerificationQueryStatus;
  cleared_by: string | null;
  cleared_at: string | null;
  last_responded_at: string | null;
  last_responded_by_role: 'admin' | 'president' | 'finance_officer' | null;
  created_at: string;
  updated_at: string;
}

export interface VerificationQueryResponse {
  id: string;
  query_id: string;
  author_id: string;
  author_role: 'admin' | 'president' | 'finance_officer';
  message: string;
  created_at: string;
}

export async function createVerificationQuery(params: {
  recordType: VerificationRecordType;
  recordId: string;
  recordRef: string;
  description: string;
}): Promise<VerificationQuery> {
  const cleanDesc = requireCleanText(params.description, 'Issue description', 4000);
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Not authenticated.');

  const { data, error } = await supabase
    .from('verification_queries')
    .insert({
      query_code: `VQ-${Date.now().toString(36).toUpperCase()}`,
      created_by: auth.user.id,
      record_type: params.recordType,
      record_id: params.recordId,
      record_ref: requireCleanText(params.recordRef, 'Record reference', 120),
      description: cleanDesc,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as VerificationQuery;
}

export async function listVerificationQueries(filters?: {
  status?: 'all' | VerificationQueryStatus;
  recordType?: 'all' | VerificationRecordType;
  fromDate?: string;
  toDate?: string;
}): Promise<VerificationQuery[]> {
  let q = supabase
    .from('verification_queries')
    .select('*')
    .order('created_at', { ascending: false });

  if (filters?.status && filters.status !== 'all') q = q.eq('status', filters.status);
  if (filters?.recordType && filters.recordType !== 'all') q = q.eq('record_type', filters.recordType);
  if (filters?.fromDate) q = q.gte('created_at', `${filters.fromDate}T00:00:00.000Z`);
  if (filters?.toDate) q = q.lte('created_at', `${filters.toDate}T23:59:59.999Z`);

  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as VerificationQuery[];
}

export async function getQueryResponses(queryId: string): Promise<VerificationQueryResponse[]> {
  const { data, error } = await supabase
    .from('verification_query_responses')
    .select('*')
    .eq('query_id', queryId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  const rows = (data ?? []) as (VerificationQueryResponse & { author_id?: string; responder_name?: string })[];
  const authorIds = Array.from(new Set(rows.map((r) => r.author_id).filter(Boolean))) as string[];
  if (authorIds.length === 0) return rows;

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .in('id', authorIds);

  const nameMap = new Map<string, string>();
  (profiles ?? []).forEach((p: { id: string; full_name?: string | null; email?: string | null }) => {
    const label = (p.full_name && p.full_name.trim()) || (p.email && p.email.trim()) || '';
    if (label) nameMap.set(p.id, label);
  });

  return rows.map((r) => ({
    ...r,
    responder_name: (r.author_id && nameMap.get(r.author_id)) || r.responder_name || r.author_role,
  })) as VerificationQueryResponse[];
}

export async function addQueryResponse(queryId: string, message: string): Promise<VerificationQueryResponse> {
  const cleanMsg = requireCleanText(message, 'Response message', 4000);
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Not authenticated.');

  const { data: prof } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', auth.user.id)
    .maybeSingle();
  const role = (['admin', 'president', 'finance_officer'].includes(String(prof?.role))
    ? prof?.role
    : 'admin') as 'admin' | 'president' | 'finance_officer';

  const { data, error } = await supabase
    .from('verification_query_responses')
    .insert({
      query_id: queryId,
      author_id: auth.user.id,
      author_role: role,
      message: cleanMsg,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as VerificationQueryResponse;
}

export async function setVerificationQueryStatus(
  queryId: string,
  nextStatus: 'cleared' | 'open'
): Promise<VerificationQuery> {
  const { data, error } = await supabase
    .from('verification_queries')
    .update({ status: nextStatus })
    .eq('id', queryId)
    .select('*')
    .single();
  if (error) throw error;
  return data as VerificationQuery;
}
