import { supabase } from '../supabase/client';

export type ReportFilterMode = 'all' | 'year' | 'month' | 'day' | 'week' | 'custom';

export interface ReportFilters {
  mode: ReportFilterMode;
  year: number;
  month: number;
  anchorDate: string;
  startDate: string;
  endDate: string;
  paymentMethod?: string;
  categoryId?: string;
  search?: string;
}

export interface OpeningBalanceRow {
  balance: number;
  as_of_date: string | null;
}

export interface LedgerRow {
  id: string;
  date: string;
  txNumber: string;
  type: 'Donation' | 'Welfare Aid';
  description: string;
  counterparty: string;
  paymentMethod: string;
  income: number;
  expense: number;
  runningBalance: number;
  sortKey: string;
}

export interface MonthlyBreakdownRow {
  key: string;
  label: string;
  year: number;
  month: number;
  income: number;
  expense: number;
  netMovement: number;
  txCount: number;
}

export interface FinancialSummary {
  openingBalance: number;
  totalDonations: number;
  totalAid: number;
  closingBalance: number;
  currentAvailableBalance: number;
  totalApprovedTransactions: number;
  totalAidDistributions: number;
  periodLabel: string;
  breakdownHeading: string;
}

export interface FinancialReportDataset {
  summary: FinancialSummary;
  monthlyBreakdown: MonthlyBreakdownRow[];
  ledger: LedgerRow[];
  filteredDonationsCount: number;
  filteredAidCount: number;
  openingBalanceMeta: OpeningBalanceRow;
  showLedgerEntries: boolean;
}

const PAGE_SIZE = 1000;

function toIsoDateOnly(input?: string | null): string {
  return input ? String(input).slice(0, 10) : '';
}

