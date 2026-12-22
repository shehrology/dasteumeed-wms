import { formatMonth, formatStatementType } from '../../lib/utils/helpers';
import { Select } from '../../components/ui/Select';
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { getStatements } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Statement } from '../../types';
import { formatNumber, cn } from '../../lib/utils/helpers';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { STORAGE_BUCKETS, createSignedUrl } from '../../lib/supabase/client';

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

import { ReportIssueModal } from '../verification/ReportIssueModal';

export function PresidentStatementsPage() {
  const [data, setData] = useState<Statement[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const isVerification = window.location.pathname.startsWith('/verification');
  const [issueTarget, setIssueTarget] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');
  const statusFilter = 'approved';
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
      cell: (st) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          {isVerification && (
            <Button variant="outline" size="sm" onClick={() => setIssueTarget(st)} className="border-amber-300 text-amber-800 hover:bg-amber-50">Report an Issue</Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const raw = String((st as any)?.file_url || (st as any)?.pdf_url || (st as any)?.url || '');
              if (raw.startsWith('http://') || raw.startsWith('https://')) {
                window.open(raw, '_blank', 'noopener,noreferrer');
                return;
              }
              if (raw) {
                const bucket = (st as any)?.statement_type === 'official'
                  ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS
                  : STORAGE_BUCKETS.PUBLIC_STATEMENTS;
                createSignedUrl(bucket, raw, 3600)
                  .then((url: string) => {
                    window.open(url, '_blank', 'noopener,noreferrer');
                  })
                  .catch(() => {
                    alert('Unable to load PDF file.');
                  });
                return;
              }
              window.open(`/president/statements/${st.id}`, '_blank', 'noopener,noreferrer');
            }}
          >
            View PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void (async () => {
                const rawPath = String((st as any)?.file_url || (st as any)?.pdf_url || (st as any)?.url || '');
                if (!rawPath) return;
                const bucket = (st as any)?.statement_type === 'official'
                  ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS
                  : STORAGE_BUCKETS.PUBLIC_STATEMENTS;
                const url = (rawPath.startsWith('http://') || rawPath.startsWith('https://'))
                  ? rawPath
                  : await createSignedUrl(bucket, rawPath, 3600);
                if (url) await forcePdfDownload(url, `${st.statement_number || st.id}.pdf`);
              })().catch(() => {
                alert('Unable to download PDF file.');
              });
            }}
          >
            Download PDF
          </Button>
        </div>
      ),
    },
  ], []);

  const filteredData = useMemo(() => {
    let result = data;
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      result = result.filter(s =>
        s.statement_number?.toLowerCase().includes(searchLower) ||
        s.statement_type?.toLowerCase().includes(searchLower) ||
        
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Statements</h1>
          <p className="text-gray-600">Official Statements</p>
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
          <CardTitle className="text-lg">Statements</CardTitle>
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
      {isVerification && (
        <ReportIssueModal
          open={Boolean(issueTarget)}
          onClose={() => setIssueTarget(null)}
          recordType="statement"
          recordId={String(issueTarget?.id || '')}
          recordRef={String(issueTarget?.statement_number || issueTarget?.title || issueTarget?.id || '')}
          recordSummary={issueTarget ? ("Title: " + (issueTarget.title || "Statement") + " | Period: " + String(issueTarget.period_start || "").slice(0, 10) + " - " + String(issueTarget.period_end || "").slice(0, 10)) : ""}
        />
      )}
    </div>
  );
}

