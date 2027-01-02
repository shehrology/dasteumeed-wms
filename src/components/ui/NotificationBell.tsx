const formatNotifTimestamp = (iso?: string) => {
  if (!iso) return 'Time unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate } from '../../lib/utils/helpers';

interface NotificationRow {
  id: string | number;
  title: string;
  message?: string | null;
  description?: string | null;
  link?: string | null;
  metadata?: { link?: string } | null;
  is_read?: boolean | null;
  read?: boolean | null;
  created_at: string;
}

export function NotificationBell() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Array<NotificationRow & { resolvedMessage: string; resolvedRead: boolean; resolvedLink?: string | null }>>([]);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const normalize = (rows: NotificationRow[]) =>
    rows.map(n => ({
      ...n,
      resolvedMessage: n.message ?? n.description ?? '',
      resolvedRead: Boolean(n.is_read ?? n.read ?? false),
      resolvedLink: n.link ?? n.metadata?.link ?? null,
    }));

  const loadNotifications = async () => {
    if (!user?.id || typeof user.id !== 'string') return;
    const { data, error } = await supabase
      .from('notifications')
      .select('id, title, message, description, link, metadata, is_read, read, created_at')
      .or(`recipient_id.eq.${user.id},user_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
      .limit(50);
    if (!error && Array.isArray(data)) setItems(normalize(data as NotificationRow[]));
  };

  useEffect(() => {
    if (!user?.id) return;
    void loadNotifications();
    const timer = window.setInterval(() => { void loadNotifications(); }, 30000);
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try { channel = supabase
      .channel(`notif-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        void loadNotifications();
      })
      .subscribe();
    } catch { channel = null; }
    return () => {
      window.clearInterval(timer);
      if (channel) { try { void supabase.removeChannel(channel); } catch {} }
    };
  }, [user?.id]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const unreadCount = items.filter(n => !n.resolvedRead).length;

  const handleOpenItem = async (n: (typeof items)[number]) => {
    const isDel = Boolean((n as any)?.metadata?.non_clickable || (n as any)?.event_type === 'record_deleted' || (n as any)?.type === 'record_deleted' || String(n.title || '').toLowerCase() === 'record deleted');
    if (isDel) return;
    if (!n.resolvedRead) {
      await supabase.from('notifications').update({ is_read: true, read: true, read_at: new Date().toISOString() }).eq('id', n.id);
      setItems(prev => prev.map(x => (x.id === n.id ? { ...x, resolvedRead: true } : x)));
    }
    setOpen(false);
    if (n.resolvedLink) navigate(n.resolvedLink);
  };

  const handleMarkAllRead = async () => {
    if (!user?.id || unreadCount === 0) return;
    await supabase
      .from('notifications')
      .update({ is_read: true, read: true, read_at: new Date().toISOString() })
      .or(`recipient_id.eq.${user.id},user_id.eq.${user.id}`);
    setItems(prev => prev.map(x => ({ ...x, resolvedRead: true })));
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-16 z-50 flex max-h-[78vh] w-auto max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96 sm:max-w-none sm:max-h-[32rem]">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <button type="button" onClick={() => { setOpen(false); const r = (profile as any)?.role; navigate(r === "admin" ? "/admin/notifications" : r === "finance_officer" ? "/finance_officer/notifications" : r === "president" ? "/president/notifications" : "/notifications"); }} className="text-sm font-semibold text-gray-900 hover:text-blue-600 hover:underline text-left" title="View complete notification history">Notifications</button>
            <button type="button" onClick={() => void handleMarkAllRead()} className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
              <CheckCheck className="h-3.5 w-3.5" /> Mark All as Read
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain divide-y">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-gray-500">No notifications yet.</div>
            ) : (
              items.map(n => (
                <button
                  key={String(n.id)}
                  type="button"
                  onClick={() => void handleOpenItem(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition ${!n.resolvedRead ? 'bg-blue-50/50' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 break-words whitespace-normal text-sm font-medium text-gray-900">{n.title}</p>
                    {!n.resolvedRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" />}
                  </div>
                  <p className="min-w-0 break-words whitespace-normal text-xs text-gray-600 mt-0.5">{n.resolvedMessage}</p>
                  <p className="text-[11px] text-gray-400 mt-1">{formatDate(n.created_at)}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

