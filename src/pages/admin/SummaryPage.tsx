import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDonations, getWelfareAid, getStatements, getFinancialSummary } from '../../lib/supabase/queries';
import { supabase } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation, WelfareAid, Statement } from '../../types';
import { formatCurrency, formatDate, formatNumber, formatPaymentMethod } from '../../lib/utils/helpers';
import { FileText, FileSpreadsheet, Eye, Download } from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function openPrintReport(
  title: string,
  periodLabel: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  footerSummary: string
) {
  const win = window.open('', '_blank', 'width=960,height=700');
  if (!win) {
    window.print();
    return;
  }
  const esc = (v: string | number) =>
    String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const thHtml = headers.map(h => `<th>${esc(h)}</th>`).join('');
  const trHtml = rows.length
    ? rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${headers.length}" style="text-align:center;color:#666;">No approved records for this period.</td></tr>`;
  win.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111827}h1{font-size:20px;margin:0 0 6px}p.meta{font-size:13px;color:#4b5563;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #d1d5db;padding:8px 10px;text-align:left}th{background:#f3f4f6;font-weight:600}.summary{margin-top:14px;font-weight:700;font-size:14px}@media print{button{display:none}}</style></head><body><h1>Dast-e-Umeed Welfare — ${esc(title)}</h1><p class="meta">Period: ${esc(periodLabel)}</p><table><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table><p class="summary">${esc(footerSummary)}</p><script>window.onload=function(){window.print();};</script></body></html>`);
  win.document.close();
}

async function resolveStatementPdfUrl(st: Statement): Promise<string> {
  const anySt = st as any;
  const direct = anySt.file_url || anySt.pdf_url || anySt.statement_url || anySt.document_url || anySt.url || '';
  if (direct) return String(direct);
  const storagePath = anySt.file_path || anySt.storage_path || anySt.pdf_path || '';
  if (!storagePath) return '';
  for (const bucket of ['statements', 'public-statements', 'official-statements', 'documents']) {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(String(storagePath), 60 * 10);
    if (!error && data?.signedUrl) return data.signedUrl;
  }
  return '';
}

