import { formatPaymentMethod } from '../../lib/utils/helpers';
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { getWelfareAid } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { WelfareAid } from '../../types';
import { formatCurrency, formatDate, formatNumber } from '../../lib/utils/helpers';
import { Plus, Search, ChevronLeft, ChevronRight } from 'lucide-react';

export function FinanceAidPage() {
  const [data, setData] = useState<WelfareAid[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');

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
        status: 'approved',
        created_by: undefined,
        category_id: undefined
      });
      setData(response.data);
      setTotalPages(response.total_pages);
      setTotalCount(response.count);
    } catch (err) {
      console.error('Failed to fetch aid entries:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [page, pageSize]);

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
        <Link
          to={`/finance_officer/dashboard/aid/${a.id}`}
          className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"
        >
          Proofs
        </Link>
      ),
      sortable: false
    },
  ], []);

  const filteredData = useMemo(() => {
    if (!search.trim()) return data;
    const searchLower = search.toLowerCase();
    return data.filter(a =>
      a.aid_number?.toLowerCase().includes(searchLower) ||
      a.description?.toLowerCase().includes(searchLower) ||
      a.payment_method?.toLowerCase().includes(searchLower) ||
      a.status?.toLowerCase().includes(searchLower) ||
      formatCurrency(a.amount).toLowerCase().includes(searchLower)
    );
  }, [data, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Welfare Aid</h1>
          <p className="text-gray-600">Manage welfare aid entries and proofs</p>
        </div>
        <Link
          to="/finance_officer/aid/new"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium px-4 py-2 transition-colors bg-primary-600 text-white hover:bg-primary-700 focus:ring-primary-500"
        >
          <Plus className="h-4 w-4 mr-2" /> Add Aid Entry
        </Link>
      </div>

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
          <CardTitle className="text-lg">My Aid Entries</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={filteredData}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            emptyMessage="No welfare aid records found."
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
    </div>
  );
}



