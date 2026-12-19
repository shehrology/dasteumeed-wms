import { OrgLogo } from '../../components/ui/OrgLogo';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getFinancialSummary, getDonationStats, getWelfareAidStats, getStatementStats, getAuditStats } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Badge, RoleBadge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { DashboardChart } from '../../components/ui/DashboardChart';
import { cn, formatCurrency, formatNumber } from "../../lib/utils/helpers";;
import {
  DollarSign,
  FileText,
  Shield,
  Clock,
  BarChart2,
  TrendingUp,
  ArrowUpRight,
  TrendingDown,
  RefreshCw,
  Users,
  Settings,
  Activity,
  ClipboardList,
  Trash2
} from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  subValue?: string;
  icon: React.ReactNode;
  iconColor: string;
  trend?: 'up' | 'down' | 'neutral';
  clickable?: boolean;
  onClick?: () => void;
}

function StatCard({ title, value, subValue, icon, iconColor, trend = 'up', clickable, onClick }: StatCardProps) {
  return (
    <Card className={cn('hover:shadow-md transition-shadow', clickable && 'cursor-pointer')} onClick={clickable ? onClick : undefined}>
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

// Simple chart component placeholder
export function AdminDashboard() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [donationStats, setDonationStats] = useState<Awaited<ReturnType<typeof getDonationStats>> | null>(null);
  const [aidStats, setAidStats] = useState<Awaited<ReturnType<typeof getWelfareAidStats>> | null>(null);
  const [statementStats, setStatementStats] = useState<Awaited<ReturnType<typeof getStatementStats>> | null>(null);
  const [financial, setFinancial] = useState<Awaited<ReturnType<typeof getFinancialSummary>> | null>(null);
  const [auditStats, setAuditStats] = useState<Awaited<ReturnType<typeof getAuditStats>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async () => {
    try {
      const [donations, aid, statements, fin, audit] = await Promise.all([
        getDonationStats(),
        getWelfareAidStats(),
        getStatementStats(),
        getFinancialSummary(),
        getAuditStats(),
      ]);
      setDonationStats(donations);
      setAidStats(aid);
      setStatementStats(statements);
      setFinancial(fin);
      setAuditStats(audit);
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
  const monthlyDonations = financial?.monthly_donations || 0;
  const monthlyAid = financial?.monthly_aid || 0;
  const donationCount = donationStats?.total || 0;
  const aidCount = aidStats?.total || 0;
  const pendingDonations = donationStats?.pending || 0;
  const pendingAid = aidStats?.pending || 0;
  const pendingStatements = statementStats?.pending || 0;
  const totalPending = pendingDonations + pendingAid + pendingStatements;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3"><OrgLogo className="h-9 w-9 rounded-md" /><h1 className="text-2xl font-bold text-gray-900">Welcome back, {profile?.full_name}</h1></div>
          <p className="text-gray-600">Administrator Dashboard - Central monitoring and system management</p>
        </div>
        <div className="flex items-center gap-2">
          <RoleBadge role={profile?.role as 'admin'} />
          <Button variant="outline" size="sm" onClick={handleRefresh} loading={refreshing}>
            <RefreshCw className={cn('h-4 w-4 mr-1', refreshing && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Main Metric Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Donations"
          value={formatCurrency(totalDonations)}
          subValue={`Transactions : ${formatNumber(Number((donationStats as any)?.monthlyCount ?? (donationStats as any)?.monthly_count ?? donationStats?.total ?? 0))}`}
          icon={<DollarSign className="h-5 w-5" />}
          iconColor="bg-green-100 text-green-600"
          clickable
          onClick={() => navigate('/admin/donations')}
        />
        <StatCard
          title="Total Aid Distributed"
          value={formatCurrency(totalAid)}
          subValue={`Distributions : ${formatNumber(Number((aidStats as any)?.monthlyCount ?? (aidStats as any)?.monthly_count ?? aidStats?.total ?? 0))}`}
          icon={<FileText className="h-5 w-5" />}
          iconColor="bg-blue-100 text-blue-600"
          clickable
          onClick={() => navigate('/admin/welfare-aid')}
        />
        <StatCard
          title="Current Balance"
          value={formatCurrency(balance)}
          subValue={balance >= 0 ? 'Positive' : 'Negative'}
          trend={balance >= 0 ? 'up' : 'down'}
          icon={<Shield className="h-5 w-5" />}
          iconColor="bg-purple-100 text-purple-600"
        />
        <StatCard
          title="Pending Approvals"
          value={formatNumber(totalPending)}
          subValue={`Donations: ${pendingDonations} | Aid: ${pendingAid} | Statements: ${pendingStatements}`}
          icon={<Clock className="h-5 w-5" />}
          iconColor="bg-yellow-100 text-yellow-600"
          clickable
          onClick={() => navigate('/admin/pending-approvals')}
        />
      </div>

      {/* Financial Statistics & Graphs */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <DashboardChart type="bar" labels={["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]} datasets={[{ label: 'Monthly Donations (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((donationStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (donationStats?.monthly || 0) : 0))), backgroundColor: '#16a34a' }]} />
        <DashboardChart type="bar" labels={["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]} datasets={[{ label: 'Monthly Welfare Aid (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((aidStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (aidStats?.monthly || 0) : 0))), backgroundColor: '#dc2626' }]} />
        <DashboardChart type="line" labels={["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]} datasets={[{ label: 'Monthly Donations (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((donationStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (donationStats?.monthly || 0) : 0))), borderColor: '#16a34a', fill: false }, { label: 'Monthly Welfare Aid (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((aidStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (aidStats?.monthly || 0) : 0))), borderColor: '#dc2626', fill: false }]} />
        <DashboardChart type="doughnut" labels={['Approved Donations (PKR)','Approved Welfare Aid (PKR)']} datasets={[{ label: 'Amount (PKR)', data: [Number(donationStats?.total || 0), Number(aidStats?.total || 0)], backgroundColor: ['#16a34a','#dc2626'] }]} />
      </div>

      {/* Quick Stats Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Quick Stats Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 text-center">
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-gray-900">{formatNumber(donationCount)}</div>
              <div className="text-sm text-gray-500">Total Approved Donations</div>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-gray-900">{formatNumber(aidCount)}</div>
              <div className="text-sm text-gray-500">Total Approved Aid Records</div>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-gray-900">{formatNumber(auditStats?.total || 0)}</div>
              <div className="text-sm text-gray-500">Total Audit Log Entries</div>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-gray-900">{formatNumber(auditStats?.thisMonth || 0)}</div>
              <div className="text-sm text-gray-500">Activity This Month</div>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-gray-900">{formatNumber(auditStats?.byRole?.finance || 0)}</div>
              <div className="text-sm text-gray-500">Finance Activity</div>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-gray-900">{formatNumber(auditStats?.byRole?.president || 0)}</div>
              <div className="text-sm text-gray-500">President Activity</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
