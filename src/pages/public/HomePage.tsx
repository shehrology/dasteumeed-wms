import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Building2,
  Calendar,
  Check,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Globe,
  HeartHandshake,
  Landmark,
  Phone,
  PieChart,
  RefreshCw,
  Share2,
  ShieldCheck,
  TrendingUp,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { formatCurrency, formatDate } from '../../lib/utils/helpers';
import { AppFooter } from '../../components/layout/AppFooter';
import { STORAGE_BUCKETS, supabasePublic } from '../../lib/supabase/client';
import {
  buildFinancialReportDataset,
  type ReportFilterMode,
} from '../../lib/utils/financialReportEngine';
import { generateFinancialAuditPdf } from '../../lib/utils/financialAuditPdf';
import { exportFinancialAuditExcel } from '../../lib/utils/financialAuditExcel';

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
  { id: 'summary', label: 'Summary', icon: PieChart },
  { id: 'organization-info', label: 'Organization Info', icon: Building2 },
  { id: 'donations', label: 'Donations', icon: DollarSign },
  { id: 'welfare-aid', label: 'Welfare Aid', icon: HeartHandshake },
  { id: 'statements', label: 'Statements', icon: FileText },
  { id: 'financial-reporting', label: 'Financial Reporting', icon: BarChart3 },
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type SectionTheme = 'emerald' | 'blue' | 'purple' | 'amber' | 'rose';
type SectionIcon = 'building' | 'contact' | 'social' | 'bank' | 'document' | 'globe';

interface OrgField {
  id: string;
  label: string;
  value: string;
}

interface OrgSection {
  id: string;
  title: string;
  description?: string;
  theme?: SectionTheme;
  icon?: SectionIcon;
  fields: OrgField[];
}

const DEFAULT_ORG_SECTIONS: OrgSection[] = [
  {
    id: 'general-info',
    title: 'General Organization Details',
    description: 'Core identity, mission, and Social Welfare registration info.',
    theme: 'emerald',
    icon: 'building',
    fields: [
      { id: 'org-name', label: 'Organization Name', value: 'Dast-e-Umeed Welfare' },
      { id: 'org-area', label: 'Operational Area', value: 'Swabi, Khyber Pakhtunkhwa, Pakistan' },
      { id: 'org-reg', label: 'Registration Status', value: 'In Progress — Social Welfare Department' },
      { id: 'org-mission', label: 'Mission', value: 'Providing ration and food assistance to deserving families with full financial transparency.' },
    ],
  },
  {
    id: 'contact-info',
    title: 'Contact & Office Details',
    description: 'Official channels for donors, volunteers, and beneficiaries.',
    theme: 'blue',
    icon: 'contact',
    fields: [
      { id: 'org-email', label: 'Official Email', value: 'dasteumeedofficial@gmail.com' },
      { id: 'org-phone', label: 'Phone / WhatsApp', value: '03401820187' },
      { id: 'org-address', label: 'Office Address', value: 'Village Hund, Swabi, KPK, Pakistan' },
      { id: 'org-hours', label: 'Office Hours', value: 'Mon – Sat, 9:00 AM – 5:00 PM' },
    ],
  },
];

const THEME_MAP: Record<SectionTheme, { border: string; iconBg: string; topBar: string; headerBg: string }> = {
  emerald: { border: 'border-emerald-200/80', iconBg: 'bg-emerald-100 text-emerald-700', topBar: 'bg-emerald-500', headerBg: 'bg-emerald-50/40' },
  blue: { border: 'border-blue-200/80', iconBg: 'bg-blue-100 text-blue-700', topBar: 'bg-blue-500', headerBg: 'bg-blue-50/40' },
  purple: { border: 'border-purple-200/80', iconBg: 'bg-purple-100 text-purple-700', topBar: 'bg-purple-500', headerBg: 'bg-purple-50/40' },
  amber: { border: 'border-amber-200/80', iconBg: 'bg-amber-100 text-amber-700', topBar: 'bg-amber-500', headerBg: 'bg-amber-50/40' },
  rose: { border: 'border-rose-200/80', iconBg: 'bg-rose-100 text-rose-700', topBar: 'bg-rose-500', headerBg: 'bg-rose-50/40' },
};

