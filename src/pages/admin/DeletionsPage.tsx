import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, ExternalLink, RefreshCw, Search, X } from 'lucide-react';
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
  reason: string;
  raw: Record<string, unknown>;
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
  const [selectedRow, setSelectedRow] = useState<DeletionLog | null>(null);

  const loadDeletions = async () => {
    setLoading(true);
    try {
      const [donRes, aidRes, stmRes, logRes] = await Promise.all([
        supabase
          .from('donations')
          .select('*')
          .not('deleted_at', 'is', null)
          .order('deleted_at', { ascending: false }),
        supabase
          .from('welfare_aid')
          .select('*')
          .not('deleted_at', 'is', null)
          .order('deleted_at', { ascending: false }),
        supabase
          .from('statements')
          .select('*')
          .not('deleted_at', 'is', null)
          .order('deleted_at', { ascending: false }),
        supabase
          .from('deletion_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200),
      ]);

      const merged: DeletionLog[] = [];
      const seen = new Set<string>();

      const pushRow = (row: DeletionLog) => {
        const key = `${row.entity_type}:${row.id}`;
        if (!row.id || seen.has(key)) return;
        seen.add(key);
        merged.push(row);
      };

      for (const d of (donRes.data || []) as Array<Record<string, unknown>>) {
        pushRow({
          id: String(d.id || ''),
          entity_type: 'donation',
          record_number: String(d.donation_number || d.id || ''),
          created_at: String(d.deleted_at || d.updated_at || ''),
          deleted_by: (d.deleted_by as string | null) ?? null,
          reason: String(d.deletion_reason || d.rejection_reason || 'Soft-deleted by Admin'),
          raw: d,
        });
      }

      for (const a of (aidRes.data || []) as Array<Record<string, unknown>>) {
        pushRow({
          id: String(a.id || ''),
          entity_type: 'welfare_aid',
          record_number: String(a.aid_number || a.id || ''),
          created_at: String(a.deleted_at || a.updated_at || ''),
          deleted_by: (a.deleted_by as string | null) ?? null,
          reason: String(a.deletion_reason || a.rejection_reason || 'Soft-deleted by Admin'),
          raw: a,
        });
      }

      for (const s of (stmRes.data || []) as Array<Record<string, unknown>>) {
        pushRow({
          id: String(s.id || ''),
          entity_type: 'statement',
          record_number: String(s.statement_number || s.id || ''),
          created_at: String(s.deleted_at || s.updated_at || ''),
          deleted_by: (s.deleted_by as string | null) ?? null,
          reason: String(s.deletion_reason || s.rejection_reason || 'Soft-deleted by Admin'),
          raw: s,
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
          pushRow({
            id: recId,
            entity_type: entityType,
            record_number: String(l.record_number || recId),
            created_at: String(l.deleted_at || l.created_at || ''),
            deleted_by: (l.deleted_by as string | null) ?? null,
            reason: String(l.reason || 'Logged in deletion_logs'),
            raw: l,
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
        (r.deleted_by || '').toLowerCase().includes(q) ||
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
      accessorKey: 'deleted_by',
      cell: (r) => <span className="font-mono text-xs">{r.deleted_by || '-'}</span>,
    },
    {
      header: 'Reason',
      accessorKey: 'reason',
    },
    {
      header: 'Actions',
      accessorKey: 'id',
      sortable: false,
      cell: (r) => {
        const detailPath = getDetailRoute(r.entity_type, r.id);
        return (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setSelectedRow(r)}>
              <Eye className="h-4 w-4 mr-1" /> View
            </Button>
            {detailPath && (
              <Button variant="outline" size="sm" onClick={() => navigate(detailPath)}>
                <ExternalLink className="h-4 w-4 mr-1" /> Detail
              </Button>
            )}
          </div>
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
        </CardContent>
      </Card>

      {selectedRow && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] overflow-hidden border border-gray-200 flex flex-col">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  {ENTITY_LABELS[selectedRow.entity_type] || selectedRow.entity_type} Full Record
                </h3>
                <p className="text-xs text-gray-500 font-mono">{selectedRow.record_number || selectedRow.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="p-1 rounded hover:bg-gray-100 text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-2 text-sm">
              {Object.entries(selectedRow.raw).map(([key, val]) => (
                <div key={key} className="grid grid-cols-3 gap-3 py-1.5 border-b border-gray-100">
                  <span className="font-medium text-gray-600 break-all">{key}</span>
                  <span className="col-span-2 text-gray-900 break-all font-mono text-xs">
                    {val === null || val === undefined ? '-' : typeof val === 'object' ? JSON.stringify(val) : String(val)}
                  </span>
                </div>
              ))}
            </div>
            <div className="px-6 py-3 border-t bg-gray-50 flex justify-end gap-2">
              {getDetailRoute(selectedRow.entity_type, selectedRow.id) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    const route = getDetailRoute(selectedRow.entity_type, selectedRow.id)!;
                    setSelectedRow(null);
                    navigate(route);
                  }}
                >
                  Open Detail Page
                </Button>
              )}
              <Button variant="outline" onClick={() => setSelectedRow(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default AdminDeletionsPage;