export function AdminSummaryPage() {
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getFinancialSummary>> | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [aid, setAid] = useState<WelfareAid[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [fin, donRes, aidRes, stmtRes] = await Promise.all([
          getFinancialSummary(),
          getDonations({ page: 1, page_size: 10000, status: 'approved', start_date: null, end_date: null, month: null, year: null }),
          getWelfareAid({ page: 1, page_size: 10000, status: 'approved', start_date: null, end_date: null, month: null, year: null }),
          getStatements({ page: 1, page_size: 10000, status: 'approved', start_date: null, end_date: null, month: null, year: null }),
        ]);
        if (!active) return;
        setSummary(fin);
        setDonations((Array.isArray(donRes?.data) ? donRes.data : []).filter(d => d.status === 'approved'));
        setAid((Array.isArray(aidRes?.data) ? aidRes.data : []).filter(a => a.status === 'approved'));
        setStatements((Array.isArray(stmtRes?.data) ? stmtRes.data : []).filter(s => s.status === 'approved'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    donations.forEach(d => {
      const dt = d.received_date ? new Date(d.received_date) : null;
      const y = Number(d.year ?? (dt ? dt.getFullYear() : NaN));
      if (!Number.isNaN(y)) years.add(y);
    });
    aid.forEach(a => {
      const dt = a.date ? new Date(a.date) : null;
      const y = Number(a.year ?? (dt ? dt.getFullYear() : NaN));
      if (!Number.isNaN(y)) years.add(y);
    });
    statements.forEach(s => {
      const ref = s.period_start || s.created_at;
      const y = ref ? new Date(ref).getFullYear() : NaN;
      if (!Number.isNaN(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [donations, aid, statements]);

  const availableMonths = useMemo(() => {
    if (selectedYear === 'all') return [];
    const yr = Number(selectedYear);
    const months = new Set<number>();
    donations.forEach(d => {
      const dt = d.received_date ? new Date(d.received_date) : null;
      const y = Number(d.year ?? (dt ? dt.getFullYear() : NaN));
      const m = Number(d.month ?? (dt ? dt.getMonth() + 1 : NaN));
      if (y === yr && !Number.isNaN(m) && m >= 1 && m <= 12) months.add(m);
    });
    aid.forEach(a => {
      const dt = a.date ? new Date(a.date) : null;
      const y = Number(a.year ?? (dt ? dt.getFullYear() : NaN));
      const m = Number(a.month ?? (dt ? dt.getMonth() + 1 : NaN));
      if (y === yr && !Number.isNaN(m) && m >= 1 && m <= 12) months.add(m);
    });
    statements.forEach(s => {
      const ref = s.period_start || s.created_at;
      const dt = ref ? new Date(ref) : null;
      const y = dt ? dt.getFullYear() : NaN;
      const m = dt ? dt.getMonth() + 1 : NaN;
      if (y === yr && !Number.isNaN(m) && m >= 1 && m <= 12) months.add(m);
    });
    return Array.from(months).sort((a, b) => a - b);
  }, [donations, aid, statements, selectedYear]);

  const matchesPeriod = (dateStr?: string, yearField?: number | null, monthField?: number | null) => {
    if (selectedYear === 'all') return true;
    const yr = Number(selectedYear);
    const dt = dateStr ? new Date(dateStr) : null;
    const y = Number(yearField ?? (dt ? dt.getFullYear() : NaN));
    if (y !== yr) return false;
    if (selectedMonth === 'all') return true;
    const m = Number(monthField ?? (dt ? dt.getMonth() + 1 : NaN));
    return m === Number(selectedMonth);
  };

  const filteredDonations = useMemo(
    () => donations.filter(d => d.status === 'approved' && matchesPeriod(d.received_date, d.year, d.month)),
    [donations, selectedYear, selectedMonth]
  );
  const filteredAid = useMemo(
    () => aid.filter(a => a.status === 'approved' && matchesPeriod(a.date, a.year, a.month)),
    [aid, selectedYear, selectedMonth]
  );
  const filteredStatements = useMemo(
    () => statements.filter(s => {
      if (s.status !== 'approved') return false;
      if (selectedYear === 'all') return true;
      const ref = s.period_start || s.created_at;
      const dt = ref ? new Date(ref) : null;
      const y = dt ? dt.getFullYear() : NaN;
      if (y !== Number(selectedYear)) return false;
      if (selectedMonth === 'all') return true;
      const m = dt ? dt.getMonth() + 1 : NaN;
      return m === Number(selectedMonth);
    }),
    [statements, selectedYear, selectedMonth]
  );

  const donationTotal = filteredDonations.reduce((sum, d) => sum + Number(d.amount || 0), 0);
  const aidTotal = filteredAid.reduce((sum, a) => sum + Number(a.amount || 0), 0);
  const isFilteredPeriod = selectedYear !== 'all' || selectedMonth !== 'all';
  const displayDonationTotal = isFilteredPeriod ? donationTotal : (summary?.total_donations ?? donationTotal);
  const displayAidTotal = isFilteredPeriod ? aidTotal : (summary?.total_aid ?? aidTotal);
  const periodLabel =
    selectedYear === 'all'
      ? 'All Time'
      : selectedMonth === 'all'
      ? selectedYear
      : `${MONTH_NAMES[Number(selectedMonth) - 1] || selectedMonth} ${selectedYear}`;

  const exportDonations = (type: 'pdf' | 'excel') => {
    const slug = periodLabel.toLowerCase().replace(/\s+/g, '-');
    const headers = ['#', 'ID', 'Date', 'Amount', 'Method', 'Reference Number'];
    if (type === 'excel') {
      downloadCsv(
        `admin-donations-${slug}.csv`,
        headers,
        filteredDonations.map((d, i) => [i + 1, d.donation_number, d.received_date, d.amount, d.payment_method, d.reference_number || 'N/A'])
      );
    } else {
      openPrintReport(
        'Donations Summary',
        periodLabel,
        headers,
        filteredDonations.map((d, i) => [i + 1, d.donation_number, formatDate(d.received_date), formatCurrency(d.amount), formatPaymentMethod(d.payment_method), d.reference_number || 'N/A']),
        `Total Donations: ${formatCurrency(donationTotal)} (${filteredDonations.length} Transactions)`
      );
    }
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
                ...availableYears.map(y => ({ value: String(y), label: String(y) })),
              ]}
              value={selectedYear}
              onChange={e => {
                setSelectedYear(e.target.value);
                setSelectedMonth('all');
              }}
            />
            {selectedYear !== 'all' && (
              <Select
                label="Month"
                options={[
                  { value: 'all', label: 'All Months' },
                  ...availableMonths.map(m => ({ value: String(m), label: MONTH_NAMES[m - 1] || String(m) })),
                ]}
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value)}
              />
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-6">
          <p className="text-sm text-gray-500">Total Donations</p>
          <p className="text-2xl font-bold text-green-600">{formatCurrency(displayDonationTotal)}</p>
          <p className="text-xs text-gray-500 mt-1">{formatNumber(filteredDonations.length)} Transactions</p>
        </Card>
        <Card className="p-6">
          <p className="text-sm text-gray-500">Total Aid Distributed</p>
          <p className="text-2xl font-bold text-red-600">{formatCurrency(displayAidTotal)}</p>
          <p className="text-xs text-gray-500 mt-1">{formatNumber(filteredAid.length)} Transactions</p>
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
            <Button variant="outline" size="sm" onClick={() => exportDonations('pdf')}>
              <FileText className="h-4 w-4 mr-1" /> PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportDonations('excel')}>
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
                    <th>Proof</th>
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
                          to={`/admin/welfare-aid/${a.id}`}
                          className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"
                        >
                          Proof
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
                  {filteredStatements.map((st, i) => {
                    const typeLabel = st.title || ((st as any).statement_type === 'official' ? 'Official Statement' : ((st as any).statement_type || 'Statement'));
                    const periodRow = st.period_start
                      ? new Date(st.period_start).toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', month: 'short', year: 'numeric'  })
                      : 'N/A';
                    return (
                      <tr key={st.id}>
                        <td>{i + 1}</td>
                        <td>{st.statement_number || st.id}</td>
                        <td>{typeLabel}</td>
                        <td>{periodRow}</td>
                        <td>{formatDate(st.period_start || st.created_at)}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const url = await resolveStatementPdfUrl(st);
                                if (url) window.open(url, '_blank', 'noopener,noreferrer');
                                else window.print();
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                            >
                              <Eye className="h-3.5 w-3.5" /> View
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const url = await resolveStatementPdfUrl(st);
                                if (url) {
                                  const a = document.createElement('a');
                                  a.href = url;
                                  a.download = `${st.statement_number || st.id}.pdf`;
                                  a.target = '_blank';
                                  a.rel = 'noopener noreferrer';
                                  a.click();
                                } else {
                                  window.print();
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                            >
                              <Download className="h-3.5 w-3.5" /> Download
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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