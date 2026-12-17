import { formatPaymentMethod, formatMonth, formatStatementType } from "../../lib/utils/helpers";;
import React, { useState, useEffect } from 'react';
import { getDonations, getWelfareAid, getStatements } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import { Donation, WelfareAid, Statement } from '../../types';
import { formatCurrency, formatDate, formatNumber } from "../../lib/utils/helpers";;
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';

export function AdminPendingApprovalsPage() {
  const [activeTab, setActiveTab] = useState<'donations' | 'aid' | 'statements'>('donations');
  const [donations, setDonations] = useState<Donation[]>([]);
  const [aid, setAid] = useState<WelfareAid[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [search, setSearch] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'donations') {
        const response = await getDonations({ page, page_size: pageSize, status: 'pending', start_date: null, end_date: null, month: null, year: null });
        setDonations(response.data);
        setTotalPages(response.total_pages);
        setTotalCount(response.count);
      } else if (activeTab === 'aid') {
        const response = await getWelfareAid({ page, page_size: pageSize, status: 'pending', start_date: null, end_date: null, month: null, year: null });
        setAid(response.data);
        setTotalPages(response.total_pages);
        setTotalCount(response.count);
      } else if (activeTab === 'statements') {
        const response = await getStatements({ page, page_size: pageSize, status: 'pending', start_date: null, end_date: null, month: null, year: null });
        setStatements(response.data);
        setTotalPages(response.total_pages);
        setTotalCount(response.count);
      }
    } catch (err) {
      console.error('Failed to fetch pending approvals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeTab, page, pageSize]);

  const formatPaymentMethod = (method: string) => {
    const methods: Record<string, string> = {
      'jazzcash': 'JazzCash',
      'easypaisa': 'EasyPaisa',
      'bank_transfer': 'Bank Transfer',
      'cash': 'Cash',
      'other': 'Other'
    };
    return methods[method] || method;
  };

  const formatStatementType = (type: string) => {
    return type === 'official' ? 'Official (Private)' : 'Public';
  };

  const formatMonth = (periodStart: string) => {
    return new Date(periodStart).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  // Columns for each tab
  const donationColumns: Column<Donation>[] = [
    { header: 'ID', accessorKey: 'donation_number' },
    { header: 'Reference Number', accessorKey: 'reference_number' },
    { header: 'Date', cell: (d) => formatDate(d.received_date) },
    { header: 'Amount', cell: (d) => formatCurrency(d.amount) },
    { header: 'Method', accessorKey: 'payment_method', cell: (d) => formatPaymentMethod(d.payment_method) },
    { header: 'Submitted By', cell: (d) => d.created_by_profile?.full_name || 'Unknown' },
    { header: 'Actions', cell: (d) => (
      <a href={`/admin/donations/${d.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50">View</a>
    )},
  ];

  const aidColumns: Column<WelfareAid>[] = [
    { header: 'ID', accessorKey: 'aid_number' },
    { header: 'Date', cell: (a) => formatDate(a.date) },
    { header: 'Description', accessorKey: 'description' },
    { header: 'Amount', cell: (a) => formatCurrency(a.amount) },
    { header: 'Payment Method', accessorKey: 'payment_method', cell: (a) => formatPaymentMethod(a.payment_method) },
    { header: 'Submitted By', cell: (a) => a.created_by_profile?.full_name || 'Unknown' },
    { header: 'Proofs', cell: (a) => (
      <a href={`/admin/welfare-aid/${a.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50">View Proofs</a>
    )},
  ];

  const statementColumns: Column<Statement>[] = [
    { header: 'ID', accessorKey: 'statement_number' },
    { header: 'Title', accessorKey: 'title' },
    { header: 'Type', cell: (s) => formatStatementType(s.statement_type) },
    { header: 'Month', cell: (s) => formatMonth(s.period_start) },
    { header: 'Submitted By', cell: (s) => s.uploaded_by_profile?.full_name || 'Unknown' },
    { header: 'Actions', cell: (s) => (
      <a href={`/admin/statements/${s.id}`} className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50">View</a>
    )},
  ];

  const getColumns = () => {
    if (activeTab === 'donations') return donationColumns;
    if (activeTab === 'aid') return aidColumns;
    return statementColumns;
  };

  const getData = () => {
    if (activeTab === 'donations') return donations;
    if (activeTab === 'aid') return aid;
    return statements;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pending Approvals</h1>
          <p className="text-gray-600">View all pending financial records from Finance</p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="donations" onValueChange={(val) => setActiveTab(val as "donations" | "statements" | "aid")} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="donations">Donations ({donations.length})</TabsTrigger>
          <TabsTrigger value="aid">Welfare Aid ({aid.length})</TabsTrigger>
          <TabsTrigger value="statements">Statements ({statements.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="donations" className="mt-4">
          <div className="flex items-center gap-4 mb-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search donations..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="input pl-10"
              />
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Pending Donations ({donations.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={donationColumns}
                data={donations}
                loading={loading && activeTab === 'donations'}
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
                emptyMessage="No pending donations."
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aid" className="mt-4">
          <div className="flex items-center gap-4 mb-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search welfare aid..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="input pl-10"
              />
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Pending Welfare Aid ({aid.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={aidColumns}
                data={aid}
                loading={loading && activeTab === 'aid'}
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
                emptyMessage="No pending welfare aid entries."
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="statements" className="mt-4">
          <div className="flex items-center gap-4 mb-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search statements..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="input pl-10"
              />
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Pending Statements ({statements.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={statementColumns}
                data={statements}
                loading={loading && activeTab === 'statements'}
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
                emptyMessage="No pending statements."
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}