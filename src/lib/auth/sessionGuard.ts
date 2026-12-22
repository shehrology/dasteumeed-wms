import { supabase } from '../supabase/client';
import { notifyBatched } from '../supabase/notifications';

export const ONE_HOUR_MS = 60 * 60 * 1000;
const PING_THROTTLE_MS = 5 * 60 * 1000;
const LOCAL_ACTIVITY_KEY = 'deu_last_activity';
let lastPingAt = 0;

export function markLocalActivity(nowMs = Date.now()): void {
  try {
    localStorage.setItem(LOCAL_ACTIVITY_KEY, String(nowMs));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function clearLocalActivity(): void {
  try {
    localStorage.removeItem(LOCAL_ACTIVITY_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isLocalSessionExpired(nowMs = Date.now()): boolean {
  try {
    const raw = localStorage.getItem(LOCAL_ACTIVITY_KEY);
    if (!raw) return false;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return false;
    return nowMs - parsed >= ONE_HOUR_MS;
  } catch {
    return false;
  }
}

export function isSessionExpiredByActivity(lastSeenIso?: string | null, nowMs = Date.now()): boolean {
  if (!lastSeenIso) return false;
  const parsed = Date.parse(lastSeenIso);
  if (Number.isNaN(parsed)) return false;
  return nowMs - parsed >= ONE_HOUR_MS;
}

export async function pingUserActivity(userId: string): Promise<boolean> {
  const now = Date.now();
  if (now - lastPingAt < PING_THROTTLE_MS) return false;
  lastPingAt = now;

  const { error } = await supabase
    .from('profiles')
    .update({ last_seen_at: new Date(now).toISOString() })
    .eq('id', userId);

  if (error) return false;
  return true;
}

export async function sendPasswordResetLinkOnly(params: {
  email: string;
  targetUserId: string;
  actorId: string | null;
  redirectTo: string;
}): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(params.email, {
    redirectTo: params.redirectTo,
  });
  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: params.actorId,
    action: 'password_reset_link_sent',
    entity_type: 'profile',
    entity_id: params.targetUserId,
    details: { delivery: 'email_link_only' },
  });

  await notifyBatched({
    recipientId: params.targetUserId,
    actorId: params.actorId,
    eventType: 'password_reset_requested',
    entityType: 'profile',
    batchKey: `pw-reset:${params.targetUserId}`,
    title: 'Password Reset Link Sent',
    message: 'An administrator triggered a password reset link to your registered email address.',
    link: '/profile',
    windowMinutes: 10,
  });
}

export function canAssignRole(callerRole?: string | null, targetCurrentRole?: string | null): boolean {
  if (callerRole !== 'admin') return false;
  if (targetCurrentRole === 'admin' && callerRole !== 'admin') return false;
  return true;
}