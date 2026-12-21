import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileWarning,
  RefreshCw,
  Search,
  Trash2,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';

interface HistoryRow {
  id: string | number;
  title: string;
  message?: string | null;
  description?: string | null;
  link?: string | null;
  metadata?: {
    link?: string;
    status?: string;
    actor?: string;
    sender_role?: string;
    non_clickable?: boolean;
  } | null;
  event_type?: string | null;
  type?: string | null;
  is_read?: boolean | null;
  read?: boolean | null;
  created_at: string;
}

type ActionStyle = {
  label: string;
  badgeClass: string;
  iconBg: string;
  icon: React.ReactNode;
};

function getActionStyle(r: HistoryRow): ActionStyle {
  const raw = `${r.metadata?.status || ''} ${r.event_type || ''} ${r.type || ''} ${r.title || ''}`.toLowerCase();

  if (raw.includes('delete') || raw.includes('record_deleted')) {
    return {
      label: 'Deleted',
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
      iconBg: 'bg-red-100 text-red-600',
      icon: <Trash2 className="h-4 w-4" />,
    };
  }
  if (raw.includes('reject')) {
    return {
      label: 'Rejected',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      iconBg: 'bg-rose-100 text-rose-600',
      icon: <XCircle className="h-4 w-4" />,
    };
  }
  if (raw.includes('correction')) {
    return {
      label: 'Correction Needed',
      badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
      iconBg: 'bg-orange-100 text-orange-600',
      icon: <FileWarning className="h-4 w-4" />,
    };
  }
  if (raw.includes('approv')) {
    return {
      label: 'Approved',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      iconBg: 'bg-emerald-100 text-emerald-600',
      icon: <CheckCircle2 className="h-4 w-4" />,
    };
  }
  if (raw.includes('submit') || raw.includes('submission') || raw.includes('review') || raw.includes('pending')) {
    return {
      label: 'Pending Review',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      iconBg: 'bg-amber-100 text-amber-700',
      icon: <Clock className="h-4 w-4" />,
    };
  }
  return {
    label: r.event_type || r.type ? String(r.event_type || r.type).replace(/_/g, ' ') : 'Update',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    iconBg: 'bg-blue-100 text-blue-600',
    icon: <AlertCircle className="h-4 w-4" />,
  };
}

function getDateGroupLabel(iso: string): string {
  if (!iso) return 'Earlier';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Earlier';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { timeZone: 'Asia/Karachi', day: '2-digit', month: 'short', year: 'numeric'  });
}

function formatTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationHistory() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  const loadAll = async (isRefresh = false) => {
    if (!user?.id) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, message, description, link, metadata, event_type, type, is_read, read, created_at')
        .or(`recipient_id.eq.${user.id},user_id.eq.${user.id}`)
        .order('created_at', { ascending: false })
        .limit(200);
      if (!error && Array.isArray(data)) setRows(data as HistoryRow[]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [user?.id]);

  const isRead = (r: HistoryRow) => Boolean(r.is_read ?? r.read ?? false);
  const getMsg = (r: HistoryRow) => r.message ?? r.description ?? '';
  const getLink = (r: HistoryRow) => r.link ?? r.metadata?.link ?? null;

  const isDeletedNotif = (r: HistoryRow) =>
    Boolean(
      r.metadata?.non_clickable ||
      r.event_type === 'record_deleted' ||
      r.type === 'record_deleted' ||
      String(r.title || '').toLowerCase() === 'record deleted'
    );

  const unreadCount = rows.filter((r) => !isRead(r)).length;
  const readCount = rows.length - unreadCount;
  const todayCount = rows.filter((r) => getDateGroupLabel(r.created_at) === 'Today').length;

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

  const grouped = useMemo(() => {
    const map = new Map<string, HistoryRow[]>();
    for (const r of filtered) {
      const label = getDateGroupLabel(r.created_at);
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(r);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const handleMarkAll = async () => {
    if (!user?.id || unreadCount === 0) return;
    await supabase
      .from('notifications')
      .update({ is_read: true, read: true, read_at: new Date().toISOString() })
      .or(`recipient_id.eq.${user.id},user_id.eq.${user.id}`);
    setRows((prev) => prev.map((r) => ({ ...r, is_read: true, read: true })));
  };

  const handleOpen = async (r: HistoryRow) => {
    const blocked = isDeletedNotif(r);
    if (!isRead(r)) {
      await supabase
        .from('notifications')
        .update({ is_read: true, read: true, read_at: new Date().toISOString() })
        .eq('id', r.id);
      setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, is_read: true, read: true } : x)));
    }
    const target = getLink(r);
    if (!blocked && target) navigate(target);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate(-1)} className="mt-0.5 shrink-0">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <Bell className="h-4 w-4" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">Notification History</h1>
            </div>
            <p className="mt-1 text-sm text-gray-600">
              Complete timeline of recent and older activity logs across your dashboard.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadAll(true)} disabled={refreshing}>
            <RefreshCw className={`mr-1.5 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleMarkAll()}
            disabled={unreadCount === 0}
            className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
          >
            <CheckCheck className="mr-1.5 h-4 w-4" />
            Mark All Read
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="border-gray-200/80 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-gray-500">Total Logs</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{rows.length}</p>
          </CardContent>
        </Card>
        <Card className="border-blue-200/70 bg-blue-50/30 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-blue-700">Unread</p>
            <p className="mt-1 text-2xl font-bold text-blue-900">{unreadCount}</p>
          </CardContent>
        </Card>
        <Card className="border-emerald-200/70 bg-emerald-50/30 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-emerald-700">Read</p>
            <p className="mt-1 text-2xl font-bold text-emerald-900">{readCount}</p>
          </CardContent>
        </Card>
        <Card className="border-gray-200/80 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-gray-500">Today</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{todayCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Toolbar + List */}
      <Card className="overflow-hidden border-gray-200 shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 bg-gray-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 rounded-lg bg-white p-1 border border-gray-200 w-fit">
            {(['all', 'unread', 'read'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  filter === tab
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, record ID, or details..."
              className="h-9 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-3 p-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-100" />
              ))}
            </div>
          ) : grouped.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                <Bell className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-gray-900">No notifications found</p>
              <p className="mt-1 text-xs text-gray-500">
                Try clearing your search or switching the filter tab.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {grouped.map(([dateLabel, items]) => (
                <div key={dateLabel}>
                  <div className="flex items-center justify-between bg-gray-50/90 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    <span>{dateLabel}</span>
                    <span>{items.length} {items.length === 1 ? 'entry' : 'entries'}</span>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {items.map((r) => {
                      const read = isRead(r);
                      const style = getActionStyle(r);
                      const blocked = isDeletedNotif(r);
                      const hasLink = !blocked && Boolean(getLink(r));
                      const sender = r.metadata?.actor || r.metadata?.sender_role || null;

                      return (
                        <div
                          key={String(r.id)}
                          onClick={() => void handleOpen(r)}
                          className={`group relative flex items-start gap-3.5 px-4 py-4 transition ${
                            !read ? 'bg-blue-50/40' : 'bg-white'
                          } ${hasLink ? 'cursor-pointer hover:bg-emerald-50/40' : 'hover:bg-gray-50/70'}`}
                        >
                          {!read && (
                            <span className="absolute inset-y-0 left-0 w-1 bg-blue-600" aria-hidden="true" />
                          )}
                          <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}>
                            {style.icon}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-gray-900 break-words">
                                  {r.title}
                                </span>
                                <span
                                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${style.badgeClass}`}
                                >
                                  {style.label}
                                </span>
                                {sender && (
                                  <span className="rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[11px] font-medium text-purple-700">
                                    {sender}
                                  </span>
                                )}
                                {!read && (
                                  <span className="h-2 w-2 rounded-full bg-blue-600" title="Unread" />
                                )}
                              </div>
                              <span className="shrink-0 text-[11px] font-medium text-gray-500">
                                {formatTime(r.created_at)}
                              </span>
                            </div>

                            <p className="mt-1 text-xs leading-relaxed text-gray-600 break-words whitespace-normal">
                              {getMsg(r) || 'No additional details provided.'}
                            </p>

                            {hasLink && (
                              <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 group-hover:underline">
                                View record <ExternalLink className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}