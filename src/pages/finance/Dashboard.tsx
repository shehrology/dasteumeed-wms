import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getFinancialSummary, getDonationStats, getWelfareAidStats } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Badge, RoleBadge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { cn, formatCurrency, formatNumber } from "../../lib/utils/helpers";;
import {
  DollarSign,
  FileText,
  Clock,
  TrendingUp,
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
}

function StatCard({ title, value, subValue, icon, iconColor, trend = 'up' }: StatCardProps) {
  return (
    <Card className="hover:shadow-md transition-shadow">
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

// Simple chart component placeholder - will be replaced with Chart.js
function ChartPlaceholder({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <Card className="h-64">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium text-gray-900">{title}</CardTitle>
        <p className="text-xs text-gray-500">{subtitle}</p>
      </CardHeader>
      <CardContent className="flex items-center justify-center h-full">
        <div className="text-center text-gray-400">
          <BarChart2 className="h-12 w-12 mx-auto mb-2 opacity-50" />
          <p className="text-sm">Chart.js Integration</p>
          <p className="text-xs text-gray-500">Monthly data visualization</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function FinanceDashboard() {
  const { profile } = useAuth();
  const [financial, setFinancial] = useState<Awaited<ReturnType<typeof getFinancialSummary>> | null>(null);
  const [donationStats, setDonationStats] = useState<Awaited<ReturnType<typeof getDonationStats>> | null>(null);
  const [aidStats, setAidStats] = useState<Awaited<ReturnType<typeof getWelfareAidStats>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async () => {
    try {
      const [fin, donations, aid] = await Promise.all([
        getFinancialSummary(),
        getDonationStats(),
        getWelfareAidStats(),
      ]);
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
  const pendingCount = (donationStats?.pending || 0) + (aidStats?.pending || 0);
  const donationCount = donationStats?.total || 0;
  const aidCount = aidStats?.total || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Welcome, Finance</h1>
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

      {/* Main Metric Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Donations"
          value={formatCurrency(totalDonations)}
          subValue={`${donationCount} transactions`}
          icon={<DollarSign className="h-5 w-5" />}
          iconColor="bg-green-100 text-green-600"
        />
        <StatCard
          title="Total Aid Distributed"
          value={formatCurrency(totalAid)}
          subValue={`${aidCount} transactions`}
          icon={<FileText className="h-5 w-5" />}
          iconColor="bg-blue-100 text-blue-600"
        />
        <StatCard
          title="Pending Approvals"
          value={formatNumber(pendingCount)}
          subValue={`Donations: ${donationStats?.pending || 0} | Aid: ${aidStats?.pending || 0}`}
          icon={<Clock className="h-5 w-5" />}
          iconColor="bg-yellow-100 text-yellow-600"
        />
        <StatCard
          title="Available Balance"
          value={formatCurrency(balance)}
          subValue={balance >= 0 ? 'Positive' : 'Negative'}
          trend={balance >= 0 ? 'up' : 'down'}
          icon={<Shield className="h-5 w-5" />}
          iconColor="bg-purple-100 text-purple-600"
        />
      </div>

      {/* Financial Statistics & Graphs */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <ChartPlaceholder
          title="Monthly Donations"
          subtitle="Donation amounts received each month"
        />
        <ChartPlaceholder
          title="Monthly Welfare Aid Distribution"
          subtitle="Aid distributed each month"
        />
        <ChartPlaceholder
          title="Donations vs Aid Comparison"
          subtitle="Monthly donations received against monthly aid distributed"
        />
        <ChartPlaceholder
          title="Financial Overview"
          subtitle="Clear statistics about overall financial activity"
        />
      </div>
    </div>
  );
}