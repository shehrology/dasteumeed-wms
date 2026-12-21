import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getFinancialSummary, getPublicDonations, getPublicWelfareAid } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { formatCurrency, formatDate } from '../../lib/utils/helpers';
import { Download } from 'lucide-react';
import { cn } from '../../lib/utils/helpers';
import { AppFooter } from '../../components/layout/AppFooter';

export function HomePage() {
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getFinancialSummary>> | null>(null);
  const [publicDonations, setPublicDonations] = useState<Awaited<ReturnType<typeof getPublicDonations>> | null>(null);
  const [publicAid, setPublicAid] = useState<Awaited<ReturnType<typeof getPublicWelfareAid>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
  });

  useEffect(() => {
    let active = true;
    const loadPublicData = async () => {
      setLoading(true);
      try {
        const [fin, donations, aid] = await Promise.all([
          getFinancialSummary(),
          getPublicDonations,
          getPublicWelfareAid({ page: 1, page_size: 10, month: filters.month, year: filters.year, start_date: null, end_date: null }),
        ]);
        if (!active) return;
        setSummary(fin);
        setPublicDonations(donations as any);
        setPublicAid(aid);
      } catch (err) {
        console.error('Failed to fetch public data:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadPublicData();
    return () => {
      active = false;
    };
  }, [filters.month, filters.year]);

  const handleExport = () => {
    alert('Export coming soon - PDF/Excel of approved public data');
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center py-12">Loading public data...</div>;
  }

  const donationTotal = publicDonations?.data?.reduce((sum: number, d: any) => sum + Number(d.Amount || 0), 0) || 0;
  const aidTotal = publicAid?.data?.reduce((sum: number, a: any) => sum + Number(a.Amount || 0), 0) || 0;

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
      <div className="flex justify-end mb-4">
        <Link
          to="/login"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3.5 py-1.5 text-gray-700 hover:bg-gray-50"
        >
          Staff / Admin Login
        </Link>
      </div>

      {/* Hero Section */}
      <div className="grid gap-6 md:grid-cols-2 mb-8">
        <div>
          <h1 className="text-4xl font-bold text-gray-900">
            Dast-e-Umeed Welfare
          </h1>
          <p className="text-lg text-gray-600 mt-2">
            Serving Humanity with Hope since 2026
          </p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="p-4 bg-primary-100 rounded-xl text-center">
              <p className="text-2xl font-bold text-primary-800">{formatCurrency(summary?.total_donations || 0)}</p>
              <p className="text-sm text-gray-500">Total Donations</p>
            </div>
            <div className="p-4 bg-green-100 rounded-xl text-center">
              <p className="text-2xl font-bold text-green-800">{formatCurrency(summary?.total_aid || 0)}</p>
              <p className="text-sm text-gray-500">Total Aid</p>
            </div>
            <div className="p-4 bg-purple-100 rounded-xl text-center">
              <p className="text-2xl font-bold text-purple-800">{formatCurrency(summary?.balance || 0)}</p>
              <p className="text-sm text-gray-500">Current Balance</p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <Card className="p-6">
            <h3 className="text-lg font-medium text-gray-700">Monthly Stats</h3>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
                <Button
                  key={m}
                  variant="outline"
                  size="sm"
                  className={cn(
                    'justify-start items-center gap-2',
                    filters.month === m ? 'bg-primary-100 text-primary-700' : 'text-gray-400 hover:bg-gray-100'
                  )}
                  onClick={() => setFilters({ ...filters, month: m })}
                >
                  {new Date(2000, m - 1).toLocaleString('default', { month: 'short' })}
                </Button>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-medium text-gray-700">Yearly Stats</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
              {[2026, 2025, 2024, 2023].map(y => (
                <Button
                  key={y}
                  variant={filters.year === y ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setFilters({ ...filters, year: y })}
                >
                  {y}
                </Button>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Key Stats Summary */}
      <div className="grid gap-4 mb-8">
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-700">Financial Summary</h3>
          <div className="grid gap-2">
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500">Total Donations</p>
              <p className="text-2xl font-bold text-green-600">{formatCurrency(donationTotal)}</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500">Total Aid</p>
              <p className="text-2xl font-bold text-red-600">{formatCurrency(aidTotal)}</p>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500">Balance</p>
              <p className="text-2xl font-bold text-purple-600">{formatCurrency((summary?.total_donations || 0) - (summary?.total_aid || 0))}</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-700">Financial Charts</h3>
          <div className="h-64 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400">
            <p>Income vs Expense Chart</p>
            <small className="text-xs">Chart.js integration coming soon</small>
          </div>
        </Card>
      </div>

      {/* Approved Transactions */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Approved Donations</CardTitle>
          <Button
            variant="outline"
            size="sm"
            className="float-right"
            onClick={() => handleExport()}
          >
            <Download className="h-4 w-4 mr-1" /> Export
          </Button>
        </CardHeader>
        <CardContent>
          <div className="table-container w-full max-w-full overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Reference</th>
                  <th>Month</th>
                </tr>
              </thead>
              <tbody>
                {publicDonations?.data?.map((d: any) => (
                  <tr key={d['Donation ID']}>
                    <td>{new Date(d['Date Received']).toLocaleDateString('en-GB')}</td>
                    <td>{formatCurrency(d.Amount)}</td>
                    <td>{d['Reference Number'] || 'N/A'}</td>
                    <td>{d.Month}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Approved Aid */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Approved Welfare Aid</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="table-container w-full max-w-full overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Month</th>
                </tr>
              </thead>
              <tbody>
                {publicAid?.data?.map((a: any) => (
                  <tr key={a['Aid ID']}>
                    <td>{formatDate(a.Date)}</td>
                    <td>{a.Description}</td>
                    <td>{formatCurrency(a.Amount)}</td>
                    <td>{a.Month}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Social / Contact */}
      <div className="mt-8 pt-8 border-t border-gray-200">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Contact Us</h2>
        <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <div>
            <p className="text-sm text-gray-500">Email</p>
            <p className="font-medium text-gray-900">info@dasteumeed.org</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Address</p>
            <p className="font-medium text-gray-900 truncate">Village Hund, District Swabi, KP, Pakistan</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Phone</p>
            <p className="font-medium text-gray-900">+92-xxx-xxxxxxx</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Follow Us</p>
          </div>
        </div>
      </div>
      <AppFooter />
    </div>
  );
}


