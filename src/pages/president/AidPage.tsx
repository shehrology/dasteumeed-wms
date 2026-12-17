import { formatPaymentMethod } from "../../lib/utils/helpers";;
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getWelfareAid } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { WelfareAid } from '../../types';
import { formatCurrency, formatDate, cn, formatNumber } from "../../lib/utils/helpers";;
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';

export function PresidentAidPage() {
  const [data, setData] = useState<WelfareAid[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'created_at', direction: 'desc' });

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
      console.error('Failed to fetch aid for review:', err);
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

  const columns: Column<WelfareAid>[] = useMemo(() => [
    {
      header: 'ID',
      accessorKey: 'aid_number',
      sortable: true,
      sortKey: 'aid_number'
    },
    {
      header: 'Date',
      accessorKey: 'date',
      cell: (a: any) => formatDate(a.date),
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
      cell: (a: any) => formatCurrency(a.amount),
      sortable: true,
      sortKey: 'amount'
    },
    {
      header: 'Payment Method',
      accessorKey: 'payment_method',
      cell: (a: any) => formatPaymentMethod(a.payment_method),
      sortable: true,
      sortKey: 'payment_method'
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (a: any) => <Badge status={a.status} />,
      sortable: true,
      sortKey: 'status'
    },
    {
      header: 'Proofs',
      cell: (a: any) => (
        <Link to={`/president/aid/${a.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50">
            {a.status === 'pending' ? 'Review' : 'View'}
          </Link>
      ),
      sortable: false
    },
  ], []);

  // Filter data based on search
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

  // Sort data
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Welfare Aid</h1>
          <p className="text-gray-600">Welfare Aid Review Queue</p>
        </div>
        <div className="flex gap-2">
          <Button variant={statusFilter === '' ? 'primary' : 'outline'} size="sm" onClick={() => { setStatusFilter(''); setPage(1); }}>All</Button>
          <Button variant={statusFilter === 'pending' ? 'primary' : 'outline'} size="sm" onClick={() => { setStatusFilter('pending'); setPage(1); }}>Pending</Button>
          <Button variant={statusFilter === 'approved' ? 'primary' : 'outline'} size="sm" onClick={() => { setStatusFilter('approved'); setPage(1); }}>Approved</Button>
          <Button variant={statusFilter === 'rejected' ? 'primary' : 'outline'} size="sm" onClick={() => { setStatusFilter('rejected'); setPage(1); }}>Rejected</Button>
          <Button variant={statusFilter === 'correction_requested' ? 'primary' : 'outline'} size="sm" onClick={() => { setStatusFilter('correction_requested'); setPage(1); }}>Correction</Button>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by ID, Description, Payment Method, Status..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Welfare Aid Review Queue ({formatNumber(totalCount)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={sortedData}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            emptyMessage="No welfare aid records found."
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
    </div>
  );
}