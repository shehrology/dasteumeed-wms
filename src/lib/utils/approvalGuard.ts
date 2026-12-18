import { supabase } from '../supabase/client';

export type PendingEntityTable = 'donations' | 'welfare_aid' | 'statements';

export async function assertRecordUnchanged(params: {
  table: PendingEntityTable;
  id: string;
  expectedUpdatedAt?: string | null;
  expectedStatus?: string;
}): Promise<void> {
  const { data, error } = await supabase
    .from(params.table)
    .select('id, status, updated_at')
    .eq('id', params.id)
    .single();

  if (error || !data) {
    throw new Error('Record could not be verified. Please refresh and try again.');
  }

  const requiredStatus = params.expectedStatus ?? 'pending';
  if (data.status !== requiredStatus) {
    throw new Error(`Record status changed to "${data.status}". Refresh the list before taking action.`);
  }

  if (params.expectedUpdatedAt && data.updated_at && data.updated_at !== params.expectedUpdatedAt) {
    throw new Error('Record was modified after you loaded the page. Refresh before approving.');
  }
}

export function formatApprovalConfirmation(params: {
  entityLabel: string;
  referenceId: string;
  amountPkr?: number | null;
}): string {
  const amountPart =
    typeof params.amountPkr === 'number' && !Number.isNaN(params.amountPkr)
      ? ` for Rs. ${params.amountPkr.toLocaleString()}`
      : '';
  return `Confirm approval of ${params.entityLabel} (${params.referenceId})${amountPart}?`;
}
