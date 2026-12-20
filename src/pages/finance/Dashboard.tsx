import { OrgLogo } from '../../components/ui/OrgLogo';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFinancialSummary, getDonationStats, getWelfareAidStats, getDonations, getWelfareAid, getStatements } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { RoleBadge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { DashboardChart } from '../../components/ui/DashboardChart';
import { cn, formatCurrency, formatNumber } from '../../lib/utils/helpers';
import {
  DollarSign,
  FileText,
  Clock,
  ArrowUpRight,
  BarChart2,
  Shield,
  TrendingDown,
  RefreshCw
} from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  subValue?: string;
  icon: React.ReactNode;
  iconColor: string;
  trend?: 'up' | 'down' | 'neutral';
  onClick?: () => void;
}

function StatCard({ title, value, subValue, icon, iconColor, trend = 'up', onClick }: StatCardProps) {
  return (
    <Card
      className={cn(
        'hover:shadow-md transition-shadow',
        onClick && 'cursor-pointer hover:border-yellow-400'
      )}
      onClick={onClick}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-gray-500">{title}</CardTitle>
        <div className={cn('p-2 rounded-lg', iconColor)}>{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
        {subValue && (
          <p className="text-xs font-medium mt-1 flex items-center gap-1 text-gray-500">
            {trend === 'up' && <ArrowUpRight className="h-3 w-3 text-green-600" />}
            {trend === 'down' && <TrendingDown className="h-3 w-3 text-red-600" />}
            {subValue}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function FinanceDashboard() {
  const navigate = useNavigate();
  const [financial, setFinancial] = useState<Awaited<ReturnType<typeof getFinancialSummary>> | null>(null);
  const [donationStats, setDonationStats] = useState<Awaited<ReturnType<typeof getDonationStats>> | null>(null);
  const [aidStats, setAidStats] = useState<Awaited<ReturnType<typeof getWelfareAidStats>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [correctionCount, setCorrectionCount] = useState(0);
  const [corrBreakdown, setCorrBreakdown] = useState({ donations: 0, aid: 0, statements: 0 });
  const [pendingStatements, setPendingStatements] = useState(0);

  const fetchStats = async () => {
    try {
      const [fin, donations, aid, donCorr, aidCorr, stmtCorr, stmtPend] = await Promise.all([
        getFinancialSummary(),
        getDonationStats(),
        getWelfareAidStats(),
        getDonations({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'correction_requested', created_by: undefined }),
        getWelfareAid({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'correction_requested', created_by: undefined, category_id: undefined }),
        getStatements({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'correction_requested' }),
        getStatements({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'pending' }),
      ]);
      const getTotal = (res: any) => Number(res?.count ?? res?.total ?? res?.total_count ?? res?.pagination?.total ?? (Array.isArray(res?.data) ? res.data.length : 0));
      const donCorrCount = getTotal(donCorr);
      const aidCorrCount = getTotal(aidCorr);
      const stmtCorrCount = getTotal(stmtCorr);
      setCorrBreakdown({ donations: donCorrCount, aid: aidCorrCount, statements: stmtCorrCount });
      const corrTotal = donCorrCount + aidCorrCount + stmtCorrCount;
      setCorrectionCount(corrTotal);
      setPendingStatements(getTotal(stmtPend));
      setPendingStatements(getTotal(stmtPend));
      setFinancial(fin);
      setDonationStats(donations);
      setAidStats(aid);
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchStats();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    void fetchStats();
  };

  if (loading) {
    return (
    <div className="space-y-6">
      <style>{`@keyframes finance-bulb-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(220,38,38,0.16), 0 0 10px rgba(220,38,38,0.22); } 50% { box-shadow: 0 0 0 4px rgba(220,38,38,0.28), 0 0 28px rgba(220,38,38,0.62); } } .finance-pending-bulb { animation: finance-bulb-pulse 2.2s ease-in-out infinite; border: 2px solid #ef4444 !important; background-color: #fef2f2 !important; border-radius: 0.75rem; }`}</style>
      {correctionCount > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span><strong>Corrections Requested:</strong> {formatNumber(correctionCount)} {correctionCount === 1 ? 'entry needs' : 'entries need'} editing and resubmission.</span>
          <Button size="sm" variant="outline" onClick={() => navigate('/finance/pending')}>Review in Pending</Button>
        </div>
      )}<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map(i => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Loading...</CardTitle>
                <div className="h-8 w-8 bg-gray-200 rounded-lg" />
              </CardHeader>
              <CardContent>
                <div className="h-8 w-24 bg-gray-200 rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Donations"
          value={formatCurrency(Number(financial?.total_donations || 0))}
          subValue={`${formatNumber(Number(donationStats?.total || 0))} transactions`}
          icon={<DollarSign className="h-5 w-5" />}
          iconColor="text-emerald-600"
        />
        <StatCard
          title="Total Aid Distributed"
          value={formatCurrency(Number(financial?.total_aid || 0))}
          subValue={`${formatNumber(Number(aidStats?.total || 0))} ${Number(aidStats?.total || 0) === 1 ? 'Aid Distribution' : 'Aid Distributions'}`}
          icon={<FileText className="h-5 w-5" />}
          iconColor="text-blue-600"
        />
        <StatCard
          title="Available Balance"
          value={formatCurrency(Number(financial?.balance || 0))}
          subValue={Number(financial?.balance || 0) >= 0 ? 'Positive' : 'Negative'}
          trend={Number(financial?.balance || 0) >= 0 ? 'up' : 'down'}
          icon={<Shield className="h-5 w-5" />}
          iconColor="text-purple-600"
        />
        <div className={correctionCount > 0 ? 'finance-pending-bulb' : ''}>
          <StatCard
            title="Pending Approvals"
            value={formatNumber(Number(donationStats?.pending || 0) + Number(aidStats?.pending || 0) + pendingStatements + correctionCount)}
            subValue={`Donations: ${formatNumber(corrBreakdown.donations)} | Aid: ${formatNumber(corrBreakdown.aid)} | Statements: ${formatNumber(corrBreakdown.statements)}`}
            icon={<Clock className="h-5 w-5" />}
            iconColor={correctionCount > 0 ? 'text-red-600 animate-pulse' : ((Number(donationStats?.pending || 0) + Number(aidStats?.pending || 0) + pendingStatements) > 0 ? 'text-amber-600' : 'text-blue-600')}
            onClick={() => navigate('/finance/pending')}
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <DashboardChart
          type="bar"
          labels={['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']}
          datasets={[{ label: 'Monthly Donations (PKR)', data: Array.from({ length: 12 }, (_, i) => i === 11 ? Number(financial?.total_donations || 0) : 0), backgroundColor: '#16a34a' }]}
        />
        <DashboardChart
          type="doughnut"
          labels={['Approved Donations (PKR)','Approved Welfare Aid (PKR)']}
          datasets={[{ label: 'Amount (PKR)', data: [Number(financial?.total_donations || 0), Number(financial?.total_aid || 0)], backgroundColor: ['#16a34a','#dc2626'] }]}
        />
        <DashboardChart
          type="line"
          labels={['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']}
          datasets={[
            { label: 'Monthly Donations (PKR)', data: Array.from({ length: 12 }, (_, i) => i === 11 ? Number(financial?.total_donations || 0) : 0), borderColor: '#16a34a', tension: 0.25 },
            { label: 'Monthly Welfare Aid (PKR)', data: Array.from({ length: 12 }, (_, i) => i === 11 ? Number(financial?.total_aid || 0) : 0), borderColor: '#dc2626', tension: 0.25 }
          ]}
        />
        <DashboardChart
          type="doughnut"
          labels={['Approved Donations (PKR)','Approved Welfare Aid (PKR)']}
          datasets={[{ label: 'Amount (PKR)', data: [Number(financial?.total_donations || 0), Number(financial?.total_aid || 0)], backgroundColor: ['#16a34a','#dc2626'] }]}
        />
      </div>
    </div>
  );
}
}
