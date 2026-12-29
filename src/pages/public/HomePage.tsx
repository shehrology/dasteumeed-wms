import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Building2, DollarSign, HeartHandshake, FileText, PieChart, BarChart3,
  ExternalLink, Phone, RefreshCw, ShieldCheck, Calendar,
  Download, Copy, Check, Globe, Landmark, Share2, Eye, X, FileSpreadsheet,
  User, TrendingUp, TrendingDown, Wallet, Sparkles, Mail, MapPin, Clock, Info, MessageCircle, ChevronDown,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { formatCurrency, formatDate } from "../../lib/utils/helpers";
import { AppFooter } from "../../components/layout/AppFooter";
import { STORAGE_BUCKETS, supabasePublic } from "../../lib/supabase/client";
import { buildFinancialReportDataset, type ReportFilterMode } from "../../lib/utils/financialReportEngine";
import { generateFinancialAuditPdf } from "../../lib/utils/financialAuditPdf";
import { exportFinancialAuditExcel } from "../../lib/utils/financialAuditExcel";

type PublicTab = "home" | "about" | "organization-info" | "donations" | "welfare-aid" | "statements" | "summary" | "financial-reporting" | "contact";

const TAB_PATHS: Record<PublicTab, string> = {
  "organization-info": "/organization-info",
  "donations": "/donations",
  "welfare-aid": "/welfare-aid",
  "statements": "/statements",
  "home": "/home",
  "summary": "/summary",
  "financial-reporting": "/financial-reporting",
  "about": "/about",
  "contact": "/contact",
};

const TABS: { id: PublicTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "home", label: "Home", icon: Globe },
  { id: "summary", label: "Summary", icon: PieChart },
  { id: "donations", label: "Donations", icon: DollarSign },
  { id: "welfare-aid", label: "Welfare Aid", icon: HeartHandshake },
  { id: "statements", label: "Statements", icon: FileText },
  { id: "financial-reporting", label: "Financial Reporting", icon: BarChart3 },
  { id: "organization-info", label: "Organization Info", icon: Building2 },
  { id: "about", label: "About Us", icon: Info },
  { id: "contact", label: "Contact Us", icon: Phone },
];

const VERIFICATION_TABS: { id: PublicTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "donations", label: "Donations", icon: DollarSign },
  { id: "welfare-aid", label: "Welfare Aid", icon: HeartHandshake },
  { id: "statements", label: "Statements", icon: FileText },
];

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

type SectionTheme = "emerald" | "blue" | "purple" | "amber" | "rose";
type SectionIcon = "building" | "contact" | "social" | "bank" | "document" | "globe";
interface OrgField { id: string; label: string; value: string; }
interface OrgSection { id: string; title: string; description?: string; theme?: SectionTheme; icon?: SectionIcon; fields: OrgField[]; }

const DEFAULT_ORG_SECTIONS: OrgSection[] = [
  {
    id: "general-info",
    title: "General Organization Details",
    description: "Core identity, mission, and Social Welfare registration info.",
    theme: "emerald",
    icon: "building",
    fields: [
      { id: "org-name", label: "Organization Name", value: "Dast-e-Umeed Welfare" },
      { id: "org-area", label: "Operational Area", value: "Swabi, Khyber Pakhtunkhwa, Pakistan" },
      { id: "org-reg", label: "Registration Status", value: "In Progress - Social Welfare Department" },
      { id: "org-mission", label: "Mission", value: "Providing ration and food assistance to deserving families with full financial transparency." },
    ],
  },
  {
    id: "contact-info",
    title: "Contact & Office Details",
    description: "Official channels for donors, volunteers, and beneficiaries.",
    theme: "blue",
    icon: "contact",
    fields: [
      { id: "org-email", label: "Official Email", value: "dasteumeedofficial@gmail.com" },
      { id: "org-phone", label: "Phone / WhatsApp", value: "03401820187" },
      { id: "org-address", label: "Office Address", value: "Village Hund, Swabi, KPK, Pakistan" },
      { id: "org-hours", label: "Office Hours", value: "Mon - Sat, 9:00 AM - 5:00 PM" },
    ],
  },
];

const THEME_MAP: Record<SectionTheme, { border: string; iconBg: string; topBar: string; headerBg: string }> = {
  emerald: { border: "border-emerald-200", iconBg: "bg-emerald-100 text-emerald-700", topBar: "bg-emerald-500", headerBg: "bg-emerald-50/60" },
  blue: { border: "border-blue-200", iconBg: "bg-blue-100 text-blue-700", topBar: "bg-blue-500", headerBg: "bg-blue-50/60" },
  purple: { border: "border-purple-200", iconBg: "bg-purple-100 text-purple-700", topBar: "bg-purple-500", headerBg: "bg-purple-50/60" },
  amber: { border: "border-amber-200", iconBg: "bg-amber-100 text-amber-700", topBar: "bg-amber-500", headerBg: "bg-amber-50/60" },
  rose: { border: "border-rose-200", iconBg: "bg-rose-100 text-rose-700", topBar: "bg-rose-500", headerBg: "bg-rose-50/60" },
};

function renderOrgIcon(icon?: SectionIcon) {
  switch (icon) {
    case "contact": return <Phone className="h-4 w-4" />;
    case "social": return <Share2 className="h-4 w-4" />;
    case "bank": return <Landmark className="h-4 w-4" />;
    case "globe": return <Globe className="h-4 w-4" />;
    case "document": return <FileText className="h-4 w-4" />;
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
  const status = String(st?.status || "").toLowerCase();
  if (status !== "approved") return false;
  const stType = String(st?.statement_type || st?.type || st?.visibility || st?.category || "").toLowerCase();
  if (stType === "official" || stType === "private" || stType === "internal") return false;
  if (st?.is_public === false) return false;
  if (st?.is_public === true || stType === "public") return true;
  const url = String(st?.pdf_url || st?.file_url || st?.statement_url || st?.url || "").toLowerCase();
  if (url.includes("official-statements")) return false;
  if (url.includes("public-statements")) return true;
  const title = String(st?.title || "").toLowerCase();
  if (title.includes("official") || title.includes("private")) return false;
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
  } catch { /* fallback */ }
  const { data: pub } = supabasePublic.storage.from(bucket).getPublicUrl(trimmed);
  return pub?.publicUrl || null;
}

