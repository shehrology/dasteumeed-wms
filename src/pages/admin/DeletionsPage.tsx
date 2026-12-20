import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { ExternalLink, RefreshCw, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { DataTable, Column } from '../../components/ui/DataTable';

type DeletedEntityType = 'donation' | 'welfare_aid' | 'statement';

interface DeletionLog {
  id: string;
  entity_type: DeletedEntityType | string;
  record_number: string;
  created_at: string;
  deleted_by: string | null;
  deleted_by_label: string;
  reason: string;
}

const ENTITY_LABELS: Record<string, string> = {
  donation: 'Donation',
  welfare_aid: 'Welfare Aid',
  statement: 'Statement',
};

function getDetailRoute(entityType: string, id: string): string | null {
  if (!id) return null;
  if (entityType === 'donation') return `/admin/donations/${id}`;
  if (entityType === 'welfare_aid') return `/admin/welfare-aid/${id}`;
  if (entityType === 'statement') return `/admin/statements/${id}`;
  return null;
}

export function AdminDeletionsPage() {
  const navigate = useNavigate();
  React.useEffect(() => { recordOriginPath(window.location.pathname, window.location.search); }, []);
  const location = useLocation();
  const openDetail = (target: string) => {
    const origin = `${location.pathname}${location.search}`;
    recordOriginPath(location.pathname, location.search);
    navigate(target, { state: { from: origin } });
  };
  const [rows, setRows] = useState<DeletionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({
    key: 'created_at',
    direction: 'desc',
  });

  const loadDeletions = async () => {
    setLoading(true);
    try {
      const [donRes, aidRes, stmRes, logRes, profRes] = await Promise.all([
        supabase.from('donations').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
        supabase.from('welfare_aid').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
        supabase.from('statements').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
        supabase.from('deletion_logs').select('*').order('created_at', { ascending: false }).limit(200),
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

      const merged: DeletionLog[] = [];
      const seen = new Set<string>();
      const pushRow = (row: DeletionLog) => {
        const key = `${row.entity_type}:${row.id}`;
        if (!row.id || seen.has(key)) return;
        seen.add(key);
        merged.push(row);
      };

      for (const d of (donRes.data || []) as Array<Record<string, unknown>>) {
        const actor = (d.deleted_by as string | null) ?? null;
        pushRow({
          id: String(d.id || ''),
          entity_type: 'donation',
          record_number: String(d.donation_number || d.id || ''),
          created_at: String(d.deleted_at || d.updated_at || ''),
          deleted_by: actor,
          deleted_by_label: formatActor(actor),
          reason: String(d.deletion_reason || d.rejection_reason || '-'),
        });
      }

      for (const a of (aidRes.data || []) as Array<Record<string, unknown>>) {
        const actor = (a.deleted_by as string | null) ?? null;
        pushRow({
          id: String(a.id || ''),
          entity_type: 'welfare_aid',
          record_number: String(a.aid_number || a.id || ''),
          created_at: String(a.deleted_at || a.updated_at || ''),
          deleted_by: actor,
          deleted_by_label: formatActor(actor),
          reason: String(a.deletion_reason || a.rejection_reason || '-'),
        });
      }

      for (const s of (stmRes.data || []) as Array<Record<string, unknown>>) {
        const actor = (s.deleted_by as string | null) ?? null;
        pushRow({
          id: String(s.id || ''),
          entity_type: 'statement',
          record_number: String(s.statement_number || s.id || ''),
          created_at: String(s.deleted_at || s.updated_at || ''),
          deleted_by: actor,
          deleted_by_label: formatActor(actor),
          reason: String(s.deletion_reason || s.rejection_reason || '-'),
        });
      }

      if (!logRes.error && Array.isArray(logRes.data)) {
        for (const l of logRes.data as Array<Record<string, unknown>>) {
          const rawType = String(l.entity_type || l.table_name || 'record');
          const entityType =
            rawType === 'donations' ? 'donation' :
            rawType === 'welfare_aid' ? 'welfare_aid' :
            rawType === 'statements' ? 'statement' : rawType;
          const recId = String(l.entity_id || l.record_id || l.id || '');
          const actor = (l.deleted_by as string | null) ?? null;
          pushRow({
            id: recId,
            entity_type: entityType,
            record_number: String(l.record_number || recId),
            created_at: String(l.deleted_at || l.created_at || ''),
            deleted_by: actor,
            deleted_by_label: formatActor(actor),
            reason: String(l.reason || '-'),
          });
        }
      }

      setRows(merged);
    } catch (err) {
      console.error('Failed to load deletion logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDeletions();
  }, []);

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

  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;
    const { key, direction } = sortConfig;
    const factor = direction === 'asc' ? 1 : -1;
    return [...filteredData].sort((a, b) => {
      const av = String((a as unknown as Record<string, unknown>)[key] ?? '');
      const bv = String((b as unknown as Record<string, unknown>)[key] ?? '');
      return av.localeCompare(bv) * factor;
    });
  }, [filteredData, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedData = useMemo(
    () => sortedData.slice((safePage - 1) * pageSize, safePage * pageSize),
    [sortedData, safePage, pageSize]
  );

  const columns: Column<DeletionLog>[] = [
    { header: '#', cell: (_row: any, idx?: number) => (idx ?? 0) + 1 },
      {
      header: 'Date & Time',
      accessorKey: 'created_at',
      cell: (r) => (r.created_at ? new Date(r.created_at).toLocaleString() : '-'),
    },
    {
      header: 'Record ID / No.',
      accessorKey: 'record_number',
      cell: (r) => <span className="font-mono text-xs">{r.record_number || r.id}</span>,
    },
    {
      header: 'Record Type',
      accessorKey: 'entity_type',
      cell: (r) => ENTITY_LABELS[r.entity_type] || r.entity_type,
    },
    {
      header: 'Deleted By',
      accessorKey: 'deleted_by_label',
      cell: (r) => <span className="text-xs font-medium text-gray-800">{r.deleted_by_label}</span>,
    },
    {
      header: 'Reason',
      accessorKey: 'reason',
      cell: (r) => <span className="text-xs text-gray-700">{r.reason || '-'}</span>,
    },
    {
      header: 'Actions',
      accessorKey: 'id',
      sortable: false,
      cell: (r) => {
        const detailPath = getDetailRoute(r.entity_type, r.id);
        return detailPath ? (
          <Button variant="outline" size="sm" onClick={() => (() => { const origin = `${location.pathname}${location.search}`; recordOriginPath(location.pathname, location.search); navigate(detailPath, { state: { from: origin } }); })()}>
            <ExternalLink className="h-4 w-4 mr-1" /> Detail
          </Button>
        ) : (
          <span className="text-xs text-gray-400">-</span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Deletion Logs</h1>
        <p className="text-sm text-gray-500">View all deleted donations, welfare aid entries, and statements</p>
      </div>

      <Card>
        <CardContent className="pt-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
            <Input
              className="pl-9"
              placeholder="Search by type, ID, number, user, reason..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Types</option>
            <option value="donation">Donations</option>
            <option value="welfare_aid">Welfare Aid</option>
            <option value="statement">Statements</option>
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Deleted Records ({sortedData.length})</CardTitle>
          <Button variant="outline" size="sm" onClick={() => void loadDeletions()} disabled={loading}>
            <RefreshCw className="h-4 w-4 mr-1" /> Refresh
          </Button>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={pagedData}
            loading={loading}
            page={safePage}
            onPageChange={setPage}
            emptyMessage="No deletion logs found."
          />
          <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
            <div className="flex items-center gap-2">
              <span>Show</span>
              <select
                className="border border-gray-300 rounded px-2 py-1"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>entries</span>
            </div>
            <span>Page {safePage} of {totalPages} ({sortedData.length} total)</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
export default AdminDeletionsPage;