function toSafeAmount(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function monthLabel(year: number, month: number): string {
  const dt = new Date(Date.UTC(year, month - 1, 1));
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function getWeekRange(anchorIso: string): { start: string; end: string } {
  const base = new Date(`${anchorIso}T00:00:00Z`);
  const day = base.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const startDt = new Date(base);
  startDt.setUTCDate(base.getUTCDate() + diffToMonday);
  const endDt = new Date(startDt);
  endDt.setUTCDate(startDt.getUTCDate() + 6);
  return {
    start: startDt.toISOString().slice(0, 10),
    end: endDt.toISOString().slice(0, 10),
  };
}

export function getPeriodBounds(filters: ReportFilters): { start: string | null; end: string | null; label: string } {
  switch (filters.mode) {
    case 'all':
      return { start: null, end: null, label: 'All Years & All Months' };
    case 'year':
      return { start: `${filters.year}-01-01`, end: `${filters.year}-12-31`, label: `Year ${filters.year}` };
    case 'month': {
      const m = String(filters.month).padStart(2, '0');
      const lastDay = new Date(Date.UTC(filters.year, filters.month, 0)).getUTCDate();
      return {
        start: `${filters.year}-${m}-01`,
        end: `${filters.year}-${m}-${String(lastDay).padStart(2, '0')}`,
        label: monthLabel(filters.year, filters.month),
      };
    }
    case 'day':
      return { start: filters.anchorDate, end: filters.anchorDate, label: `Daily (${filters.anchorDate})` };
    case 'week': {
      const { start, end } = getWeekRange(filters.anchorDate);
      return { start, end, label: `Weekly (${start} to ${end})` };
    }
    case 'custom':
      return {
        start: filters.startDate || null,
        end: filters.endDate || null,
        label: `Custom Range (${filters.startDate || 'Start'} to ${filters.endDate || 'End'})`,
      };
  }
}

export function isDateInPeriod(isoDate: string, filters: ReportFilters): boolean {
  if (!isoDate) return false;
  const { start, end } = getPeriodBounds(filters);
  if (start && isoDate < start) return false;
  if (end && isoDate > end) return false;
  return true;
}

async function fetchAllApprovedDonations(): Promise<any[]> {
  const rows: any[] = [];
  const seen = new Set<string>();
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('donations')
      .select('*')
      .eq('status', 'approved')
      .is('deleted_at', null)
      .order('received_date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    if (!data || data.length === 0) break;
    for (const row of data) {
      if (!seen.has(row.id)) {
        seen.add(row.id);
        rows.push(row);
      }
    }
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return rows;
}

async function fetchAllApprovedAid(): Promise<any[]> {
  const rows: any[] = [];
  const seen = new Set<string>();
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('welfare_aid')
      .select('*, beneficiary:beneficiaries(name, beneficiary_code, village_area), category:expense_categories(name, name_en)')
      .eq('status', 'approved')
      .is('deleted_at', null)
      .order('date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    if (!data || data.length === 0) break;
    for (const row of data) {
      if (!seen.has(row.id)) {
        seen.add(row.id);
        rows.push(row);
      }
    }
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return rows;
}

export async function fetchFinancialReportSource() {
  const [donations, aid, obRes, profilesRes] = await Promise.all([
    fetchAllApprovedDonations(),
    fetchAllApprovedAid(),
    supabase
      .from('opening_balance')
      .select('balance, as_of_date')
      .order('as_of_date', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('profiles').select('id, full_name, email'),
  ]);

  if (obRes.error) console.warn('opening_balance read skipped:', obRes.error.message);

  const openingBalanceMeta: OpeningBalanceRow = obRes.data
    ? { balance: toSafeAmount(obRes.data.balance), as_of_date: toIsoDateOnly(obRes.data.as_of_date) || null }
    : { balance: 0, as_of_date: null };

  const profilesMap = new Map<string, string>();
  for (const p of profilesRes.data || []) {
    profilesMap.set(p.id, p.full_name || p.email || p.id);
  }

  return { donations, aid, openingBalanceMeta, profilesMap };
}

export function buildFinancialReportDataset(params: {
  donations: any[];
  aid: any[];
  openingBalanceMeta: OpeningBalanceRow;
  filters: ReportFilters;
}): FinancialReportDataset {
  const { donations, aid, openingBalanceMeta, filters } = params;
  const bounds = getPeriodBounds(filters);

  const matchesSecondary = (row: any, kind: 'donation' | 'aid') => {
    if (filters.paymentMethod && filters.paymentMethod !== 'all' && (row.payment_method || '') !== filters.paymentMethod) {
      return false;
    }
    if (kind === 'aid' && filters.categoryId && filters.categoryId !== 'all' && (row.category_id || '') !== filters.categoryId) {
      return false;
    }
    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const hay = [
        row.donation_number,
        row.aid_number,
        row.reference_number,
        row.note,
        row.description,
        row.payment_method,
        row.beneficiary?.name,
        row.category?.name_en,
        row.category?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const allDonationsSum = donations.reduce((s, d) => s + toSafeAmount(d.amount), 0);
  const allAidSum = aid.reduce((s, a) => s + toSafeAmount(a.amount), 0);
  const currentAvailableBalance = openingBalanceMeta.balance + allDonationsSum - allAidSum;

  const filteredDonations = donations.filter((d) => {
    const iso = toIsoDateOnly(d.received_date || d.created_at);
    return isDateInPeriod(iso, filters) && matchesSecondary(d, 'donation');
  });

  const filteredAid = aid.filter((a) => {
    const iso = toIsoDateOnly(a.date || a.created_at);
    return isDateInPeriod(iso, filters) && matchesSecondary(a, 'aid');
  });

  let periodOpeningBalance = openingBalanceMeta.balance;
  if (bounds.start) {
    const priorDonations = donations
      .filter((d) => {
        const iso = toIsoDateOnly(d.received_date || d.created_at);
        if (!iso || iso >= bounds.start!) return false;
        if (openingBalanceMeta.balance !== 0 && openingBalanceMeta.as_of_date && iso <= openingBalanceMeta.as_of_date) return false;
        return true;
      })
      .reduce((s, d) => s + toSafeAmount(d.amount), 0);

    const priorAid = aid
      .filter((a) => {
        const iso = toIsoDateOnly(a.date || a.created_at);
        if (!iso || iso >= bounds.start!) return false;
        if (openingBalanceMeta.balance !== 0 && openingBalanceMeta.as_of_date && iso <= openingBalanceMeta.as_of_date) return false;
        return true;
      })
      .reduce((s, a) => s + toSafeAmount(a.amount), 0);

    const baseOb =
      openingBalanceMeta.balance === 0 || !openingBalanceMeta.as_of_date || openingBalanceMeta.as_of_date < bounds.start
        ? openingBalanceMeta.balance
        : 0;

    periodOpeningBalance = baseOb + priorDonations - priorAid;
  }

  const totalDonations = filteredDonations.reduce((s, d) => s + toSafeAmount(d.amount), 0);
  const totalAid = filteredAid.reduce((s, a) => s + toSafeAmount(a.amount), 0);
  const closingBalance = periodOpeningBalance + totalDonations - totalAid;

  const rawLedger: Omit<LedgerRow, 'runningBalance'>[] = [];
  for (const d of filteredDonations) {
    const date = toIsoDateOnly(d.received_date || d.created_at);
    const amt = toSafeAmount(d.amount);
    rawLedger.push({
      id: d.id,
      date,
      txNumber: d.donation_number || d.id.slice(0, 8),
      type: 'Donation',
      description: d.note || d.reference_number || 'Approved Donation',
      counterparty: d.donor_name || 'Donor',
      paymentMethod: d.payment_method || '-',
      income: amt,
      expense: 0,
      sortKey: `${date}_0_${d.created_at || ''}_${d.id}`,
    });
  }
  for (const a of filteredAid) {
    const date = toIsoDateOnly(a.date || a.created_at);
    const amt = toSafeAmount(a.amount);
    const catName = a.category?.name_en || a.category?.name || 'Welfare Aid';
    const benName = a.beneficiary?.name ? ` (${a.beneficiary.name})` : '';
    rawLedger.push({
      id: a.id,
      date,
      txNumber: a.aid_number || a.id.slice(0, 8),
      type: 'Welfare Aid',
      description: `${catName}${benName}${a.description ? ` — ${a.description}` : ''}`,
      counterparty: a.beneficiary?.name || 'Beneficiary',
      paymentMethod: a.payment_method || '-',
      income: 0,
      expense: amt,
      sortKey: `${date}_1_${a.created_at || ''}_${a.id}`,
    });
  }
  rawLedger.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  let running = periodOpeningBalance;
  const ledger: LedgerRow[] = rawLedger.map((row) => {
    running = running + row.income - row.expense;
    return { ...row, runningBalance: running };
  });

  const monthMap = new Map<string, MonthlyBreakdownRow>();
  for (const row of ledger) {
    if (!row.date || row.date.length < 7) continue;
    const year = Number(row.date.slice(0, 4));
    const month = Number(row.date.slice(5, 7));
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const existing = monthMap.get(key) || {
      key,
      label: monthLabel(year, month),
      year,
      month,
      income: 0,
      expense: 0,
      netMovement: 0,
      txCount: 0,
    };
    existing.income += row.income;
    existing.expense += row.expense;
    existing.netMovement = existing.income - existing.expense;
    existing.txCount += 1;
    monthMap.set(key, existing);
  }

  return {
    summary: {
      openingBalance: periodOpeningBalance,
      totalDonations,
      totalAid,
      closingBalance,
      currentAvailableBalance,
      totalApprovedTransactions: ledger.length,
      totalAidDistributions: filteredAid.length,
      periodLabel: bounds.label,
      breakdownHeading:
        filters.mode === 'month'
          ? 'Monthly Financial Breakdown'
          : filters.mode === 'week'
          ? 'Weekly Financial Breakdown'
          : filters.mode === 'day'
          ? 'Daily Financial Breakdown'
          : 'Financial Breakdown',
    },
    monthlyBreakdown: Array.from(monthMap.values()).sort((a, b) => a.key.localeCompare(b.key)),
    ledger,
    filteredDonationsCount: filteredDonations.length,
    filteredAidCount: filteredAid.length,
    openingBalanceMeta,
    showLedgerEntries: filters.mode !== 'all' && filters.mode !== 'year',
  };
}