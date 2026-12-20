import { useLocation } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { dispatchBatchedNotification, getUserIdsByRoles } from '../../lib/supabase/notifications';
import { supabase } from '../../lib/supabase/client';
import { createDeletionRequest } from '../../lib/supabase/deletionRequests';
import { formatPaymentMethod } from '../../lib/utils/helpers';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useUndo } from '../../contexts/UndoContext';
import { getDonations, updateDonation } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation } from '../../types';
import { formatCurrency, formatDate, formatNumber } from '../../lib/utils/helpers';
import { Search, ChevronLeft, ChevronRight, Trash2, FileText, FileSpreadsheet } from 'lucide-react';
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
export function AdminDonationsPage() {
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const [data, setData] = useState<Donation[]>([]);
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
      const response = await getDonations({
        status: statusFilter,
        page,
        page_size: pageSize,
        start_date: null,
        end_date: null,
        month: null,
        year: null
      });
      setData(Array.isArray(response?.data) ? response.data : []);
      setTotalPages(Math.max(1, Number(response?.total_pages) || 1));
      setTotalCount(Number(response?.count) || 0);
    } catch (err) {
      console.error('Failed to fetch donations:', err);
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
    setToastMsg('Donation deletion scheduled. Click Undo within 5s to cancel.');

    showUndo({
      title: 'Donation Deletion Scheduled',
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
            entityType: 'donation',
            entityId: id,
            entityRef: number,
            requestedBy: user.id,
            reason: reasonText,
          });
          setToastVariant('success');
          setToastMsg('Deletion request sent to the President for authorization.');
        } catch (err) {
          console.error('Failed to request donation deletion:', err);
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

  const filteredData = useMemo(() => {
    let result = data;
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      result = result.filter(d =>
        d.donation_number?.toLowerCase().includes(searchLower) ||
        d.reference_number?.toLowerCase().includes(searchLower) ||
        d.payment_method?.toLowerCase().includes(searchLower) ||
        d.status?.toLowerCase().includes(searchLower) ||
        formatCurrency(d.amount).includes(search)
      );
    }
    return result;
  }, [data, search]);

  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = a[sortConfig.key as keyof Donation];
      const bVal = b[sortConfig.key as keyof Donation];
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

  const handleExportExcel = () => {
    const headers = ['ID', 'Date', 'Amount', 'Method', 'Reference Number'];
    const rows = sortedData.map(d => [
      d.donation_number || '',
      formatDate(d.received_date),
      String(d.amount ?? ''),
      formatPaymentMethod(d.payment_method),
      d.reference_number || 'N/A',
      d.status || ''
    ]);
    const csv = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `donations-approved-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const win = window.open('', '_blank');
    if (!win) {
      alert('Please allow pop-ups to download PDF.');
      return;
    }
    const rowsHtml = sortedData.map(d => `
      <tr>
        <td>${d.donation_number || ''}</td>
        <td>${formatDate(d.received_date)}</td>
        <td>${formatCurrency(d.amount)}</td>
        <td>${formatPaymentMethod(d.payment_method)}</td>
        <td>${d.reference_number || 'N/A'}</td>
      </tr>
    `).join('');
    win.document.write(`
      <html><head><title>Approved Donations</title>
      <style>body{font-family:Arial,sans-serif;padding:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}th{background:#f4f4f5}</style>
      </head><body>
      <h2>Approved Donations</h2>
      <table><thead><tr>
                <th>#</th><th>ID</th><th>Date</th><th>Amount</th><th>Method</th><th>Reference Number</th><th>Status</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <script>window.onload=function(){window.print();}</script>
      </body></html>
    `);
    win.document.close();
  };

  const columns: Column<Donation>[] = useMemo(() => [
    { header: '#', cell: (_row: any, idx?: number) => (idx ?? 0) + 1 },
      {
      header: 'ID',
      accessorKey: 'donation_number',
      sortable: true,
      sortKey: 'donation_number'
    },
    {
      header: 'Date',
      accessorKey: 'received_date',
      cell: (d: Donation) => formatDate(d.received_date),
      sortable: true,
      sortKey: 'received_date'
    },
    {
      header: 'Amount',
      accessorKey: 'amount',
      cell: (d: Donation) => formatCurrency(d.amount),
      sortable: true,
      sortKey: 'amount'
    },
    {
      header: 'Method',
      accessorKey: 'payment_method',
      cell: (d: Donation) => formatPaymentMethod(d.payment_method),
      sortable: true,
      sortKey: 'payment_method'
    },
    {
      header: 'Reference Number',
      accessorKey: 'reference_number',
      cell: (d: Donation) => d.reference_number || 'N/A',
      sortable: false
    },
    {
      header: 'Actions',
      cell: (d: Donation) => (
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            className="text-red-600 hover:bg-red-50"
            onClick={() => setShowDeleteConfirm({ id: d.id, number: d.donation_number })}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
      sortable: false
    },
  ], []);

  return (
    <div className="space-y-6">
      <ToastBanner message={toastMsg} variant={toastVariant} onClose={() => setToastMsg(null)} />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Donations</h1>
          <p className="text-gray-600">Approved donation records</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by ID, Reference Number, Method..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportPdf}>
            <FileText className="h-4 w-4 mr-2" /> PDF
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4 mr-2" /> Excel
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Donations</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={sortedData}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            emptyMessage="No donation records found."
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
            <p className="text-gray-600 mb-6">Are you sure you want to deactivate donation <strong>{showDeleteConfirm.number}</strong>?</p>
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