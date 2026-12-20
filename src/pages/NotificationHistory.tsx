import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCheck, RefreshCw, Search } from 'lucide-react';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';

interface HistoryRow {
  id: string | number;
  title: string;
  message?: string | null;
  description?: string | null;
  link?: string | null;
  metadata?: { link?: string; status?: string; actor?: string; non_clickable?: boolean } | null;
  event_type?: string | null;
  type?: string | null;
  is_read?: boolean | null;
  read?: boolean | null;
  created_at: string;
}

export function NotificationHistory() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  const loadAll = async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, message, description, link, metadata, event_type, type, is_read, read, created_at')
        .or(`recipient_id.eq.${user.id},user_id.eq.${user.id}`)
        .order('created_at', { ascending: false })
        .limit(200);
      if (!error && Array.isArray(data)) {
        setRows(data as HistoryRow[]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [user?.id]);

  const isRead = (r: HistoryRow) => Boolean(r.is_read ?? r.read ?? false);
  const getMsg = (r: HistoryRow) => r.message ?? r.description ?? '';
  const getLink = (r: HistoryRow) => r.link ?? r.metadata?.link ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      const read = isRead(r);
      if (filter === 'unread' && read) return false;
      if (filter === 'read' && !read) return false;
      if (!q) return true;
      return (
        String(r.title || '').toLowerCase().includes(q) ||
        String(getMsg(r) || '').toLowerCase().includes(q) ||
        String(r.event_type || r.type || '').toLowerCase().includes(q)
      );
    });
  }, [rows, query, filter]);

  const unreadCount = rows.filter((r) => !isRead(r)).length;

  const handleMarkAll = async () => {
    if (!user?.id || unreadCount === 0) return;
    await supabase
      .from('notifications')
      .update({ is_read: true, read: true, read_at: new Date().toISOString() })
      .or(`recipient_id.eq.${user.id},user_id.eq.${user.id}`);
    setRows((prev) => prev.map((r) => ({ ...r, is_read: true, read: true })));
  };

  const handleOpen = async (r: HistoryRow) => {
    const isDel = Boolean(
      r.metadata?.non_clickable ||
      r.event_type === 'record_deleted' ||
      r.type === 'record_deleted' ||
      String(r.title || '').toLowerCase() === 'record deleted'
    );
    if (!isRead(r)) {
      await supabase
        .from('notifications')
        .update({ is_read: true, read: true, read_at: new Date().toISOString() })
        .eq('id', r.id);
      setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, is_read: true, read: true } : x)));
    }
    const target = getLink(r);
    if (!isDel && target) navigate(target);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Notification History</h1>
            <p className="text-sm text-gray-600">
              Complete log of recent and older notifications ({rows.length} total, {unreadCount} unread)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadAll()}>
            <RefreshCw className="mr-1 h-4 w-4" /> Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={() => void handleMarkAll()} disabled={unreadCount === 0}>
            <CheckCheck className="mr-1 h-4 w-4" /> Mark All as Read
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">All Notifications</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notifications..."
                className="h-9 rounded-lg border border-gray-300 pl-8 pr-3 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            {(['all', 'unread', 'read'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`h-9 rounded-lg px-3 text-xs font-medium capitalize border ${
                  filter === tab
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="divide-y p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading notification history...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">No notifications match this filter.</div>
          ) : (
            filtered.map((r) => {
              const read = isRead(r);
              const dt = r.created_at
                ? new Date(r.created_at).toLocaleString(undefined, {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Time unavailable';
              const badge = r.metadata?.status || r.event_type || r.type || null;
              return (
                <button
                  key={String(r.id)}
                  type="button"
                  onClick={() => void handleOpen(r)}
                  className={`w-full px-4 py-4 text-left transition hover:bg-gray-50 ${!read ? 'bg-blue-50/40' : ''}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-gray-900 break-words">{r.title}</span>
                        {!read && <span className="h-2 w-2 rounded-full bg-blue-600" />}
                        {badge && (
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                            {badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-gray-600 break-words whitespace-normal">{getMsg(r)}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-gray-400">{dt}</span>
                  </div>
                </button>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
