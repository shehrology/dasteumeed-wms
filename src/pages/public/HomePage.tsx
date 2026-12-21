import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Building2,
  DollarSign,
  HeartHandshake,
  FileText,
  PieChart,
  BarChart3,
  ExternalLink,
  Mail,
  Phone,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Calendar,
  Download,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { formatCurrency, formatDate } from '../../lib/utils/helpers';
import { AppFooter } from '../../components/layout/AppFooter';
import { supabasePublic } from '../../lib/supabase/client';
import {
  buildFinancialReportDataset,
  type ReportFilterMode,
} from '../../lib/utils/financialReportEngine';

type PublicTab =
  | 'organization-info'
  | 'donations'
  | 'welfare-aid'
  | 'statements'
  | 'summary'
  | 'financial-reporting';

const TAB_PATHS: Record<PublicTab, string> = {
  'organization-info': '/organization-info',
  'donations': '/donations',
  'welfare-aid': '/welfare-aid',
  'statements': '/statements',
  'summary': '/summary',
  'financial-reporting': '/financial-reporting',
};

const TABS: { id: PublicTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'organization-info', label: 'Organization Info', icon: Building2 },
  { id: 'donations', label: 'Donations', icon: DollarSign },
  { id: 'welfare-aid', label: 'Welfare Aid', icon: HeartHandshake },
  { id: 'statements', label: 'Statements', icon: FileText },
  { id: 'summary', label: 'Summary', icon: PieChart },
  { id: 'financial-reporting', label: 'Financial Reporting', icon: BarChart3 },
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function isPublicStatement(st: any): boolean {
  const status = String(st?.status || '').toLowerCase();
  if (status !== 'approved') return false;

  const stType = String(st?.statement_type || st?.type || st?.visibility || st?.category || '').toLowerCase();
  if (stType === 'official' || stType === 'private' || stType === 'internal') return false;
  if (st?.is_public === false) return false;
  if (st?.is_public === true) return true;
  if (stType === 'public') return true;

  const url = String(st?.pdf_url || st?.file_url || st?.statement_url || st?.url || '').toLowerCase();
  if (url.includes('official-statements')) return false;
  if (url.includes('public-statements')) return true;

  const title = String(st?.title || '').toLowerCase();
  if (title.includes('official') || title.includes('private')) return false;
  return true;
}

