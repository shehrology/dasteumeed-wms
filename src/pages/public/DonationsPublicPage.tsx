import React, { useEffect, useState } from 'react';
import { getPublicDonations } from '../../lib/supabase/queries';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { formatCurrency, formatDate } from "../../lib/utils/helpers";;

export function DonationsPublicPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
  });

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      try {
        const response = await getPublicDonations({ page, page_size: 10, month: filters.month, year: filters.year, start_date: null, end_date: null });
        setData(response.data);
        setTotalPages(response.total_pages);
      } catch (err) {
        console.error('Failed to fetch public donations:', err);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [page, filters.month, filters.year]);

  const columns = [
    { header: 'Date', cell: (d: any) => formatDate(d['Date Received']) },
    { header: 'Amount', cell: (d: any) => formatCurrency(d.Amount) },
    { header: 'Month', cell: (d: any) => d.Month },
    { header: 'Reference', accessorKey: 'Reference Number' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Approved Donations</h1>
      <div className="mb-4">
        <Button variant="outline" size="sm" onClick={() => setFilters({ ...filters, month: new Date().getMonth() + 1 })}>This Month</Button>
        <Button variant="outline" size="sm" onClick={() => setFilters({ ...filters, year: new Date().getFullYear() })}>This Year</Button>
        <Button variant="outline" size="sm" onClick={() => setFilters({ ...filters, month: 1, year: 2026 })}>All</Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Donation Records ({data.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} data={data} loading={loading} page={page} totalPages={totalPages} onPageChange={setPage} />
        </CardContent>
      </Card>
    </div>
  );
}