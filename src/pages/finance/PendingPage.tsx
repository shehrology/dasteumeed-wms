import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { getDonations, getWelfareAid, getStatements } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation, WelfareAid, Statement } from '../../types';
import { formatCurrency, formatDate, formatPaymentMethod } from '../../lib/utils/helpers';

export function FinancePendingPage() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [aidList, setAidList] = useState<WelfareAid[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadPending() {
      setLoading(true);
      try {
        const [donPending, donCorrection, aidPending, aidCorrection, stmtPending, stmtCorrection] = await Promise.all([
          getDonations({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'pending', created_by: undefined }),
          getDonations({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'correction_requested', created_by: undefined }),
          getWelfareAid({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'pending', created_by: undefined, category_id: undefined }),
          getWelfareAid({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'correction_requested', created_by: undefined, category_id: undefined }),
          getStatements({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'pending' }),
          getStatements({ page: 1, page_size: 500, start_date: null, end_date: null, month: null, year: null, status: 'correction_requested' }),
        ]);
        if (!active) return;

        const extract = (res: unknown) => (Array.isArray((res as { data?: unknown[] })?.data) ? (res as { data: any[] }).data : []);
        setDonations([...extract(donPending), ...extract(donCorrection)]);
        setAidList([...extract(aidPending), ...extract(aidCorrection)]);
        setStatements([...extract(stmtPending), ...extract(stmtCorrection)]);
      } catch (err) {
        console.error('Failed to load pending entries:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadPending();
    return () => {
      active = false;
    };
  }, []);

  const donationColumns: Column<Donation>[] = useMemo(
    () => [
      { header: 'ID', accessorKey: 'donation_number' },
      { header: 'Date', accessorKey: 'received_date', cell: (d: Donation) => formatDate(d.received_date) },
      { header: 'Amount', accessorKey: 'amount', cell: (d: Donation) => formatCurrency(d.amount) },
      { header: 'Method', accessorKey: 'payment_method', cell: (d: Donation) => formatPaymentMethod(d.payment_method) },
      { header: 'Reference Number', accessorKey: 'reference_number', cell: (d: Donation) => d.reference_number || '-' },
      { header: 'Status', accessorKey: 'status', cell: (d: Donation) => <Badge status={d.status} /> },
      {
        header: 'Actions',
        cell: (d: Donation) =>
          d.status === 'correction_requested' ? (
            <Link
              to={`/finance_officer/donations/${d.id}/edit`}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-amber-300 bg-amber-50 px-3 py-1.5 text-amber-800 hover:bg-amber-100"
            >
              Edit
            </Link>
          ) : (
            <span className="text-xs text-gray-400">-</span>
          ),
      },
    ],
    []
  );

  const aidColumns: Column<WelfareAid>[] = useMemo(
    () => [
      { header: 'ID', accessorKey: 'aid_number' },
      { header: 'Date', accessorKey: 'date', cell: (a: WelfareAid) => formatDate(a.date) },
      { header: 'Description', accessorKey: 'description' },
      { header: 'Amount', accessorKey: 'amount', cell: (a: WelfareAid) => formatCurrency(a.amount) },
      { header: 'Payment Method', accessorKey: 'payment_method', cell: (a: WelfareAid) => formatPaymentMethod(a.payment_method) },
      {
        header: 'Proofs',
        cell: (a: WelfareAid) => (
          <Link
            to={`/finance_officer/dashboard/aid/${a.id}`}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"
          >
            Proofs
          </Link>
        ),
      },
      { header: 'Status', accessorKey: 'status', cell: (a: WelfareAid) => <Badge status={a.status} /> },
      {
        header: 'Actions',
        cell: (a: WelfareAid) =>
          a.status === 'correction_requested' ? (
            <Link
              to={`/finance_officer/aid/${a.id}/edit`}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-amber-300 bg-amber-50 px-3 py-1.5 text-amber-800 hover:bg-amber-100"
            >
              Edit
            </Link>
          ) : (
            <span className="text-xs text-gray-400">-</span>
          ),
      },
    ],
    []
  );

  const statementColumns: Column<Statement>[] = useMemo(
    () => [
      { header: 'Statement #', accessorKey: 'statement_number' },
      { header: 'Type', cell: (s: Statement) => (s as any).statement_type ?? (s as any).type ?? '-' },
      { header: 'Date', cell: (s: Statement) => formatDate((s as any).created_at ?? (s as any).uploaded_at ?? '') },
      { header: 'Status', accessorKey: 'status', cell: (s: Statement) => <Badge status={s.status} /> },
      {
        header: 'Actions',
        cell: (s: Statement) =>
          s.status === 'correction_requested' ? (
            <Link
              to={`/finance_officer/statements/${s.id}/edit`}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-amber-300 bg-amber-50 px-3 py-1.5 text-amber-800 hover:bg-amber-100"
            >
              Edit
            </Link>
          ) : (
            <span className="text-xs text-gray-400">-</span>
          ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Pending</h1>
        <p className="text-gray-600">(Awaiting President approval &amp; correction items)</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Donations</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={donationColumns} data={donations} loading={loading} emptyMessage="No pending or correction donation entries found." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Welfare Aid</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={aidColumns} data={aidList} loading={loading} emptyMessage="No pending or correction welfare aid entries found." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Statements</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={statementColumns} data={statements} loading={loading} emptyMessage="No pending or correction statement entries found." />
        </CardContent>
      </Card>
    </div>
  );
}
