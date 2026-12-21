import React, { useState, useEffect, useMemo } from 'react';
import { downloadDonationStatementPdf, formatDonationMonth } from '../../lib/utils/donationStatementPdf';
import { downloadExcelFile } from '../../lib/utils/exportExcel';
import { Link } from 'react-router-dom';
import { getFinancialSummary, getDonations, getWelfareAid, getStatements } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation, WelfareAid } from '../../types';
import { formatCurrency, formatDate, formatPaymentMethod } from '../../lib/utils/helpers';
import { FileText, FileSpreadsheet, Eye, Download } from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function escapeCsv(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  downloadExcelFile(filename, headers, rows);
}

function openPrintReport(title: string, headers: string[], rows: string[][], totalLabel: string) {
  const win = window.open('', '_blank', 'width=960,height=700');
  if (!win) {
    alert('Please allow pop-ups to export PDF.');
    return;
  }
  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${title}</title>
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
            <h1>Dast-e-Umeed Welfare — ${title}</h1>
            <div class="meta">Approved Records Report</div>
          </div>
          <button onclick="window.print()" style="padding:8px 14px;cursor:pointer;">Print / Save PDF</button>
        </div>
        <table>
          <thead><tr><th>#</th>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
          <tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
        <div class="total">${totalLabel}</div>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
}

