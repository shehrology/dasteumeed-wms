import { formatMonth, formatStatementType } from "../../lib/utils/helpers";;
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getStatements } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Statement } from '../../types';
import { formatDate, formatNumber, cn } from "../../lib/utils/helpers";;
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';

export function PresidentStatementsPage() {
  const [data, setData] = useState<Statement[]>([]);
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
      const response = await getStatements({
        page,
        page_size: pageSize,
        start_date: null,
        end_date: null,
        status: statusFilter || undefined,
        statement_type: undefined,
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
    fetchData();
  }, [page, pageSize, statusFilter]);

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const formatStatementType = (type: string) => {
    return type === 'official' ? 'Official (Private)' : 'Public';
  };

  const formatMonth = (periodStart: string) => {
    return new Date(periodStart).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const columns: Column<Statement>[] = useMemo(() => [
    {
      header: 'ID',
      accessorKey: 'statement_number',
      sortable: true,
      sortKey: 'statement_number'
    },
    {
      header: 'Title',
      accessorKey: 'title',
      sortable: true,
      sortKey: 'title'
    },
    {
      header: 'Type',
      accessorKey: 'statement_type',
      cell: (s: any) => (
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
      header: 'Month',
      accessorKey: 'period_start',
      cell: (s: any) => formatMonth(s.period_start),
      sortable: true,
      sortKey: 'period_start'
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (s: any) => <Badge status={s.status} />,
      sortable: true,
      sortKey: 'status'
    },
    {
      header: 'Actions',
      cell: (s: any) => (
        <Link to={`/president/statements/${s.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50">
            {s.status === 'pending' ? 'Review' : 'View'}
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
      result = result.filter(s =>
        s.statement_number?.toLowerCase().includes(searchLower) ||
        s.title?.toLowerCase().includes(searchLower) ||
        s.statement_type?.toLowerCase().includes(searchLower) ||
        s.status?.toLowerCase().includes(searchLower) ||
        formatMonth(s.period_start).toLowerCase().includes(searchLower)
      );
    }
    return result;
  }, [data, search]);

  // Sort data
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Statement Approvals</h1>
          <p className="text-gray-600">Statements Review Queue</p>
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
            placeholder="Search by ID, Title, Type, Month, Status..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Statements Review Queue ({formatNumber(totalCount)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={sortedData}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            emptyMessage="No statement records found."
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