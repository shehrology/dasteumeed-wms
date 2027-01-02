import { supabase } from '../supabase/client';

export async function notifyRolesRpc(params: {
  roles: Array<'admin' | 'finance_officer' | 'president'>;
  actorId?: string | null;
  eventType: string;
  entityType: string;
  title: string;
  description: string;
  link?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await supabase.rpc('notify_roles', {
      p_roles: params.roles,
      p_actor_id: params.actorId ?? null,
      p_event_type: params.eventType,
      p_entity_type: params.entityType,
      p_title: params.title,
      p_description: params.description,
      p_link: params.link ?? null,
      p_metadata: params.metadata ?? {},
    });
  } catch {
    // DB trigger handles primary delivery; RPC is best-effort
  }
}

