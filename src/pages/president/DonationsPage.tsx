import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getDonations } from '../../lib/supabase/queries';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Donation } from '../../types';
import { formatCurrency, formatDate } from '../../lib/utils/helpers';

export function PresidentDonationsPage() {
  const [data, setData] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('');

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getDonations({
        page,
        page_size: 10,
        status: statusFilter || undefined,
        start_date: null,
        end_date: null,
        month: null,
        year: null,
      });
      setData(Array.isArray(response?.data) ? response.data : []);
      setTotalPages(Math.max(1, Number(response?.total_pages ?? 1)));
    } catch (err) {
      console.error('Failed to fetch donations for review:', err);
      setData([]);
      setError('Could not load donations queue. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, statusFilter]);

  const columns: Column<Donation>[] = [
    { header: 'ID', cell: (d) => d?.donation_number ?? '-' },
    { header: 'Date', cell: (d) => (d?.received_date ? formatDate(d.received_date) : '-') },
    { header: 'Amount', cell: (d) => formatCurrency(Number(d?.amount ?? 0)) },
    { header: 'Method', cell: (d) => d?.payment_method ?? '-' },
    { header: 'Status', cell: (d) => <Badge status={d?.status ?? 'pending'} /> },
    {
      header: 'Actions',
      cell: (d) => (
        <Link to={`/president/donations/${d?.id ?? ''}`}>
            {d?.status === 'pending' ? 'Review' : 'View'}
          </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Donation Approvals</h1>
        <div className="flex gap-2">
          <Button
            variant={statusFilter === '' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => { setPage(1); setStatusFilter(''); }}
          >
            All
          </Button>
          <Button
            variant={statusFilter === 'pending' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => { setPage(1); setStatusFilter('pending'); }}
          >
            Pending
          </Button>
          <Button
            variant={statusFilter === 'approved' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => { setPage(1); setStatusFilter('approved'); }}
          >
            Approved
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={fetchData}>Retry</Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Donations Review Queue</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={data}
            loading={loading}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>
    </div>
  );
}
