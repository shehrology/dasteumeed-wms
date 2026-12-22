import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import {
  AlertTriangle,
  Archive,
  Clock,
  ExternalLink,
  FileText,
  HeartHandshake,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Wallet,
} from 'lucide-react';
import { supabase, STORAGE_BUCKETS } from '../../lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

type DeletedEntityType = 'donation' | 'welfare_aid' | 'statement';

interface DeletionRecord {
  id: string;
  entity_type: DeletedEntityType | string;
  record_number: string;
  deleted_at: string;
  expires_at: string;
  days_remaining: number;
  deleted_by: string | null;
  deleted_by_label: string;
  reason: string;
  raw?: Record<string, unknown>;
}

const RETENTION_DAYS = 90; // 3 months

const ENTITY_LABELS: Record<string, string> = {
  donation: 'Donation',
  welfare_aid: 'Welfare Aid',
  statement: 'Statement',
};

const TABLE_MAP: Record<string, string> = {
  donation: 'donations',
  welfare_aid: 'welfare_aid',
  statement: 'statements',
};

function getDetailRoute(entityType: string, id: string): string | null {
  if (!id) return null;
  if (entityType === 'donation') return `/admin/donations/${id}`;
  if (entityType === 'welfare_aid') return `/admin/welfare-aid/${id}`;
  if (entityType === 'statement') return `/admin/statements/${id}`;
  return null;
}

function addDaysIso(isoDate: string, days: number): { expiresIso: string; daysRemaining: number } {
  const base = isoDate ? new Date(isoDate) : new Date();
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date(Date.now() + days * 86400000);
    return { expiresIso: fallback.toISOString(), daysRemaining: days };
  }
  const expires = new Date(base.getTime() + days * 86400000);
  const diffMs = expires.getTime() - Date.now();
  const daysRemaining = Math.ceil(diffMs / 86400000);
  return { expiresIso: expires.toISOString(), daysRemaining };
}

