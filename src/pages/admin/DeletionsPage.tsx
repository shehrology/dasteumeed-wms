import { Button } from "../../components/ui/Button";
import { DeletionLog } from "../../types";
import React, { useState, useEffect, useMemo } from "react";
import { getDeletionLogs } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { formatDateTime, formatNumber } from "../../lib/utils/helpers";;
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';

export function AdminDeletionsPage() {
  const [data, setData] = useState<DeletionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'created_at', direction: 'desc' });

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await getDeletionLogs({
        page,
        page_size: pageSize,
        start_date: null,
        end_date: null,
        month: null,
        year: null,
      });
      setData(response.data);
      setTotalPages(response.total_pages);
      setTotalCount(response.count);
    } catch (err) {
      console.error('Failed to fetch deletion logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, pageSize]);

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const columns: Column<DeletionLog>[] = [
    {
      header: 'Date & Time',
      accessorKey: 'created_at',
      cell: (l: any) => formatDateTime(l.created_at),
      sortable: true,
    },
    {
      header: 'Record ID',
      accessorKey: 'entity_id',
      sortable: false
    },
    {
      header: 'Record Type',
      accessorKey: 'entity_type',
      cell: (l: any) => l.entity_type.charAt(0).toUpperCase() + l.entity_type.slice(1),
      sortable: true,
    },
    {
      header: 'Deleted By',
      cell: (l: any) => l.deleted_by_profile?.full_name || 'Unknown',
      sortable: false
    },
    {
      header: 'Reason',
      accessorKey: 'reason',
      sortable: false
    },
  ];

  // Filter data based on search
  const filteredData = useMemo(() => {
    if (!search.trim()) return data;
    const searchLower = search.toLowerCase();
    return data.filter(l =>
      l.entity_type?.toLowerCase().includes(searchLower) ||
      l.entity_id?.toLowerCase().includes(searchLower) ||
      l.deleted_by_profile?.full_name?.toLowerCase().includes(searchLower) ||
      l.reason?.toLowerCase().includes(searchLower)
    );
  }, [data, search]);

  // Sort data
  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = a[sortConfig.key as keyof DeletionLog];
      const bVal = b[sortConfig.key as keyof DeletionLog];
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
          <h1 className="text-2xl font-bold text-gray-900">Deletion Logs</h1>
          <p className="text-gray-600">View all deleted records with reasons</p>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by type, ID, user, reason..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Deleted Records ({formatNumber(totalCount)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={sortedData}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            emptyMessage="No deletion logs found."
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