import React, { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { useAuth } from '../../contexts/AuthContext';
import { useUndo } from '../../contexts/UndoContext';
import { supabase } from '../../lib/supabase/client';
import { getDonations, createDonation, getWelfareAid } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation } from '../../types';
import { formatCurrency, formatDate, formatNumber, formatPaymentMethod } from '../../lib/utils/helpers';
import { Plus, Search, ChevronLeft, ChevronRight, X, FileText, FileSpreadsheet } from 'lucide-react';

function escapeCsv(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function FinanceDonationsPage() {
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const location = useLocation();
  const initialStatus = (location.state as { status?: string } | null)?.status === 'pending' ? 'pending' : 'approved';

  const [data, setData] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pendingAidItems, setPendingAidItems] = useState<any[]>([]);
  const showAllPending = Boolean((location.state as { showAllPending?: boolean } | null)?.showAllPending);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [viewStatus, setViewStatus] = useState<'approved' | 'pending'>(initialStatus);

  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [formData, setFormData] = useState({
    received_date: new Date().toISOString().split('T')[0],
    amount: '',
    payment_method: 'jazzcash',
    reference_number: '',
    note: '',
  });
  const [refError, setRefError] = useState('');

  useEffect(() => {
    const stateStatus = (location.state as { status?: string } | null)?.status;
    if (stateStatus === 'pending') {
      setViewStatus('pending');
      setPage(1);
    }
  }, [location.state]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response: any = await getDonations({ status: viewStatus, start_date: null, end_date: null, month: null, year: null, page, page_size: pageSize });
      const donList = Array.isArray(response?.data) ? response.data : [];
      setData(donList);
      if (viewStatus === 'pending' && showAllPending) {
        const aidRes: any = await getWelfareAid({ page: 1, page_size: 200, start_date: null, end_date: null, month: null, year: null, status: 'pending', created_by: undefined, category_id: undefined });
        const aidList = Array.isArray(aidRes?.data) ? aidRes.data : [];
        setPendingAidItems(aidList);
        setTotalCount((response?.count || donList.length) + (aidRes?.count || aidList.length));
        setTotalPages(1);
      } else {
        setPendingAidItems([]);
        setTotalPages(response.total_pages || 1);
        setTotalCount(response.count || 0);
      }

    } catch (err) {
      console.error('Failed to fetch donations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [page, pageSize, viewStatus]);

  const handleCreateDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || submitting) return;
    setFeedback(null);
    const parsedDate = new Date(formData.received_date);
    const month = parsedDate.getMonth() + 1;
    const year = parsedDate.getFullYear();
    const payload = {
      received_date: formData.received_date,
      month,
      year,
      amount: parseFloat(formData.amount),
      payment_method: formData.payment_method,
      reference_number: formData.reference_number.trim() || null,
      note: formData.note.trim() || null,
      status: 'pending' as const,
      created_by: user.id,
      approved_by: null,
      rejection_reason: null,
    };
    const draft = { ...formData };
    setFormData({
      received_date: new Date().toISOString().split('T')[0],
      amount: '',
      payment_method: 'jazzcash',
      reference_number: '',
      note: '',
    });
    setShowAddForm(false);
    setFeedback({
      type: 'success',
      message: 'Donation scheduled. Click Undo within 5s to cancel.',
    });
    showUndo({
      title: 'Donation Scheduled',
      message: 'Will be submitted to President in 5s. Click Undo to cancel.',
      variant: 'success',
      durationMs: 5000,
      onUndo: () => {
        setFormData(draft);
        setShowAddForm(true);
        setFeedback({ type: 'success', message: 'Submission cancelled. Nothing was sent.' });
      },
      onCommit: async () => {
        setSubmitting(true);
        try {
          await createDonation(payload);
          await fetchData();
          setFeedback({
            type: 'success',
            message: 'Donation submitted for President approval (Status: Pending).',
          });
        } catch (err: unknown) {
          console.error('Failed to create donation:', err);
          const message = err instanceof Error ? err.message : 'Failed to save donation. Please try again.';
          setFeedback({ type: 'error', message });
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  const fetchAllEligibleDonations = async (): Promise<Donation[]> => {
    const batchSize = 1000;
    let currentPage = 1;
    let allRecords: Donation[] = [];
    let hasMore = true;

    while (hasMore) {
      const res: any = await getDonations;
      allRecords = allRecords.concat(res.data);
      if (allRecords.length >= res.count || res.data.length < batchSize) {
        hasMore = false;
      } else {
        currentPage += 1;
      }
    }

    if (!search.trim()) return allRecords;
    const q = search.toLowerCase();
    return allRecords.filter(d =>
      d.donation_number?.toLowerCase().includes(q) ||
      d.reference_number?.toLowerCase().includes(q) ||
      d.payment_method?.toLowerCase().includes(q) ||
      d.status?.toLowerCase().includes(q) ||
      formatCurrency(d.amount).toLowerCase().includes(q)
    );
  };

  const handleDownloadExcel = async () => {
    setExporting('excel');
    try {
      const records = await fetchAllEligibleDonations();
      const headers = ['ID', 'Date', 'Amount', 'Method', 'Reference Number'];
      const rows = records.map(d => [
        d.donation_number,
        formatDate(d.received_date),
        formatCurrency(d.amount),
        formatPaymentMethod(d.payment_method),
        d.reference_number || 'N/A',
        d.status,
      ]);
      const csv = [
        headers.map(escapeCsv).join(','),
        ...rows.map(r => r.map(escapeCsv).join(',')),
      ].join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', `donations-${viewStatus}.csv`);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Excel export failed:', err);
      setFeedback({ type: 'error', message: 'Failed to export Excel file.' });
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPdf = async () => {
    setExporting('pdf');
    try {
      const records = await fetchAllEligibleDonations();
      const total = records.reduce((sum, d) => sum + Number(d.amount), 0);
      const win = window.open('', '_blank', 'width=960,height=700');
      if (!win) {
        setFeedback({ type: 'error', message: 'Please allow pop-ups to download PDF.' });
        return;
      }
      win.document.write(`
        <!doctype html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>Donations Report (${viewStatus})</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 24px; color: #111827; }
              h1 { font-size: 20px; margin: 0 0 6px 0; }
              .meta { color: #4b5563; font-size: 13px; margin-bottom: 16px; }
              table { width: 100%; border-collapse: collapse; font-size: 13px; }
              th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
              th { background: #f3f4f6; font-weight: 600; }
              .total { margin-top: 14px; font-weight: 700; font-size: 14px; }
              @media print { button { display: none; } }
            </style>
          </head>
          <body>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div>
                <h1>Dast-e-Umeed Welfare - Donations Report</h1>
                <div class="meta">Records: ${records.length} | Total Amount: ${formatCurrency(total)}</div>
              </div>
              <button onclick="window.print()" style="padding:8px 14px;cursor:pointer;">Print / Save PDF</button>
            </div>
            <table>
              <thead>
                <tr>
                <th>#</th><th>ID</th><th>Date</th><th>Amount</th><th>Method</th><th>Reference Number</th><th>Status</th></tr>
              </thead>
              <tbody>
                ${records.map((d, __i) => `
                  <tr>
                    <td>{__i + 1}</td>
                    <td>${d.donation_number}</td>
                    <td>${formatDate(d.received_date)}</td>
                    <td>${formatCurrency(d.amount)}</td>
                    <td>${formatPaymentMethod(d.payment_method)}</td>
                    <td>${d.reference_number || 'N/A'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
            <div class="total">Grand Total: ${formatCurrency(total)}</div>
          </body>
        </html>
      `);
      win.document.close();
      win.focus();
    } catch (err) {
      console.error('PDF export failed:', err);
      setFeedback({ type: 'error', message: 'Failed to export PDF.' });
    } finally {
      setExporting(null);
    }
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
  ], []);

  const filteredData = useMemo(() => {
    if (!search.trim()) return data;
    const searchLower = search.toLowerCase();
    return data.filter(d =>
      d.donation_number?.toLowerCase().includes(searchLower) ||
      d.reference_number?.toLowerCase().includes(searchLower) ||
      d.payment_method?.toLowerCase().includes(searchLower) ||
      d.status?.toLowerCase().includes(searchLower) ||
      formatCurrency(d.amount).toLowerCase().includes(searchLower)
    );
  }, [data, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Donations</h1>
          <p className="text-gray-600">
            {viewStatus === 'pending' ? 'Pending Donations (awaiting President approval)' : 'My Donations'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {viewStatus === 'pending' && (
            <Button variant="outline" onClick={() => { setViewStatus('approved'); setPage(1); }}>
              Back to Approved Donations
            </Button>
          )}
          <Button variant="outline" loading={exporting === 'pdf'} onClick={() => { void handleDownloadPdf(); }}>
            <FileText className="h-4 w-4 mr-2" /> Download PDF
          </Button>
          <Button variant="outline" loading={exporting === 'excel'} onClick={() => { void handleDownloadExcel(); }}>
            <FileSpreadsheet className="h-4 w-4 mr-2" /> Download Excel
          </Button>
          <Button type="button" onClick={() => { setFeedback(null); setShowAddForm(prev => !prev); }}>
            {showAddForm ? <X className="h-4 w-4 mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
            {showAddForm ? 'Close Form' : 'Add Donation'}
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-4 text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {showAddForm && (
        <Card className="border-primary-200 bg-primary-50/20">
          <CardHeader>
            <CardTitle className="text-lg">Add New Donation</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateDonation} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Received Date"
                type="date"
                required
                value={formData.received_date}
                onChange={e => setFormData({ ...formData, received_date: e.target.value })}
              />
              <Input
                label="Amount (PKR)"
                type="number"
                required
                min="1"
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: e.target.value })}
              />
              <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
              <select
              className="input py-1.5 text-sm"
              value={formData.payment_method}
              onChange={e => setFormData({ ...formData, payment_method: e.target.value })}
              >
              <option value="jazzcash">JazzCash</option>
              </select>
              </div>
              <Input
                label="Reference Number (Transaction ID)"
                required
                value={formData.reference_number}
                onChange={e => { setFormData({ ...formData, reference_number: e.target.value }); if (refError) setRefError(''); }}
              
                error={refError}
              />
              <div className="md:col-span-2">
                <Textarea
                  label="Note"
                  value={formData.note}
                  onChange={e => setFormData({ ...formData, note: e.target.value })}
                />
              </div>
              <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={submitting} disabled={submitting}>
                  Save Donation
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by ID, Date, Amount, Method, Reference Number..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            {viewStatus === 'pending' ? 'Pending Donations' : 'My Donations'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={filteredData}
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
      {viewStatus === 'pending' && showAllPending && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pending Welfare Aid</CardTitle>
          </CardHeader>
          <CardContent>
            {pendingAidItems.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center">No pending welfare aid records found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                <th>#</th>
                      <th>ID</th>
                      <th>Date</th>
                      <th>Description</th>
                      <th>Amount</th>
                      <th>Method</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingAidItems.map((a: any) => (
                      <tr key={a.id}>
                        <td>{a.aid_number || a.id}</td>
                        <td>{formatDate(a.date)}</td>
                        <td>{a.description || '-'}</td>
                        <td>{formatCurrency(a.amount)}</td>
                        <td>{formatPaymentMethod(a.payment_method)}</td>
                        <td><Badge status={a.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}