function renderOrgIcon(icon?: SectionIcon) {
  switch (icon) {
    case 'contact': return <Phone className="h-4 w-4" />;
    case 'social': return <Share2 className="h-4 w-4" />;
    case 'bank': return <Landmark className="h-4 w-4" />;
    case 'globe': return <Globe className="h-4 w-4" />;
    case 'document': return <FileText className="h-4 w-4" />;
    default: return <Building2 className="h-4 w-4" />;
  }
}

function isUrl(val: string): boolean {
  const v = val.trim();
  return /^https?:\/\/\S+/i.test(v) || /^www\.\S+/i.test(v);
}

function normalizeUrl(val: string): string {
  const v = val.trim();
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

function isPublicStatement(st: any): boolean {
  const status = String(st?.status || '').toLowerCase();
  if (status !== 'approved') return false;
  const stType = String(st?.statement_type || st?.type || st?.visibility || st?.category || '').toLowerCase();
  if (stType === 'official' || stType === 'private' || stType === 'internal') return false;
  if (st?.is_public === false) return false;
  if (st?.is_public === true || stType === 'public') return true;
  const url = String(st?.pdf_url || st?.file_url || st?.statement_url || st?.url || '').toLowerCase();
  if (url.includes('official-statements')) return false;
  if (url.includes('public-statements')) return true;
  const title = String(st?.title || '').toLowerCase();
  if (title.includes('official') || title.includes('private')) return false;
  return true;
}

async function resolveStorageUrl(bucket: string, rawPath?: string | null): Promise<string | null> {
  if (!rawPath) return null;
  const trimmed = String(rawPath).trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  try {
    const { data, error } = await supabasePublic.storage.from(bucket).createSignedUrl(trimmed, 3600);
    if (!error && data?.signedUrl) return data.signedUrl;
  } catch {
    /* fallback below */
  }
  const { data: pub } = supabasePublic.storage.from(bucket).getPublicUrl(trimmed);
  return pub?.publicUrl || null;
}

async function forcePdfDownload(url: string, filename: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Fetch failed');
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    const safe = String(filename || 'statement').replace(/[\\/:*?"<>|]+/g, '_');
    a.download = safe.toLowerCase().endsWith('.pdf') ? safe : `${safe}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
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
  const [orgSections, setOrgSections] = useState<OrgSection[]>(DEFAULT_ORG_SECTIONS);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openingBalance, setOpeningBalance] = useState<{ balance: number; as_of_date: string | null }>({
    balance: 0,
    as_of_date: null,
  });

  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  // Welfare Aid Proof Modal
  const [selectedAid, setSelectedAid] = useState<any | null>(null);
  const [proofUrls, setProofUrls] = useState<{ label: string; url: string }[]>([]);
  const [proofLoading, setProofLoading] = useState(false);

  // Statements PDF action state
  const [openingPdfId, setOpeningPdfId] = useState<string | null>(null);

  const loadAll = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [donRes, aidRes, obRes, stmtRes, orgRes] = await Promise.all([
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
        supabasePublic
          .from('config_settings')
          .select('value')
          .eq('category', 'organization_info')
          .eq('key', 'sections_json')
          .maybeSingle(),
      ]);

      setDonations(donRes.data || []);
      setAid(aidRes.data || []);
      setOpeningBalance(
        obRes.data
          ? { balance: Number(obRes.data.balance || 0), as_of_date: obRes.data.as_of_date || null }
          : { balance: 0, as_of_date: null }
      );
      setStatements((stmtRes.data || []).filter(isPublicStatement));

      if (!orgRes.error && orgRes.data?.value) {
        try {
          const parsed = typeof orgRes.data.value === 'string' ? JSON.parse(orgRes.data.value) : orgRes.data.value;
          if (Array.isArray(parsed) && parsed.length > 0) {
            setOrgSections(parsed as OrgSection[]);
          }
        } catch {
          /* keep defaults */
        }
      }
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

  const handleOpenProof = async (row: any) => {
    setSelectedAid(row);
    setProofUrls([]);
    setProofLoading(true);
    try {
      const results: { label: string; url: string }[] = [];
      const receiptPath = row.receipt_url || row.receipt_image_url || row.receipt_path;
      if (receiptPath) {
        const u = await resolveStorageUrl(STORAGE_BUCKETS.AID_RECEIPTS, receiptPath);
        if (u) results.push({ label: 'Receipt Proof', url: u });
      }
      const photoCandidates = [
        ...(Array.isArray(row.photo_urls) ? row.photo_urls : []),
        ...(Array.isArray(row.images) ? row.images : []),
        row.photo_url,
        row.image_url,
        row.proof_url,
      ].filter(Boolean);

      for (let i = 0; i < photoCandidates.length; i++) {
        const u = await resolveStorageUrl(STORAGE_BUCKETS.AID_PHOTOS, photoCandidates[i]);
        if (u) results.push({ label: `Distribution Photo ${i + 1}`, url: u });
      }
      setProofUrls(results);
    } finally {
      setProofLoading(false);
    }
  };

  const handleStatementPdf = async (st: any, mode: 'view' | 'download') => {
    const id = String(st.id || st.statement_number || 'st');
    const rawPath = st.file_url || st.pdf_url || st.statement_url || st.url;
    if (!rawPath) {
      alert('No PDF file attached to this statement.');
      return;
    }
    setOpeningPdfId(id);
    try {
      const resolved = await resolveStorageUrl(STORAGE_BUCKETS.PUBLIC_STATEMENTS, rawPath);
      if (!resolved) {
        alert('Unable to access this PDF right now.');
        return;
      }
      if (mode === 'view') {
        window.open(resolved, '_blank', 'noopener,noreferrer');
      } else {
        await forcePdfDownload(resolved, `${st.statement_number || st.title || 'statement'}.pdf`);
      }
    } finally {
      setOpeningPdfId(null);
    }
  };

  const handleCopy = async (id: string, value: string) => {
    if (!value.trim()) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      /* ignore */
    }
  };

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

  const missionText = useMemo(() => {
    for (const sec of orgSections) {
      const f = sec?.fields?.find((x) => x?.id === 'org-mission' || /mission/i.test(x?.label || ''));
      if (f?.value?.trim()) return f.value.trim();
    }
    return 'Providing ration and food assistance to deserving families with full financial transparency.';
  }, [orgSections]);

  const periodLabel =
    selectedYear === 'all'
      ? 'All Time'
      : selectedMonth === 'all'
      ? `Year ${selectedYear}`
      : `${MONTHS[Number(selectedMonth) - 1]} ${selectedYear}`;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-emerald-950 p-6">
        <div className="relative mb-6">
          <div className="absolute -inset-2 rounded-full bg-[#C9A24B]/20 blur-md animate-pulse" />
          <img
            src="/logo.png"
            alt="Dast-e-Umeed Welfare"
            className="relative h-20 w-20 rounded-full object-cover bg-white p-1 ring-2 ring-[#C9A24B]/70 shadow-xl"
          />
        </div>
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-800 border-t-[#C9A24B] mb-4" />
        <p className="text-sm font-semibold tracking-wide text-emerald-100">Loading verified public data...</p>
        <p className="mt-1 text-xs text-emerald-300/70">Dast-e-Umeed Welfare Transparency Portal</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7F4] text-gray-900 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 shadow-lg shadow-emerald-950/10">
        <div className="h-1 w-full bg-gradient-to-r from-emerald-800 via-[#C9A24B] to-emerald-800" />
        <div className="bg-emerald-950 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/logo.png"
                alt="Dast-e-Umeed Welfare Logo"
                className="h-11 w-11 rounded-full object-cover bg-white p-0.5 ring-2 ring-[#C9A24B]/70 shadow-md shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                  Dast-e-Umeed Welfare
                </h1>
                <p className="text-[11px] sm:text-xs text-emerald-200/80 flex items-center gap-1.5 truncate">
                  <BadgeCheck className="h-3.5 w-3.5 text-[#C9A24B] shrink-0" />
                  Public Transparency Portal
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void loadAll(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs sm:text-sm font-medium text-emerald-50 hover:bg-white/10 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-lg bg-[#C9A24B] px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-emerald-950 shadow-sm hover:bg-[#D9B25E] transition-colors"
              >
                Staff Login
              </Link>
            </div>
          </div>

          {/* 6-Tab Navigation with Real URLs */}
          <div className="bg-emerald-900/60 border-t border-white/10">
            <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto no-scrollbar">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <Link
                    key={tab.id}
                    to={TAB_PATHS[tab.id]}
                    className={`relative inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors ${
                      isActive
                        ? 'text-[#E8C97A]'
                        : 'text-emerald-100/70 hover:text-white'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#E8C97A]' : ''}`} />
                    {tab.label}
                    {isActive && (
                      <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#C9A24B]" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 shadow-sm">
            {error}
          </div>
        )}

        {/* Year / Month Filter Bar */}
        {activeTab !== 'organization-info' && (
          <Card className="border-emerald-900/10 shadow-sm">
            <CardContent className="p-4 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-gray-600">
                    <Calendar className="h-3.5 w-3.5 text-emerald-700" /> Year
                  </label>
                  <select
                    value={selectedYear}
                    onChange={(e) => {
                      setSelectedYear(e.target.value);
                      setSelectedMonth('all');
                    }}
                    className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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
                      className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    >
                      <option value="all">All Months</option>
                      {availableMonths.map((m) => (
                        <option key={m} value={String(m)}>{MONTHS[m - 1]}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <span className="inline-flex items-center rounded-full bg-emerald-950 px-3.5 py-1.5 text-xs font-semibold text-[#E8C97A] shadow-sm">
                Active Period: {periodLabel}
              </span>
            </CardContent>
          </Card>
        )}

        {/* TAB 1: SUMMARY */}
        {activeTab === 'summary' && (
          <div className="space-y-6">
            {/* Mission Hero */}
            <section className="relative overflow-hidden rounded-3xl bg-emerald-950 text-white shadow-xl">
              <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#C9A24B]/10 blur-2xl" />
              <div className="pointer-events-none absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-emerald-500/10 blur-xl" />
              <div className="relative p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center gap-8">
                <div className="flex-1 min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A24B]/40 bg-[#C9A24B]/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#E8C97A] uppercase">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    100% Transparent Public Records
                  </span>
                  <h2 className="mt-4 text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight tracking-tight">
                    Every Rupee, <span className="text-[#E8C97A]">Publicly Accounted For</span>
                  </h2>
                  <p className="mt-3 max-w-2xl text-sm sm:text-base text-emerald-100/85 leading-relaxed">
                    {missionText}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-2.5">
                    <Link
                      to="/donations"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-950 shadow hover:bg-emerald-50 transition-colors"
                    >
                      <DollarSign className="h-4 w-4" /> View Donations <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      to="/welfare-aid"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/5 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                    >
                      <HeartHandshake className="h-4 w-4" /> Welfare Aid <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      to="/financial-reporting"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A24B]/50 bg-[#C9A24B]/10 px-4 py-2 text-sm font-semibold text-[#E8C97A] hover:bg-[#C9A24B]/20 transition-colors"
                    >
                      <BarChart3 className="h-4 w-4" /> Financial Reports <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
                <div className="hidden lg:block shrink-0">
                  <div className="relative">
                    <div className="absolute -inset-3 rounded-full bg-[#C9A24B]/15 blur-lg" />
                    <img
                      src="/logo.png"
                      alt="Dast-e-Umeed Welfare"
                      className="relative h-40 w-40 rounded-full object-cover bg-white p-1.5 ring-4 ring-[#C9A24B]/50 shadow-2xl"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* KPI Stat Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="group relative overflow-hidden rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-600 to-emerald-400" />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Total Donations</p>
                    <p className="mt-2 text-2xl font-bold text-emerald-700 break-words">{formatCurrency(dataset.summary.totalDonations)}</p>
                    <p className="mt-1 text-xs text-gray-500">{filteredDonations.length} approved entries</p>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                </div>
              </Card>

              <Card className="group relative overflow-hidden rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-500 to-rose-400" />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Welfare Aid</p>
                    <p className="mt-2 text-2xl font-bold text-rose-600 break-words">{formatCurrency(dataset.summary.totalAid)}</p>
                    <p className="mt-1 text-xs text-gray-500">{filteredAid.length} approved entries</p>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                    <HeartHandshake className="h-5 w-5" />
                  </div>
                </div>
              </Card>

              <Card className="group relative overflow-hidden rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 to-blue-400" />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Closing Balance</p>
                    <p className="mt-2 text-2xl font-bold text-blue-700 break-words">{formatCurrency(dataset.summary.closingBalance)}</p>
                    <p className="mt-1 text-xs text-gray-500">Opening: {formatCurrency(dataset.summary.openingBalance)}</p>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <Wallet className="h-5 w-5" />
                  </div>
                </div>
              </Card>

              <Card className="group relative overflow-hidden rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-purple-600 to-purple-400" />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Public Statements</p>
                    <p className="mt-2 text-2xl font-bold text-purple-700">{filteredStatements.length}</p>
                    <p className="mt-1 text-xs text-gray-500">Published PDF reports</p>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-700 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                    <FileText className="h-5 w-5" />
                  </div>
                </div>
              </Card>
            </section>

            {/* Recent Records */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="rounded-2xl border-emerald-900/10 shadow-sm overflow-hidden">
                <CardHeader className="border-b border-gray-100 bg-white">
                  <CardTitle className="text-base flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                      <TrendingUp className="h-4 w-4" />
                    </span>
                    Recent Approved Donations
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="table-container w-full max-w-full overflow-x-auto">
                    <table className="table text-sm">
                      <thead><tr><th>Date</th><th>ID</th><th className="text-right">Amount</th></tr></thead>
                      <tbody>
                        {filteredDonations.slice(0, 5).map((d, i) => (
                          <tr key={d.id || i}>
                            <td className="whitespace-nowrap">{formatDate(d.received_date || d.date || d.created_at)}</td>
                            <td className="font-mono text-xs">{d.donation_number || '-'}</td>
                            <td className="text-right font-semibold text-emerald-700">{formatCurrency(Number(d.amount || 0))}</td>
                          </tr>
                        ))}
                        {filteredDonations.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-6">No records for {periodLabel}</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-emerald-900/10 shadow-sm overflow-hidden">
                <CardHeader className="border-b border-gray-100 bg-white">
                  <CardTitle className="text-base flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                      <HeartHandshake className="h-4 w-4" />
                    </span>
                    Recent Welfare Aid
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="table-container w-full max-w-full overflow-x-auto">
                    <table className="table text-sm">
                      <thead><tr><th>Date</th><th>Description</th><th className="text-right">Amount</th></tr></thead>
                      <tbody>
                        {filteredAid.slice(0, 5).map((a, i) => (
                          <tr key={a.id || i}>
                            <td className="whitespace-nowrap">{formatDate(a.date || a.distribution_date || a.created_at)}</td>
                            <td className="max-w-[180px] truncate">{a.description || a.note || '-'}</td>
                            <td className="text-right font-semibold text-rose-600">{formatCurrency(Number(a.amount || 0))}</td>
                          </tr>
                        ))}
                        {filteredAid.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500 py-6">No records for {periodLabel}</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* TAB 2: ORGANIZATION INFO (Synced with config_settings) */}
        {activeTab === 'organization-info' && (
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-800 p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-[#C9A24B]/15 blur-2xl" />
              <img
                src="/logo.png"
                alt="Dast-e-Umeed Welfare"
                className="relative h-20 w-20 rounded-full object-cover bg-white p-1 ring-4 ring-[#C9A24B]/60 shadow-xl shrink-0"
              />
              <div className="relative">
                <h2 className="text-2xl font-bold tracking-tight">Organization Info</h2>
                <p className="mt-1 text-sm text-emerald-100/85 max-w-2xl">
                  Official Dast-e-Umeed Welfare profile, contacts, social links, and verified donation accounts.
                </p>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {orgSections.map((sec, idx) => {
                const themeKey: SectionTheme =
                  sec.theme && THEME_MAP[sec.theme]
                    ? sec.theme
                    : (['emerald', 'blue', 'purple', 'amber', 'rose'][idx % 5] as SectionTheme);
                const t = THEME_MAP[themeKey];
                return (
                  <Card key={sec.id} className={`flex flex-col overflow-hidden rounded-2xl border shadow-sm transition-shadow hover:shadow-md ${t.border}`}>
                    <div className={`h-1.5 w-full ${t.topBar}`} />
                    <CardHeader className={`border-b border-gray-100 ${t.headerBg} pb-4`}>
                      <div className="flex items-start gap-3">
                        <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${t.iconBg}`}>
                          {renderOrgIcon(sec.icon)}
                        </div>
                        <div>
                          <CardTitle className="text-base font-bold text-gray-900">{sec.title}</CardTitle>
                          {sec.description && <p className="mt-0.5 text-xs text-gray-600">{sec.description}</p>}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 bg-white p-5 space-y-3">
                      {sec.fields.map((f) => {
                        const val = (f.value || '').trim();
                        const linkable = val && isUrl(val);
                        return (
                          <div
                            key={f.id}
                            className="flex flex-col gap-1 rounded-xl border border-gray-100 bg-gray-50/70 px-3.5 py-2.5 transition-colors hover:border-emerald-200 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{f.label}</p>
                              {val ? (
                                linkable ? (
                                  <a
                                    href={normalizeUrl(val)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800 hover:underline break-all"
                                  >
                                    {val} <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                  </a>
                                ) : (
                                  <p className="mt-0.5 text-sm font-medium text-gray-900 break-words">{val}</p>
                                )
                              ) : (
                                <p className="mt-0.5 text-xs italic text-gray-400">Not available</p>
                              )}
                            </div>
                            {val && (
                              <button
                                type="button"
                                onClick={() => void handleCopy(f.id, val)}
                                title="Copy value"
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                              >
                                {copiedId === f.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: DONATIONS */}
        {activeTab === 'donations' && (
          <Card className="rounded-2xl border-emerald-900/10 shadow-sm overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-gray-100 bg-white">
              <CardTitle className="text-base flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                  <DollarSign className="h-4 w-4" />
                </span>
                Approved Donations ({filteredDonations.length})
              </CardTitle>
              <span className="rounded-full bg-emerald-950 px-3.5 py-1.5 text-sm font-bold text-[#E8C97A] shadow-sm">
                {formatCurrency(filteredDonations.reduce((sum, d) => sum + Number(d.amount || 0), 0))}
              </span>
            </CardHeader>
            <CardContent className="p-0">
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
                      <tr><td colSpan={6} className="text-center text-gray-500 py-10">No approved donations found for {periodLabel}.</td></tr>
                    ) : (
                      filteredDonations.map((d, idx) => (
                        <tr key={d.id || idx}>
                          <td className="text-gray-400">{idx + 1}</td>
                          <td className="font-mono text-xs">{d.donation_number || '-'}</td>
                          <td className="whitespace-nowrap">{formatDate(d.received_date || d.date || d.created_at)}</td>
                          <td className="capitalize">{d.payment_method || '-'}</td>
                          <td className="font-mono text-xs">{d.reference_number || '-'}</td>
                          <td className="text-right font-semibold text-emerald-700">{formatCurrency(Number(d.amount || 0))}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 4: WELFARE AID WITH PROOF MODAL */}
        {activeTab === 'welfare-aid' && (
          <Card className="rounded-2xl border-emerald-900/10 shadow-sm overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-gray-100 bg-white">
              <CardTitle className="text-base flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                  <HeartHandshake className="h-4 w-4" />
                </span>
                Approved Welfare Aid ({filteredAid.length})
              </CardTitle>
              <span className="rounded-full bg-rose-600 px-3.5 py-1.5 text-sm font-bold text-white shadow-sm">
                {formatCurrency(filteredAid.reduce((sum, a) => sum + Number(a.amount || 0), 0))}
              </span>
            </CardHeader>
            <CardContent className="p-0">
              <div className="table-container w-full max-w-full overflow-x-auto">
                <table className="table text-sm">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Aid ID</th>
                      <th>Date</th>
                      <th>Description</th>
                      <th>Delivery Person</th>
                      <th className="text-right">Amount</th>
                      <th className="text-right">Proof</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAid.length === 0 ? (
                      <tr><td colSpan={7} className="text-center text-gray-500 py-10">No approved welfare aid found for {periodLabel}.</td></tr>
                    ) : (
                      filteredAid.map((a, idx) => (
                        <tr key={a.id || idx}>
                          <td className="text-gray-400">{idx + 1}</td>
                          <td className="font-mono text-xs">{a.aid_number || '-'}</td>
                          <td className="whitespace-nowrap">{formatDate(a.date || a.distribution_date || a.created_at)}</td>
                          <td className="max-w-xs truncate">{a.description || a.note || '-'}</td>
                          <td>{a.delivery_person_name || a.delivery_person || a.distributed_by || '-'}</td>
                          <td className="text-right font-semibold text-rose-600">{formatCurrency(Number(a.amount || 0))}</td>
                          <td className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void handleOpenProof(a)}
                              className="h-7 px-2.5 text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                            >
                              <Eye className="h-3.5 w-3.5 mr-1" /> Proof
                            </Button>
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

        {/* TAB 5: PUBLIC STATEMENTS ONLY */}
        {activeTab === 'statements' && (
          <Card className="rounded-2xl border-emerald-900/10 shadow-sm overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-gray-100 bg-white">
              <CardTitle className="text-base flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-100 text-purple-700">
                  <FileText className="h-4 w-4" />
                </span>
                Public Statements ({filteredStatements.length})
              </CardTitle>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 border border-purple-200 px-3 py-1 text-xs font-semibold text-purple-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Official records only
              </span>
            </CardHeader>
            <CardContent className="p-0">
              {filteredStatements.length === 0 ? (
                <p className="text-sm text-gray-500 py-10 text-center">No public statements published for {periodLabel}.</p>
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
                        const rowId = String(st.id || st.statement_number || idx);
                        const hasFile = Boolean(st.file_url || st.pdf_url || st.statement_url || st.url);
                        const busy = openingPdfId === rowId;
                        return (
                          <tr key={rowId}>
                            <td className="text-gray-400">{idx + 1}</td>
                            <td className="font-mono text-xs">{st.statement_number || '-'}</td>
                            <td className="font-medium">{st.title || 'Public Statement'}</td>
                            <td className="whitespace-nowrap">
                              {st.period_start ? formatDate(st.period_start) : '-'}
                              {st.period_end ? ` - ${formatDate(st.period_end)}` : ''}
                            </td>
                            <td className="text-right">
                              {hasFile ? (
                                <div className="inline-flex items-center gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() => void handleStatementPdf(st, 'view')}
                                    className="h-7 px-2.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                                  >
                                    {busy ? (
                                      <RefreshCw className="h-3.5 w-3.5 mr-1 animate-spin" />
                                    ) : (
                                      <ExternalLink className="h-3.5 w-3.5 mr-1" />
                                    )}
                                    View
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() => void handleStatementPdf(st, 'download')}
                                    title="Download PDF"
                                    className="h-7 px-2 text-xs text-blue-700 border-blue-200 hover:bg-blue-50"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                  </Button>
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

        {/* TAB 6: FINANCIAL REPORTING */}
        {activeTab === 'financial-reporting' && (
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-800 p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
              <div className="pointer-events-none absolute -left-10 -bottom-10 h-48 w-48 rounded-full bg-[#C9A24B]/15 blur-2xl" />
              <div className="relative">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C9A24B]/20 text-[#E8C97A]">
                    <BarChart3 className="h-5 w-5" />
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Financial Reporting</h2>
                </div>
                <p className="mt-2 text-sm text-emerald-100/85 max-w-xl">
                  Approved organizational audit, balance reconciliation, monthly charts, and one-click PDF &amp; Excel exports.
                </p>
              </div>
              <div className="relative flex flex-wrap items-center gap-2.5">
                <Button
                  size="sm"
                  onClick={() => void generateFinancialAuditPdf(dataset)}
                  className="bg-white text-emerald-950 hover:bg-emerald-50 shadow"
                >
                  <FileText className="h-4 w-4 mr-1.5" /> PDF Audit Report
                </Button>
                <Button
                  size="sm"
                  onClick={() => void exportFinancialAuditExcel(dataset)}
                  className="bg-[#C9A24B] text-emerald-950 hover:bg-[#D9B25E] shadow border border-[#E8C97A]/40"
                >
                  <FileSpreadsheet className="h-4 w-4 mr-1.5" /> Excel Report
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2 rounded-2xl border-emerald-900/10 shadow-sm overflow-hidden">
                <CardHeader className="border-b border-gray-100 bg-white">
                  <CardTitle className="text-base">Monthly Donations vs Welfare Aid ({periodLabel})</CardTitle>
                  <div className="mt-2 flex items-center gap-4 text-xs font-medium text-gray-600">
                    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Donations</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Welfare Aid</span>
                  </div>
                </CardHeader>
                <CardContent>
                  {dataset.monthlyBreakdown.length === 0 ? (
                    <p className="text-sm text-gray-500 py-10 text-center">No approved activity for this period.</p>
                  ) : (
                    <div className="space-y-4">
                      {dataset.monthlyBreakdown.map((m) => (
                        <div key={m.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                            <span>{m.label}</span>
                            <span>
                              <span className="text-emerald-700">{formatCurrency(m.income)}</span>
                              <span className="mx-1.5 text-gray-300">/</span>
                              <span className="text-rose-600">{formatCurrency(m.expense)}</span>
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="h-3 w-full rounded-full bg-gray-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-emerald-700 to-emerald-500 transition-all duration-500"
                                style={{ width: `${Math.max(m.income > 0 ? 3 : 0, (m.income / maxChartVal) * 100)}%` }}
                              />
                            </div>
                            <div className="h-3 w-full rounded-full bg-gray-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-500"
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

              <Card className="rounded-2xl border-emerald-900/10 shadow-sm overflow-hidden">
                <CardHeader className="border-b border-gray-100 bg-white">
                  <CardTitle className="text-base flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                      <Landmark className="h-4 w-4" />
                    </span>
                    Balance Sheet Reconciliation
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-sm pt-5">
                  <div className="flex justify-between py-2.5 border-b border-gray-100">
                    <span className="text-gray-600">Opening Balance</span>
                    <span className="font-semibold">{formatCurrency(dataset.summary.openingBalance)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-gray-100">
                    <span className="text-emerald-700 font-medium">+ Approved Donations</span>
                    <span className="font-semibold text-emerald-700">{formatCurrency(dataset.summary.totalDonations)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-gray-100">
                    <span className="text-rose-600 font-medium">- Approved Welfare Aid</span>
                    <span className="font-semibold text-rose-600">{formatCurrency(dataset.summary.totalAid)}</span>
                  </div>
                  <div className="flex justify-between items-center py-3 mt-2 text-base font-bold bg-emerald-950 px-4 rounded-xl text-white shadow-sm">
                    <span>Closing Balance</span>
                    <span className="text-[#E8C97A]">{formatCurrency(dataset.summary.closingBalance)}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>

      {/* Welfare Aid Proof Modal */}
      {selectedAid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-emerald-900/10">
            <div className="sticky top-0 flex items-center justify-between bg-emerald-950 px-6 py-4 z-10">
              <div>
                <h3 className="text-lg font-bold text-white">Welfare Aid Proof &amp; Details</h3>
                <p className="text-xs font-mono text-emerald-300/80">{selectedAid.aid_number || selectedAid.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAid(null)}
                className="rounded-lg p-1.5 text-emerald-100/70 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-emerald-50/60 p-4 rounded-2xl border border-emerald-100">
                <div>
                  <p className="text-xs text-gray-500">Date</p>
                  <p className="font-semibold text-gray-900">{formatDate(selectedAid.date || selectedAid.distribution_date || selectedAid.created_at)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Amount</p>
                  <p className="font-bold text-rose-600">{formatCurrency(Number(selectedAid.amount || 0))}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 flex items-center gap-1"><User className="h-3 w-3" /> Delivery Person</p>
                  <p className="font-semibold text-gray-900">
                    {selectedAid.delivery_person_name || selectedAid.delivery_person || selectedAid.distributed_by || 'Not specified'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Status</p>
                  <p className="inline-flex items-center gap-1 font-semibold text-emerald-700 capitalize">
                    <ShieldCheck className="h-3.5 w-3.5" /> {selectedAid.status || 'approved'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-gray-500">Description / Notes</p>
                  <p className="font-medium text-gray-900">{selectedAid.description || selectedAid.note || '-'}</p>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-gray-900 mb-3">Attached Proof Images &amp; Receipts</h4>
                {proofLoading ? (
                  <div className="flex items-center justify-center gap-2 text-sm text-gray-500 py-8">
                    <RefreshCw className="h-4 w-4 animate-spin" /> Loading proof images...
                  </div>
                ) : proofUrls.length === 0 ? (
                  <p className="text-sm text-gray-500 py-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                    No receipt or distribution photos attached to this record.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {proofUrls.map((p, i) => (
                      <a
                        key={i}
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group block overflow-hidden rounded-2xl border border-gray-200 hover:border-emerald-500 transition-colors shadow-sm"
                      >
                        <img src={p.url} alt={p.label} className="h-48 w-full object-cover bg-gray-100" />
                        <div className="flex items-center justify-between px-3 py-2.5 text-xs font-semibold text-gray-700 group-hover:text-emerald-700 bg-white">
                          <span>{p.label}</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-6">
        <AppFooter />
      </div>
    </div>
  );
}