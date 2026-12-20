import { useCallback, useEffect, useMemo, useState } from 'react';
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
  const [donations, setDonations] = useState<RawEntry[]>([]);
  const [aidList, setAidList] = useState<RawEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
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
    return Array.from(years).sort((a, b) => a - b);
  }, [donations, aidList, currentYear]);

  const activeYear = availableYears[availableYears.length - 1] ?? currentYear;

  const monthlyTotals = useMemo(() => {
    const monthlyDonations = new Array(12).fill(0);
    const monthlyAid = new Array(12).fill(0);

    for (const row of donations) {
      const d = getEntryDate(row);
      if (d && d.getFullYear() === activeYear) {
        monthlyDonations[d.getMonth()] += getEntryAmount(row);
      }
    }
    for (const row of aidList) {
      const d = getEntryDate(row);
      if (d && d.getFullYear() === activeYear) {
        monthlyAid[d.getMonth()] += getEntryAmount(row);
      }
    }

    return { monthlyDonations, monthlyAid };
  }, [donations, aidList, activeYear]);

  const yearlyTotals = useMemo(() => {
    const yearlyDonations = availableYears.map(() => 0);
    const yearlyAid = availableYears.map(() => 0);

    for (const row of donations) {
      const d = getEntryDate(row);
      if (!d) continue;
      const idx = availableYears.indexOf(d.getFullYear());
      if (idx !== -1) yearlyDonations[idx] += getEntryAmount(row);
    }
    for (const row of aidList) {
      const d = getEntryDate(row);
      if (!d) continue;
      const idx = availableYears.indexOf(d.getFullYear());
      if (idx !== -1) yearlyAid[idx] += getEntryAmount(row);
    }

    return {
      labels: availableYears.map(String),
      yearlyDonations,
      yearlyAid,
    };
  }, [donations, aidList, availableYears]);

  return (
    <section className="col-span-full w-full space-y-5">
      <div className="w-full">
        <h2 className="text-xl font-semibold tracking-tight text-gray-900">Financial Statistics</h2>
        <p className="mt-1 text-sm text-gray-500">Approved donations and welfare aid disbursements only</p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
        {/* Graph 1: Monthly Aid & Donations (Left) */}
        <div className="flex h-full w-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-gray-900">
                Monthly Aid &amp; Donations ({activeYear})
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">All 12 months — Approved Donations vs. Approved Aid (PKR)</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-gray-600">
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
          <div className="w-full flex-1 min-h-[300px]">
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

        {/* Graph 2: Yearly Financial Statistics (Right) */}
        <div className="flex h-full w-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-gray-900">Yearly Financial Statistics</h3>
              <p className="mt-0.5 text-xs text-gray-500">Year-wise total approved donations vs. approved aid disbursements (PKR)</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-gray-600">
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
          <div className="w-full flex-1 min-h-[300px]">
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
      </div>
    </section>
  );
}

export default FinancialStatisticsSection;