export function FinanceSummaryPage() {
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getFinancialSummary>> | null>(null);
  const [allApprovedDonations, setAllApprovedDonations] = useState<Donation[]>([]);
  const [allApprovedAid, setAllApprovedAid] = useState<WelfareAid[]>([]);
  const [allApprovedStatements, setAllApprovedStatements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    month: 'all',
    year: 'all',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [fin, donResRaw, aidRes, stmtRes] = await Promise.all([
        getFinancialSummary(),
        getDonations({ page: 1, page_size: 10000, status: 'approved', start_date: null, end_date: null, month: null, year: null }),
        getWelfareAid({ page: 1, page_size: 10000, status: 'approved', start_date: null, end_date: null, month: null, year: null }),
        getStatements({ page: 1, page_size: 10000, status: 'approved', start_date: null, end_date: null, month: null, year: null }),
      ]);
      setSummary(fin);
      setAllApprovedDonations((((donResRaw as any)?.data || []) as any[]).filter((d: any) => d.status === 'approved'));
      setAllApprovedAid(aidRes.data.filter(a => a.status === 'approved'));
      setAllApprovedStatements((((stmtRes as any)?.data || []) as any[]).filter((s: any) => s.status === 'approved'));
    } catch (err) {
      console.error('Failed to fetch summary:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    allApprovedDonations.forEach(d => { if (d.year) years.add(Number(d.year)); });
    allApprovedAid.forEach(a => { if (a.year) years.add(Number(a.year)); });
    allApprovedStatements.forEach((s: any) => { if (s.year) years.add(Number(s.year)); });
    return Array.from(years).sort((a, b) => b - a);
  }, [allApprovedDonations, allApprovedAid, allApprovedStatements]);

  const availableMonths = useMemo(() => {
    if (filters.year === 'all') return [];
    const yr = Number(filters.year);
    const months = new Set<number>();
    allApprovedDonations.forEach(d => {
      const dt = d.received_date ? new Date(d.received_date) : null;
      const y = Number(d.year ?? (dt ? dt.getFullYear() : NaN));
      const m = Number(d.month ?? (dt ? dt.getMonth() + 1 : NaN));
      if (y === yr && !Number.isNaN(m) && m >= 1 && m <= 12) months.add(m);
    });
    allApprovedAid.forEach(a => {
      const dt = a.date ? new Date(a.date) : null;
      const y = Number(a.year ?? (dt ? dt.getFullYear() : NaN));
      const m = Number(a.month ?? (dt ? dt.getMonth() + 1 : NaN));
      if (y === yr && !Number.isNaN(m) && m >= 1 && m <= 12) months.add(m);
    });
    allApprovedStatements.forEach((s: any) => {
      const dt = s.statement_date || s.created_at ? new Date(s.statement_date || s.created_at) : null;
      const y = Number(s.year ?? (dt ? dt.getFullYear() : NaN));
      const m = Number(s.month ?? (dt ? dt.getMonth() + 1 : NaN));
      if (y === yr && !Number.isNaN(m) && m >= 1 && m <= 12) months.add(m);
    });
    return Array.from(months).sort((a, b) => a - b);
  }, [allApprovedDonations, allApprovedAid, allApprovedStatements, filters.year]);

  const filteredDonations = useMemo(() => {
    return allApprovedDonations.filter(d => {
      const matchYear = filters.year === 'all' || Number(d.year) === Number(filters.year);
      const matchMonth = filters.month === 'all' || Number(d.month) === Number(filters.month);
      return matchYear && matchMonth;
    });
  }, [allApprovedDonations, filters.month, filters.year]);

  const filteredAid = useMemo(() => {
    return allApprovedAid.filter(a => {
      const matchYear = filters.year === 'all' || Number(a.year) === Number(filters.year);
      const matchMonth = filters.month === 'all' || Number(a.month) === Number(filters.month);
      return matchYear && matchMonth;
    });
  }, [allApprovedAid, filters.month, filters.year]);

  const filteredStatements = useMemo(() => {
    return allApprovedStatements.filter((s: any) => {
      const matchYear = filters.year === 'all' || Number(s.year) === Number(filters.year);
      const matchMonth = filters.month === 'all' || Number(s.month) === Number(filters.month);
      return matchYear && matchMonth;
    });
  }, [allApprovedStatements, filters.month, filters.year]);

  const donationTotal = filteredDonations.reduce((sum, d) => sum + Number(d.amount), 0);
  const aidTotal = filteredAid.reduce((sum, a) => sum + Number(a.amount), 0);
  const isFilteredPeriod = filters.year !== 'all' || filters.month !== 'all';
  const displayDonationTotal = isFilteredPeriod ? donationTotal : (summary?.total_donations ?? donationTotal);
  const displayAidTotal = isFilteredPeriod ? aidTotal : (summary?.total_aid ?? aidTotal);

  const handleExport = (type: 'pdf' | 'excel') => {
    if (type === 'pdf') {
      const periodLabel = filters.year === 'all' ? 'All Time' : filters.month === 'all' ? String(filters.year) : `${MONTH_NAMES[Number(filters.month) - 1] || filters.month} ${filters.year}`;
      void downloadDonationStatementPdf(filteredDonations, { filename: 'donations-summary.pdf', periodLabel });
      return;
    }
    const headers = ['#', 'ID', 'Date', 'MONTH', 'Amount', 'Method', 'Reference Number'];
    const rows = filteredDonations.map((d, i) => [
      i + 1,
      d.donation_number,
      d.received_date,
      formatDonationMonth(d.received_date, d.month, d.year),
      d.amount,
      d.payment_method,
      d.reference_number || 'N/A',
    ]);
    downloadCsvFile('donations-summary.xlsx', headers, rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Summary</h1>
      </div>

      <Card>
        <CardContent className="py-4">
          <div className="flex flex-wrap items-center gap-4">
            <Select
              label="Year"
              options={[
                { value: 'all', label: 'All Years' },
                ...availableYears.map(y => ({ value: y.toString(), label: y.toString() }))
              ]}
              value={filters.year}
              onChange={e => setFilters({ ...filters, year: e.target.value, month: 'all' })}
            />
            {filters.year !== 'all' && (
              <Select
                label="Month"
                options={[
                  { value: 'all', label: 'All Months' },
                  ...availableMonths.map(m => ({ value: m.toString(), label: MONTH_NAMES[m - 1] || String(m) }))
                ]}
                value={filters.month}
                onChange={e => setFilters({ ...filters, month: e.target.value })}
              />
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-6">
          <p className="text-sm text-gray-500">Total Donations</p>
          <p className="text-2xl font-bold text-green-600">{formatCurrency(displayDonationTotal)}</p>
        </Card>
        <Card className="p-6">
          <p className="text-sm text-gray-500">Total Aid Distributed</p>
          <p className="text-2xl font-bold text-red-600">{formatCurrency(displayAidTotal)}</p>
        </Card>
        <Card className="p-6">
          <p className="text-sm text-gray-500">Net Balance</p>
          <p className="text-2xl font-bold text-purple-600">{formatCurrency(displayDonationTotal - displayAidTotal)}</p>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Donations</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => handleExport('pdf')}>
              <FileText className="h-4 w-4 mr-1" /> PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('excel')}>
              <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-gray-500">Loading approved donations...</div>
          ) : (
            <div className="table-container w-full max-w-full overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>ID</th>
                    <th>Date</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Reference Number</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDonations.map((d, i) => (
                    <tr key={d.id}>
                      <td>{i + 1}</td>
                      <td>{d.donation_number}</td>
                      <td>{formatDate(d.received_date)}</td>
                      <td>{formatDonationMonth(d.received_date, d.month, d.year)}</td>
                      <td>{formatCurrency(d.amount)}</td>
                      <td>{formatPaymentMethod(d.payment_method)}</td>
                      <td>{d.reference_number || 'N/A'}</td>
                    </tr>
                  ))}
                  {filteredDonations.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-6 text-gray-500">No approved donations found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Welfare Aid</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-gray-500">Loading approved welfare aid...</div>
          ) : (
            <div className="table-container w-full max-w-full overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>ID</th>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Amount</th>
                    <th>Payment Method</th>
                    <th>Proofs</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAid.map((a, i) => (
                    <tr key={a.id}>
                      <td>{i + 1}</td>
                      <td>{a.aid_number}</td>
                      <td>{formatDate(a.date)}</td>
                      <td>{a.description}</td>
                      <td>{formatCurrency(a.amount)}</td>
                      <td>{formatPaymentMethod(a.payment_method)}</td>
                      <td>
                        <Link
                          to={`/finance/aid/${a.id}`}
                          className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"
                        >
                          Proofs
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {filteredAid.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-6 text-gray-500">No approved welfare aid found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Statements</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-gray-500">Loading approved statements...</div>
          ) : (
            <div className="table-container w-full max-w-full overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Statement #</th>
                    <th>Title / Type</th>
                    <th>Period</th>
                    <th>Date</th>
                    <th>PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStatements.map((s: any, i: number) => (
                    <tr key={s.id}>
                      <td>{i + 1}</td>
                      <td>{s.statement_number || s.id}</td>
                      <td>{s.title || s.statement_type || 'Official Statement'}</td>
                      <td>
                        {s.month ? (MONTH_NAMES[Number(s.month) - 1] || s.month) : ''}{s.month && s.year ? ' ' : ''}{s.year || 'N/A'}
                      </td>
                      <td>{formatDate(s.statement_date || s.created_at)}</td>
                      <td>
                        {(() => {
                          const pdfUrl = s.pdf_url || s.file_url || s.statement_url || s.document_url || s.url || '';
                          if (!pdfUrl) return <span className="text-xs text-gray-400">N/A</span>;
                          return (
                            <div className="flex items-center gap-2">
                              <a
                                href={pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                              >
                                <Eye className="h-3.5 w-3.5" /> View
                              </a>
                              <a
                                href={pdfUrl}
                                download
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                              >
                                <Download className="h-3.5 w-3.5" /> Download
                              </a>
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  ))}
                  {filteredStatements.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-6 text-gray-500">No approved statements found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}