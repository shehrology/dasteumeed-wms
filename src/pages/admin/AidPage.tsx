import { useLocation } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { dispatchBatchedNotification, getUserIdsByRoles } from '../../lib/supabase/notifications';
import { supabase } from '../../lib/supabase/client';
import { createDeletionRequest } from '../../lib/supabase/deletionRequests';
import { formatPaymentMethod } from '../../lib/utils/helpers';
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useUndo } from '../../contexts/UndoContext';
import { getWelfareAid, updateWelfareAid } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { WelfareAid } from '../../types';
import { formatCurrency, formatDate, formatNumber } from '../../lib/utils/helpers';
import { Search, ChevronLeft, ChevronRight, Trash2, Image } from 'lucide-react';
import { ToastBanner } from '../../components/ui/ToastBanner';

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
export function AdminAidPage() {
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const [data, setData] = useState<WelfareAid[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const statusFilter = 'approved' as const;
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'created_at', direction: 'desc' });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ id: string; number: string } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success');
  const [deleteReason, setDeleteReason] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await getWelfareAid({
        page,
        page_size: pageSize,
        start_date: null,
        end_date: null,
        month: null,
        year: null,
        status: statusFilter || undefined,
        created_by: undefined,
        category_id: undefined
      });
      setData(response.data);
      setTotalPages(response.total_pages);
      setTotalCount(response.count);
    } catch (err) {
      console.error('Failed to fetch welfare aid:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [page, pageSize, statusFilter]);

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
    setToastMsg('Welfare Aid deletion scheduled. Click Undo within 5s to cancel.');

    showUndo({
      title: 'Welfare Aid Deletion Scheduled',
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
            entityType: 'welfare_aid',
            entityId: id,
            entityRef: number,
            requestedBy: user.id,
            reason: reasonText,
          });
          setToastVariant('success');
          setToastMsg('Deletion request sent to the President for authorization.');
        } catch (err) {
          console.error('Failed to request welfare_aid deletion:', err);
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
      await updateWelfareAid(id, {
        status: 'correction_requested',
        rejection_reason: reason
      });
      void fetchData();
    } catch (err) {
      console.error('Failed to request correction:', err);
      alert('Failed to request correction.');
    }
  };
  const handleExportExcel = () => {
    const headers = ['ID', 'Date', 'Recipient', 'Category', 'Amount'];
    const rows = (filteredData || data || []).map((a: any) => [
      a.aid_number || a.id || '',
      a.distribution_date ? formatDate(a.distribution_date) : '',
      a.recipient_name || '',
      a.category || '',
      String(a.amount ?? ''),
      a.status || ''
    ]);
    const csv = [headers, ...rows]
      .map(row => row.map(cell => '"' + String(cell).replace(/"/g, '""') + '"' ).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `welfare-aid-approved-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const win = window.open('', '_blank');
    if (!win) {
      alert('Please allow pop-ups to download PDF.');
      return;
    }
    const rowsHtml = (filteredData || data || []).map((a: any) => `
      <tr>
        <td>${a.aid_number || a.id || ''}</td>
        <td>${a.distribution_date ? formatDate(a.distribution_date) : ''}</td>
        <td>${a.recipient_name || ''}</td>
        <td>${a.category || ''}</td>
        <td>${formatCurrency(a.amount || 0)}</td>
      </tr>
    `).join('');
    win.document.write(`
      <html><head><title>Approved Welfare Aid</title>
      <style>body{font-family:Arial,sans-serif;padding:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}th{background:#f4f4f5}</style>
      </head><body>
      <h2>Approved Welfare Aid</h2>
      <table><thead><tr>
                <th>#</th><th>ID</th><th>Date</th><th>Recipient</th><th>Category</th><th>Amount</th><th>Status</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <script>window.onload=function(){window.print();}</script>
      </body></html>
    `);
    win.document.close();
  };

  const columns: Column<WelfareAid>[] = useMemo(() => [
    { header: '#', cell: (_row: any, idx?: number) => (idx ?? 0) + 1 },
      {
      header: 'ID',
      accessorKey: 'aid_number',
      sortable: true,
      sortKey: 'aid_number'
    },
    {
      header: 'Date',
      accessorKey: 'date',
      cell: (a: WelfareAid) => formatDate(a.date),
      sortable: true,
      sortKey: 'date'
    },
    {
      header: 'Description',
      accessorKey: 'description',
      sortable: true,
      sortKey: 'description'
    },
    {
      header: 'Amount',
      accessorKey: 'amount',
      cell: (a: WelfareAid) => formatCurrency(a.amount),
      sortable: true,
      sortKey: 'amount'
    },
    {
      header: 'Payment Method',
      accessorKey: 'payment_method',
      cell: (a: WelfareAid) => formatPaymentMethod(a.payment_method),
      sortable: true,
      sortKey: 'payment_method'
    },
    {
      header: 'Proofs',
      cell: (a: WelfareAid) => (
        <Link to={`/admin/welfare-aid/${a.id}`} state={{ from: `${location.pathname}${location.search}` }} onClick={() => recordOriginPath(location.pathname, location.search)} className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"><Image className="h-4 w-4" /></Link>
      ),
      sortable: false
    },
    {
      header: 'Actions',
      cell: (a: WelfareAid) => (
        <div className="flex items-center gap-1"><Button variant="outline" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => setShowDeleteConfirm({ id: a.id, number: a.aid_number || a.id })}><Trash2 className="h-4 w-4" /></Button></div>
      ),
      sortable: false
    },
  ], []);

  const filteredData = useMemo(() => {
    let result = data;
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      result = result.filter(a =>
        a.aid_number?.toLowerCase().includes(searchLower) ||
        a.description?.toLowerCase().includes(searchLower) ||
        a.payment_method?.toLowerCase().includes(searchLower) ||
        a.status?.toLowerCase().includes(searchLower) ||
        formatCurrency(a.amount).includes(search)
      );
    }
    return result;
  }, [data, search]);

  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = a[sortConfig.key as keyof WelfareAid];
      const bVal = b[sortConfig.key as keyof WelfareAid];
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
          <h1 className="text-2xl font-bold text-gray-900">Welfare Aid</h1>
          <p className="text-gray-600">View approved welfare aid records</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by ID, Description, Payment Method..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Welfare Aid</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={sortedData}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}            emptyMessage="No welfare aid records found."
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
            <p className="text-gray-600 mb-6">Are you sure you want to deactivate aid entry <strong>{showDeleteConfirm.number}</strong>?</p>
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


