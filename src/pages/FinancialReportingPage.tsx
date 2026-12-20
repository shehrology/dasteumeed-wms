import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Wallet,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import Chart from 'chart.js/auto';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { supabase } from '../lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { formatCurrency, formatDate, formatPaymentMethod } from '../lib/utils/helpers';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type FilterMode = 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

interface LedgerRow {
  id: string;
  refNumber: string;
  type: 'Income (Donation)' | 'Welfare Aid';
  date: string;
  month: number;
  year: number;
  description: string;
  party: string;
  paymentMethod: string;
  amount: number;
  status: string;
  approvedBy: string;
  approvedAt: string;
}

export function FinancialReportingPage() {
  const [donations, setDonations] = useState<any[]>([]);
  const [aid, setAid] = useState<any[]>([]);
  const [openingBalRow, setOpeningBalRow] = useState<{ balance: number; as_of_date: string | null } | null>(null);
  const [profilesMap, setProfilesMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const [filterMode, setFilterMode] = useState<FilterMode>('yearly');
  const [selectedYear, setSelectedYear] = useState<string>(String(now.getFullYear()));
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [customStart, setCustomStart] = useState<string>(
    new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  );
  const [customEnd, setCustomEnd] = useState<string>(now.toISOString().slice(0, 10));
  const [selectedDate, setSelectedDate] = useState<string>(now.toISOString().slice(0, 10));

  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [donRes, aidRes, obRes, profRes] = await Promise.all([
        supabase
          .from('donations')
          .select('*')
          .eq('status', 'approved')
          .is('deleted_at', null)
          .order('received_date', { ascending: false }),
        supabase
          .from('welfare_aid')
          .select('*, beneficiary:beneficiaries(name, beneficiary_code, village_area), category:expense_categories(name, name_en)')
          .eq('status', 'approved')
          .is('deleted_at', null)
          .order('date', { ascending: false }),
        supabase
          .from('opening_balance')
          .select('balance, as_of_date')
          .order('as_of_date', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase.from('profiles').select('id, full_name, email'),
      ]);

      if (donRes.error) throw donRes.error;
      if (aidRes.error) throw aidRes.error;

      setDonations(donRes.data || []);
      setAid(aidRes.data || []);
      setOpeningBalRow(
        obRes.data
          ? { balance: Number(obRes.data.balance || 0), as_of_date: obRes.data.as_of_date || null }
          : { balance: 0, as_of_date: null }
      );

      const pMap: Record<string, string> = {};
      (profRes.data || []).forEach((p: any) => {
        pMap[p.id] = p.full_name || p.email || p.id;
      });
      setProfilesMap(pMap);
    } catch (err: any) {
      console.error('Financial reporting fetch failed:', err);
      setError(err?.message || 'Failed to load approved financial records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const allLedger: LedgerRow[] = useMemo(() => {
    const donRows: LedgerRow[] = donations.map((d: any) => {
      const dt = String(d.received_date || '').slice(0, 10);
      const parsed = dt ? new Date(`${dt}T00:00:00`) : new Date();
      return {
        id: d.id,
        refNumber: d.donation_number || d.id,
        type: 'Income (Donation)',
        date: dt,
        month: Number(d.month || parsed.getMonth() + 1),
        year: Number(d.year || parsed.getFullYear()),
        description: d.note || 'Approved Donation',
        party: d.reference_number ? `Ref: ${d.reference_number}` : 'Donor',
        paymentMethod: formatPaymentMethod(d.payment_method),
        amount: Number(d.amount || 0),
        status: d.status,
        approvedBy: d.approved_by ? (profilesMap[d.approved_by] || d.approved_by) : 'President',
        approvedAt: d.approved_at ? String(d.approved_at).slice(0, 10) : '',
      };
    });

    const aidRows: LedgerRow[] = aid.map((a: any) => {
      const dt = String(a.date || '').slice(0, 10);
      const parsed = dt ? new Date(`${dt}T00:00:00`) : new Date();
      const ben = a.beneficiary;
      const partyLabel = ben
        ? `${ben.beneficiary_code || ''} ${ben.name || ''}${ben.village_area ? ` (${ben.village_area})` : ''}`.trim()
        : 'Beneficiary';
      return {
        id: a.id,
        refNumber: a.aid_number || a.id,
        type: 'Welfare Aid',
        date: dt,
        month: Number(a.month || parsed.getMonth() + 1),
        year: Number(a.year || parsed.getFullYear()),
        description: a.description || a.category?.name_en || a.category?.name || 'Welfare Aid',
        party: partyLabel,
        paymentMethod: formatPaymentMethod(a.payment_method),
        amount: Number(a.amount || 0),
        status: a.status,
        approvedBy: a.approved_by ? (profilesMap[a.approved_by] || a.approved_by) : 'President',
        approvedAt: a.approved_at ? String(a.approved_at).slice(0, 10) : '',
      };
    });

    return [...donRows, ...aidRows].sort((a, b) => b.date.localeCompare(a.date));
  }, [donations, aid, profilesMap]);

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([new Date().getFullYear()]);
    allLedger.forEach((r) => {
      if (r.year && !Number.isNaN(r.year)) yrs.add(r.year);
    });
    return Array.from(yrs).sort((a, b) => b - a);
  }, [allLedger]);

  const { periodStart, periodEnd, periodLabel } = useMemo(() => {
    if (filterMode === 'all') {
      return { periodStart: null as string | null, periodEnd: null as string | null, periodLabel: 'All Time' };
    }
    if (filterMode === 'daily') {
      return { periodStart: selectedDate, periodEnd: selectedDate, periodLabel: `Daily: ${selectedDate}` };
    }
    if (filterMode === 'weekly') {
      const end = new Date(`${selectedDate}T00:00:00`);
      const start = new Date(end);
      start.setDate(end.getDate() - 6);
      const s = start.toISOString().slice(0, 10);
      return { periodStart: s, periodEnd: selectedDate, periodLabel: `Weekly: ${s} to ${selectedDate}` };
    }
    if (filterMode === 'custom') {
      return {
        periodStart: customStart || null,
        periodEnd: customEnd || null,
        periodLabel: `Custom: ${customStart || '...'} to ${customEnd || '...'}`,
      };
    }
    const yr = selectedYear === 'all' ? null : Number(selectedYear);
    const mo = selectedMonth === 'all' ? null : Number(selectedMonth);
    if (yr && mo) {
      const s = `${yr}-${String(mo).padStart(2, '0')}-01`;
      const lastDay = new Date(yr, mo, 0).getDate();
      const e = `${yr}-${String(mo).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      return { periodStart: s, periodEnd: e, periodLabel: `${MONTHS[mo - 1]} ${yr}` };
    }
    if (yr) {
      return { periodStart: `${yr}-01-01`, periodEnd: `${yr}-12-31`, periodLabel: `Year ${yr}` };
    }
    return { periodStart: null, periodEnd: null, periodLabel: 'All Time' };
  }, [filterMode, selectedDate, customStart, customEnd, selectedYear, selectedMonth]);

  const filteredDonations = useMemo(() => {
    return allLedger.filter((r) => {
      if (r.type !== 'Income (Donation)') return false;
      if (periodStart && r.date < periodStart) return false;
      if (periodEnd && r.date > periodEnd) return false;
      if (filterMode === 'monthly' && selectedMonth !== 'all' && r.month !== Number(selectedMonth)) return false;
      return true;
    });
  }, [allLedger, periodStart, periodEnd, filterMode, selectedMonth]);

  const filteredAid = useMemo(() => {
    return allLedger.filter((r) => {
      if (r.type !== 'Welfare Aid') return false;
      if (periodStart && r.date < periodStart) return false;
      if (periodEnd && r.date > periodEnd) return false;
      if (filterMode === 'monthly' && selectedMonth !== 'all' && r.month !== Number(selectedMonth)) return false;
      return true;
    });
  }, [allLedger, periodStart, periodEnd, filterMode, selectedMonth]);

  const filteredLedger = useMemo(
    () => [...filteredDonations, ...filteredAid].sort((a, b) => b.date.localeCompare(a.date)),
    [filteredDonations, filteredAid]
  );

  // Accurate Accounting Balance Sheet
  const baseOpening = openingBalRow?.balance || 0;
  const openingAsOf = openingBalRow?.as_of_date || null;

  const priorNet = useMemo(() => {
    if (!periodStart) return 0;
    return allLedger.reduce((sum, r) => {
      if (r.date >= periodStart) return sum;
      if (openingAsOf && r.date < openingAsOf) return sum;
      return r.type === 'Income (Donation)' ? sum + r.amount : sum - r.amount;
    }, 0);
  }, [allLedger, periodStart, openingAsOf]);

  const openingBalance = baseOpening + priorNet;
  const totalDonations = filteredDonations.reduce((s, r) => s + r.amount, 0);
  const totalAid = filteredAid.reduce((s, r) => s + r.amount, 0);
  const closingBalance = openingBalance + totalDonations - totalAid;

  const allTimeIncome = allLedger.filter((r) => r.type === 'Income (Donation)').reduce((s, r) => s + r.amount, 0);
  const allTimeAid = allLedger.filter((r) => r.type === 'Welfare Aid').reduce((s, r) => s + r.amount, 0);
  const currentAvailableBalance = baseOpening + allTimeIncome - allTimeAid;

  // 12-Month Breakdown for selectedYear (or current year)
  const reportYear = selectedYear !== 'all' ? Number(selectedYear) : new Date().getFullYear();
  const monthlyBreakdown = useMemo(() => {
    let running = baseOpening + allLedger.reduce((sum, r) => {
      if (r.year >= reportYear) return sum;
      if (openingAsOf && r.date < openingAsOf) return sum;
      return r.type === 'Income (Donation)' ? sum + r.amount : sum - r.amount;
    }, 0);

    return MONTHS.map((name, idx) => {
      const m = idx + 1;
      const mIncome = allLedger
        .filter((r) => r.type === 'Income (Donation)' && r.year === reportYear && r.month === m)
        .reduce((s, r) => s + r.amount, 0);
      const mAid = allLedger
        .filter((r) => r.type === 'Welfare Aid' && r.year === reportYear && r.month === m)
        .reduce((s, r) => s + r.amount, 0);
      running = running + mIncome - mAid;
      return { month: name, income: mIncome, aid: mAid, closing: running };
    });
  }, [allLedger, reportYear, baseOpening, openingAsOf]);

  const yearlySummary = useMemo(() => {
    return availableYears.map((yr) => {
      const inc = allLedger
        .filter((r) => r.type === 'Income (Donation)' && r.year === yr)
        .reduce((s, r) => s + r.amount, 0);
      const exp = allLedger
        .filter((r) => r.type === 'Welfare Aid' && r.year === yr)
        .reduce((s, r) => s + r.amount, 0);
      return { year: yr, income: inc, aid: exp, net: inc - exp };
    });
  }, [allLedger, availableYears]);

  // Render Chart.js
  useEffect(() => {
    if (!chartCanvasRef.current) return;
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }
    chartInstanceRef.current = new Chart(chartCanvasRef.current, {
      type: 'bar',
      data: {
        labels: monthlyBreakdown.map((m) => m.month.slice(0, 3)),
        datasets: [
          {
            label: 'Donations (PKR)',
            data: monthlyBreakdown.map((m) => m.income),
            backgroundColor: 'rgba(16, 185, 129, 0.8)',
            borderRadius: 6,
          },
          {
            label: 'Welfare Aid (PKR)',
            data: monthlyBreakdown.map((m) => m.aid),
            backgroundColor: 'rgba(239, 68, 68, 0.75)',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top' },
        },
        scales: {
          y: { beginAtZero: true },
        },
      },
    });
    return () => {
      chartInstanceRef.current?.destroy();
    };
  }, [monthlyBreakdown]);

  // Export PDF Audit Report
  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    doc.setFontSize(18);
    doc.setTextColor(6, 95, 70);
    doc.text('Dast-e-Umeed Welfare', 40, 46);
    doc.setFontSize(12);
    doc.setTextColor(55, 65, 81);
    doc.text('Official Financial Audit Report (Approved Records Only)', 40, 64);
    doc.setFontSize(10);
    doc.text(`Period: ${periodLabel}   |   Generated: ${new Date().toLocaleDateString('en-GB')}`, 40, 80);

    autoTable(doc, {
      startY: 96,
      head: [['Financial Summary Metric', 'Amount (PKR)']],
      body: [
        ['Opening Balance', formatCurrency(openingBalance)],
        ['Total Approved Donations (Income)', formatCurrency(totalDonations)],
        ['Total Approved Welfare Aid Distributed', formatCurrency(totalAid)],
        ['Closing Balance (Opening + Income - Aid)', formatCurrency(closingBalance)],
        ['Current Available Organization Balance', formatCurrency(currentAvailableBalance)],
        ['Total Approved Transactions in Period', String(filteredLedger.length)],
      ],
      headStyles: { fillColor: [5, 150, 105] },
    });

    const afterSummaryY = (doc as any).lastAutoTable?.finalY || 240;
    doc.setFontSize(12);
    doc.setTextColor(17, 24, 39);
    doc.text(`Monthly Breakdown (${reportYear})`, 40, afterSummaryY + 24);

    autoTable(doc, {
      startY: afterSummaryY + 32,
      head: [['Month', 'Income (PKR)', 'Welfare Aid (PKR)', 'Closing Balance (PKR)']],
      body: monthlyBreakdown.map((m) => [
        m.month,
        formatCurrency(m.income),
        formatCurrency(m.aid),
        formatCurrency(m.closing),
      ]),
      headStyles: { fillColor: [31, 41, 55] },
    });

    const afterMonthY = (doc as any).lastAutoTable?.finalY || 500;
    if (afterMonthY > 680) doc.addPage();
    const ledgerY = afterMonthY > 680 ? 40 : afterMonthY + 24;
    doc.setFontSize(12);
    doc.text('Approved Transaction Ledger', 40, ledgerY);

    autoTable(doc, {
      startY: ledgerY + 8,
      head: [['ID', 'Type', 'Date', 'Description / Party', 'Amount']],
      body: filteredLedger.map((r) => [
        r.refNumber,
        r.type === 'Income (Donation)' ? 'Income' : 'Aid',
        r.date,
        `${r.description} | ${r.party}`.slice(0, 55),
        formatCurrency(r.amount),
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [5, 150, 105] },
    });

    doc.save(`Dast-e-Umeed-Audit-Report-${periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`);
  };

  // Export 8-Sheet Excel Report
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.json_to_sheet([
      { Metric: 'Reporting Period', Value: periodLabel },
      { Metric: 'Generated Date', Value: new Date().toISOString().slice(0, 10) },
      { Metric: 'Opening Balance (PKR)', Value: openingBalance },
      { Metric: 'Total Approved Donations (PKR)', Value: totalDonations },
      { Metric: 'Total Approved Welfare Aid (PKR)', Value: totalAid },
      { Metric: 'Closing Balance (PKR)', Value: closingBalance },
      { Metric: 'Current Available Balance (PKR)', Value: currentAvailableBalance },
      { Metric: 'Approved Transactions Count', Value: filteredLedger.length },
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Financial Summary');

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(filteredDonations.map((r) => ({
        'Donation ID': r.refNumber,
        Date: r.date,
        Amount: r.amount,
        Method: r.paymentMethod,
        Reference: r.party,
        Description: r.description,
        Status: r.status,
        'Approved By': r.approvedBy,
      }))),
      'Donations & Income'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(filteredAid.map((r) => ({
        'Aid ID': r.refNumber,
        Date: r.date,
        Amount: r.amount,
        Method: r.paymentMethod,
        Beneficiary: r.party,
        Description: r.description,
        Status: r.status,
        'Approved By': r.approvedBy,
      }))),
      'Expenses'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(filteredAid.map((r) => ({
        'Aid ID': r.refNumber,
        Date: r.date,
        Beneficiary: r.party,
        Description: r.description,
        Amount: r.amount,
        'Approved Date': r.approvedAt,
      }))),
      'Financial Aid Distribution'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(monthlyBreakdown.map((m) => ({
        Month: m.month,
        'Total Income (PKR)': m.income,
        'Welfare Aid (PKR)': m.aid,
        'Closing Balance (PKR)': m.closing,
      }))),
      'Monthly Financial Report'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(yearlySummary.map((y) => ({
        Year: y.year,
        'Total Income (PKR)': y.income,
        'Total Aid (PKR)': y.aid,
        'Net Change (PKR)': y.net,
      }))),
      'Yearly Financial Summary'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(filteredLedger.map((r) => ({
        'Transaction ID': r.refNumber,
        Type: r.type,
        Date: r.date,
        Description: r.description,
        'Donor / Beneficiary': r.party,
        Method: r.paymentMethod,
        Amount: r.amount,
        Status: r.status,
        'Approved By': r.approvedBy,
        'Approval Date': r.approvedAt,
      }))),
      'Complete Transaction Ledger'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([
        { Item: 'Opening Balance', Amount: openingBalance },
        { Item: 'Add: Approved Donations', Amount: totalDonations },
        { Item: 'Less: Approved Welfare Aid', Amount: -totalAid },
        { Item: 'Calculated Closing Balance', Amount: closingBalance },
        { Item: 'Formula', Amount: 'Opening + Income - Aid' },
      ]),
      'Balance Reconciliation'
    );

    XLSX.writeFile(wb, `Dast-e-Umeed-Financial-Report-${periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '_')}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-700 to-teal-700 p-6 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 border border-white/25">
            <BarChart3 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">Financial Reporting</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold border border-white/20">
                <ShieldCheck className="h-3 w-3" /> Approved Data Only
              </span>
            </div>
            <p className="mt-1 text-sm text-emerald-50/90">
              Complete organizational audit, balance reconciliation, charts, PDF & Excel exports.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadData()} className="bg-white/10 text-white border-white/30 hover:bg-white/20">
            <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
          </Button>
          <Button size="sm" onClick={handleExportPdf} disabled={loading} className="bg-white text-emerald-800 hover:bg-emerald-50 font-semibold">
            <FileText className="mr-1.5 h-4 w-4" /> Generate PDF Audit Report
          </Button>
          <Button size="sm" onClick={handleExportExcel} disabled={loading} className="bg-emerald-900 text-white hover:bg-emerald-950 font-semibold border border-emerald-400/30">
            <FileSpreadsheet className="mr-1.5 h-4 w-4" /> Export Excel Report
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-gray-600">
                <Filter className="h-3.5 w-3.5" /> Report Type
              </label>
              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as FilterMode)}
                className="input py-1.5 text-sm"
              >
                <option value="all">All Time</option>
                <option value="daily">Daily Report</option>
                <option value="weekly">Weekly Report (7 Days)</option>
                <option value="monthly">Monthly Report</option>
                <option value="yearly">Yearly Report</option>
                <option value="custom">Custom Date Range</option>
              </select>
            </div>

            {(filterMode === 'yearly' || filterMode === 'monthly') && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="input py-1.5 text-sm"
                >
                  <option value="all">All Years</option>
                  {availableYears.map((y) => (
                    <option key={y} value={String(y)}>{y}</option>
                  ))}
                </select>
              </div>
            )}

            {filterMode === 'monthly' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">Month</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="input py-1.5 text-sm"
                >
                  <option value="all">All Months</option>
                  {MONTHS.map((m, idx) => (
                    <option key={m} value={String(idx + 1)}>{m}</option>
                  ))}
                </select>
              </div>
            )}

            {(filterMode === 'daily' || filterMode === 'weekly') && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  {filterMode === 'daily' ? 'Date' : 'Week Ending'}
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="input py-1.5 text-sm"
                />
              </div>
            )}

            {filterMode === 'custom' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">Start Date</label>
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="input py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">End Date</label>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="input py-1.5 text-sm"
                  />
                </div>
              </>
            )}

            <div className="ml-auto rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              Active Period: {periodLabel}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5 border-emerald-100">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Total Donations</p>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{formatCurrency(totalDonations)}</p>
          <p className="mt-1 text-xs text-gray-500">{filteredDonations.length} approved entries</p>
        </Card>

        <Card className="p-5 border-red-100">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Total Aid Distributed</p>
            <TrendingDown className="h-4 w-4 text-red-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-red-600">{formatCurrency(totalAid)}</p>
          <p className="mt-1 text-xs text-gray-500">{filteredAid.length} approved entries</p>
        </Card>

        <Card className="p-5 border-blue-100">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Closing Balance</p>
            <Wallet className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-700">{formatCurrency(closingBalance)}</p>
          <p className="mt-1 text-xs text-gray-500">Opening: {formatCurrency(openingBalance)}</p>
        </Card>

        <Card className="p-5 border-purple-100">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Available Balance</p>
            <CheckCircle2 className="h-4 w-4 text-purple-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-purple-700">{formatCurrency(currentAvailableBalance)}</p>
          <p className="mt-1 text-xs text-gray-500">{filteredLedger.length} total period txns</p>
        </Card>
      </div>

      {/* Chart + Balance Sheet */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Monthly Donations vs Welfare Aid ({reportYear})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <canvas ref={chartCanvasRef} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Balance Sheet Reconciliation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-gray-100 pb-2">
              <span className="text-gray-600">Opening Balance</span>
              <span className="font-semibold text-gray-900">{formatCurrency(openingBalance)}</span>
            </div>
            <div className="flex justify-between border-b border-gray-100 pb-2">
              <span className="text-emerald-700">+ Approved Donations</span>
              <span className="font-semibold text-emerald-700">{formatCurrency(totalDonations)}</span>
            </div>
            <div className="flex justify-between border-b border-gray-100 pb-2">
              <span className="text-red-600">- Approved Welfare Aid</span>
              <span className="font-semibold text-red-600">{formatCurrency(totalAid)}</span>
            </div>
            <div className="flex justify-between rounded-xl bg-gray-50 p-3 font-bold text-gray-900">
              <span>Closing Balance</span>
              <span>{formatCurrency(closingBalance)}</span>
            </div>
            <p className="text-[11px] text-gray-500">
              Formula: Closing = Opening + Income - Aid (no double-deduction).
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 12-Month Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">12-Month Audit Breakdown ({reportYear})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="table w-full text-sm">
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="text-right">Total Income</th>
                  <th className="text-right">Financial Aid</th>
                  <th className="text-right">Closing Balance</th>
                </tr>
              </thead>
              <tbody>
                {monthlyBreakdown.map((m) => (
                  <tr key={m.month}>
                    <td className="font-medium">{m.month}</td>
                    <td className="text-right text-emerald-700">{formatCurrency(m.income)}</td>
                    <td className="text-right text-red-600">{formatCurrency(m.aid)}</td>
                    <td className="text-right font-semibold">{formatCurrency(m.closing)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Traceable Ledger */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Complete Approved Transaction Ledger ({filteredLedger.length})</CardTitle>
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> CSV / Excel
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center text-gray-500">Loading approved financial records...</div>
          ) : filteredLedger.length === 0 ? (
            <div className="py-10 text-center text-gray-500">No approved transactions found for {periodLabel}.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table w-full text-xs">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Donor / Beneficiary</th>
                    <th className="text-right">Amount</th>
                    <th>Approved By</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLedger.map((r) => (
                    <tr key={`${r.type}-${r.id}`}>
                      <td className="font-mono font-semibold">{r.refNumber}</td>
                      <td>
                        <span className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${
                          r.type === 'Income (Donation)'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}>
                          {r.type === 'Income (Donation)' ? 'Income' : 'Aid'}
                        </span>
                      </td>
                      <td>{formatDate(r.date)}</td>
                      <td>{r.description}</td>
                      <td>{r.party}</td>
                      <td className="text-right font-semibold">{formatCurrency(r.amount)}</td>
                      <td>{r.approvedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}