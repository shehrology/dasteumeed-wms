import { useEffect, useState } from 'react';
import { downloadDonationStatementExcel } from '../../lib/utils/donationStatementExcel';
import { downloadDonationStatementPdf, formatDonationMonth } from '../../lib/utils/donationStatementPdf';
import { downloadExcelFile } from '../../lib/utils/exportExcel';
import { getDonations } from '../../lib/supabase/queries';
import { Donation } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { formatCurrency, formatDate, formatNumber, formatPaymentMethod } from '../../lib/utils/helpers';
import { ReportIssueModal } from '../verification/ReportIssueModal';

export function PresidentDonationsPage() {
  const [pageSize, setPageSize] = useState<number>(50);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const isVerification = window.location.pathname.startsWith('/verification');
  const [issueTarget, setIssueTarget] = useState<any | null>(null);

  const loadDonations = async () => {
    setLoading(true);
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
      setDonations(Array.isArray(response?.data) ? response.data : []);
      setTotalPages(response?.total_pages || 1);
      const resAny = response as any;
      setTotalCount(Number(resAny?.total ?? resAny?.count ?? resAny?.total_count ?? (Array.isArray(response?.data) ? response.data.length : 0)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDonations();
  }, [page]);

  const handleExportExcel = () => {
    void downloadDonationStatementExcel(donations, { filename: 'president-donations.xlsx' });
  };

  const handleExportPdf = () => {
    void downloadDonationStatementPdf(donations, { filename: 'president-donations.pdf' });
  };

  const columns: Column<Donation>[] = [
    { header: '#', cell: (d) => formatNumber((page - 1) * pageSize + donations.indexOf(d) + 1) },
    { header: 'ID', accessorKey: 'donation_number' },
    { header: 'Date', cell: (d) => formatDate((d as any).donation_date || d.created_at) },
    { header: 'Amount', cell: (d) => formatCurrency(d.amount || 0) },
    { header: 'Method', cell: (d) => formatPaymentMethod((d as any).payment_method || (d as any).method || '-') },
    { header: 'Reference Number', cell: (d) => d.reference_number || '-' },
    ...(isVerification ? [{ header: 'Action', cell: (d: Donation) => (<Button variant="outline" size="sm" onClick={() => setIssueTarget(d)} className="border-amber-300 text-amber-800 hover:bg-amber-50">Report an Issue</Button>) }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Donations</h1>
          <p className="text-gray-600">Approved donations overview</p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportPdf}>
            Export PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadDonations()} disabled={loading}>
            Refresh
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Donations</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={donations}
            loading={loading}
            emptyMessage="No approved donations found."
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="rounded border border-gray-300 bg-white px-2 py-1 text-sm"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>entries</span>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-gray-600">
                Page {formatNumber(page)} of {formatNumber(totalPages)} ({formatNumber(totalCount)} total)
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      {isVerification && (
        <ReportIssueModal
          open={Boolean(issueTarget)}
          onClose={() => setIssueTarget(null)}
          recordType="donation"
          recordId={String(issueTarget?.id || '')}
          recordRef={String(issueTarget?.donation_number || issueTarget?.reference_number || issueTarget?.id || '')}
          recordSummary={issueTarget ? ("Amount: " + formatCurrency(issueTarget.amount || 0) + " | Date: " + formatDate(issueTarget.donation_date || issueTarget.created_at)) : ""}
        />
      )}
    </div>
  );
}
