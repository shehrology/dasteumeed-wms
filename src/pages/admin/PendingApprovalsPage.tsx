import { useLocation } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import React, { useEffect, useState } from 'react';
import { getDonations, getWelfareAid, getStatements } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation, WelfareAid, Statement } from '../../types';
import { formatCurrency, formatDate, formatNumber, formatPaymentMethod, formatMonth, formatStatementType } from '../../lib/utils/helpers';

export function AdminPendingApprovalsPage() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [aid, setAid] = useState<WelfareAid[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [donRes, aidRes, stmtRes] = await Promise.all([
          getDonations({ page: 1, page_size: 200, status: 'pending', start_date: null, end_date: null, month: null, year: null }),
          getWelfareAid({ page: 1, page_size: 200, status: 'pending', start_date: null, end_date: null, month: null, year: null }),
          getStatements({ page: 1, page_size: 200, status: 'pending', start_date: null, end_date: null, month: null, year: null }),
        ]);
        if (!active) return;
        setDonations(Array.isArray(donRes?.data) ? donRes.data : []);
        setAid(Array.isArray(aidRes?.data) ? aidRes.data : []);
        setStatements(Array.isArray(stmtRes?.data) ? stmtRes.data : []);
      } catch (err: unknown) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load pending records.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const donationColumns: Column<Donation>[] = [
    { header: '#', cell: (d) => donations.findIndex((x) => x.id === d.id) + 1 || 1 },
    { header: 'ID', accessorKey: 'donation_number' },
    { header: 'Reference Number', accessorKey: 'reference_number' },
    { header: 'Date', cell: (d) => formatDate(d.received_date) },
    { header: 'Amount', cell: (d) => formatCurrency(d.amount) },
    { header: 'Method', cell: (d) => formatPaymentMethod(d.payment_method) },
    { header: 'Status', cell: (d) => <Badge status={d.status} /> },
  ];

  const aidColumns: Column<WelfareAid>[] = [
    { header: '#', cell: (a) => aid.findIndex((x) => x.id === a.id) + 1 || 1 },
    { header: 'ID', accessorKey: 'aid_number' },
    { header: 'Date', cell: (a) => formatDate(a.date) },
    { header: 'Description', accessorKey: 'description' },
    { header: 'Amount', cell: (a) => formatCurrency(a.amount) },
    { header: 'Method', cell: (a) => formatPaymentMethod(a.payment_method) },
    { header: 'Status', cell: (a) => <Badge status={a.status} /> },
  ];

  const statementColumns: Column<Statement>[] = [
    { header: '#', cell: (sItem) => statements.findIndex((x) => x.id === sItem.id) + 1 || 1 },
    { header: 'ID', accessorKey: 'statement_number' },
    { header: 'Period', cell: (s) => (s.period_start ? formatMonth(s.period_start) : (s.title || '-')) },
    { header: 'Type', cell: (s) => formatStatementType(s.statement_type) },
    { header: 'Status', cell: (s) => <Badge status={s.status} /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Pending Approvals</h1>
        <p className="text-gray-600">Read-only monitoring of records awaiting President approval</p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Donation Records ({formatNumber(donations.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={donationColumns} data={donations} loading={loading} emptyMessage="No pending donations." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Welfare Aid Records ({formatNumber(aid.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={aidColumns} data={aid} loading={loading} emptyMessage="No pending welfare aid records." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Statement Records ({formatNumber(statements.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={statementColumns} data={statements} loading={loading} emptyMessage="No pending statements." />
        </CardContent>
      </Card>
    </div>
  );
}
