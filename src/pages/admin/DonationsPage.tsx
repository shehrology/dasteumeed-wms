import { Select } from "../../components/ui/Select";
import { formatPaymentMethod } from "../../lib/utils/helpers";;
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getDonations, updateDonation } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation } from '../../types';
import { formatCurrency, formatDate, formatNumber, cn } from "../../lib/utils/helpers";;
import { Search, ChevronLeft, ChevronRight, Edit, Trash2, FileText } from 'lucide-react';

export function AdminDonationsPage() {
  const [data, setData] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'created_at', direction: 'desc' });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ id: string; number: string } | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await getDonations({
        page,
        page_size: pageSize,
        start_date: null,
        end_date: null,
        month: null,
        year: null,
        status: statusFilter || undefined,
        created_by: undefined
      });
      setData(response.data);
      setTotalPages(response.total_pages);
      setTotalCount(response.count);
    } catch (err) {
      console.error('Failed to fetch donations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, pageSize, statusFilter]);

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const formatPaymentMethod = (method: string) => {
    const methods: Record<string, string> = {
      'jazzcash': 'JazzCash',
      'easypaisa': 'EasyPaisa',
      'bank_transfer': 'Bank Transfer',
      'cash': 'Cash',
      'other': 'Other'
    };
    return methods[method] || method;
  };

  const handleDelete = async (id: string, number: string) => {
    if (!confirm(`Are you sure you want to delete donation ${number}? This action will be logged.`)) return;
    try {
      // Soft delete - update deleted_at
      await updateDonation(id, {
        deleted_at: new Date().toISOString(),
        deleted_by: 'current-user-id' // Would come from auth context
      });
      fetchData();
    } catch (err) {
      console.error('Failed to delete donation:', err);
      alert('Failed to delete donation.');
    }
  };

  const handleRequestCorrection = async (id: string) => {
    const reason = prompt('Enter correction reason (required):');
    if (!reason?.trim()) return;
    try {
      await updateDonation(id, {
        status: 'correction_requested',
        rejection_reason: reason
      });
      fetchData();
    } catch (err) {
      console.error('Failed to request correction:', err);
      alert('Failed to request correction.');
    }
  };

  const columns: Column<Donation>[] = useMemo(() => [
    {
      header: 'ID',
      accessorKey: 'donation_number',
      sortable: true,
      sortKey: 'donation_number'
    },
    {
      header: 'Reference Number',
      accessorKey: 'reference_number',
      sortable: false
    },
    {
      header: 'Date',
      accessorKey: 'received_date',
      cell: (d: any) => formatDate(d.received_date),
      sortable: true,
      sortKey: 'received_date'
    },
    {
      header: 'Amount',
      accessorKey: 'amount',
      cell: (d: any) => formatCurrency(d.amount),
      sortable: true,
      sortKey: 'amount'
    },
    {
      header: 'Method',
      accessorKey: 'payment_method',
      cell: (d: any) => formatPaymentMethod(d.payment_method),
      sortable: true,
      sortKey: 'payment_method'
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (d: any) => <Badge status={d.status} />,
      sortable: true,
      sortKey: 'status'
    },
    {
      header: 'Actions',
      cell: (d: any) => (
        <div className="flex items-center gap-1">
          <Link to={`/admin/donations/${d.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"><FileText className="h-4 w-4" /></Link>
          {d.status !== 'approved' && (
            <Button variant="outline" size="sm" onClick={() => handleRequestCorrection(d.id)}>
              <Edit className="h-4 w-4" />
            </Button>
          )}
          <Button variant="outline" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => setShowDeleteConfirm({ id: d.id, number: d.donation_number })}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
      sortable: false
    },
  ], []);

  // Filter data based on search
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

  // Sort data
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Donations</h1>
          <p className="text-gray-600">View all donation records in every status</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by ID, Reference Number, Method, Status..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10"
          />
        </div>
        <Select
          label="Status"
          options={[
            { value: '', label: 'All Statuses' },
            { value: 'pending', label: 'Pending' },
            { value: 'approved', label: 'Approved' },
            { value: 'rejected', label: 'Rejected' },
            { value: 'correction_requested', label: 'Correction Requested' },
          ]}
          value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Donations ({formatNumber(totalCount)})</CardTitle>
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

          {/* Pagination Controls */}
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

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white p-6 rounded-xl max-w-sm w-full border border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Confirm Deletion</h3>
            <p className="text-gray-600 mb-6">Are you sure you want to deactivate donation <strong>{showDeleteConfirm.number}</strong>?</p>
            <p className="text-sm text-gray-500 mb-4">This will soft-delete the record and log the action in Deletion Logs.</p>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => { handleDelete(showDeleteConfirm.id, showDeleteConfirm.number); setShowDeleteConfirm(null); }}>Confirm</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}