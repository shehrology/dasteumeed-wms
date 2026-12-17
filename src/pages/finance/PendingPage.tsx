import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getDonations, getWelfareAid } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation, WelfareAid } from '../../types';
import { formatCurrency, formatDate, formatPaymentMethod } from '../../lib/utils/helpers';

export function FinancePendingPage() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [aidList, setAidList] = useState<WelfareAid[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadPending() {
      setLoading(true);
      try {
        const [donRes, aidRes] = await Promise.all([
          getDonations({
            page: 1,
            page_size: 500,
            start_date: null,
            end_date: null,
            month: null,
            year: null,
            status: 'pending',
            created_by: undefined,
          }),
          getWelfareAid({
            page: 1,
            page_size: 500,
            start_date: null,
            end_date: null,
            month: null,
            year: null,
            status: 'pending',
            created_by: undefined,
            category_id: undefined,
          }),
        ]);
        if (!active) return;
        setDonations(Array.isArray((donRes as any)?.data) ? (donRes as any).data : []);
        setAidList(Array.isArray((aidRes as any)?.data) ? (aidRes as any).data : []);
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
            to={`/finance/dashboard/aid/${a.id}`}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"
          >
            Proofs
          </Link>
        ),
      },
      { header: 'Status', accessorKey: 'status', cell: (a: WelfareAid) => <Badge status={a.status} /> },
      {
        header: 'View',
        cell: (a: WelfareAid) => (
          <Link
            to={`/finance/aid/${a.id}`}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"
          >
            View
          </Link>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Pending</h1>
        <p className="text-gray-600">(awaiting President approval)</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Pending Entries</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={donationColumns}
            data={donations}
            loading={loading}
            emptyMessage="No pending donation entries found."
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Pending Entries</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={aidColumns}
            data={aidList}
            loading={loading}
            emptyMessage="No pending welfare aid entries found."
          />
        </CardContent>
      </Card>
    </div>
  );
}
