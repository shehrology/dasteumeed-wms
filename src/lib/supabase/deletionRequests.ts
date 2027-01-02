import { supabase } from './client';
import { dispatchBatchedNotification, getUserIdsByRoles } from './notifications';

export type DeletionEntityType = 'donation' | 'welfare_aid' | 'statement';

export interface DeletionRequestRecord {
  id: string;
  entity_type: DeletionEntityType;
  entity_id: string;
  entity_ref: string | null;
  entity_summary: string | null;
  requested_by: string;
  reason: string | null;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

const ENTITY_TABLE_MAP: Record<DeletionEntityType, 'donations' | 'welfare_aid' | 'statements'> = {
  donation: 'donations',
  welfare_aid: 'welfare_aid',
  statement: 'statements',
};

export async function getDeletionRequestEntityDetails(
  request: DeletionRequestRecord
): Promise<Record<string, any> | null> {
  const table = ENTITY_TABLE_MAP[request.entity_type];
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .eq('id', request.entity_id)
    .maybeSingle();

  if (error) throw error;
  return (data as Record<string, any> | null) ?? null;
}

export async function createDeletionRequest(params: {
  entityType: DeletionEntityType;
  entityId: string;
  entityRef?: string | null;
  entitySummary?: string | null;
  reason: string;
  requestedBy: string;
}): Promise<DeletionRequestRecord> {
  const { data: existingPending, error: dupErr } = await supabase
    .from('deletion_requests')
    .select('id, status')
    .eq('entity_type', params.entityType)
    .eq('entity_id', params.entityId)
    .eq('status', 'pending')
    .limit(1);

  if (!dupErr && Array.isArray(existingPending) && existingPending.length > 0) {
    const e: any = new Error('This entry already has a pending deletion request sent to the President for authorization.');
    e.code = 'ALREADY_PENDING_DELETION';
    throw e;
  }

  const { data, error } = await supabase
    .from('deletion_requests')
    .insert({
      entity_type: params.entityType,
      entity_id: params.entityId,
      entity_ref: params.entityRef ?? null,
      entity_summary: params.entitySummary ?? null,
      reason: params.reason,
      requested_by: params.requestedBy,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error || !data) {
    throw error || new Error('Failed to create deletion request.');
  }

  try {
    const presidentIds = await getUserIdsByRoles(['president']);
    if (presidentIds.length > 0) {
      await dispatchBatchedNotification({
        recipientIds: presidentIds,
        actorId: params.requestedBy,
        eventType: 'deletion_request',
        title: 'Deletion Authorization Required',
        message: `The Administrator has requested to delete ${params.entityType.replace('_', ' ')} ${params.entityRef || params.entityId}. Do you want to approve this request?`,
        entityType: params.entityType,
        link: '/president/dashboard',
      });
    }
  } catch {
    // keep request creation succeeding even if notification dispatch fails
  }

  return data as DeletionRequestRecord;
}
export async function getPendingDeletionRequests(): Promise<DeletionRequestRecord[]> {
  const { data, error } = await supabase
    .from('deletion_requests')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []) as DeletionRequestRecord[];
}

export async function approveDeletionRequest(
  request: DeletionRequestRecord,
  presidentId: string
): Promise<void> {
  const table = ENTITY_TABLE_MAP[request.entity_type];

  if (request.entity_type === 'welfare_aid') {
    await supabase.from('welfare_aid_members').delete().eq('welfare_aid_id', request.entity_id);
  }

  const { error: delError } = await supabase
    .from(table)
    .delete()
    .eq('id', request.entity_id);

  if (delError) throw delError;

  const { error: reqError } = await supabase
    .from('deletion_requests')
    .update({
      status: 'approved',
      reviewed_by: presidentId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', request.id);

  if (reqError) throw reqError;

  try {
    const staffIds = await getUserIdsByRoles(['admin', 'finance_officer']);
    const recipients = Array.from(new Set([...staffIds, request.requested_by].filter(Boolean)));
    if (recipients.length > 0) {
      await dispatchBatchedNotification({
        recipientIds: recipients,
        actorId: presidentId,
        eventType: 'deletion_approved',
        title: 'Entry Deleted',
        message: "The entry has been deleted with the President's authorization.",
        entityType: request.entity_type,
        link: '/admin/dashboard',
      });
    }
  } catch (err) {
    console.warn('Deletion approval notification failed:', err);
  }
}

export async function rejectDeletionRequest(
  request: DeletionRequestRecord,
  presidentId: string
): Promise<void> {
  const { error } = await supabase
    .from('deletion_requests')
    .update({
      status: 'rejected',
      reviewed_by: presidentId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', request.id);

  if (error) throw error;

  try {
    const recipients = Array.from(new Set([request.requested_by].filter(Boolean)));
    if (recipients.length > 0) {
      await dispatchBatchedNotification({
        recipientIds: recipients,
        actorId: presidentId,
        eventType: 'deletion_rejected',
        title: 'Deletion Request Rejected',
        message: `The President rejected the deletion request for ${request.entity_ref || request.entity_id}. The entry remains unchanged.`,
        entityType: request.entity_type,
        link: '/admin/dashboard',
      });
    }
  } catch (err) {
    console.warn('Deletion rejection notification failed:', err);
  }
}
