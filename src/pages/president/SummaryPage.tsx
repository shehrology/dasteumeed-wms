import React, { useState, useEffect, useMemo } from 'react';
import { getFinancialSummary, getDonations, getWelfareAid, getStatementStats } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation, WelfareAid } from '../../types';
import { formatCurrency, formatNumber, formatDate, getMonthOptions, getYearOptions, cn } from "../../lib/utils/helpers";;
import { Download, FileText, FileSpreadsheet, ChevronUp, ChevronDown } from 'lucide-react';

export function PresidentSummaryPage() {
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getFinancialSummary>> | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [aid, setAid] = useState<WelfareAid[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    month: 'all', // 'all' or month number as string
    year: new Date().getFullYear().toString(),
  });
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'created_at', direction: 'desc' });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [fin, don, a] = await Promise.all([
        getFinancialSummary(),
        getDonations({ page: 1, page_size: 1000, month: filters.month === 'all' ? null : parseInt(filters.month), year: parseInt(filters.year) , start_date: null, end_date: null }),
        getWelfareAid({ page: 1, page_size: 1000, month: filters.month === 'all' ? null : parseInt(filters.month), year: parseInt(filters.year) , start_date: null, end_date: null }),
      ]);
      setSummary(fin);
      setDonations(don.data);
      setAid(a.data);
    } catch (err) {
      console.error('Failed to fetch summary:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [filters.month, filters.year]);

  const handleExport = (type: 'pdf' | 'excel', dataType: 'donations' | 'aid' | 'summary') => {
    // Placeholder - will be implemented with actual export logic
    alert(`${type.toUpperCase()} export for ${dataType} coming soon!`);
  };

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const filteredDonations = useMemo(() => {
    if (!sortConfig) return donations;
    return [...donations].sort((a, b) => {
      const aVal = a[sortConfig.key as keyof Donation];
      const bVal = b[sortConfig.key as keyof Donation];
      if (aVal === undefined || aVal === null) return 1;
      if (bVal === undefined || bVal === null) return -1;
      const direction = sortConfig.direction === 'asc' ? 1 : -1;
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal) * direction;
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * direction;
      }
      return 0;
    });
  }, [donations, sortConfig]);

  const filteredAid = useMemo(() => {
    if (!sortConfig) return aid;
    return [...aid].sort((a, b) => {
      const aVal = a[sortConfig.key as keyof WelfareAid];
      const bVal = b[sortConfig.key as keyof WelfareAid];
      if (aVal === undefined || aVal === null) return 1;
      if (bVal === undefined || bVal === null) return -1;
      const direction = sortConfig.direction === 'asc' ? 1 : -1;
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal) * direction;
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * direction;
      }
      return 0;
    });
  }, [aid, sortConfig]);

  const donationTotal = filteredDonations.reduce((sum, d) => sum + Number(d.amount), 0);
  const aidTotal = filteredAid.reduce((sum, a) => sum + Number(a.amount), 0);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardContent className="py-4">
          <div className="flex flex-wrap items-center gap-4">
            <Select
              label="Month"
              options={[
                { value: 'all', label: 'All Months' },
                ...getMonthOptions().map(m => ({ value: m.value.toString(), label: m.label }))
              ]}
              value={filters.month}
              onChange={e => setFilters({ ...filters, month: e.target.value })}
            />
            <Select
              label="Year"
              options={getYearOptions().map(y => ({ value: y.toString(), label: y.toString() }))}
              value={filters.year}
              onChange={e => setFilters({ ...filters, year: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="p-6">
          <p className="text-sm text-gray-500">Total Approved Donations</p>
          <p className="text-2xl font-bold text-green-600">{formatCurrency(summary?.total_donations || 0)}</p>
          <p className="text-xs text-gray-400 mt-1">
            {filters.month === 'all'
              ? `${summary?.total_donations || 0} (all time)`
              : `${summary?.monthly_donations || 0} (this month)`}
          </p>
        </Card>
        <Card className="p-6">
          <p className="text-sm text-gray-500">Total Approved Welfare Aid</p>
          <p className="text-2xl font-bold text-red-600">{formatCurrency(summary?.total_aid || 0)}</p>
          <p className="text-xs text-gray-400 mt-1">
            {filters.month === 'all'
              ? `${summary?.total_aid || 0} (all time)`
              : `${summary?.monthly_aid || 0} (this month)`}
          </p>
        </Card>
        <Card className="p-6">
          <p className="text-sm text-gray-500">Net Balance</p>
          <p className="text-2xl font-bold text-purple-600">{formatCurrency((summary?.total_donations || 0) - (summary?.total_aid || 0))}</p>
        </Card>
        <Card className="p-6">
          <p className="text-sm text-gray-500">Filtered Records</p>
          <p className="text-2xl font-bold text-yellow-600">
            {formatNumber(filteredDonations.length + filteredAid.length)}
          </p>
        </Card>
      </div>

      {/* Donations Table with Export */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Donations ({filteredDonations.length}) - Total: {formatCurrency(donationTotal)}</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => handleExport('pdf', 'donations')}>
              <FileText className="h-4 w-4 mr-1" /> PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('excel', 'donations')}>
              <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th onClick={() => handleSort('donation_number')} className="cursor-pointer select-none">
                    ID {sortConfig?.key === 'donation_number' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                  <th onClick={() => handleSort('received_date')} className="cursor-pointer select-none">
                    Date {sortConfig?.key === 'received_date' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                  <th onClick={() => handleSort('amount')} className="cursor-pointer select-none">
                    Amount {sortConfig?.key === 'amount' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                  <th onClick={() => handleSort('payment_method')} className="cursor-pointer select-none">
                    Method {sortConfig?.key === 'payment_method' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                  <th onClick={() => handleSort('status')} className="cursor-pointer select-none">
                    Status {sortConfig?.key === 'status' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredDonations.map(d => (
                  <tr key={d.id}>
                    <td>{d.donation_number}</td>
                    <td>{formatDate(d.received_date)}</td>
                    <td>{formatCurrency(d.amount)}</td>
                    <td>{d.payment_method === 'jazzcash' ? 'JazzCash' : d.payment_method}</td>
                    <td>
                      <span className={cn(
                        'px-2 py-1 rounded text-xs font-semibold',
                        d.status === 'approved' ? 'bg-green-100 text-green-800' :
                        d.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        d.status === 'correction_requested' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      )}>{d.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Aid Table with Export */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Welfare Aid ({filteredAid.length}) - Total: {formatCurrency(aidTotal)}</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => handleExport('pdf', 'aid')}>
              <FileText className="h-4 w-4 mr-1" /> PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('excel', 'aid')}>
              <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th onClick={() => handleSort('aid_number')} className="cursor-pointer select-none">
                    ID {sortConfig?.key === 'aid_number' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                  <th onClick={() => handleSort('date')} className="cursor-pointer select-none">
                    Date {sortConfig?.key === 'date' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                  <th onClick={() => handleSort('description')} className="cursor-pointer select-none">
                    Description {sortConfig?.key === 'description' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                  <th onClick={() => handleSort('amount')} className="cursor-pointer select-none">
                    Amount {sortConfig?.key === 'amount' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                  <th onClick={() => handleSort('payment_method')} className="cursor-pointer select-none">
                    Method {sortConfig?.key === 'payment_method' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                  <th onClick={() => handleSort('status')} className="cursor-pointer select-none">
                    Status {sortConfig?.key === 'status' && (
                      <span className="ml-1">{sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                    )}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredAid.map(a => (
                  <tr key={a.id}>
                    <td>{a.aid_number}</td>
                    <td>{formatDate(a.date)}</td>
                    <td>{a.description}</td>
                    <td>{formatCurrency(a.amount)}</td>
                    <td>{a.payment_method === 'jazzcash' ? 'JazzCash' : a.payment_method === 'bank_transfer' ? 'Bank Transfer' : a.payment_method === 'easypaisa' ? 'EasyPaisa' : a.payment_method}</td>
                    <td>
                      <span className={cn(
                        'px-2 py-1 rounded text-xs font-semibold',
                        a.status === 'approved' ? 'bg-green-100 text-green-800' :
                        a.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        a.status === 'correction_requested' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      )}>{a.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Complete Financial Summary Export */}
      <Card className="mt-6">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Complete Financial Summary</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => handleExport('pdf', 'summary')}>
              <FileText className="h-4 w-4 mr-1" /> PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('excel', 'summary')}>
              <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel
            </Button>
          </div>
        </CardHeader>
        <CardContent className="py-4">
          <div className="grid grid-cols-2 gap-4 text-center">
            <div className="p-4 bg-green-50 rounded-lg">
              <p className="text-sm text-gray-500">Total Approved Donations</p>
              <p className="text-2xl font-bold text-green-600">{formatCurrency(summary?.total_donations || 0)}</p>
            </div>
            <div className="p-4 bg-red-50 rounded-lg">
              <p className="text-sm text-gray-500">Total Approved Welfare Aid</p>
              <p className="text-2xl font-bold text-red-600">{formatCurrency(summary?.total_aid || 0)}</p>
            </div>
            <div className="p-4 bg-purple-50 rounded-lg">
              <p className="text-sm text-gray-500">Net Balance</p>
              <p className="text-2xl font-bold text-purple-600">{formatCurrency((summary?.total_donations || 0) - (summary?.total_aid || 0))}</p>
            </div>
            <div className="p-4 bg-yellow-50 rounded-lg">
              <p className="text-sm text-gray-500">Total Approved Transactions</p>
              <p className="text-2xl font-bold text-yellow-600">{formatNumber((summary?.total_donations || 0) / 1000 + (summary?.total_aid || 0) / 1000)}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}