async function forcePdfDownload(url: string, filename: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Fetch failed");
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    const safe = String(filename || "statement").replace(/[\\/:*?"<>|]+/g, "_");
    a.download = safe.toLowerCase().endsWith(".pdf") ? safe : `${safe}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function HomePage() {
  const now = new Date();
  const location = useLocation();
  const pathToTab: Record<string, PublicTab> = {
    "/": "home",
    "/home": "home",
    "/summary": "summary",
    "/organization-info": "organization-info",
    "/donations": "donations",
    "/welfare-aid": "welfare-aid",
    "/statements": "statements",
    "/financial-reporting": "financial-reporting",
    "/about": "about",
    "/contact": "contact",
  };
  const activeTab: PublicTab = pathToTab[location.pathname] || "home";

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [donations, setDonations] = useState<any[]>([]);
  const [aid, setAid] = useState<any[]>([]);
  const [statements, setStatements] = useState<any[]>([]);
  const [orgSections, setOrgSections] = useState<OrgSection[]>(DEFAULT_ORG_SECTIONS);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openingBalance, setOpeningBalance] = useState<{ balance: number; as_of_date: string | null }>({ balance: 0, as_of_date: null });
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedAid, setSelectedAid] = useState<any | null>(null);
  const [proofUrls, setProofUrls] = useState<{ label: string; url: string }[]>([]);
  const [proofLoading, setProofLoading] = useState(false);
  const [openingPdfId, setOpeningPdfId] = useState<string | null>(null);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const verifyMenuRef = useRef<HTMLDivElement | null>(null);
  const isVerificationActive = activeTab === "donations" || activeTab === "welfare-aid" || activeTab === "statements";

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (verifyMenuRef.current && !verifyMenuRef.current.contains(e.target as Node)) {
        setVerifyOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    setVerifyOpen(false);
  }, [location.pathname]);

  const loadAll = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [donRes, aidRes, obRes, stmtRes, orgRes] = await Promise.all([
        supabasePublic.from("public_donations").select("*").order("Date Received", { ascending: false }),
        supabasePublic.from("public_welfare_aid").select("*").order("Date", { ascending: false }),
        supabasePublic.from("opening_balance").select("balance, as_of_date").order("as_of_date", { ascending: false }).limit(1).maybeSingle(),
        supabasePublic.from("public_statements").select("*").order("Period End", { ascending: false }),
        supabasePublic.from("config_settings").select("value").eq("category", "organization_info").eq("key", "sections_json").maybeSingle(),
      ]);

      const normDonations = (donRes.data || []).map((r: any, i: number) => ({
        ...r,
        id: r.id ?? r["Donation ID"] ?? `don-${i}`,
        donation_number: r.donation_number ?? r["Donation ID"] ?? "",
        received_date: r.received_date ?? r["Date Received"] ?? "",
        month: r.month ?? r["Month"] ?? "",
        amount: Number(r.amount ?? r["Amount"] ?? 0),
        reference_number: r.reference_number ?? r["Reference Number"] ?? "",
        status: "approved",
        deleted_at: null,
      }));

      const normAid = (aidRes.data || []).map((r: any, i: number) => ({
        ...r,
        id: r.id ?? r["Aid ID"] ?? `aid-${i}`,
        aid_number: r.aid_number ?? r["Aid ID"] ?? "",
        date: r.date ?? r["Date"] ?? "",
        month: r.month ?? r["Month"] ?? "",
        description: r.description ?? r["Description"] ?? "",
        amount: Number(r.amount ?? r["Amount"] ?? 0),
        receipt_url: r.receipt_url ?? r["Original Receipt"] ?? "",
        distribution_photo_url: r.distribution_photo_url ?? r["Distribution Photo"] ?? "",
        status: "approved",
        deleted_at: null,
      }));

      const normStatements = (stmtRes.data || []).map((r: any, i: number) => ({
        ...r,
        id: r.id ?? r["Statement ID"] ?? `stmt-${i}`,
        statement_number: r.statement_number ?? r["Statement ID"] ?? "",
        title: r.title ?? r["Title"] ?? "",
        period_start: r.period_start ?? r["Period Start"] ?? "",
        period_end: r.period_end ?? r["Period End"] ?? "",
        file_url: r.file_url ?? r["Download URL"] ?? "",
        status: "approved",
        deleted_at: null,
      }));

      setDonations(normDonations);
      setAid(normAid);
      setOpeningBalance({
        balance: Number(obRes.data?.balance ?? 0),
        as_of_date: obRes.data?.as_of_date ?? null,
      });
      setStatements(normStatements.filter(isPublicStatement));
      if (!orgRes.error && orgRes.data?.value) {
        try {
          const parsed = typeof orgRes.data.value === "string" ? JSON.parse(orgRes.data.value) : orgRes.data.value;
          if (parsed && typeof parsed === "object") setOrgSections(parsed);
        } catch {
          // ignore malformed config JSON
        }
      }
      return;
    } catch (err) {
      console.error("Public sync failed:", err);
      setError("Unable to load latest approved records right now. Please refresh.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { void loadAll(false); }, []);

  const handleOpenProof = async (row: any) => {
    setSelectedAid(row);
    setProofUrls([]);
    setProofLoading(true);
    try {
      const results: { label: string; url: string }[] = [];
      const receiptPath = row.receipt_url || row.receipt_image_url || row.receipt_path;
      if (receiptPath) {
        const u = await resolveStorageUrl(STORAGE_BUCKETS.AID_RECEIPTS, receiptPath);
        if (u) results.push({ label: "Receipt Proof", url: u });
      }
      const photoCandidates = [
        ...(Array.isArray(row.photo_urls) ? row.photo_urls : []),
        ...(Array.isArray(row.images) ? row.images : []),
        row.photo_url, row.image_url, row.proof_url,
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

  const handleStatementPdf = async (st: any, mode: "view" | "download") => {
    const id = String(st.id || st.statement_number || "st");
    const rawPath = st.file_url || st.pdf_url || st.statement_url || st.url;
    if (!rawPath) { alert("No PDF file attached to this statement."); return; }
    setOpeningPdfId(id);
    try {
      const resolved = await resolveStorageUrl(STORAGE_BUCKETS.PUBLIC_STATEMENTS, rawPath);
      if (!resolved) { alert("Unable to access this PDF right now."); return; }
      if (mode === "view") window.open(resolved, "_blank", "noopener,noreferrer");
      else await forcePdfDownload(resolved, `${st.statement_number || st.title || "statement"}.pdf`);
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
    } catch { /* ignore */ }
  };

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    const add = (raw?: string | null, y?: number | null) => {
      if (y && Number.isFinite(Number(y))) years.add(Number(y));
      else if (raw) { const dt = new Date(raw); if (!Number.isNaN(dt.getTime())) years.add(dt.getFullYear()); }
    };
    donations.forEach((d) => add(d?.received_date || d?.date || d?.created_at, d?.year));
    aid.forEach((a) => add(a?.date || a?.distribution_date || a?.created_at, a?.year));
    return Array.from(years).sort((a, b) => b - a);
  }, [donations, aid]);

  const availableMonths = useMemo(() => {
    if (selectedYear === "all") return [];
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
    if (selectedMonth !== "all" && !availableMonths.includes(Number(selectedMonth))) setSelectedMonth("all");
  }, [availableMonths, selectedMonth]);

  const filterMode: ReportFilterMode = selectedYear === "all" ? "all" : selectedMonth === "all" ? "year" : "month";

  const dataset = useMemo(() => buildFinancialReportDataset({
    donations, aid, openingBalanceMeta: openingBalance,
    filters: {
      mode: filterMode,
      year: selectedYear === "all" ? now.getFullYear() : Number(selectedYear),
      month: selectedMonth === "all" ? now.getMonth() + 1 : Number(selectedMonth),
      anchorDate: now.toISOString().slice(0, 10),
      startDate: "", endDate: "", paymentMethod: "all", categoryId: "all", search: "",
    },
  }), [donations, aid, openingBalance, filterMode, selectedYear, selectedMonth]);

  const matchesFilter = (raw?: string | null, y?: number | null, m?: number | null) => {
    if (selectedYear === "all") return true;
    const dt = raw ? new Date(raw) : null;
    const rowY = y ?? (dt && !Number.isNaN(dt.getTime()) ? dt.getFullYear() : NaN);
    if (rowY !== Number(selectedYear)) return false;
    if (selectedMonth === "all") return true;
    const rowM = m ?? (dt && !Number.isNaN(dt.getTime()) ? dt.getMonth() + 1 : NaN);
    return rowM === Number(selectedMonth);
  };

  const filteredDonations = useMemo(() => donations.filter((d) => matchesFilter(d?.received_date || d?.date || d?.created_at, d?.year, d?.month)), [donations, selectedYear, selectedMonth]);
  const filteredAid = useMemo(() => aid.filter((a) => matchesFilter(a?.date || a?.distribution_date || a?.created_at, a?.year, a?.month)), [aid, selectedYear, selectedMonth]);
  const filteredStatements = useMemo(() => statements.filter((s) => matchesFilter(s?.period_start || s?.created_at, null, null)), [statements, selectedYear, selectedMonth]);
  const maxChartVal = useMemo(() => {
    const vals = (dataset?.monthlyBreakdown || []).flatMap((m) => [m.income, m.expense]);
    return Math.max(100, ...vals);
  }, [dataset]);

  const periodLabel = selectedYear === "all" ? "All Time" : selectedMonth === "all" ? `Year ${selectedYear}` : `${MONTHS[Number(selectedMonth) - 1]} ${selectedYear}`;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-emerald-50 p-6">
        <div className="relative mb-6">
          <img src="/logo.png" alt="Dast-e-Umeed Welfare" className="h-20 w-20 rounded-full object-cover ring-4 ring-emerald-100 shadow-lg" />
          <div className="absolute -inset-2 rounded-full border-4 border-transparent border-t-emerald-600 animate-spin" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 mb-1">Dast-e-Umeed Welfare</h2>
        <p className="text-sm text-slate-500 mb-4">Public Transparency Portal</p>
        <div className="flex items-center gap-2 text-xs text-emerald-700 font-semibold">
          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          Loading verified public data...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-emerald-50/30 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between gap-4">
            <Link to="/" className="flex items-center gap-3 min-w-0 group">
              <div className="relative shrink-0">
                <img src="/logo.png" alt="Dast-e-Umeed Welfare" className="h-11 w-11 rounded-full object-cover ring-2 ring-emerald-100 shadow-sm transition-transform group-hover:scale-105" />
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-amber-400 ring-2 ring-white shadow-sm" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">Dast-e-Umeed Welfare</h1>
                <p className="text-[11px] sm:text-xs text-slate-500 flex items-center gap-1 truncate">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> Public Transparency Portal
                </p>
              </div>
            </Link>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={() => void loadAll(true)} disabled={refreshing} className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
                <RefreshCw className={`h-3.5 w-3.5 sm:mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Refresh</span>
              </Button>
              <Link to="/login" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-3 sm:px-4 py-2 hover:bg-emerald-800 transition-all shadow-sm hover:shadow-md">
                <ShieldCheck className="h-3.5 w-3.5" /><span className="hidden sm:inline">Staff Login</span><span className="sm:hidden">Login</span>
              </Link>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-100 bg-white/70">
          <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1.5 overflow-x-auto md:overflow-visible py-2" style={{ scrollbarWidth: "none" }}>
            {TABS.filter((t) => t.id !== "donations" && t.id !== "welfare-aid" && t.id !== "statements").map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <React.Fragment key={tab.id}>
                  <Link to={TAB_PATHS[tab.id]} className={`relative inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${isActive ? "bg-emerald-700 text-white shadow-md shadow-emerald-700/25" : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"}`}>
                    <Icon className="h-4 w-4 shrink-0" />{tab.label}
                    {isActive && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-8 rounded-full bg-amber-400" />}
                  </Link>
                  {tab.id === "summary" && (
                    <div ref={verifyMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setVerifyOpen((v) => !v)}
                        className={`relative inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${isVerificationActive ? "bg-emerald-700 text-white shadow-md shadow-emerald-700/25" : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"}`}
                      >
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        Verification
                        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${verifyOpen ? "rotate-180" : ""}`} />
                        {isVerificationActive && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-8 rounded-full bg-amber-400" />}
                      </button>
                      {verifyOpen && (
                        <div className="absolute left-0 top-full mt-2 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl z-50">
                          {VERIFICATION_TABS.map((vt) => {
                            const VIcon = vt.icon;
                            const vActive = activeTab === vt.id;
                            return (
                              <Link
                                key={vt.id}
                                to={TAB_PATHS[vt.id]}
                                onClick={() => setVerifyOpen(false)}
                                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${vActive ? "bg-emerald-50 text-emerald-800" : "text-slate-700 hover:bg-slate-50 hover:text-emerald-700"}`}
                              >
                                <VIcon className="h-4 w-4 shrink-0" />
                                {vt.label}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 shadow-sm">
            <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" /><div className="flex-1">{error}</div>
          </div>
        )}

        {activeTab !== "organization-info" && activeTab !== "about" && activeTab !== "contact" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 shadow-sm">
                <Calendar className="h-4 w-4 text-emerald-600" />
                <select value={selectedYear} onChange={(e) => { setSelectedYear(e.target.value); setSelectedMonth("all"); }} className="text-xs sm:text-sm font-semibold text-slate-700 bg-transparent border-none focus:outline-none cursor-pointer pr-1">
                  <option value="all">All Years</option>
                  {availableYears.map((y) => <option key={y} value={String(y)}>{y}</option>)}
                </select>
              </div>
              {selectedYear !== "all" && availableMonths.length > 0 && (
                <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 shadow-sm">
                  <span className="text-xs font-semibold text-slate-500">Month</span>
                  <select value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="text-xs sm:text-sm font-semibold text-slate-700 bg-transparent border-none focus:outline-none cursor-pointer pr-1">
                    <option value="all">All Months</option>
                    {availableMonths.map((m) => <option key={m} value={String(m)}>{MONTHS[m - 1]}</option>)}
                  </select>
                </div>
              )}
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-900 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />{periodLabel}
            </span>
          </div>
        )}

        {activeTab === "about" && (
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl border border-emerald-200/60 bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-700 p-6 sm:p-8 text-white shadow-lg">
              <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
                <img src="/logo.png" alt="Dast-e-Umeed Welfare" className="h-20 w-20 rounded-full object-cover border-4 border-white/40 bg-white shadow-xl shrink-0" />
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-xs font-semibold text-white/90 mb-2">
                    <Info className="h-3.5 w-3.5" /> About Dast-e-Umeed Welfare
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Serving Families with Dignity &amp; Transparency</h2>
                  <p className="mt-2 text-sm text-emerald-50/95 max-w-2xl leading-relaxed">
                    Dast-e-Umeed Welfare is a community-driven organization based in Swabi, Khyber Pakhtunkhwa, Pakistan. We provide monthly ration, food assistance, and verified financial aid to deserving families with 100% public record transparency.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 mb-3">
                  <HeartHandshake className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Our Mission</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  To support deserving families with essential ration and food packages while maintaining complete accountability for every rupee donated.
                </p>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700 mb-3">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">100% Transparency</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Every approved donation, welfare aid distribution, receipt, and official statement is publicly accessible on this portal for donor verification.
                </p>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 mb-3">
                  <MapPin className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Operational Area</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Headquartered in Village Hund, Swabi, Khyber Pakhtunkhwa, Pakistan, focused on verified local households in genuine need.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-emerald-600" /> Transparency Process
              </h3>
              <div className="grid gap-4 md:grid-cols-4">
                {[
                  { step: "1", title: "Donation Received", desc: "Funds received via bank, cash, or online with recorded reference." },
                  { step: "2", title: "Verification", desc: "Each entry is verified and approved by the committee before publishing." },
                  { step: "3", title: "Distribution", desc: "Welfare aid is distributed to verified families with photo proof." },
                  { step: "4", title: "Public Reporting", desc: "All statements and reports are published publicly for donor review." },
                ].map((s, i) => (
                  <div key={i} className="flex flex-col gap-2 text-center">
                    <div className="flex h-10 w-10 mx-auto items-center justify-center rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">{s.step}</div>
                    <h4 className="text-sm font-bold text-slate-900">{s.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "contact" && (
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl border border-blue-200/60 bg-gradient-to-br from-emerald-700 via-teal-700 to-blue-700 p-6 sm:p-8 text-white shadow-lg">
              <div className="relative">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-xs font-semibold text-white/90 mb-2">
                  <Phone className="h-3.5 w-3.5" /> Get in Touch
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Contact Us</h2>
                <p className="mt-1.5 text-sm text-emerald-50/95 max-w-2xl">
                  Reach out to Dast-e-Umeed Welfare for donations, volunteer opportunities, beneficiary verification, or general inquiries.
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Phone / WhatsApp</p>
                    <a href="https://wa.me/923401820187" target="_blank" rel="noopener noreferrer" className="text-base font-bold text-emerald-700 hover:underline inline-flex items-center gap-1.5 mt-0.5">
                      03401820187 <MessageCircle className="h-4 w-4" />
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Official Email</p>
                    <a href="mailto:dasteumeedofficial@gmail.com" className="text-base font-bold text-blue-700 hover:underline break-all mt-0.5 block">
                      dasteumeedofficial@gmail.com
                    </a>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Office Address</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5">Village Hund, Swabi, KPK, Pakistan</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-700">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Office Hours</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5">Mon - Sat, 9:00 AM - 5:00 PM</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Quick Actions</h3>
              <div className="flex gap-2">
                <Link to="/login" className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 text-white font-semibold px-4 py-3 hover:bg-emerald-800 transition-colors">
                  <ShieldCheck className="h-4 w-4" /> Staff Login
                </Link>
                <button type="button" onClick={() => void handleCopy("org-phone", "03401820187")} className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold px-4 py-3 hover:bg-slate-50 transition-colors">
                  <Copy className="h-4 w-4" /> Copy Phone
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "organization-info" && (
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl border border-emerald-200/60 bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-700 p-6 sm:p-8 text-white shadow-lg">
              <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 50%, rgba(255,255,255,0.4) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(251,191,36,0.3) 0%, transparent 40%)" }} />
              <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
                <div className="relative shrink-0">
                  <img src="/logo.png" alt="Dast-e-Umeed Welfare" className="h-20 w-20 rounded-full object-cover border-4 border-white/40 bg-white shadow-xl" />
                  <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-amber-400 ring-4 ring-emerald-700" />
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-xs font-semibold text-white/90 mb-2">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified Organization
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Organization Info</h2>
                  <p className="mt-1.5 text-sm text-emerald-50/95 max-w-2xl">Official Dast-e-Umeed Welfare profile, contacts, social links, and verified donation accounts.</p>
                </div>
              </div>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {orgSections.map((sec, idx) => {
                const themeKey: SectionTheme = sec.theme && THEME_MAP[sec.theme] ? sec.theme : (["emerald", "blue", "purple", "amber", "rose"][idx % 5] as SectionTheme);
                const t = THEME_MAP[themeKey];
                return (
                  <div key={sec.id} className={`flex flex-col overflow-hidden rounded-2xl border ${t.border} bg-white shadow-sm hover:shadow-md transition-shadow`}>
                    <div className={`h-1.5 w-full ${t.topBar}`} />
                    <div className={`border-b border-slate-100 ${t.headerBg} px-5 py-4`}>
                      <div className="flex items-start gap-3">
                        <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${t.iconBg} shadow-sm`}>{renderOrgIcon(sec.icon)}</div>
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-slate-900">{sec.title}</h3>
                          {sec.description && <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{sec.description}</p>}
                        </div>
                      </div>
                    </div>
                    <div className="flex-1 p-4 sm:p-5 space-y-2.5">
                      {sec.fields.map((f) => {
                        const val = (f.value || "").trim();
                        const linkable = val && isUrl(val);
                        return (
                          <div key={f.id} className="group flex flex-col gap-1 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 hover:bg-white hover:border-slate-200 transition-colors sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{f.label}</p>
                              {val ? (linkable ? (
                                <a href={normalizeUrl(val)} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline break-all">
                                  {val} <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                </a>
                              ) : (
                                <p className="mt-0.5 text-sm font-semibold text-slate-900 break-words leading-snug">{val}</p>
                              )) : (
                                <p className="mt-0.5 text-xs italic text-slate-400">Not available</p>
                              )}
                            </div>
                            {val && (
                              <button type="button" onClick={() => void handleCopy(f.id, val)} title="Copy value" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-colors">
                                {copiedId === f.id ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Organizational Chart - Appended at bottom of Organization Info */}
            <div className="pt-4 border-t border-emerald-200/70">
              <div className="overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-sm">
                <div className="h-1.5 w-full bg-gradient-to-r from-emerald-700 via-amber-400 to-emerald-700" />
                <div className="bg-gradient-to-b from-emerald-50/80 to-white px-5 py-7 sm:px-8 sm:py-9">
                  <div className="text-center mb-8">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                      <ShieldCheck className="h-3.5 w-3.5 text-amber-600" /> Governance &amp; Leadership
                    </span>
                    <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-emerald-900">
                      Organizational Chart
                    </h2>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto">
                      Official management hierarchy and volunteer structure of DAST-E-UMEED WELFARE.
                    </p>
                  </div>

                  {/* Level 1: Organization Name */}
                  <div className="flex flex-col items-center">
                    <div className="w-full max-w-md rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 px-6 py-4 text-center text-white shadow-md">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">Level 1 • Organization</p>
                      <h3 className="mt-1 text-lg sm:text-xl font-extrabold tracking-wide">DAST-E-UMEED WELFARE</h3>
                    </div>

                    {/* Connector */}
                    <div className="h-7 w-0.5 bg-emerald-300" />

                    {/* Level 2: President */}
                    <div className="w-full max-w-lg rounded-2xl border-2 border-emerald-600 bg-gradient-to-br from-emerald-50 via-white to-amber-50/40 p-5 sm:p-6 text-center shadow-md hover:shadow-lg transition-shadow">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        President
                      </span>
                      <h4 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-emerald-950">Komail Ali Khan</h4>
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 mt-0.5">Head of Organization</p>
                      <p className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        The President is the head of the organization and supervises all organizational activities, decisions, planning, and welfare operations.
                      </p>
                    </div>

                    {/* Connector */}
                    <div className="h-7 w-0.5 bg-emerald-300" />

                    {/* Level 3: Chairman Committee */}
                    <div className="w-full max-w-lg rounded-2xl border border-amber-300 bg-white p-5 text-center shadow-sm hover:shadow-md transition-shadow">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                        Chairman Committee
                      </span>
                      <h4 className="mt-2 text-lg sm:text-xl font-bold text-slate-900">Shayan Ali Khan</h4>
                      <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        The Chairman Committee is personally selected by the President. This position assists the President in organizing, managing, and supervising ration distribution activities and related field operations.
                      </p>
                    </div>

                    {/* Connector to Office Bearers */}
                    <div className="h-7 w-0.5 bg-emerald-300" />
                    <div className="hidden lg:block w-3/4 h-0.5 bg-emerald-300" />
                  </div>

                  {/* Level 4: Office Bearers */}
                  <div className="mt-4 lg:mt-0">
                    <div className="text-center lg:hidden mb-3">
                      <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                        Office Bearers Under the President
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:pt-5">
                      {[
                        {
                          name: "Hasnain",
                          role: "Finance Officer",
                          items: [
                            "Maintains financial records.",
                            "Ensures financial transparency and accountability.",
                          ],
                        },
                        {
                          name: "Danyal Siraj",
                          role: "Information Secretary",
                          items: [
                            "Handles official information and announcements.",
                            "Communicates important updates to members.",
                            "Manages meeting information and organizational correspondence.",
                          ],
                        },
                        {
                          name: "Hammad Azhar",
                          role: "Social Media Manager",
                          items: [
                            "Manages the organization's social media platforms.",
                            "Creates and publishes posts and videos.",
                            "Promotes welfare activities and organizational updates.",
                          ],
                        },
                        {
                          name: "Faisal Khan",
                          role: "Advisor",
                          items: [
                            "Provides advice and guidance to the President.",
                            "Offers suggestions regarding organizational matters.",
                            "Assists the President in planning and important decisions.",
                          ],
                        },
                      ].map((bearer, idx) => (
                        <div key={idx} className="relative flex flex-col rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all">
                          <div className="hidden lg:block absolute -top-5 left-1/2 -translate-x-1/2 h-5 w-0.5 bg-emerald-300" />
                          <div className="h-1 w-10 rounded-full bg-amber-400 mb-3" />
                          <span className="inline-flex w-fit items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                            {bearer.role}
                          </span>
                          <h4 className="mt-2 text-base sm:text-lg font-bold text-slate-900">{bearer.name}</h4>
                          <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 leading-relaxed flex-1">
                            {bearer.items.map((item, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Connector to General Members */}
                  <div className="flex flex-col items-center my-6">
                    <div className="h-7 w-0.5 bg-emerald-300" />
                    <span className="rounded-full border border-emerald-300 bg-emerald-700 px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-sm">
                      Level 5 • General Members
                    </span>
                  </div>

                  {/* Level 5: General Members */}
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      {[
                        "Tabassam Ji",
                        "Ahmar Noor",
                        "Danyal Khan",
                        "Shehryar Khan",
                        "Shahbaz Yousafzai",
                      ].map((member, idx) => (
                        <div key={idx} className="flex flex-col items-center justify-center rounded-xl border border-emerald-200/80 bg-white px-3 py-3.5 text-center shadow-sm hover:shadow-md hover:border-amber-300 transition-all">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-extrabold text-emerald-800 border border-emerald-200">
                            {idx + 1}
                          </span>
                          <p className="mt-2 text-sm font-bold text-slate-900">{member}</p>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 mt-0.5">General Member</p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 rounded-xl border border-amber-200/80 bg-white px-4 py-4 sm:px-5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-2">
                        General Member Responsibilities
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-slate-600">
                        {[
                          "Participate in welfare activities.",
                          "Support ration distribution operations.",
                          "Cooperate with the organization in community service.",
                          "Assist in identifying and supporting deserving families.",
                        ].map((resp, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                            <span>{resp}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "donations" && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-row items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Approved Donations</h3>
                <p className="text-xs text-slate-500 mt-0.5">{filteredDonations.length} entries for {periodLabel}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total</p>
                <p className="text-lg font-bold text-emerald-700 tracking-tight">{formatCurrency(filteredDonations.reduce((sum, d) => sum + Number(d.amount || 0), 0))}</p>
              </div>
            </div>
            <div className="table-container w-full max-w-full overflow-x-auto">
              <table className="table text-sm">
                <thead><tr><th>#</th><th>Donation ID</th><th>Date</th><th>Method</th><th>Reference</th><th className="text-right">Amount</th></tr></thead>
                <tbody>
                  {filteredDonations.length === 0 ? (
                    <tr><td colSpan={6} className="py-12 text-center text-sm text-slate-500">No approved donations found for {periodLabel}.</td></tr>
                  ) : filteredDonations.map((d, idx) => (
                    <tr key={d.id || idx}>
                      <td className="text-slate-400 font-medium">{idx + 1}</td>
                      <td className="font-mono text-xs text-slate-700">{d.donation_number || "-"}</td>
                      <td className="text-slate-700">{formatDate(d.received_date || d.date || d.created_at)}</td>
                      <td className="capitalize text-slate-700">{d.payment_method || "-"}</td>
                      <td className="font-mono text-xs text-slate-600">{d.reference_number || "-"}</td>
                      <td className="text-right font-bold text-emerald-700">{formatCurrency(Number(d.amount || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "welfare-aid" && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-row items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Approved Welfare Aid</h3>
                <p className="text-xs text-slate-500 mt-0.5">{filteredAid.length} distributions for {periodLabel}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total</p>
                <p className="text-lg font-bold text-rose-600 tracking-tight">{formatCurrency(filteredAid.reduce((sum, a) => sum + Number(a.amount || 0), 0))}</p>
              </div>
            </div>
            <div className="table-container w-full max-w-full overflow-x-auto">
              <table className="table text-sm">
                <thead><tr><th>#</th><th>Aid ID</th><th>Date</th><th>Description</th><th>Delivery Person</th><th className="text-right">Amount</th><th className="text-right">Proof</th></tr></thead>
                <tbody>
                  {filteredAid.length === 0 ? (
                    <tr><td colSpan={7} className="py-12 text-center text-sm text-slate-500">No approved welfare aid found for {periodLabel}.</td></tr>
                  ) : filteredAid.map((a, idx) => (
                    <tr key={a.id || idx}>
                      <td className="text-slate-400 font-medium">{idx + 1}</td>
                      <td className="font-mono text-xs text-slate-700">{a.aid_number || "-"}</td>
                      <td className="text-slate-700">{formatDate(a.date || a.distribution_date || a.created_at)}</td>
                      <td className="max-w-xs truncate text-slate-700">{a.description || a.note || "-"}</td>
                      <td className="text-slate-700">{a.delivery_person_name || a.delivery_person || a.distributed_by || "-"}</td>
                      <td className="text-right font-bold text-rose-600">{formatCurrency(Number(a.amount || 0))}</td>
                      <td className="text-right">
                        <button type="button" onClick={() => void handleOpenProof(a)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors">
                          <Eye className="h-3.5 w-3.5" /> Proof
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "statements" && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-row items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Public Statements</h3>
                <p className="text-xs text-slate-500 mt-0.5">{filteredStatements.length} published PDF reports for {periodLabel}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Public Only
              </span>
            </div>
            {filteredStatements.length === 0 ? (
              <div className="py-14 text-center">
                <FileText className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                <p className="text-sm text-slate-500">No public statements published for {periodLabel}.</p>
              </div>
            ) : (
              <div className="table-container w-full max-w-full overflow-x-auto">
                <table className="table text-sm">
                  <thead><tr><th>#</th><th>Statement ID</th><th>Title</th><th>Period</th><th className="text-right">PDF</th></tr></thead>
                  <tbody>
                    {filteredStatements.map((st, idx) => {
                      const rowId = String(st.id || st.statement_number || idx);
                      const hasFile = Boolean(st.file_url || st.pdf_url || st.statement_url || st.url);
                      const busy = openingPdfId === rowId;
                      return (
                        <tr key={rowId}>
                          <td className="text-slate-400 font-medium">{idx + 1}</td>
                          <td className="font-mono text-xs text-slate-700">{st.statement_number || "-"}</td>
                          <td className="font-semibold text-slate-900">{st.title || "Public Statement"}</td>
                          <td className="text-slate-700">{st.period_start ? formatDate(st.period_start) : "-"}{st.period_end ? ` - ${formatDate(st.period_end)}` : ""}</td>
                          <td className="text-right">
                            {hasFile ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button type="button" disabled={busy} onClick={() => void handleStatementPdf(st, "view")} className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors disabled:opacity-50">
                                  <ExternalLink className="h-3.5 w-3.5" /> View
                                </button>
                                <button type="button" disabled={busy} onClick={() => void handleStatementPdf(st, "download")} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors disabled:opacity-50">
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Unavailable</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === "home" && (
          <div className="space-y-6">
            <section className="relative overflow-hidden rounded-3xl border border-emerald-200/60 bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-700 p-6 sm:p-8 text-white shadow-xl">
              <div className="absolute inset-0 opacity-15" style={{ backgroundImage: "radial-gradient(circle at 10% 20%, rgba(255,255,255,0.4) 0%, transparent 40%), radial-gradient(circle at 90% 80%, rgba(251,191,36,0.35) 0%, transparent 40%)" }} />
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <img src="/logo.png" alt="Dast-e-Umeed Welfare" className="h-24 w-24 rounded-full object-cover border-4 border-white/40 bg-white shadow-2xl shrink-0" />
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm px-3 py-1 text-xs font-semibold text-white/90 mb-2">
                      <ShieldCheck className="h-3.5 w-3.5" /> Verified Nonprofit
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Dast-e-Umeed Welfare</h2>
                    <p className="mt-2 text-sm text-emerald-50/95 max-w-md leading-relaxed">
                      Community welfare organization serving Village Hund, Swabi, KPK. Every donation and aid distribution is publicly recorded for full transparency.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link to="/donations" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white text-emerald-800 font-semibold text-sm px-5 py-3 shadow-md hover:shadow-lg hover:bg-emerald-50 transition-all">
                    <DollarSign className="h-4 w-4" /> View Donations
                  </Link>
                  <Link to="/contact" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 backdrop-blur text-white font-semibold text-sm px-5 py-3 hover:bg-white/20 transition-all">
                    <Phone className="h-4 w-4" /> Contact Us
                  </Link>
                </div>
              </div>
              <div className="mt-8 sm:mt-10 relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 border border-white/20 bg-white/10 backdrop-blur-sm rounded-2xl p-4">
                <div className="text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">Total Donations</p>
                  <p className="text-xl font-bold text-white">{formatCurrency(dataset.summary.totalDonations)}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-rose-200">Welfare Aid</p>
                  <p className="text-xl font-bold text-white">{formatCurrency(dataset.summary.totalAid)}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">Closing Balance</p>
                  <p className="text-xl font-bold text-white">{formatCurrency(dataset.summary.closingBalance)}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-purple-200">Public Statements</p>
                  <p className="text-xl font-bold text-white">{filteredStatements.length}</p>
                </div>
              </div>
            </section>

            <div className="flex flex-wrap justify-center gap-3 sm:gap-5">
              {[
                { label: "100% Transparent", icon: ShieldCheck, color: "text-emerald-600 bg-emerald-50 border-emerald-100" },
                { label: "Verified Receipts", icon: FileText, color: "text-blue-600 bg-blue-50 border-blue-100" },
                { label: "Public Audits", icon: PieChart, color: "text-purple-600 bg-purple-50 border-purple-100" },
                { label: "Local Community", icon: MapPin, color: "text-amber-600 bg-amber-50 border-amber-100" },
              ].map((badge, i) => (
                <div key={i} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${badge.color}`}>
                  <badge.icon className="h-3.5 w-3.5" /> {badge.label}
                </div>
              ))}
            </div>

            </div>
        )}

        {activeTab === "summary" && (
          <div className="space-y-6">
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="group relative overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className="absolute top-0 right-0 h-24 w-24 rounded-full bg-emerald-100/60 -mr-8 -mt-8 blur-2xl" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm"><TrendingUp className="h-5 w-5" /></div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 rounded-full px-2 py-0.5">Income</span>
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Donations</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-700 tracking-tight">{formatCurrency(dataset.summary.totalDonations)}</p>
                  <p className="mt-1 text-xs text-slate-500">{filteredDonations.length} approved entries</p>
                </div>
              </div>
              <div className="group relative overflow-hidden rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-white p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className="absolute top-0 right-0 h-24 w-24 rounded-full bg-rose-100/60 -mr-8 -mt-8 blur-2xl" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm"><TrendingDown className="h-5 w-5" /></div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 bg-rose-100 rounded-full px-2 py-0.5">Expense</span>
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Welfare Aid</p>
                  <p className="mt-1 text-2xl font-bold text-rose-600 tracking-tight">{formatCurrency(dataset.summary.totalAid)}</p>
                  <p className="mt-1 text-xs text-slate-500">{filteredAid.length} approved entries</p>
                </div>
              </div>
              <div className="group relative overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-white p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className="absolute top-0 right-0 h-24 w-24 rounded-full bg-blue-100/60 -mr-8 -mt-8 blur-2xl" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm"><Wallet className="h-5 w-5" /></div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100 rounded-full px-2 py-0.5">Balance</span>
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Closing Balance</p>
                  <p className="mt-1 text-2xl font-bold text-blue-700 tracking-tight">{formatCurrency(dataset.summary.closingBalance)}</p>
                  <p className="mt-1 text-xs text-slate-500">Opening: {formatCurrency(dataset.summary.openingBalance)}</p>
                </div>
              </div>
              <div className="group relative overflow-hidden rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50 via-white to-white p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className="absolute top-0 right-0 h-24 w-24 rounded-full bg-purple-100/60 -mr-8 -mt-8 blur-2xl" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600 text-white shadow-sm"><FileText className="h-5 w-5" /></div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 bg-purple-100 rounded-full px-2 py-0.5">Docs</span>
                  </div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Public Statements</p>
                  <p className="mt-1 text-2xl font-bold text-purple-700 tracking-tight">{filteredStatements.length}</p>
                  <p className="mt-1 text-xs text-slate-500">Published PDF reports</p>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700"><DollarSign className="h-4 w-4" /></div>
                  <h3 className="text-sm font-bold text-slate-900">Recent Approved Donations</h3>
                </div>
                <div className="table-container w-full max-w-full overflow-x-auto">
                  <table className="table text-sm">
                    <thead><tr><th>Date</th><th>ID</th><th className="text-right">Amount</th></tr></thead>
                    <tbody>
                      {filteredDonations.slice(0, 5).map((d, i) => (
                        <tr key={d.id || i}>
                          <td className="text-slate-700">{formatDate(d.received_date || d.date || d.created_at)}</td>
                          <td className="font-mono text-xs text-slate-600">{d.donation_number || "-"}</td>
                          <td className="text-right font-bold text-emerald-700">{formatCurrency(Number(d.amount || 0))}</td>
                        </tr>
                      ))}
                      {filteredDonations.length === 0 && <tr><td colSpan={3} className="text-center text-slate-500 py-6">No records for {periodLabel}</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700"><HeartHandshake className="h-4 w-4" /></div>
                  <h3 className="text-sm font-bold text-slate-900">Recent Welfare Aid</h3>
                </div>
                <div className="table-container w-full max-w-full overflow-x-auto">
                  <table className="table text-sm">
                    <thead><tr><th>Date</th><th>Description</th><th className="text-right">Amount</th></tr></thead>
                    <tbody>
                      {filteredAid.slice(0, 5).map((a, i) => (
                        <tr key={a.id || i}>
                          <td className="text-slate-700">{formatDate(a.date || a.distribution_date || a.created_at)}</td>
                          <td className="max-w-[180px] truncate text-slate-700">{a.description || a.note || "-"}</td>
                          <td className="text-right font-bold text-rose-600">{formatCurrency(Number(a.amount || 0))}</td>
                        </tr>
                      ))}
                      {filteredAid.length === 0 && <tr><td colSpan={3} className="text-center text-slate-500 py-6">No records for {periodLabel}</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "financial-reporting" && (
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl border border-emerald-200/60 bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600 p-6 sm:p-7 text-white shadow-lg">
              <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 15% 40%, rgba(255,255,255,0.45) 0%, transparent 45%), radial-gradient(circle at 85% 75%, rgba(251,191,36,0.35) 0%, transparent 45%)" }} />
              <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-xs font-semibold text-white/95 mb-2">
                    <BarChart3 className="h-3.5 w-3.5" /> Audit &amp; Export
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight">Financial Reporting</h2>
                  <p className="text-sm text-emerald-50/95 mt-1.5 max-w-xl">Approved organizational audit, balance reconciliation, charts, PDF &amp; Excel exports.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => void generateFinancialAuditPdf(dataset)} className="inline-flex items-center gap-2 rounded-xl bg-white text-emerald-800 font-semibold text-sm px-4 py-2.5 shadow-md hover:shadow-lg hover:bg-emerald-50 transition-all">
                    <FileText className="h-4 w-4" /> Generate PDF Audit Report
                  </button>
                  <button type="button" onClick={() => void exportFinancialAuditExcel(dataset)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 text-white font-semibold text-sm px-4 py-2.5 border border-emerald-400/40 shadow-md hover:shadow-lg hover:bg-emerald-950 transition-all">
                    <FileSpreadsheet className="h-4 w-4" /> Export Excel Report
                  </button>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Monthly Donations vs Welfare Aid</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{periodLabel}</p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1 text-emerald-700"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Income</span>
                    <span className="inline-flex items-center gap-1 text-rose-600"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Expense</span>
                  </div>
                </div>
                <div className="p-5">
                  {dataset.monthlyBreakdown.length === 0 ? (
                    <div className="py-12 text-center">
                      <BarChart3 className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                      <p className="text-sm text-slate-500">No approved activity for this period.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {dataset.monthlyBreakdown.map((m) => (
                        <div key={m.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700">{m.label}</span>
                            <span className="font-mono text-[11px] text-slate-500">
                              <span className="text-emerald-700 font-bold">{formatCurrency(m.income)}</span>{" / "}
                              <span className="text-rose-600 font-bold">{formatCurrency(m.expense)}</span>
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all" style={{ width: `${Math.max(m.income > 0 ? 3 : 0, (m.income / maxChartVal) * 100)}%` }} />
                            </div>
                            <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-rose-600 transition-all" style={{ width: `${Math.max(m.expense > 0 ? 3 : 0, (m.expense / maxChartVal) * 100)}%` }} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h3 className="text-sm font-bold text-slate-900">Balance Sheet Reconciliation</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{periodLabel}</p>
                </div>
                <div className="p-5 space-y-1">
                  <div className="flex justify-between items-center py-2.5 border-b border-slate-100">
                    <span className="text-sm text-slate-600">Opening Balance</span>
                    <span className="text-sm font-bold text-slate-900">{formatCurrency(dataset.summary.openingBalance)}</span>
                  </div>
                  <div className="flex justify-between items-center py-2.5 border-b border-slate-100">
                    <span className="text-sm text-emerald-700 font-medium">+ Approved Donations</span>
                    <span className="text-sm font-bold text-emerald-700">{formatCurrency(dataset.summary.totalDonations)}</span>
                  </div>
                  <div className="flex justify-between items-center py-2.5 border-b border-slate-100">
                    <span className="text-sm text-rose-600 font-medium">- Approved Welfare Aid</span>
                    <span className="text-sm font-bold text-rose-600">{formatCurrency(dataset.summary.totalAid)}</span>
                  </div>
                  <div className="flex justify-between items-center py-3 mt-2 rounded-xl bg-gradient-to-r from-blue-50 to-blue-100/60 border border-blue-200/70 px-3.5">
                    <span className="text-sm font-bold text-slate-900">Closing Balance</span>
                    <span className="text-base font-bold text-blue-700">{formatCurrency(dataset.summary.closingBalance)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {selectedAid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white/95 backdrop-blur px-6 py-4">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900">Welfare Aid Proof &amp; Details</h3>
                <p className="text-xs font-mono text-slate-500">{selectedAid.aid_number || selectedAid.id}</p>
              </div>
              <button type="button" onClick={() => setSelectedAid(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Date</p>
                  <p className="mt-0.5 font-semibold text-slate-900">{formatDate(selectedAid.date || selectedAid.distribution_date || selectedAid.created_at)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Amount</p>
                  <p className="mt-0.5 font-bold text-rose-600">{formatCurrency(Number(selectedAid.amount || 0))}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1"><User className="h-3 w-3" /> Delivery Person</p>
                  <p className="mt-0.5 font-semibold text-slate-900">{selectedAid.delivery_person_name || selectedAid.delivery_person || selectedAid.distributed_by || "Not specified"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</p>
                  <p className="mt-0.5 font-semibold text-emerald-700 capitalize">{selectedAid.status || "approved"}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Description / Notes</p>
                  <p className="mt-0.5 font-medium text-slate-900">{selectedAid.description || selectedAid.note || "-"}</p>
                </div>
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Eye className="h-4 w-4 text-emerald-600" /> Attached Proof Images &amp; Receipts
                </h4>
                {proofLoading ? (
                  <div className="py-10 text-center">
                    <div className="h-8 w-8 mx-auto animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700 mb-2" />
                    <p className="text-sm text-slate-500">Loading proof images...</p>
                  </div>
                ) : proofUrls.length === 0 ? (
                  <div className="py-10 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    <FileText className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm text-slate-500">No receipt or distribution photos attached to this record.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {proofUrls.map((p, i) => (
                      <a key={i} href={p.url} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-xl border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all">
                        <div className="relative aspect-video overflow-hidden bg-slate-100">
                          <img src={p.url} alt={p.label} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        </div>
                        <div className="flex items-center justify-between px-3 py-2.5 text-xs font-semibold text-slate-700 group-hover:text-emerald-700 bg-white">
                          <span>{p.label}</span><ExternalLink className="h-3.5 w-3.5" />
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
