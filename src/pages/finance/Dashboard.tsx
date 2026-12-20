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
      <style>{`@keyframes finance-bulb-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(220,38,38,0.15), 0 0 8px rgba(220,38,38,0.22); } 50% { box-shadow: 0 0 0 4px rgba(220,38,38,0.28), 0 0 24px rgba(220,38,38,0.6); } } .finance-pending-bulb { animation: finance-bulb-pulse 2.2s ease-in-out infinite; border: 2px solid #ef4444 !important; background-color: #fef2f2 !important; }`}</style>
      <style>{`@keyframes finance-bulb-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(220,38,38,0.18), 0 0 8px rgba(220,38,38,0.18); border-color: rgba(248,113,113,0.75); background-color: #fef2f2; } 50% { box-shadow: 0 0 0 4px rgba(220,38,38,0.22), 0 0 26px rgba(220,38,38,0.55); border-color: #dc2626; background-color: #fee2e2; } } .finance-pending-bulb { animation: finance-bulb-pulse 2.2s ease-in-out infinite; border-width: 2px !important; border-style: solid !important; } .finance-pending-bulb > div, .finance-pending-bulb > div > div { background-color: transparent !important; border-color: transparent !important; box-shadow: none !important; }`}</style>
        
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
          {[1, 2, 3, 4].map(i => (
            <Card key={i + 4} className="animate-pulse h-64">
              <CardHeader><CardTitle className="text-sm">Loading...</CardTitle></CardHeader>
              <CardContent className="h-full"><div className="h-full bg-gray-100 rounded" /></CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const totalDonations = financial?.total_donations || 0;
  const totalAid = financial?.total_aid || 0;
  const balance = financial?.balance || 0;
  const pendingDonations = donationStats?.pending || 0;
  const pendingAid = aidStats?.pending || 0;
  const pendingCount = pendingDonations + pendingAid + pendingStatements;
  const pendingDisplayCount = pendingCount + correctionCount;
  const donationCount = donationStats?.total || 0;
  const aidCount = aidStats?.total || 0;

  return (
    <div className="space-y-6">
      
      {correctionCount > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span><strong>Corrections Requested:</strong> {formatNumber(correctionCount)} {correctionCount === 1 ? 'entry needs' : 'entries need'} editing and resubmission.</span>
          <Button size="sm" variant="outline" onClick={() => navigate('/finance/pending')}>Review in Pending</Button>
        </div>
      )}<div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3"><OrgLogo className="h-9 w-9 rounded-md" /><h1 className="text-2xl font-bold text-gray-900">Welcome, Finance</h1></div>
          <p className="text-gray-600">Finance Dashboard - Manage donations and welfare aid entries</p>
        </div>
        <div className="flex items-center gap-2">
          <RoleBadge role="finance" />
          <Button variant="outline" size="sm" onClick={handleRefresh} loading={refreshing}>
            <RefreshCw className={cn('h-4 w-4 mr-1', refreshing && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        


        <StatCard
          title="Total Donations"
          value={formatCurrency(totalDonations)}
          subValue={`${formatNumber(donationCount)} transactions`}
          icon={<DollarSign className="h-5 w-5" />}
          iconColor="bg-green-100 text-green-600"
          onClick={() => navigate('/finance/donations')}
        />
                <StatCard
          title="Total Aid Distributed"
          value={formatCurrency(totalAid)}
          subValue={`${formatNumber(aidCount)} ${aidCount === 1 ? 'Aid Distribution' : 'Aid Distributions'}`}
          icon={<FileText className="h-5 w-5" />}
          iconColor="bg-blue-100 text-blue-600"
          onClick={() => navigate('/finance/aid')}
        />
                <StatCard
          title="Available Balance"
          value={formatCurrency(balance)}
          subValue={balance >= 0 ? 'Positive' : 'Negative'}
          trend={balance >= 0 ? 'up' : 'down'}
          icon={<Shield className="h-5 w-5" />}
          iconColor="bg-purple-100 text-purple-600"
        />
        
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <DashboardChart type="bar" labels={["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]} datasets={[{ label: 'Monthly Donations (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((donationStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (donationStats?.monthly || 0) : 0))), backgroundColor: '#16a34a' }]} />
        <DashboardChart type="doughnut" labels={['Approved Donations (PKR)','Approved Welfare Aid (PKR)']} datasets={[{ label: 'Amount (PKR)', data: [Number(donationStats?.total || 0), Number(aidStats?.total || 0)], backgroundColor: ['#16a34a','#dc2626'] }]} />
        <DashboardChart type="line" labels={["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]} datasets={[{ label: 'Monthly Donations (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((donationStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (donationStats?.monthly || 0) : 0))), borderColor: '#16a34a', fill: false }, { label: 'Monthly Welfare Aid (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((aidStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (aidStats?.monthly || 0) : 0))), borderColor: '#dc2626', fill: false }]} />
        <DashboardChart type="doughnut" labels={['Approved Donations (PKR)','Approved Welfare Aid (PKR)']} datasets={[{ label: 'Amount (PKR)', data: [Number(donationStats?.total || 0), Number(aidStats?.total || 0)], backgroundColor: ['#16a34a','#dc2626'] }]} />
      </div>
        <div className={correctionCount > 0 ? 'finance-pending-bulb' : ''} style={correctionCount > 0 ? { borderColor: '#ef4444', backgroundColor: '#fef2f2' } : undefined}>
          
        <div
          style={pendingCount > 0 ? { backgroundColor: '#fef2f2', borderColor: '#fecaca', borderWidth: '1px', borderStyle: 'solid', borderRadius: '0.75rem' } : undefined}
          className={correctionCount > 0 ? 'rounded-xl finance-bulb-alert' : ''}
        >
          <div className={correctionCount > 0 ? 'rounded-xl finance-pending-bulb overflow-hidden' : ''} style={correctionCount > 0 ? { borderColor: '#ef4444', backgroundColor: '#fef2f2' } : undefined}>
          <StatCard
            title="Pending Approvals"
            value={formatNumber(pendingDisplayCount)}
            subValue={`Donations: ${formatNumber(corrBreakdown.donations)} | Aid: ${formatNumber(corrBreakdown.aid)} | Statements: ${formatNumber(corrBreakdown.statements)}`}
            icon={<Clock className="h-5 w-5" />}
            iconColor={correctionCount > 0 ? 'text-red-600 animate-pulse' : (pendingCount > 0 ? 'text-amber-600' : 'text-blue-600')}
            onClick={() => navigate('/finance/pending')}
          />
        </div>
                  </div>
        </div>
                </div>
      </div>

  );
}








