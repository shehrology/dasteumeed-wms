import { downloadPdfDirect } from '../../lib/utils/downloadPdf';
﻿import { formatMonth, formatStatementType } from '../../lib/utils/helpers';
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { getStatements } from '../../lib/supabase/queries';
import { supabase, STORAGE_BUCKETS } from '../../lib/supabase/client';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Statement } from '../../types';
import { formatNumber, cn } from '../../lib/utils/helpers';
import { Plus, Search, ChevronLeft, ChevronRight, Eye, Download, X } from 'lucide-react';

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

export function FinanceStatementsPage() {
  const [data, setData] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');

  const [previewStatement, setPreviewStatement] = useState<Statement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await getStatements({
        page,
        page_size: pageSize,
        start_date: null,
        end_date: null,
        status: undefined,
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
    void fetchData();
  }, [page, pageSize]);

  const resolveStatementUrl = async (stmt: Statement): Promise<string | null> => {
    const rawUrl = stmt.file_url;
    if (!rawUrl) return null;
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return rawUrl;
    }
    const buckets = [
      stmt.statement_type === 'official' ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS : STORAGE_BUCKETS.PUBLIC_STATEMENTS,
      STORAGE_BUCKETS.OFFICIAL_STATEMENTS,
      STORAGE_BUCKETS.PUBLIC_STATEMENTS,
    ];
    for (const bucket of Array.from(new Set(buckets))) {
      try {
        const { data: signedData, error } = await supabase.storage
          .from(bucket)
          .createSignedUrl(rawUrl, 3600, { download: `${stmt.statement_number || stmt.id}.pdf` });
        if (!error && signedData?.signedUrl) {
          return signedData.signedUrl;
        }
      } catch {
        // try next bucket
      }
    }
    return null;
  };

  const handleViewPdf = async (stmt: Statement) => {
    setPreviewStatement(stmt);
    setPreviewUrl(null);
    setPreviewError(null);
    if (!stmt.file_url) {
      setPreviewError('No uploaded PDF found for this statement.');
      return;
    }
    setPreviewLoading(true);
    try {
      const url = await resolveStatementUrl(stmt);
      if (!url) {
        setPreviewError('Unable to load PDF file from storage.');
      } else {
        setPreviewUrl(url);
      }
    } catch {
      setPreviewError('Unable to load PDF file from storage.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownloadPdf = async (stmt: Statement) => {
    if (!stmt.file_url) {
      alert('No uploaded PDF found for this statement.');
      return;
    }
    setDownloadingId(stmt.id);
    try {
      const url = await resolveStatementUrl(stmt);
      if (!url) {
        alert('Unable to download PDF file.');
        return;
      }
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stmt.statement_number || 'statement'}.pdf`;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setDownloadingId(null);
    }
  };

  const columns: Column<Statement>[] = useMemo(() => [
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
      header: 'PDF',
      cell: (s: Statement) => (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => { void handleViewPdf(s); }}
          >
            <Eye className="h-3.5 w-3.5 mr-1" /> View PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={downloadingId === s.id}
            onClick={() => { void handleDownloadPdf(s); }}
          >
            <Download className="h-3.5 w-3.5 mr-1" /> Download PDF
          </Button>
        </div>
      ),
      sortable: false
    },
  ], [downloadingId]);

  const filteredData = useMemo(() => {
    if (!search.trim()) return data;
    const searchLower = search.toLowerCase();
    return data.filter(s =>
      s.statement_number?.toLowerCase().includes(searchLower) ||
      s.statement_type?.toLowerCase().includes(searchLower) ||
      s.status?.toLowerCase().includes(searchLower) ||
      formatMonth(s.period_start).toLowerCase().includes(searchLower)
    );
  }, [data, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Statements</h1>
          <p className="text-gray-600">Manage monthly financial statements</p>
        </div>
        <Link
          to="/finance/statements/new"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"
        >
          <Plus className="h-4 w-4 mr-2" /> + Upload Statement
        </Link>
      </div>

      <div className="flex items-center gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by ID, Month, Type, Status..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="input pl-10"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Uploaded Statements</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={filteredData}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            emptyMessage="No records found."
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

      {previewStatement && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">
              Statement PDF Preview — {previewStatement.statement_number} ({formatMonth(previewStatement.period_start)})
            </CardTitle>
            <div className="flex items-center gap-2">
              {previewUrl && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => { void handleDownloadPdf(previewStatement); }}
                >
                  <Download className="h-4 w-4 mr-1" /> Download PDF
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => { setPreviewStatement(null); setPreviewUrl(null); setPreviewError(null); }}
              >
                <X className="h-4 w-4 mr-1" /> Close
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {previewLoading ? (
              <div className="py-10 text-center text-gray-500">Loading PDF preview...</div>
            ) : previewError ? (
              <div className="py-8 text-center text-red-600 text-sm">{previewError}</div>
            ) : previewUrl ? (
              <iframe
                src={previewUrl}
                title={`PDF Preview - ${previewStatement.statement_number}`}
                className="w-full h-[600px] border border-gray-200 rounded-lg"
              />
            ) : (
              <div className="py-8 text-center text-gray-500 text-sm">No uploaded PDF available.</div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
