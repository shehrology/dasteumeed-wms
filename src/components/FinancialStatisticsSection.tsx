import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { DashboardChart } from './ui/DashboardChart';
import { getDonations, getWelfareAid } from '../lib/supabase/queries';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface RawEntry {
  amount?: number | string | null;
  status?: string | null;
  date?: string | null;
  donation_date?: string | null;
  aid_date?: string | null;
  distribution_date?: string | null;
  created_at?: string | null;
}

function getEntryDate(row: RawEntry): Date | null {
  const raw = row.donation_date || row.aid_date || row.distribution_date || row.date || row.created_at;
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getEntryAmount(row: RawEntry): number {
  const n = Number(row.amount ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function FinancialStatisticsSection({ refreshKey }: { refreshKey?: number }) {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [donations, setDonations] = useState<RawEntry[]>([]);
  const [aidList, setAidList] = useState<RawEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [donRes, aidRes] = await Promise.all([
        getDonations({
          page: 1,
          page_size: 5000,
          status: 'approved',
          start_date: null,
          end_date: null,
          month: null,
          year: null,
        }),
        getWelfareAid({
          page: 1,
          page_size: 5000,
          status: 'approved',
          start_date: null,
          end_date: null,
          month: null,
          year: null,
        }),
      ]);

      const donRows = Array.isArray((donRes as any)?.data)
        ? (donRes as any).data
        : Array.isArray(donRes)
          ? donRes
          : [];
      const aidRows = Array.isArray((aidRes as any)?.data)
        ? (aidRes as any).data
        : Array.isArray(aidRes)
          ? aidRes
          : [];

      // Strictly keep approved records only
      setDonations(donRows.filter((r: RawEntry) => String(r?.status || '').toLowerCase() === 'approved'));
      setAidList(aidRows.filter((r: RawEntry) => String(r?.status || '').toLowerCase() === 'approved'));
    } catch (err) {
      console.error('Failed to load financial statistics:', err);
      setError('Unable to load financial statistics right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshKey]);

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    for (const row of donations) {
      const d = getEntryDate(row);
      if (d) years.add(d.getFullYear());
    }
    for (const row of aidList) {
      const d = getEntryDate(row);
      if (d) years.add(d.getFullYear());
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [donations, aidList, currentYear]);

  useEffect(() => {
    if (!availableYears.includes(selectedYear)) {
      setSelectedYear(availableYears[0] ?? currentYear);
    }
  }, [availableYears, selectedYear, currentYear]);

  const monthlyTotals = useMemo(() => {
    const monthlyDonations = new Array(12).fill(0);
    const monthlyAid = new Array(12).fill(0);

    for (const row of donations) {
      const d = getEntryDate(row);
      if (d && d.getFullYear() === selectedYear) {
        monthlyDonations[d.getMonth()] += getEntryAmount(row);
      }
    }
    for (const row of aidList) {
      const d = getEntryDate(row);
      if (d && d.getFullYear() === selectedYear) {
        monthlyAid[d.getMonth()] += getEntryAmount(row);
      }
    }

    return { monthlyDonations, monthlyAid };
  }, [donations, aidList, selectedYear]);

  const yearlyTotals = useMemo(() => {
    const sortedYears = [...availableYears].sort((a, b) => a - b);
    const yearlyDonations = sortedYears.map(() => 0);
    const yearlyAid = sortedYears.map(() => 0);

    for (const row of donations) {
      const d = getEntryDate(row);
      if (!d) continue;
      const idx = sortedYears.indexOf(d.getFullYear());
      if (idx !== -1) yearlyDonations[idx] += getEntryAmount(row);
    }
    for (const row of aidList) {
      const d = getEntryDate(row);
      if (!d) continue;
      const idx = sortedYears.indexOf(d.getFullYear());
      if (idx !== -1) yearlyAid[idx] += getEntryAmount(row);
    }

    return {
      labels: sortedYears.map(String),
      yearlyDonations,
      yearlyAid,
    };
  }, [donations, aidList, availableYears]);

  return (
    <section className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Financial Statistics</h2>
          <p className="text-sm text-gray-500">Approved donations and welfare aid disbursements only</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="financial-stats-year" className="text-sm font-medium text-gray-700">
            Year:
          </label>
          <select
            id="financial-stats-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={'h-4 w-4 ' + (loading ? 'animate-spin' : '')} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Graph 1: Monthly Aid & Donations (Top) */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-gray-900">
              Monthly Aid &amp; Donations ({selectedYear})
            </h3>
            <p className="text-xs text-gray-500">All 12 months — Approved Donations vs. Approved Aid (PKR)</p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-gray-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-green-600" />
              Approved Donations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
              Approved Aid
            </span>
          </div>
        </div>
        <div className="w-full min-h-[260px]">
          <DashboardChart
            type="bar"
            labels={MONTH_LABELS}
            datasets={[
              {
                label: 'Approved Donations (PKR)',
                data: monthlyTotals.monthlyDonations,
                backgroundColor: '#16a34a',
              },
              {
                label: 'Approved Aid (PKR)',
                data: monthlyTotals.monthlyAid,
                backgroundColor: '#dc2626',
              },
            ]}
          />
        </div>
      </div>

      {/* Graph 2: Yearly Financial Statistics (Directly Below) */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-gray-900">Yearly Financial Statistics</h3>
            <p className="text-xs text-gray-500">Year-wise total approved donations vs. approved aid disbursements (PKR)</p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-gray-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-green-600" />
              Total Approved Donations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
              Total Approved Aid
            </span>
          </div>
        </div>
        <div className="w-full min-h-[260px]">
          <DashboardChart
            type="bar"
            labels={yearlyTotals.labels}
            datasets={[
              {
                label: 'Total Approved Donations (PKR)',
                data: yearlyTotals.yearlyDonations,
                backgroundColor: '#16a34a',
              },
              {
                label: 'Total Approved Aid (PKR)',
                data: yearlyTotals.yearlyAid,
                backgroundColor: '#dc2626',
              },
            ]}
          />
        </div>
      </div>
    </section>
  );
}

export default FinancialStatisticsSection;
