import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { goSmartBack, resolveBackTarget } from '../../lib/navigation/smartBack';
import { useAuth } from '../../contexts/AuthContext';
import { useUndo } from '../../contexts/UndoContext';
import { getDonation, updateDonation } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Donation } from '../../types';
import { formatCurrency, formatDate } from '../../lib/utils/helpers';
import { CheckCircle, XCircle, AlertCircle, ArrowLeft } from 'lucide-react';

function formatPaymentMethod(method?: string | null): string {
  if (!method) return 'N/A';
  const normalized = method.toLowerCase().trim();
  const labels: Record<string, string> = {
    cash: 'Cash',
    bank_transfer: 'Bank Transfer',
    jazzcash: 'JazzCash',
    easypaisa: 'EasyPaisa',
    cheque: 'Cheque',
    online: 'Online Transfer',
  };
  if (labels[normalized]) return labels[normalized];
  return normalized
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function PresidentDonationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const backTarget = resolveBackTarget(location.pathname, (location.state as { from?: string } | null)?.from);
  const handleSmartBack = () => goSmartBack(navigate, location.pathname, (location.state as { from?: string } | null)?.from);
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showReasonBox, setShowReasonBox] = useState<'reject' | 'correction' | null>(null);

  useEffect(() => {
    const fetchDonation = async () => {
      if (!id) return;
      try {
        const data = await getDonation(id);
        setDonation(data);
      } catch (err) {
        console.error('Failed to fetch donation:', err);
      } finally {
        setLoading(false);
      }
    };
    void fetchDonation();
  }, [id]);

  const handleAction = async (status: 'approved' | 'rejected' | 'correction_requested') => {
    if (!user || !id || !donation) return;
    if ((status === 'rejected' || status === 'correction_requested') && !rejectionReason.trim()) {
      alert('Please provide a reason.');
      return;
    }

    const reasonText = rejectionReason.trim();
    const targetId = id;
    const statusLabel =
      status === 'approved' ? 'Approved' : status === 'rejected' ? 'Rejected' : 'Correction Requested';

    showUndo({
      title: `Donation ${statusLabel}`,
      message: 'Will be finalized in 5s. Click Undo to keep it Pending.',
      variant: status === 'rejected' ? 'danger' : status === 'correction_requested' ? 'warning' : 'success',
      durationMs: 5000,
      onUndo: () => {
        navigate(`/president/donations/${targetId}`);
      },
      onCommit: async () => {
        setActionLoading(true);
        try {
          await updateDonation(targetId, {
            status,
            approved_by: status === 'approved' ? user.id : null,
            approved_at: status === 'approved' ? new Date().toISOString() : null,
            rejection_reason: status !== 'approved' ? reasonText : null,
          });
        } catch (err: unknown) {
          console.error('Failed to update donation status:', err);
          const supaErr = err as { message?: string; code?: string; details?: string };
          const message =
            err instanceof Error
              ? err.message
              : supaErr?.message
                ? `${supaErr.code ? `[${supaErr.code}] ` : ''}${supaErr.message}${supaErr.details ? ` (${supaErr.details})` : ''}`
                : 'Failed to update status. Please try again.';
          alert(message);
        } finally {
          setActionLoading(false);
        }
      },
    });
    navigate('/president/pending');
  };

  if (loading) {
    return <div className="text-center py-12">Loading donation details...</div>;
  }

  if (!donation) {
    return <div className="text-center py-12">Donation not found.</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Button variant="outline" onClick={handleSmartBack}>
        <ArrowLeft className="h-4 w-4 mr-2" /> Back to Donations
      </Button>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Donation Details: {donation.donation_number}</CardTitle>
          <Badge status={donation.status} />
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
            <div>
              <p className="text-sm text-gray-500">Received Date</p>
              <p className="font-semibold text-gray-900">{formatDate(donation.received_date)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Amount</p>
              <p className="font-semibold text-green-600 text-lg">{formatCurrency(donation.amount)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Payment Method</p>
              <p className="font-semibold text-gray-900">{formatPaymentMethod(donation.payment_method)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Reference Number</p>
              <p className="font-semibold text-gray-900">{donation.reference_number || 'N/A'}</p>
            </div>
          </div>

          {donation.note && (
            <div>
              <p className="text-sm text-gray-500">Finance Note</p>
              <p className="text-gray-900 bg-gray-50 p-3 rounded-lg mt-1">{donation.note}</p>
            </div>
          )}

          {donation.rejection_reason && (
            <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
              <p className="text-sm font-semibold text-red-800">Rejection / Correction Reason</p>
              <p className="text-red-700 mt-1">{donation.rejection_reason}</p>
            </div>
          )}

          {(donation.status === 'pending' || donation.status === 'correction_requested') && (
            <div className="pt-6 border-t border-gray-200 space-y-4">
              {showReasonBox ? (
                <div className="space-y-3 bg-gray-50 p-4 rounded-lg">
                  <Textarea
                    label={showReasonBox === 'reject' ? 'Reason for Rejection' : 'Correction Request Details'}
                    required
                    value={rejectionReason}
                    onChange={e => setRejectionReason(e.target.value)}
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setShowReasonBox(null)}>Cancel</Button>
                    <Button
                      variant="danger"
                      loading={actionLoading}
                      onClick={() => handleAction(showReasonBox === 'reject' ? 'rejected' : 'correction_requested')}
                    >
                      Confirm {showReasonBox === 'reject' ? 'Rejection' : 'Correction Request'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                    loading={actionLoading}
                    onClick={() => handleAction('approved')}
                  >
                    <CheckCircle className="h-5 w-5 mr-2" /> Approve Donation
                  </Button>
                  <Button
                    loading={actionLoading}
                    onClick={() => setShowReasonBox('reject')}
                   className="bg-red-600 hover:bg-red-700 text-white border-red-600">
                    <XCircle className="h-5 w-5 mr-2" /> Reject
                  </Button>
                  <Button
                    loading={actionLoading}
                    onClick={() => setShowReasonBox('correction')}
                   className="bg-amber-500 hover:bg-amber-600 text-white border-amber-500">
                    <AlertCircle className="h-5 w-5 mr-2" /> Request Correction
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

