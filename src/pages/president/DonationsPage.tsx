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
  const pageSize = 10;

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getDonations({
        page,
        page_size: pageSize,
        status: 'approved',
        start_date: null,
        end_date: null,
        month: null,
        year: null,
      });
      setData(Array.isArray(response?.data) ? response.data : []);
      setTotalPages(Math.max(1, Number(response?.total_pages ?? 1)));
    } catch (err) {
      console.error('Failed to fetch donations:', err);
      setData([]);
      setError('Could not load donations. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [page]);

  const columns: Column<Donation>[] = [
    {
      header: '#',
      cell: (d) => {
        const idx = data.findIndex((row) => row.id === d.id);
        return (page - 1) * pageSize + (idx >= 0 ? idx : 0) + 1;
      },
    },
    { header: 'ID', cell: (d) => d?.donation_number ?? '-' },
    { header: 'Date', cell: (d) => (d?.received_date ? formatDate(d.received_date) : '-') },
    { header: 'Amount', cell: (d) => formatCurrency(Number(d?.amount ?? 0)) },
    { header: 'Method', cell: (d) => d?.payment_method ?? '-' },
    { header: 'Status', cell: (d) => <Badge status={d?.status ?? 'approved'} /> },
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
        <h1 className="text-2xl font-bold text-gray-900">Donations</h1>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void fetchData()}>Retry</Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Approved Donations</CardTitle>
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