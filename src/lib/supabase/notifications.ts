import { supabase } from './client';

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
        read: false,
        is_read: false,
      });
    }
  }
}

export async function getUserIdsByRoles(roles: Array<'president' | 'admin' | 'finance'>): Promise<string[]> {
  const { data } = await supabase.from('profiles').select('id, role').in('role', roles);
  return Array.isArray(data) ? data.map((r: { id: string }) => r.id) : [];
}