export function HomePage() {
  const now = new Date();
  const location = useLocation();
  const pathToTab: Record<string, PublicTab> = {
    '/': 'summary',
    '/summary': 'summary',
    '/organization-info': 'organization-info',
    '/donations': 'donations',
    '/welfare-aid': 'welfare-aid',
    '/statements': 'statements',
    '/financial-reporting': 'financial-reporting',
  };
  const activeTab: PublicTab = pathToTab[location.pathname] || 'summary';
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [donations, setDonations] = useState<any[]>([]);
  const [aid, setAid] = useState<any[]>([]);
  const [statements, setStatements] = useState<any[]>([]);
  const [openingBalance, setOpeningBalance] = useState<{ balance: number; as_of_date: string | null }>({
    balance: 0,
    as_of_date: null,
  });

  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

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
          .select('*')
          .eq('status', 'approved')
          .is('deleted_at', null)
          .order('period_end', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (donRes.error) console.warn('Public donations error:', donRes.error.message);
      if (aidRes.error) console.warn('Public aid error:', aidRes.error.message);
      if (obRes.error) console.warn('Public opening_balance error:', obRes.error.message);
      if (stmtRes.error) console.warn('Public statements error:', stmtRes.error.message);

      setDonations(donRes.data || []);
      setAid(aidRes.data || []);
      setOpeningBalance(
        obRes.data
          ? { balance: Number(obRes.data.balance || 0), as_of_date: obRes.data.as_of_date || null }
          : { balance: 0, as_of_date: null }
      );
      setStatements((stmtRes.data || []).filter(isPublicStatement));
    } catch (err) {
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
    donations.forEach((d) => add(d?.received_date || d?.date || d?.created_at, d?.year));
    aid.forEach((a) => add(a?.date || a?.distribution_date || a?.created_at, a?.year));
    return Array.from(years).sort((a, b) => b - a);
  }, [donations, aid]);

  const availableMonths = useMemo(() => {
    if (selectedYear === 'all') return [];
    const yr = Number(selectedYear);
    const months = new Set<number>();
    const add = (raw?: string | null, y?: number | null, m?: number | null) => {
      const dt = raw ? new Date(raw) : null;
      const rowY = y ?? (dt && !Number.isNaN(dt.getTime()) ? dt.getFullYear() : NaN);
      const rowM = m ?? (dt && !Number.isNaN(dt.getTime()) ? dt.getMonth() + 1 : NaN);
      if (rowY === yr && rowM >= 1 && rowM <= 12) months.add(rowM);
    };
    donations.forEach((d) => add(d?.received_date || d?.date || d?.created_at, d?.year, d?.month));
    aid.forEach((a) => add(a?.date || a?.distribution_date || a?.created_at, a?.year, a?.month));
    return Array.from(months).sort((a, b) => a - b);
  }, [donations, aid, selectedYear]);

  useEffect(() => {
    if (selectedMonth !== 'all' && !availableMonths.includes(Number(selectedMonth))) {
      setSelectedMonth('all');
    }
  }, [availableMonths, selectedMonth]);

  const filterMode: ReportFilterMode =
    selectedYear === 'all' ? 'all' : selectedMonth === 'all' ? 'year' : 'month';

  const dataset = useMemo(() => {
    return buildFinancialReportDataset({
      donations,
      aid,
      openingBalanceMeta: openingBalance,
      filters: {
        mode: filterMode,
        year: selectedYear === 'all' ? now.getFullYear() : Number(selectedYear),
        month: selectedMonth === 'all' ? now.getMonth() + 1 : Number(selectedMonth),
        anchorDate: now.toISOString().slice(0, 10),
        startDate: '',
        endDate: '',
        paymentMethod: 'all',
        categoryId: 'all',
        search: '',
      },
    });
  }, [donations, aid, openingBalance, filterMode, selectedYear, selectedMonth]);

  const matchesFilter = (raw?: string | null, y?: number | null, m?: number | null) => {
    if (selectedYear === 'all') return true;
    const dt = raw ? new Date(raw) : null;
    const rowY = y ?? (dt && !Number.isNaN(dt.getTime()) ? dt.getFullYear() : NaN);
    if (rowY !== Number(selectedYear)) return false;
    if (selectedMonth === 'all') return true;
    const rowM = m ?? (dt && !Number.isNaN(dt.getTime()) ? dt.getMonth() + 1 : NaN);
    return rowM === Number(selectedMonth);
  };

  const filteredDonations = useMemo(
    () => donations.filter((d) => matchesFilter(d?.received_date || d?.date || d?.created_at, d?.year, d?.month)),
    [donations, selectedYear, selectedMonth]
  );

  const filteredAid = useMemo(
    () => aid.filter((a) => matchesFilter(a?.date || a?.distribution_date || a?.created_at, a?.year, a?.month)),
    [aid, selectedYear, selectedMonth]
  );

  const filteredStatements = useMemo(
    () => statements.filter((s) => matchesFilter(s?.period_start || s?.created_at, null, null)),
    [statements, selectedYear, selectedMonth]
  );

  const maxChartVal = useMemo(() => {
    const vals = (dataset?.monthlyBreakdown || []).flatMap((m) => [m.income, m.expense]);
    return Math.max(100, ...vals);
  }, [dataset]);

  const periodLabel =
    selectedYear === 'all'
      ? 'All Time'
      : selectedMonth === 'all'
      ? `Year ${selectedYear}`
      : `${MONTHS[Number(selectedMonth) - 1]} ${selectedYear}`;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6">
        <img src="/logo.png" alt="Dast-e-Umeed Welfare" className="h-14 w-14 rounded-full object-cover mb-4 shadow-sm" />
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700 mb-3" />
        <p className="text-sm font-medium text-gray-600">Loading verified public data...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-gray-900 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Dast-e-Umeed Welfare Logo"
              className="h-10 w-10 rounded-full object-cover border border-emerald-100 shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-gray-900 truncate">
                Dast-e-Umeed Welfare
              </h1>
              <p className="text-[11px] sm:text-xs text-gray-500 flex items-center gap-1 truncate">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                Public Transparency Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadAll(true)}
              disabled={refreshing}
            >
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-emerald-700 text-white px-3.5 py-1.5 hover:bg-emerald-800 transition-colors"
            >
              Staff Login
            </Link>
          </div>
        </div>

        {/* 6-Tab Public Navigation */}
        <div className="border-t border-gray-100 bg-white">
          <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto no-scrollbar py-1.5">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <Link
                  key={tab.id}
                  to={TAB_PATHS[tab.id]}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Year / Month Filter Bar (No Report Type dropdown) */}
        {activeTab !== 'organization-info' && (
          <Card>
            <CardContent className="p-4 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-gray-600">
                    <Calendar className="h-3.5 w-3.5" /> Year
                  </label>
                  <select
                    value={selectedYear}
                    onChange={(e) => {
                      setSelectedYear(e.target.value);
                      setSelectedMonth('all');
                    }}
                    className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="all">All Years</option>
                    {availableYears.map((y) => (
                      <option key={y} value={String(y)}>{y}</option>
                    ))}
                  </select>
                </div>

                {selectedYear !== 'all' && availableMonths.length > 0 && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600">Month</label>
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none"
                    >
                      <option value="all">All Months</option>
                      {availableMonths.map((m) => (
                        <option key={m} value={String(m)}>{MONTHS[m - 1]}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                Active Period: {periodLabel}
              </span>
            </CardContent>
          </Card>
        )}

        {/* TAB 1: ORGANIZATION INFO */}
        {activeTab === 'organization-info' && (
          <div className="space-y-6">
            <Card className="overflow-hidden">
              <div className="bg-gradient-to-r from-emerald-800 to-teal-700 p-6 sm:p-8 text-white flex flex-col sm:flex-row items-start sm:items-center gap-5">
                <img
                  src="/logo.png"
                  alt="Dast-e-Umeed Welfare"
                  className="h-20 w-20 rounded-full object-cover border-2 border-white/80 shadow-md bg-white"
                />
                <div>
                  <h2 className="text-2xl font-bold">Dast-e-Umeed Welfare</h2>
                  <p className="text-emerald-100 text-sm mt-1">
                    Village Hund, District Swabi, Khyber Pakhtunkhwa, Pakistan
                  </p>
                </div>
              </div>
              <CardContent className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
                <div className="flex items-start gap-3">
                  <Mail className="h-5 w-5 text-emerald-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Official Email</p>
                    <a href="mailto:dasteumeedofficial@gmail.com" className="font-medium text-gray-900 hover:text-emerald-700">
                      dasteumeedofficial@gmail.com
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="h-5 w-5 text-emerald-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Phone / WhatsApp</p>
                    <p className="font-medium text-gray-900">03401820187</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-emerald-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Operational Area</p>
                    <p className="font-medium text-gray-900">Village Hund, Swabi, Khyber Pakhtunkhwa</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 2: DONATIONS */}
        {activeTab === 'donations' && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="text-base">
                Approved Donations ({filteredDonations.length})
              </CardTitle>
              <span className="text-sm font-bold text-emerald-700">
                {formatCurrency(filteredDonations.reduce((sum, d) => sum + Number(d.amount || 0), 0))}
              </span>
            </CardHeader>
            <CardContent>
              <div className="table-container w-full max-w-full overflow-x-auto">
                <table className="table text-sm">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Donation ID</th>
                      <th>Date</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDonations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center text-gray-500 py-8">
                          No approved donations found for {periodLabel}.
                        </td>
                      </tr>
                    ) : (
                      filteredDonations.map((d, idx) => (
                        <tr key={d.id || idx}>
                          <td>{idx + 1}</td>
                          <td className="font-mono text-xs">{d.donation_number || '-'}</td>
                          <td>{formatDate(d.received_date || d.date || d.created_at)}</td>
                          <td className="capitalize">{d.payment_method || '-'}</td>
                          <td className="font-mono text-xs">{d.reference_number || '-'}</td>
                          <td className="text-right font-semibold text-emerald-700">
                            {formatCurrency(Number(d.amount || 0))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 3: WELFARE AID */}
        {activeTab === 'welfare-aid' && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="text-base">
                Approved Welfare Aid ({filteredAid.length})
              </CardTitle>
              <span className="text-sm font-bold text-rose-600">
                {formatCurrency(filteredAid.reduce((sum, a) => sum + Number(a.amount || 0), 0))}
              </span>
            </CardHeader>
            <CardContent>
              <div className="table-container w-full max-w-full overflow-x-auto">
                <table className="table text-sm">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Aid ID</th>
                      <th>Date</th>
                      <th>Description</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAid.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center text-gray-500 py-8">
                          No approved welfare aid found for {periodLabel}.
                        </td>
                      </tr>
                    ) : (
                      filteredAid.map((a, idx) => (
                        <tr key={a.id || idx}>
                          <td>{idx + 1}</td>
                          <td className="font-mono text-xs">{a.aid_number || '-'}</td>
                          <td>{formatDate(a.date || a.distribution_date || a.created_at)}</td>
                          <td className="max-w-xs truncate">{a.description || a.note || '-'}</td>
                          <td className="text-right font-semibold text-rose-600">
                            {formatCurrency(Number(a.amount || 0))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 4: PUBLIC STATEMENTS ONLY */}
        {activeTab === 'statements' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Public Statements ({filteredStatements.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {filteredStatements.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  No public statements published for {periodLabel}.
                </p>
              ) : (
                <div className="table-container w-full max-w-full overflow-x-auto">
                  <table className="table text-sm">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Statement ID</th>
                        <th>Title</th>
                        <th>Period</th>
                        <th className="text-right">PDF</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStatements.map((st, idx) => {
                        const pdfUrl = st.pdf_url || st.file_url || st.statement_url || st.url || '';
                        return (
                          <tr key={st.id || st.statement_number || idx}>
                            <td>{idx + 1}</td>
                            <td className="font-mono text-xs">{st.statement_number || '-'}</td>
                            <td className="font-medium">{st.title || 'Public Statement'}</td>
                            <td>
                              {st.period_start ? formatDate(st.period_start) : '-'}
                              {st.period_end ? ` - ${formatDate(st.period_end)}` : ''}
                            </td>
                            <td className="text-right">
                              {pdfUrl ? (
                                <div className="inline-flex items-center gap-3">
                                  <a
                                    href={pdfUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-medium text-xs"
                                  >
                                    View <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                  <a
                                    href={pdfUrl}
                                    download
                                    className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium text-xs"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                  </a>
                                </div>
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
        )}

        {/* TAB 5: SUMMARY */}
        {activeTab === 'summary' && (
          <div className="space-y-6">
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-5 border-l-4 border-l-emerald-600">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Total Donations</p>
                <p className="mt-2 text-2xl font-bold text-emerald-700">
                  {formatCurrency(dataset.summary.totalDonations)}
                </p>
                <p className="mt-1 text-xs text-gray-500">{filteredDonations.length} approved entries</p>
              </Card>
              <Card className="p-5 border-l-4 border-l-rose-500">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Welfare Aid</p>
                <p className="mt-2 text-2xl font-bold text-rose-600">
                  {formatCurrency(dataset.summary.totalAid)}
                </p>
                <p className="mt-1 text-xs text-gray-500">{filteredAid.length} approved entries</p>
              </Card>
              <Card className="p-5 border-l-4 border-l-blue-600">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Closing Balance</p>
                <p className="mt-2 text-2xl font-bold text-blue-700">
                  {formatCurrency(dataset.summary.closingBalance)}
                </p>
                <p className="mt-1 text-xs text-gray-500">Opening: {formatCurrency(dataset.summary.openingBalance)}</p>
              </Card>
              <Card className="p-5 border-l-4 border-l-purple-600">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Public Statements</p>
                <p className="mt-2 text-2xl font-bold text-purple-700">{filteredStatements.length}</p>
                <p className="mt-1 text-xs text-gray-500">Published PDF reports</p>
              </Card>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Recent Approved Donations</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="table-container w-full max-w-full overflow-x-auto">
                    <table className="table text-sm">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>ID</th>
                          <th className="text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredDonations.slice(0, 5).map((d, i) => (
                          <tr key={d.id || i}>
                            <td>{formatDate(d.received_date || d.date || d.created_at)}</td>
                            <td className="font-mono text-xs">{d.donation_number || '-'}</td>
                            <td className="text-right font-semibold text-emerald-700">{formatCurrency(Number(d.amount || 0))}</td>
                          </tr>
                        ))}
                        {filteredDonations.length === 0 && (
                          <tr><td colSpan={3} className="text-center text-gray-500 py-4">No records</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Recent Welfare Aid</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="table-container w-full max-w-full overflow-x-auto">
                    <table className="table text-sm">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Description</th>
                          <th className="text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAid.slice(0, 5).map((a, i) => (
                          <tr key={a.id || i}>
                            <td>{formatDate(a.date || a.distribution_date || a.created_at)}</td>
                            <td className="max-w-[180px] truncate">{a.description || a.note || '-'}</td>
                            <td className="text-right font-semibold text-rose-600">{formatCurrency(Number(a.amount || 0))}</td>
                          </tr>
                        ))}
                        {filteredAid.length === 0 && (
                          <tr><td colSpan={3} className="text-center text-gray-500 py-4">No records</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* TAB 6: FINANCIAL REPORTING */}
        {activeTab === 'financial-reporting' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Income vs Welfare Aid ({periodLabel})</CardTitle>
              </CardHeader>
              <CardContent>
                {dataset.monthlyBreakdown.length === 0 ? (
                  <p className="text-sm text-gray-500 py-6 text-center">No approved activity for this period.</p>
                ) : (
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
                              className="h-full rounded-full bg-emerald-600"
                              style={{ width: `${Math.max(m.income > 0 ? 3 : 0, (m.income / maxChartVal) * 100)}%` }}
                            />
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-rose-500"
                              style={{ width: `${Math.max(m.expense > 0 ? 3 : 0, (m.expense / maxChartVal) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Balance Reconciliation ({periodLabel})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm max-w-md">
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-gray-600">Opening Balance</span>
                  <span className="font-semibold">{formatCurrency(dataset.summary.openingBalance)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-emerald-700">+ Approved Donations</span>
                  <span className="font-semibold text-emerald-700">{formatCurrency(dataset.summary.totalDonations)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-gray-100">
                  <span className="text-rose-600">- Approved Welfare Aid</span>
                  <span className="font-semibold text-rose-600">{formatCurrency(dataset.summary.totalAid)}</span>
                </div>
                <div className="flex justify-between py-2 text-base font-bold bg-slate-50 px-3 rounded-lg">
                  <span>Closing Balance</span>
                  <span className="text-blue-700">{formatCurrency(dataset.summary.closingBalance)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-6">
        <AppFooter />
      </div>
    </div>
  );
}