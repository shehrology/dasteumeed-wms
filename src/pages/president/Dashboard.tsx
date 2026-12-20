import { OrgLogo } from '../../components/ui/OrgLogo';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase/client';
import {
  approveDeletionRequest,
  DeletionRequestRecord,
  getDeletionRequestEntityDetails,
  getPendingDeletionRequests,
  rejectDeletionRequest,
} from '../../lib/supabase/deletionRequests';
import { getDonationStats, getWelfareAidStats, getFinancialSummary, getStatementStats , getStatements , getDonations, getWelfareAid} from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { ToastBanner } from '../../components/ui/ToastBanner';
import { Badge, RoleBadge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { DashboardChart } from '../../components/ui/DashboardChart';
import { cn, formatCurrency, formatNumber } from "../../lib/utils/helpers";;
import {
  DollarSign,
  FileText,
  Shield,
  Clock,
  BarChart2,
  TrendingUp,
  ArrowUpRight,
  TrendingDown,
  RefreshCw
} from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  subValue?: string;
  icon: React.ReactNode;
  iconColor: string;
  trend?: 'up' | 'down' | 'neutral';
  clickable?: boolean;
  onClick?: () => void;
}

function StatCard({ title, value, subValue, icon, iconColor, trend = 'up', clickable, onClick }: StatCardProps) {
  return (
    <Card className={cn('hover:shadow-md transition-shadow', clickable && 'cursor-pointer')} onClick={clickable ? onClick : undefined}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-gray-500">{title}</CardTitle>
        <div className={cn('p-2 rounded-lg', iconColor)}>{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
        {subValue && (
          <p className="text-xs font-medium mt-1 flex items-center gap-1 text-gray-500">
            {trend === 'up' && <ArrowUpRight className="h-3 w-3 text-green-600" />}
            {trend === 'down' && <TrendingDown className="h-3 w-3 text-red-600" />}
            {subValue}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// Simple chart component placeholder - will be replaced with Chart.js
const formatDate = (val: string) => {
  const d = new Date(val);
  return Number.isNaN(d.getTime())
    ? String(val)
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};
export function PresidentDashboard() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [donationStats, setDonationStats] = useState<Awaited<ReturnType<typeof getDonationStats>> | null>(null);
  const [aidStats, setAidStats] = useState<Awaited<ReturnType<typeof getWelfareAidStats>> | null>(null);
  const [statementStats, setStatementStats] = useState<Awaited<ReturnType<typeof getStatementStats>> | null>(null);
  const [pendingStatementsExact, setPendingStatementsExact] = useState<number | null>(null);
  const [financial, setFinancial] = useState<Awaited<ReturnType<typeof getFinancialSummary>> | null>(null);
  const [approvedTotals, setApprovedTotals] = useState<{ donations: number; aid: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletionRequests, setDeletionRequests] = useState<DeletionRequestRecord[]>([]);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [selectedDeletionReq, setSelectedDeletionReq] = useState<DeletionRequestRecord | null>(null);
  const [entityDetails, setEntityDetails] = useState<Record<string, any> | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [showPdfViewer, setShowPdfViewer] = useState(false);
  const [dashToast, setDashToast] = useState<{ msg: string; variant: 'success' | 'error' } | null>(null);

  const fetchStats = async () => {
    try {
      const [donations, aid, statements, fin] = await Promise.all([
        getDonationStats(),
        getWelfareAidStats(),
        getStatementStats(),
        getFinancialSummary(),
      ]);
      setDonationStats(donations);
      setAidStats(aid);
      setStatementStats(statements);
      try {
        const pendingStmtRes = await getStatements({
          page: 1,
          page_size: 1,
          status: 'pending',
          start_date: null,
          end_date: null,
          month: null,
          year: null,
        });
        const exactCount =
          typeof pendingStmtRes?.count === 'number'
            ? pendingStmtRes.count
            : Array.isArray(pendingStmtRes?.data)
            ? pendingStmtRes.data.length
            : 0;
        setPendingStatementsExact(exactCount);
      } catch {
        setPendingStatementsExact(null);
      }
      setFinancial(fin);
      try {
        const delReqs = await getPendingDeletionRequests();
        setDeletionRequests(delReqs);
      } catch {
        setDeletionRequests([]);
      }
        Promise.all([
          getDonations({ page: 1, page_size: 5000, status: 'approved', start_date: null, end_date: null, month: null, year: null }),
          getWelfareAid({ page: 1, page_size: 5000, status: 'approved', start_date: null, end_date: null, month: null, year: null })
        ]).then(([d, a]) => {
          const dSum = Array.isArray(d?.data) ? d.data.filter((x: any) => x.status === 'approved').reduce((t: number, x: any) => t + Number(x.amount || 0), 0) : 0;
          const aSum = Array.isArray(a?.data) ? a.data.filter((x: any) => x.status === 'approved').reduce((t: number, x: any) => t + Number(x.amount || 0), 0) : 0;
          setApprovedTotals({ donations: dSum, aid: aSum });
        }).catch(() => {});
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);



  const resolveStatementPdfUrl = async (details: Record<string, any> | null): Promise<string | null> => {
    if (!details) return null;
    const raw = String(
      details.pdf_url || details.file_url || details.statement_url || details.document_url || details.url || ''
    ).trim();
    if (!raw) return null;
    if (/^https?:\/\//i.test(raw)) return raw;
    const bucket = String(details.storage_bucket || 'statements');
    const cleanPath = raw.replace(/^\/+/, '');
    const { data: signed } = await supabase.storage.from(bucket).createSignedUrl(cleanPath, 300);
    if (signed?.signedUrl) return signed.signedUrl;
    const { data: pub } = supabase.storage.from(bucket).getPublicUrl(cleanPath);
    return pub?.publicUrl || null;
  };

  const openDeletionDetails = async (req: DeletionRequestRecord) => {
    setSelectedDeletionReq(req);
    setEntityDetails(null);
    setLoadingDetails(true);
    setPdfPreviewUrl(null);
    setShowPdfViewer(false);
    try {
      const details = await getDeletionRequestEntityDetails(req);
      setEntityDetails(details);
      if (req.entity_type === 'statement') {
        const resolved = await resolveStatementPdfUrl(details);
        setPdfPreviewUrl(resolved);
      }
    } catch {
      setEntityDetails(null);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Loading...</CardTitle>
                <div className="h-8 w-8 bg-gray-200 rounded-lg" />
              </CardHeader>
              <CardContent>
                <div className="h-8 w-24 bg-gray-200 rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i + 4} className="animate-pulse h-64">
              <CardHeader><CardTitle className="text-sm">Loading...</CardTitle></CardHeader>
              <CardContent className="h-full"><div className="h-full bg-gray-100 rounded" /></CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const totalDonations = approvedTotals ? approvedTotals.donations : (financial?.total_donations || 0);
  const totalAid = approvedTotals ? approvedTotals.aid : (financial?.total_aid || 0);
  const balance = financial?.balance || 0;
  const donationCount = financial?.total_donations || 0;
  const aidCount = financial?.total_aid || 0;
  const pendingDonations = donationStats?.pending || 0;
  const pendingAid = aidStats?.pending || 0;
  const pendingStatements = pendingStatementsExact ?? (statementStats?.pending || 0);
  const totalPending = pendingDonations + pendingAid + pendingStatements;
  const rejectedDonations = 0;
  const rejectedAid = 0;
  const correctionDonations = 0; // Will be calculated from approval history
  const correctionAid = 0;

  return (
    <div className="space-y-6">
      <ToastBanner message={dashToast?.msg || null} variant={dashToast?.variant || 'success'} onClose={() => setDashToast(null)} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3"><OrgLogo className="h-9 w-9 rounded-md" /><h1 className="text-2xl font-bold text-gray-900">Welcome, {profile?.full_name || 'President'}</h1></div>
          <p className="text-gray-600">President Dashboard - Review and approve entries</p>
        </div>
        <div className="flex items-center gap-2">
          <RoleBadge role={profile?.role as 'president'} />
          <Button variant="outline" size="sm" onClick={handleRefresh} loading={refreshing}>
            <RefreshCw className={cn('h-4 w-4 mr-1', refreshing && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      
      {deletionRequests.length > 0 && (
        <div className="space-y-3">
          {deletionRequests.map((req) => (
            <div
              key={req.id}
              onClick={() => void openDeletionDetails(req)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') void openDeletionDetails(req); }}
              className="cursor-pointer rounded-xl border-2 border-red-500 bg-red-50 p-5 text-red-950 shadow-sm hover:bg-red-100/70 transition-colors flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="text-sm font-bold uppercase tracking-wide text-red-700">
                  Deletion Authorization Request
                </div>
                <p className="text-base font-semibold text-red-950">
                  The Administrator has requested to delete an entry. Do you want to approve this request?
                </p>
                <p className="text-xs text-red-800">
                  Type: <span className="font-semibold">{req.entity_type.replace('_', ' ')}</span>
                  {req.entity_ref ? <> • Ref: <span className="font-mono font-semibold">{req.entity_ref}</span></> : null}
                  {req.reason ? <> • Reason: {req.reason}</> : null}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <Button
                  variant="danger"
                  size="sm"
                  loading={processingRequestId === req.id}
                  disabled={Boolean(processingRequestId)}
                  onClick={async () => {
                    if (!profile?.id) return;
                    setProcessingRequestId(req.id);
                    try {
                      await approveDeletionRequest(req, profile.id);
                      setDeletionRequests((prev) => prev.filter((item) => item.id !== req.id));
                      await fetchStats();
                    } catch (err: any) {
                      setDashToast({ msg: err?.message || 'Failed to confirm deletion.', variant: 'error' });
                    } finally {
                      setProcessingRequestId(null);
                    }
                  }}
                >
                  Confirm Deletion
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={Boolean(processingRequestId)}
                  onClick={async () => {
                    if (!profile?.id) return;
                    setProcessingRequestId(req.id);
                    try {
                      await rejectDeletionRequest(req, profile.id);
                      setDeletionRequests((prev) => prev.filter((item) => item.id !== req.id));
                    } catch (err: any) {
                      setDashToast({ msg: err?.message || 'Failed to reject deletion request.', variant: 'error' });
                    } finally {
                      setProcessingRequestId(null);
                    }
                  }}
                >
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}


      {selectedDeletionReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSelectedDeletionReq(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-gray-200 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-red-600">
                  Deletion Request Details
                </div>
                <h3 className="text-lg font-bold text-gray-900">
                  {selectedDeletionReq.entity_type.replace('_', ' ').toUpperCase()} — {selectedDeletionReq.entity_ref || selectedDeletionReq.entity_id}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Reason: {selectedDeletionReq.reason || 'Requested by Administrator'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDeletionReq(null)}
                className="rounded-lg px-2 py-1 text-sm text-gray-500 hover:bg-gray-100"
              >
                Close
              </button>
            </div>

            {loadingDetails ? (
              <div className="py-8 text-center text-sm text-gray-500">Loading entry details...</div>
            ) : entityDetails ? (
              (() => {
                const type = selectedDeletionReq.entity_type;
                
                const monthLabel = (() => {
                  const rawDate = entityDetails.period_start || entityDetails.created_at;
                  if (!rawDate) return '—';
                  const d = new Date(rawDate);
                  return Number.isNaN(d.getTime())
                    ? String(rawDate)
                    : d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                })();

                const stmtNum = String(entityDetails.statement_number || selectedDeletionReq.entity_ref || '—');
                const stmtTitle = String(entityDetails.title || '').trim();
                const rows: Array<{ label: string; value: string }> =
                  type === 'statement'
                    ? [
                        ...(stmtTitle && stmtTitle !== stmtNum
                          ? [
                              { label: 'Statement Number', value: stmtNum },
                              { label: 'Title', value: stmtTitle },
                            ]
                          : [{ label: 'Statement Number', value: stmtNum }]),
                        { label: 'Type', value: String(entityDetails.statement_type || '—') },
                        { label: 'Month', value: monthLabel },
                        { label: 'Status', value: String(entityDetails.status || '—') },
                        { label: 'Reason', value: String(selectedDeletionReq.reason || 'Requested by Administrator') },
                      ]
                    : type === 'donation'
                    ? [
                        { label: 'Donation Number', value: String(entityDetails.donation_number || selectedDeletionReq.entity_ref || '—') },
                        { label: 'Amount', value: entityDetails.amount != null ? formatCurrency(Number(entityDetails.amount)) : '—' },
                        { label: 'Received Date', value: entityDetails.received_date ? formatDate(entityDetails.received_date) : '—' },
                        { label: 'Payment Method', value: String(entityDetails.payment_method || '—') },
                        { label: 'Reference Number', value: String(entityDetails.reference_number || '—') },
                        { label: 'Note', value: String(entityDetails.note || '—') },
                        { label: 'Status', value: String(entityDetails.status || '—') },
                        { label: 'Reason', value: String(selectedDeletionReq.reason || 'Requested by Administrator') },
                      ]
                    : [
                        { label: 'Aid Number', value: String(entityDetails.aid_number || entityDetails.reference_number || selectedDeletionReq.entity_ref || '—') },
                        { label: 'Amount', value: entityDetails.amount != null ? formatCurrency(Number(entityDetails.amount)) : '—' },
                        { label: 'Category', value: String(entityDetails.category || entityDetails.aid_type || '—') },
                        { label: 'Distribution Date', value: entityDetails.distribution_date || entityDetails.aid_date ? formatDate(entityDetails.distribution_date || entityDetails.aid_date) : '—' },
                        { label: 'Payment Method', value: String(entityDetails.payment_method || '—') },
                        { label: 'Description', value: String(entityDetails.description || entityDetails.note || '—') },
                        { label: 'Status', value: String(entityDetails.status || '—') },
                        { label: 'Reason', value: String(selectedDeletionReq.reason || 'Requested by Administrator') },
                      ];

                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      {rows.map((item) => (
                        <div key={item.label} className="rounded-lg bg-gray-50 p-3 border border-gray-100">
                          <div className="text-[11px] font-semibold uppercase text-gray-500">{item.label}</div>
                          <div className="mt-0.5 font-medium text-gray-900 break-words">{item.value}</div>
                        </div>
                      ))}
                    </div>

                    {type === 'statement' && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-blue-950">Statement PDF</span>
                          {pdfPreviewUrl ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setShowPdfViewer((v) => !v)}
                                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                              >
                                {showPdfViewer ? 'Hide PDF' : 'View PDF'}
                              </button>
                              <a
                                href={pdfPreviewUrl}
                                download={`${stmtNum}.pdf`}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                              >
                                Download PDF
                              </a>
                            </div>
                          ) : (
                            <span className="text-xs text-blue-800">PDF unavailable</span>
                          )}
                        </div>
                        {showPdfViewer && pdfPreviewUrl && (
                          <iframe
                            src={pdfPreviewUrl}
                            title="Statement PDF Preview"
                            className="h-[460px] w-full rounded-lg border border-blue-200 bg-white"
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="py-6 text-center text-sm text-gray-500">Entry details not found.</div>
            )}

            <div className="flex items-center justify-end gap-2 border-t pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedDeletionReq(null)}
              >
                Cancel
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={Boolean(processingRequestId)}
                onClick={async () => {
                  if (!profile?.id) return;
                  setProcessingRequestId(selectedDeletionReq.id);
                  try {
                    await rejectDeletionRequest(selectedDeletionReq, profile.id);
                    setDeletionRequests((prev) => prev.filter((item) => item.id !== selectedDeletionReq.id));
                    setSelectedDeletionReq(null);
                  } catch (err: any) {
                    alert(err?.message || 'Failed to reject deletion request.');
                  } finally {
                    setProcessingRequestId(null);
                  }
                }}
              >
                Reject
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={processingRequestId === selectedDeletionReq.id}
                disabled={Boolean(processingRequestId)}
                onClick={async () => {
                  if (!profile?.id) return;
                  setProcessingRequestId(selectedDeletionReq.id);
                  try {
                    await approveDeletionRequest(selectedDeletionReq, profile.id);
                    setDeletionRequests((prev) => prev.filter((item) => item.id !== selectedDeletionReq.id));
                    setSelectedDeletionReq(null);
                    await fetchStats();
                  } catch (err: any) {
                    alert(err?.message || 'Failed to confirm deletion.');
                  } finally {
                    setProcessingRequestId(null);
                  }
                }}
              >
                Confirm Deletion
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Metric Cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Donations"
          value={formatCurrency(financial?.total_donations || 0)}
          subValue={`${formatNumber(donationCount)} Donations`}
          icon={<DollarSign className="h-5 w-5" />}
          iconColor="bg-green-100 text-green-600"
          clickable
          onClick={() => navigate('/president/donations')}
        />
        <StatCard
          title="Total Aid Distributed"
          value={formatCurrency(financial?.total_aid || 0)}
          subValue={`${formatNumber(aidCount)} Aid Distributions`}
          icon={<FileText className="h-5 w-5" />}
          iconColor="bg-blue-100 text-blue-600"
          clickable
          onClick={() => navigate('/president/aid')}
        />
        <StatCard
          title="Current Balance"
          value={formatCurrency(financial?.balance ?? ((financial?.total_donations || 0) - (financial?.total_aid || 0)))}
          subValue={(financial?.balance ?? ((financial?.total_donations || 0) - (financial?.total_aid || 0))) >= 0 ? 'Positive' : 'Negative'}
          icon={<Shield className="h-5 w-5" />}
          iconColor="bg-purple-100 text-purple-600"
          trend={(financial?.balance ?? ((financial?.total_donations || 0) - (financial?.total_aid || 0))) >= 0 ? "up" : "down"}
        />

        <div
          data-pending-alert={totalPending > 0 ? "true" : "false"}
          onClick={() => navigate('/president/pending')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate('/president/pending'); }}
          className={`cursor-pointer rounded-xl border p-5 transition-colors flex flex-col justify-between h-full ${totalPending > 0 ? 'bg-red-50 border-red-300 text-red-950' : 'bg-white border-gray-200 text-gray-900'}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-medium text-gray-600">Pending Your Review</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-yellow-100 text-yellow-700">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="text-3xl font-bold mt-3">{formatNumber(totalPending)}</div>
          <div className="text-xs text-gray-700 mt-2">
            {`Donations: ${pendingDonations} | Aid: ${pendingAid} | Statements: ${pendingStatements}`}
          </div>
        </div>
      </div>



      {/* Financial Statistics & Graphs */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <DashboardChart type="bar" labels={["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]} datasets={[{ label: 'Monthly Donations (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((donationStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (donationStats?.monthly || 0) : 0))), backgroundColor: '#16a34a' }]} />
        <DashboardChart type="doughnut" labels={['Approved Donations (PKR)','Approved Welfare Aid (PKR)']} datasets={[{ label: 'Amount (PKR)', data: [Number(financial?.total_donations || 0), Number(financial?.total_aid || 0)], backgroundColor: ['#16a34a','#dc2626'] }]} />
        <DashboardChart type="line" labels={["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]} datasets={[{ label: 'Monthly Donations (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((donationStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (donationStats?.monthly || 0) : 0))), borderColor: '#16a34a', fill: false }, { label: 'Monthly Welfare Aid (PKR)', data: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map((_, k) => Number((aidStats as any)?.monthlySeries?.[k] ?? (k === new Date().getMonth() ? (aidStats?.monthly || 0) : 0))), borderColor: '#dc2626', fill: false }]} />
        <DashboardChart type="doughnut" labels={['Approved Donations (PKR)','Approved Welfare Aid (PKR)']} datasets={[{ label: 'Amount (PKR)', data: [Number(financial?.total_donations || 0), Number(financial?.total_aid || 0)], backgroundColor: ['#16a34a','#dc2626'] }]} />
      </div>

      {/* Entry Status Overview - at bottom */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Entry Status Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="p-4 bg-green-50 rounded-lg text-center">
              <div className="text-3xl font-bold text-green-700">{formatNumber(donationCount + aidCount)}</div>
              <div className="text-sm text-green-600">Approved</div>
            </div>
            <div className="p-4 bg-yellow-50 rounded-lg text-center">
              <div className="text-3xl font-bold text-yellow-700">{totalPending}</div>
              <div className="text-sm text-yellow-600">Pending Review</div>
            </div>
            <div className="p-4 bg-red-50 rounded-lg text-center">
              <div className="text-3xl font-bold text-red-700">{rejectedDonations + rejectedAid}</div>
              <div className="text-sm text-red-600">Rejected</div>
            </div>
            <div className="p-4 bg-blue-50 rounded-lg text-center">
              <div className="text-3xl font-bold text-blue-700">{correctionDonations + correctionAid}</div>
              <div className="text-sm text-blue-600">Correction Requested</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

