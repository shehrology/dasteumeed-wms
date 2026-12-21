import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  FileSpreadsheet,
  HeartHandshake,
  TrendingUp,
  Wallet,
  ExternalLink,
  Mail,
  Phone,
  MapPin,
  Filter,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { formatCurrency, formatDate } from '../../lib/utils/helpers';
import { AppFooter } from '../../components/layout/AppFooter';
import { supabasePublic } from '../../lib/supabase/client';
import {
  fetchFinancialReportSource,
  buildFinancialReportDataset,
  type ReportFilterMode,
} from '../../lib/utils/financialReportEngine';
import { generateFinancialAuditPdf } from '../../lib/utils/financialAuditPdf';
import { exportFinancialAuditExcel } from '../../lib/utils/financialAuditExcel';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type PublicFilterMode = 'all' | 'year' | 'month' | 'custom';

export function HomePage() {
  const now = new Date();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sourceData, setSourceData] = useState<Awaited<ReturnType<typeof fetchFinancialReportSource>> | null>(null);
  const [statements, setStatements] = useState<any[]>([]);

  const [filterMode, setFilterMode] = useState<PublicFilterMode>('all');
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [customStart, setCustomStart] = useState<string>(
    new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  );
  const [customEnd, setCustomEnd] = useState<string>(now.toISOString().slice(0, 10));

  const loadAll = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [donRes, aidRes, obRes, stmtRes] = await Promise.all([
        supabasePublic
          .from('donations')
          .select('*')
          .eq('status', 'approved')
          .is('deleted_at', null)
          .order('received_date', { ascending: false }),
        supabasePublic
          .from('welfare_aid')
          .select('*')
          .eq('status', 'approved')
          .is('deleted_at', null)
          .order('date', { ascending: false }),
        supabasePublic
          .from('opening_balance')
          .select('balance, as_of_date')
          .order('as_of_date', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabasePublic
          .from('statements')
          .select('id, statement_number, title, period_start, period_end, pdf_url, file_url, status, created_at')
          .eq('status', 'approved')
          .is('deleted_at', null)
          .order('period_end', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (donRes.error) console.warn('Public donations error:', donRes.error.message);
      if (aidRes.error) console.warn('Public aid error:', aidRes.error.message);
      if (obRes.error) console.warn('Public opening_balance error:', obRes.error.message);
      if (stmtRes.error) console.warn('Public statements error:', stmtRes.error.message);

      setSourceData({
        donations: donRes.data || [],
        aid: aidRes.data || [],
        openingBalanceMeta: obRes.data
          ? { balance: Number(obRes.data.balance || 0), as_of_date: obRes.data.as_of_date || null }
          : { balance: 0, as_of_date: null },
        profilesMap: new Map<string, string>(),
      });
      setStatements((stmtRes.data || []).filter((s: any) => String(s?.status || '').toLowerCase() === 'approved'));
    } catch (err: any) {
      console.error('Public sync failed:', err);
      setError('Unable to load latest approved records right now. Please refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadAll(false);
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    const add = (raw?: string | null, y?: number | null) => {
      if (y && Number.isFinite(Number(y))) years.add(Number(y));
      else if (raw) {
        const dt = new Date(raw);
        if (!Number.isNaN(dt.getTime())) years.add(dt.getFullYear());
      }
    };
    sourceData?.donations?.forEach((d: any) => add(d?.received_date || d?.date || d?.created_at, d?.year));
    sourceData?.aid?.forEach((a: any) => add(a?.date || a?.distribution_date || a?.created_at, a?.year));
    if (years.size === 0) years.add(now.getFullYear());
    return Array.from(years).sort((a, b) => b - a);
  }, [sourceData]);

  const availableMonths = useMemo(() => {
    const months = new Set<number>();
    const add = (raw?: string | null, y?: number | null, m?: number | null) => {
      const dt = raw ? new Date(raw) : null;
      const yr = y ?? (dt && !Number.isNaN(dt.getTime()) ? dt.getFullYear() : NaN);
      const mo = m ?? (dt && !Number.isNaN(dt.getTime()) ? dt.getMonth() + 1 : NaN);
      if (yr === selectedYear && mo >= 1 && mo <= 12) months.add(mo);
    };
    sourceData?.donations?.forEach((d: any) => add(d?.received_date || d?.date || d?.created_at, d?.year, d?.month));
    sourceData?.aid?.forEach((a: any) => add(a?.date || a?.distribution_date || a?.created_at, a?.year, a?.month));
    return Array.from(months).sort((a, b) => a - b);
  }, [sourceData, selectedYear]);

  useEffect(() => {
    if (filterMode === 'month' && availableMonths.length > 0 && !availableMonths.includes(selectedMonth)) {
      setSelectedMonth(availableMonths[availableMonths.length - 1]);
    }
  }, [filterMode, availableMonths, selectedMonth]);

  const dataset = useMemo(() => {
    if (!sourceData) return null;
    return buildFinancialReportDataset({
      donations: sourceData.donations,
      aid: sourceData.aid,
      openingBalanceMeta: sourceData.openingBalanceMeta,
      filters: {
        mode: filterMode as ReportFilterMode,
        year: selectedYear,
        month: selectedMonth,
        anchorDate: now.toISOString().slice(0, 10),
        startDate: customStart,
        endDate: customEnd,
        paymentMethod: 'all',
        categoryId: 'all',
        search: '',
      },
    });
  }, [sourceData, filterMode, selectedYear, selectedMonth, customStart, customEnd]);

  const donationRows = useMemo(
    () => (dataset?.ledger || []).filter((r) => r.income > 0),
    [dataset]
  );

  const aidRows = useMemo(
    () => (dataset?.ledger || []).filter((r) => r.expense > 0),
    [dataset]
  );

  const maxChartVal = useMemo(() => {
    const vals = (dataset?.monthlyBreakdown || []).flatMap((m) => [m.income, m.expense]);
    return Math.max(100, ...vals);
  }, [dataset]);

  const showDetailedRows = filterMode === 'month' || filterMode === 'custom';

  const handleExportPdf = async () => {
    if (!dataset) return;
    await generateFinancialAuditPdf(dataset);
  };

  const handleExportExcel = async () => {
    if (!dataset) return;
    await exportFinancialAuditExcel(dataset);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700 mb-4" />
        <p className="text-sm font-medium text-gray-600">Loading verified public financial records...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-emerald-700 text-white font-bold flex items-center justify-center text-sm shadow-sm">
              DU
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
                Dast-e-Umeed Welfare
              </h1>
              <p className="text-xs text-gray-500 flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Public Transparency Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadAll(true)}
              disabled={refreshing}
            >
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-emerald-700 text-white px-3.5 py-1.5 hover:bg-emerald-800 transition-colors"
            >
              Staff Login
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Hero Banner */}
        <section className="rounded-2xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-700 text-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium mb-3">
                <ShieldCheck className="h-3.5 w-3.5" /> 100% Approved &amp; Verified Records Only
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Serving Humanity with Hope &amp; Full Transparency
              </h2>
              <p className="mt-2 text-sm sm:text-base text-emerald-50 max-w-2xl">
                Live financial summary of approved donations, welfare aid distributions, and official statements for Village Hund, Swabi.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => void handleExportPdf()}
                disabled={!dataset}
                className="bg-white text-emerald-800 hover:bg-emerald-50"
              >
                <FileText className="h-4 w-4 mr-1.5" /> Audit PDF
              </Button>
              <Button
                size="sm"
                onClick={() => void handleExportExcel()}
                disabled={!dataset}
                className="bg-emerald-900 text-white hover:bg-emerald-950 border border-emerald-500/40"
              >
                <FileSpreadsheet className="h-4 w-4 mr-1.5" /> Audit Excel
              </Button>
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Filter Bar (Same 4 modes as Internal Dashboards) */}
        <Card>
          <CardContent className="p-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-gray-600">
                  <Filter className="h-3.5 w-3.5" /> Report Type
                </label>
                <select
                  value={filterMode}
                  onChange={(e) => setFilterMode(e.target.value as PublicFilterMode)}
                  className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none"
                >
                  <option value="all">All Time</option>
                  <option value="year">Yearly Report</option>
                  <option value="month">Monthly Report</option>
                  <option value="custom">Custom Date Range</option>
                </select>
              </div>

              {(filterMode === 'year' || filterMode === 'month') && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">Year</label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              )}

              {filterMode === 'month' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">Month</label>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none"
                  >
                    {availableMonths.length === 0 ? (
                      <option value={selectedMonth}>No approved months</option>
                    ) : (
                      availableMonths.map((m) => (
                        <option key={m} value={m}>{MONTHS[m - 1]}</option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {filterMode === 'custom' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600">From</label>
                    <input
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600">To</label>
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </>
              )}
            </div>

            <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
              Active Period: {dataset?.summary.periodLabel || 'All Time'}
            </span>
          </CardContent>
        </Card>

        {/* Summary KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 border-l-4 border-l-emerald-600">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Total Donations</p>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700">
              {formatCurrency(dataset?.summary.totalDonations || 0)}
            </p>
            <p className="mt-1 text-xs text-gray-500">{donationRows.length} approved entries</p>
          </Card>

          <Card className="p-5 border-l-4 border-l-rose-500">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Welfare Aid Distributed</p>
              <HeartHandshake className="h-4 w-4 text-rose-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-rose-600">
              {formatCurrency(dataset?.summary.totalAid || 0)}
            </p>
            <p className="mt-1 text-xs text-gray-500">{aidRows.length} approved distributions</p>
          </Card>

          <Card className="p-5 border-l-4 border-l-blue-600">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Period Closing Balance</p>
              <Wallet className="h-4 w-4 text-blue-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-blue-700">
              {formatCurrency(dataset?.summary.closingBalance || 0)}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Opening: {formatCurrency(dataset?.summary.openingBalance || 0)}
            </p>
          </Card>

          <Card className="p-5 border-l-4 border-l-purple-600">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Available Balance</p>
              <ShieldCheck className="h-4 w-4 text-purple-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-purple-700">
              {formatCurrency(dataset?.summary.currentAvailableBalance || 0)}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {dataset?.summary.totalApprovedTransactions || 0} total period txns
            </p>
          </Card>
        </section>

        {/* Income vs Expense Breakdown Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Financial Breakdown ({dataset?.summary.periodLabel || 'All Time'})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(!dataset?.monthlyBreakdown || dataset.monthlyBreakdown.length === 0) ? (
              <div className="py-10 text-center text-sm text-gray-500">
                No approved financial activity found for the selected period.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-4 text-xs text-gray-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Donations (Income)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Welfare Aid (Expense)
                  </span>
                </div>
                <div className="space-y-3">
                  {dataset.monthlyBreakdown.map((m) => (
                    <div key={m.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-gray-700">
                        <span>{m.label}</span>
                        <span>
                          <span className="text-emerald-700">{formatCurrency(m.income)}</span>
                          {' / '}
                          <span className="text-rose-600">{formatCurrency(m.expense)}</span>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all"
                            style={{ width: `${Math.max(m.income > 0 ? 3 : 0, (m.income / maxChartVal) * 100)}%` }}
                          />
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-rose-500 transition-all"
                            style={{ width: `${Math.max(m.expense > 0 ? 3 : 0, (m.expense / maxChartVal) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Approved Donations & Welfare Aid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Approved Donations ({showDetailedRows ? `${donationRows.length} entries` : 'Period Summary'})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!showDetailedRows ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900">
                  <p className="font-semibold">Total Approved Donations: {formatCurrency(dataset?.summary.totalDonations || 0)}</p>
                  <p className="text-xs text-emerald-700 mt-1">
                    Select <strong>Monthly Report</strong> or <strong>Custom Date Range</strong> to view individual donation entries.
                  </p>
                </div>
              ) : (
                <div className="table-container w-full max-w-full overflow-x-auto">
                  <table className="table text-sm">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>TX ID</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {donationRows.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="text-center text-gray-500 py-6">
                            No approved donations in this period.
                          </td>
                        </tr>
                      ) : (
                        donationRows.map((d) => (
                          <tr key={`${d.txNumber}-${d.date}`}>
                            <td>{formatDate(d.date)}</td>
                            <td className="font-mono text-xs">{d.txNumber}</td>
                            <td className="font-semibold text-emerald-700">{formatCurrency(d.income)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Approved Welfare Aid ({showDetailedRows ? `${aidRows.length} entries` : 'Period Summary'})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!showDetailedRows ? (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-sm text-rose-900">
                  <p className="font-semibold">Total Welfare Aid Distributed: {formatCurrency(dataset?.summary.totalAid || 0)}</p>
                  <p className="text-xs text-rose-700 mt-1">
                    Select <strong>Monthly Report</strong> or <strong>Custom Date Range</strong> to view individual aid entries.
                  </p>
                </div>
              ) : (
                <div className="table-container w-full max-w-full overflow-x-auto">
                  <table className="table text-sm">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Description</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {aidRows.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="text-center text-gray-500 py-6">
                            No approved welfare aid in this period.
                          </td>
                        </tr>
                      ) : (
                        aidRows.map((a) => (
                          <tr key={`${a.txNumber}-${a.date}`}>
                            <td>{formatDate(a.date)}</td>
                            <td className="max-w-[200px] truncate">{a.description}</td>
                            <td className="font-semibold text-rose-600">{formatCurrency(a.expense)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Official Public Statements */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Official Public Statements ({statements.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {statements.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center">
                No approved statements published yet.
              </p>
            ) : (
              <div className="table-container w-full max-w-full overflow-x-auto">
                <table className="table text-sm">
                  <thead>
                    <tr>
                      <th>Statement ID</th>
                      <th>Title</th>
                      <th>Period</th>
                      <th className="text-right">Document</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statements.map((st) => {
                      const pdfUrl = st.pdf_url || st.file_url || st.statement_url || st.url || '';
                      return (
                        <tr key={st.id || st.statement_number}>
                          <td className="font-mono text-xs">{st.statement_number || '-'}</td>
                          <td className="font-medium">{st.title || 'Official Statement'}</td>
                          <td>{st.period_start ? formatDate(st.period_start) : '-'}</td>
                          <td className="text-right">
                            {pdfUrl ? (
                              <a
                                href={pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-medium text-xs"
                              >
                                View PDF <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            ) : (
                              <span className="text-xs text-gray-400">Unavailable</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contact Us */}
        <section className="rounded-xl border border-gray-200 bg-white p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Contact Dast-e-Umeed Welfare</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="flex items-start gap-2.5">
              <Mail className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-gray-500">Email</p>
                <a href="mailto:dasteumeedofficial@gmail.com" className="font-medium text-gray-900 hover:text-emerald-700">
                  dasteumeedofficial@gmail.com
                </a>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Phone className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-gray-500">WhatsApp / Phone</p>
                <p className="font-medium text-gray-900">03401820187</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-gray-500">Address</p>
                <p className="font-medium text-gray-900">Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan</p>
              </div>
            </div>
          </div>
        </section>

        <AppFooter />
      </main>
    </div>
  );
}