function extractStoragePaths(raw?: Record<string, unknown>): { bucket: string; path: string }[] {
  if (!raw) return [];
  const items: { bucket: string; path: string }[] = [];
  const push = (bucket: string, val: unknown) => {
    if (!val) return;
    if (Array.isArray(val)) {
      val.forEach((v) => push(bucket, v));
      return;
    }
    const str = String(val).trim();
    if (!str || /^https?:\/\//i.test(str)) return;
    items.push({ bucket, path: str });
  };
  push(STORAGE_BUCKETS.DONATION_RECEIPTS, raw.receipt_url);
  push(STORAGE_BUCKETS.AID_RECEIPTS, raw.receipt_image_url);
  push(STORAGE_BUCKETS.AID_RECEIPTS, raw.receipt_path);
  push(STORAGE_BUCKETS.AID_PHOTOS, raw.photo_urls);
  push(STORAGE_BUCKETS.AID_PHOTOS, raw.images);
  push(STORAGE_BUCKETS.AID_PHOTOS, raw.photo_url);
  push(STORAGE_BUCKETS.PUBLIC_STATEMENTS, raw.file_url);
  push(STORAGE_BUCKETS.PUBLIC_STATEMENTS, raw.pdf_url);
  push(STORAGE_BUCKETS.OFFICIAL_STATEMENTS, raw.official_pdf_url);
  return items;
}

export function AdminDeletionsPage() {
  const navigate = useNavigate();
  const location = useLocation();

  React.useEffect(() => {
    recordOriginPath(window.location.pathname, window.location.search);
  }, []);

  const [rows, setRows] = useState<DeletionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const loadDeletions = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const [donRes, aidRes, stmRes, profRes] = await Promise.all([
        supabase.from('donations').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
        supabase.from('welfare_aid').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
        supabase.from('statements').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
        supabase.from('profiles').select('id, full_name, email, role'),
      ]);

      const profileMap = new Map<string, string>();
      for (const p of (profRes.data || []) as Array<Record<string, unknown>>) {
        const id = String(p.id || '');
        const name = String(p.full_name || p.email || id).split('@')[0];
        const role = String(p.role || 'admin').toLowerCase();
        const rolePrefix = role === 'admin' ? 'Admin' : role.charAt(0).toUpperCase() + role.slice(1);
        if (id) profileMap.set(id, `${rolePrefix} (${name})`);
      }

      const formatActor = (actorId: string | null) => {
        if (!actorId) return 'Admin';
        return profileMap.get(actorId) || `Admin (${actorId.slice(0, 8)})`;
      };

      const merged: DeletionRecord[] = [];
      const addRecords = (list: Array<Record<string, unknown>>, entityType: DeletedEntityType, numKey: string) => {
        for (const r of list) {
          const deletedAt = String(r.deleted_at || r.updated_at || '');
          const { expiresIso, daysRemaining } = addDaysIso(deletedAt, RETENTION_DAYS);
          const actor = (r.deleted_by as string | null) ?? null;
          merged.push({
            id: String(r.id || ''),
            entity_type: entityType,
            record_number: String(r[numKey] || r.id || ''),
            deleted_at: deletedAt,
            expires_at: expiresIso,
            days_remaining: daysRemaining,
            deleted_by: actor,
            deleted_by_label: formatActor(actor),
            reason: String(r.deletion_reason || r.rejection_reason || '-'),
            raw: r,
          });
        }
      };

      addRecords((donRes.data || []) as Array<Record<string, unknown>>, 'donation', 'donation_number');
      addRecords((aidRes.data || []) as Array<Record<string, unknown>>, 'welfare_aid', 'aid_number');
      addRecords((stmRes.data || []) as Array<Record<string, unknown>>, 'statement', 'statement_number');

      merged.sort((a, b) => new Date(b.deleted_at).getTime() - new Date(a.deleted_at).getTime());
      setRows(merged);
    } catch (err) {
      console.error('Failed to load deleted records:', err);
      setMessage({ type: 'error', text: 'Failed to load deleted records.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDeletions();
  }, []);

  const handleRestore = async (rec: DeletionRecord) => {
    const table = TABLE_MAP[rec.entity_type];
    if (!table) return;
    setActionBusy(rec.id);
    setMessage(null);
    try {
      const { error } = await supabase
        .from(table)
        .update({ deleted_at: null, deleted_by: null, deletion_reason: null })
        .eq('id', rec.id);
      if (error) throw error;
      setMessage({ type: 'success', text: `Restored ${ENTITY_LABELS[rec.entity_type]} ${rec.record_number}.` });
      await loadDeletions();
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Restore failed.' });
    } finally {
      setActionBusy(null);
    }
  };

  const handlePermanentDelete = async (rec: DeletionRecord) => {
    const table = TABLE_MAP[rec.entity_type];
    if (!table) return;
    const confirmed = window.confirm(
      `PERMANENT DELETE WARNING\n\nRecord: ${ENTITY_LABELS[rec.entity_type]} (${rec.record_number})\n\nThis will permanently delete this record and any associated files from Supabase Storage. Financial/legal records should only be removed if archival retention allows.\n\nAre you sure?`
    );
    if (!confirmed) return;

    setActionBusy(rec.id);
    setMessage(null);
    try {
      // Remove associated files from Supabase Storage
      const files = extractStoragePaths(rec.raw);
      for (const f of files) {
        try {
          await supabase.storage.from(f.bucket).remove([f.path]);
        } catch {
          // Non-blocking per-file cleanup
        }
      }

      const { error } = await supabase.from(table).delete().eq('id', rec.id);
      if (error) throw error;

      setMessage({ type: 'success', text: `Permanently deleted ${ENTITY_LABELS[rec.entity_type]} ${rec.record_number} and cleaned up attached files.` });
      await loadDeletions();
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Permanent delete failed.' });
    } finally {
      setActionBusy(null);
    }
  };

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter !== 'all' && r.entity_type !== typeFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.record_number.toLowerCase().includes(q) ||
        r.entity_type.toLowerCase().includes(q) ||
        r.deleted_by_label.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [rows, search, typeFilter]);

  const counts = useMemo(() => {
    return {
      total: rows.length,
      donations: rows.filter((r) => r.entity_type === 'donation').length,
      aid: rows.filter((r) => r.entity_type === 'welfare_aid').length,
      statements: rows.filter((r) => r.entity_type === 'statement').length,
      expiringSoon: rows.filter((r) => r.days_remaining <= 15).length,
    };
  }, [rows]);

  const getRetentionBadge = (days: number) => {
    if (days <= 0) {
      return <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700"><AlertTriangle className="h-3 w-3" /> Expired</span>;
    }
    if (days <= 15) {
      return <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"><Clock className="h-3 w-3" /> {days}d left</span>;
    }
    return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"><Clock className="h-3 w-3" /> {days}d left</span>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Trash2 className="h-6 w-6 text-red-600" />
            Deleted Records &amp; Retention
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Admin-only 3-month (90-day) temporary retention vault for deleted records and attached files.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadDeletions()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {/* Archival vs Temporary Deletion Notice */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-900 space-y-1">
          <p className="font-semibold">Temporary Deletion vs. Legal Financial Archival</p>
          <p>
            Deleted records are immediately hidden from all dashboards and the public website, and retained here for{' '}
            <strong>90 days (3 months)</strong>. Before permanently deleting financial or audit records, verify the
            organization&apos;s legal archival retention requirements.
          </p>
        </div>
      </div>

      {message && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${message.type === 'success' ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'}`}>
          {message.text}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500 font-medium">Total Deleted</p><p className="text-2xl font-bold text-gray-900 mt-1">{counts.total}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500 font-medium flex items-center gap-1"><Wallet className="h-3.5 w-3.5 text-emerald-600" /> Donations</p><p className="text-2xl font-bold text-emerald-700 mt-1">{counts.donations}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500 font-medium flex items-center gap-1"><HeartHandshake className="h-3.5 w-3.5 text-rose-600" /> Welfare Aid</p><p className="text-2xl font-bold text-rose-600 mt-1">{counts.aid}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500 font-medium flex items-center gap-1"><FileText className="h-3.5 w-3.5 text-purple-600" /> Statements</p><p className="text-2xl font-bold text-purple-700 mt-1">{counts.statements}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500 font-medium flex items-center gap-1"><Archive className="h-3.5 w-3.5 text-amber-600" /> Expiring ≤15d</p><p className="text-2xl font-bold text-amber-700 mt-1">{counts.expiringSoon}</p></CardContent></Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
            <Input
              className="pl-9"
              placeholder="Search by ID, record number, user, reason..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input py-1.5 text-sm"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Types</option>
            <option value="donation">Donations</option>
            <option value="welfare_aid">Welfare Aid</option>
            <option value="statement">Statements</option>
          </select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Deleted Records ({filteredData.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="min-w-[900px] w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Record</th>
                <th className="px-4 py-3">Deleted On</th>
                <th className="px-4 py-3">Auto Delete Date</th>
                <th className="px-4 py-3">Remaining</th>
                <th className="px-4 py-3">Deleted By</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">Loading deleted records...</td></tr>
              ) : filteredData.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">No deleted records found.</td></tr>
              ) : (
                filteredData.map((r, idx) => {
                  const detailPath = getDetailRoute(r.entity_type, r.id);
                  const busy = actionBusy === r.id;
                  return (
                    <tr key={`${r.entity_type}:${r.id}`} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-gray-400">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-gray-900">{r.record_number}</div>
                        <div className="text-[11px] text-gray-500">{ENTITY_LABELS[r.entity_type] || r.entity_type}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-700 whitespace-nowrap">
                        {r.deleted_at ? new Date(r.deleted_at).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-700 whitespace-nowrap">
                        {new Date(r.expires_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{getRetentionBadge(r.days_remaining)}</td>
                      <td className="px-4 py-3 text-xs text-gray-700">{r.deleted_by_label}</td>
                      <td className="px-4 py-3 text-xs text-gray-600 max-w-[180px] truncate">{r.reason}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {detailPath && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const origin = `${location.pathname}${location.search}`;
                                recordOriginPath(location.pathname, location.search);
                                navigate(detailPath, { state: { from: origin } });
                              }}
                              className="h-7 px-2 text-xs"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => void handleRestore(r)}
                            className="h-7 px-2.5 text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5 mr-1" /> Restore
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => void handlePermanentDelete(r)}
                            className="h-7 px-2.5 text-xs border-red-300 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

export default AdminDeletionsPage;