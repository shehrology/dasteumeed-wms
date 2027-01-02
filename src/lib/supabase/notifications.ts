import { supabase } from './client';

async function resolveSenderMeta(actorId?: string | null) {
  if (!actorId) return { sender_name: 'System', sender_role: 'system' };
  try {
    const { data } = await supabase.from('profiles').select('full_name,role').eq('id', actorId).maybeSingle();
    const name = String((data as any)?.full_name || '').trim();
    const role = String((data as any)?.role || '').trim();
    return { sender_name: name || (role ? role.toUpperCase() : 'System'), sender_role: role || 'user' };
  } catch {
    return { sender_name: 'System', sender_role: 'system' };
  }
}

export async function dispatchBatchedNotification(params: {
  recipientIds: string[];
  actorId?: string | null;
  eventType: string;
  entityType: 'donation' | 'welfare_aid' | 'statement';
  title: string;
  message: string;
  link: string;
  windowMinutes?: number;
}) {
  const recipients = Array.from(new Set(params.recipientIds.filter(Boolean)));
  if (recipients.length === 0) return;

  const windowMin = params.windowMinutes ?? 10;
  const sinceIso = new Date(Date.now() - windowMin * 60 * 1000).toISOString();
  const batchKey = `${params.eventType}:${params.entityType}:${params.actorId ?? 'sys'}`;
  const senderMeta = await resolveSenderMeta(params.actorId);

  for (const recipientId of recipients) {
    const { data: existing } = await supabase
      .from('notifications')
      .select('id, message, description')
      .or(`recipient_id.eq.${recipientId},user_id.eq.${recipientId}`)
      .eq('batch_key', batchKey)
      .eq('is_read', false)
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(1);

    if (existing && existing.length > 0) {
      await supabase
        .from('notifications')
        .update({
          title: params.title,
          message: params.message,
          description: params.message,
          link: params.link,
          metadata: {
            actor_id: params.actorId ?? null,
            sender_name: senderMeta.sender_name,
            sender_role: senderMeta.sender_role,
            actor_name: senderMeta.sender_name,
            actor_role: senderMeta.sender_role,
          },
        })
        .eq('id', existing[0].id);
    } else {
      await supabase.from('notifications').insert({
        user_id: recipientId,
        recipient_id: recipientId,
        actor_id: params.actorId ?? null,
        type: params.eventType,
        event_type: params.eventType,
        entity_type: params.entityType,
        batch_key: batchKey,
        title: params.title,
        message: params.message,
        description: params.message,
        link: params.link,
        metadata: {
          actor_id: params.actorId ?? null,
          sender_name: senderMeta.sender_name,
          sender_role: senderMeta.sender_role,
          actor_name: senderMeta.sender_name,
          actor_role: senderMeta.sender_role,
        },
        read: false,
        is_read: false,
      });
    }
  }
}

export async function getUserIdsByRoles(roles: Array<'president' | 'admin' | 'finance_officer'>): Promise<string[]> {
  const { data } = await supabase.from('profiles').select('id, role').in('role', roles);
  return Array.isArray(data) ? data.map((r: { id: string }) => r.id) : [];
}


export async function notifyBatched(params: {
  recipientId: string;
  actorId: string | null;
  eventType: string;
  entityType: string;
  batchKey: string;
  title: string;
  message: string;
  link?: string | null;
  windowMinutes?: number;
}) {
  const { data, error } = await supabase.rpc('upsert_batched_notification', {
    p_recipient_id: params.recipientId,
    p_actor_id: params.actorId,
    p_event_type: params.eventType,
    p_entity_type: params.entityType,
    p_batch_key: params.batchKey,
    p_title: params.title,
    p_message: params.message,
    p_link: params.link ?? null,
    p_window_minutes: params.windowMinutes ?? 10,
  });
  if (error) throw error;
  return data;
}

