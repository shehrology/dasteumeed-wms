import { useLocation } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { dispatchBatchedNotification, getUserIdsByRoles } from '../../lib/supabase/notifications';
import { supabase, STORAGE_BUCKETS, createSignedUrl } from '../../lib/supabase/client';
import { createDeletionRequest } from '../../lib/supabase/deletionRequests';
import { Select } from '../../components/ui/Select';
import { formatMonth, formatStatementType } from '../../lib/utils/helpers';
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useUndo } from '../../contexts/UndoContext';
import { getStatements, updateStatement } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Statement } from '../../types';
import { formatNumber, cn } from '../../lib/utils/helpers';
import { Search, ChevronLeft, ChevronRight, Trash2, Download, Eye } from 'lucide-react';
import { ToastBanner } from '../../components/ui/ToastBanner';

async function triggerDirectDownload(url: string, filename: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Download failed');
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
}

async function forcePdfDownload(url: string, filename: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch PDF');
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  const safeBase = String(filename || 'statement').replace(/[\\/:*?"<>|]+/g, '_');
  a.download = safeBase.toLowerCase().endsWith('.pdf') ? safeBase : `${safeBase}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
}

async function notifyFinanceAndPresidentOnDelete(
  entityType: 'donation' | 'welfare_aid' | 'statement',
  entityId: string,
  label: string
) {
  const title = 'Entry Deleted by Admin';
  const message = `Admin deleted ${entityType} ${label || entityId}.`;
  const link = entityType === 'donation' ? '/finance/donations' : entityType === 'welfare_aid' ? '/finance/aid' : '/finance/statements';
  try {
    const { error } = await supabase.rpc('notify_finance_and_president', {
      p_title: title,
      p_message: message,
        entity_id: entityId,
      p_entity_type: entityType,
      p_entity_id: entityId,
    });
    if (!error) return;
  } catch { /* fallback */ }
  try {
    const recipientIds = await getUserIdsByRoles(['finance', 'president']);
    if (recipientIds.length > 0) {
      await dispatchBatchedNotification({
        recipientIds,
        eventType: 'admin_delete',
        entityType,
        title,
        message,
        link,
      });
    }
  } catch (err) {
    console.error('Delete notification failed:', err);
  }
}
async function resolveAdminStatementUrl(stmt: Statement, forDownload = false): Promise<string | null> {
  const anyStmt = stmt as unknown as Record<string, unknown>;
  const rawPath = String(anyStmt.file_url || anyStmt.storage_path || anyStmt.file_path || anyStmt.pdf_url || '').trim();
  if (!rawPath) return null;
  if (rawPath.startsWith('http://') || rawPath.startsWith('https://')) return rawPath;

  const primaryBucket = stmt.statement_type === 'official'
    ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS
    : STORAGE_BUCKETS.PUBLIC_STATEMENTS;

  const buckets = Array.from(new Set([
    primaryBucket,
    STORAGE_BUCKETS.PUBLIC_STATEMENTS,
    STORAGE_BUCKETS.OFFICIAL_STATEMENTS,
  ].filter(Boolean)));

  for (const bucket of buckets) {
    try {
      const signed = await createSignedUrl(
        bucket,
        rawPath,
        3600,
        forDownload ? `${stmt.statement_number || stmt.title || stmt.id}.pdf` : undefined
      );
      if (signed) return signed;
    } catch {
      // try next bucket
    }
  }
  return null;
}
export function AdminStatementsPage() {
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const [data, setData] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const statusFilter = 'approved' as const;
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'created_at', direction: 'desc' });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ id: string; number: string } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success');
  const [deleteReason, setDeleteReason] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await getStatements({
        page,
        page_size: pageSize,
        start_date: null,
        end_date: null,
        status: statusFilter || undefined,
        statement_type: typeFilter || undefined,
        uploaded_by: undefined,
        month: null,
        year: null
      });
      setData(response.data);
      setTotalPages(response.total_pages);
      setTotalCount(response.count);
    } catch (err) {
      console.error('Failed to fetch statements:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [page, pageSize, statusFilter, typeFilter]);

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleDelete = async (id: string, number: string) => {
    if (!user?.id) return;
    const reasonText = deleteReason.trim() || 'Requested by Admin';
    setShowDeleteConfirm(null);
    setDeleteReason('');
    setToastVariant('success');
    setToastMsg('Statement deletion scheduled. Click Undo within 5s to cancel.');

    showUndo({
      title: 'Statement Deletion Scheduled',
      message: 'Will be sent to President in 5s. Click Undo to cancel.',
      variant: 'warning',
      durationMs: 5000,
      onUndo: () => {
        setToastVariant('success');
        setToastMsg('Deletion request cancelled. Nothing was sent to the President.');
      },
      onCommit: async () => {
        try {
          await createDeletionRequest({
            entityType: 'statement',
            entityId: id,
            entityRef: number,
            requestedBy: user.id,
            reason: reasonText,
          });
          setToastVariant('success');
          setToastMsg('Deletion request sent to the President for authorization.');
        } catch (err) {
          console.error('Failed to request statement deletion:', err);
          const errMsg = String((err as any)?.message || '');
          const isDup =
            (err as any)?.code === 'ALREADY_PENDING_DELETION' ||
            /already has a pending deletion request|duplicate|already sent/i.test(errMsg);
          setToastVariant('error');
          setToastMsg(
            isDup
              ? 'This entry has already been sent to the President for deletion approval.'
              : 'Failed to send deletion request.'
          );
        }
      },
    });
  };

  const handleRequestCorrection = async (id: string) => {
    const reason = prompt('Enter correction reason (required):');
    if (!reason?.trim()) return;
    try {
      await updateStatement(id, {
        status: 'correction_requested',
        rejection_reason: reason
      });
      void fetchData();
    } catch (err) {
      console.error('Failed to request correction:', err);
      alert('Failed to request correction.');
    }
  };

  const columns: Column<Statement>[] = useMemo(() => [
    { header: '#', cell: (_row: any, idx?: number) => (idx ?? 0) + 1 },
      {
      header: 'ID',
      accessorKey: 'statement_number',
      sortable: true,
      sortKey: 'statement_number'
    },
    {
      header: 'Month',
      accessorKey: 'period_start',
      cell: (s: Statement) => formatMonth(s.period_start),
      sortable: true,
      sortKey: 'period_start'
    },
    {
      header: 'Type',
      accessorKey: 'statement_type',
      cell: (s: Statement) => (
        <span className={cn(
          'px-2 py-1 rounded text-xs font-semibold',
          s.statement_type === 'official' ? 'bg-purple-100 text-purple-800' : 'bg-green-100 text-green-800'
        )}>
          {formatStatementType(s.statement_type)}
        </span>
      ),
      sortable: true,
      sortKey: 'statement_type'
    },
    {
      header: 'Actions',
      cell: (s: Statement) => {
        const hasFile = Boolean((s as any).pdf_url || (s as any).file_url || (s as any).statement_url || (s as any).document_url || (s as any).url || (s as any).storage_path || (s as any).file_path);
        return (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              title="View PDF"
              onClick={(e) => {
                e.stopPropagation();
                recordOriginPath(location.pathname, location.search);
                const popup = window.open('', '_blank', 'noopener,noreferrer');
                void (async () => {
                  try {
                    const signedUrl = hasFile ? await resolveAdminStatementUrl(s, false) : null;
                    if (signedUrl) {
                      if (popup) {
                        popup.location.href = signedUrl;
                      } else {
                        window.open(signedUrl, '_blank', 'noopener,noreferrer');
                      }
                      return;
                    }
                  } catch {
                    // fallback to detail route below
                  }
                  const detailUrl = `/admin/statements/${s.id}`;
                  if (popup) {
                    popup.location.href = detailUrl;
                  } else {
                    window.location.assign(detailUrl);
                  }
                })();
              }}
              className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <Eye className="h-3.5 w-3.5" /> View PDF
            </button>
            <Button
              variant="outline"
              size="sm"
              title="Download PDF"
              disabled={!((s as any).file_url || (s as any).storage_path || (s as any).file_path || (s as any).pdf_url)}
              onClick={(e) => {
                e.stopPropagation();
                void (async () => {
                  try {
                    const url = await resolveAdminStatementUrl(s, true);
                    if (!url) {
                      alert('PDF file could not be resolved. Check storage permissions or file path.');
                      return;
                    }
                    await forcePdfDownload(url, `${s.statement_number || s.title || s.id}.pdf`);
                  } catch {
                    const fallbackUrl = await resolveAdminStatementUrl(s, false);
                    if (fallbackUrl) {
                      window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
                    } else {
                      alert('Unable to download PDF file.');
                    }
                  }
                })();
              }}
              className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
            >
              <Download className="h-3.5 w-3.5 mr-1" /> Download
            </Button>
            <Button
              variant="outline"
              size="sm"
              title="Delete"
              className="text-red-600 hover:bg-red-50"
              onClick={(e) => {
                e.stopPropagation();
                setShowDeleteConfirm({ id: s.id, number: s.statement_number });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        );
      },
      sortable: false
    },
  ], []);

  const filteredData = useMemo(() => {
    let result = data;
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      result = result.filter(s =>
        s.statement_number?.toLowerCase().includes(searchLower) ||
        s.statement_type?.toLowerCase().includes(searchLower) ||
        s.status?.toLowerCase().includes(searchLower) ||
        formatMonth(s.period_start).toLowerCase().includes(searchLower)
      );
    }
    return result;
  }, [data, search]);

  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = a[sortConfig.key as keyof Statement];
      const bVal = b[sortConfig.key as keyof Statement];
      if (aVal === undefined || aVal === null) return 1;
      if (bVal === undefined || bVal === null) return -1;
      const direction = sortConfig.direction === 'asc' ? 1 : -1;
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal) * direction;
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * direction;
      }
      return 0;
    });
  }, [filteredData, sortConfig]);

  return (
    <div className="space-y-6">
      <ToastBanner message={toastMsg} variant={toastVariant} onClose={() => setToastMsg(null)} />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Statements</h1>
          <p className="text-gray-600">View President-approved statements</p>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
        <Select
          label="Type"
          options={[
            { value: '', label: 'All Type' },
            { value: 'official', label: 'Official (Private)' },
            { value: 'public', label: 'Public' },
          ]}
          value={typeFilter}
          onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
          className="w-36 h-9 py-1 text-sm"
        />
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by ID, Type, Month..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Statements ({formatNumber(totalCount)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={sortedData}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}            emptyMessage="No statement records found."
          />

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mt-4 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">Show</span>
              <select
                value={pageSize}
                onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="input w-auto py-1 text-sm"
              >
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={150}>150</option>
                <option value={200}>200</option>
                <option value={500}>500</option>
                <option value={999999}>All</option>
              </select>
              <span className="text-sm text-gray-500">entries</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">
                Page {page} of {totalPages} ({formatNumber(totalCount)} total)
              </span>
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white p-6 rounded-xl max-w-sm w-full border border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Confirm Deletion</h3>
            <p className="text-gray-600 mb-6">Are you sure you want to deactivate statement <strong>{showDeleteConfirm.number}</strong>?</p>
            <p className="text-sm text-gray-500 mb-4">This will soft-delete the record and log the action in Deletion Logs.</p>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Reason for deletion</label>
              <textarea className="w-full border border-gray-300 rounded-lg p-2 text-sm" rows={3} placeholder="Enter deletion reason..." value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} />
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => { void handleDelete(showDeleteConfirm.id, showDeleteConfirm.number); setShowDeleteConfirm(null); setDeleteReason(''); }}>Confirm</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

