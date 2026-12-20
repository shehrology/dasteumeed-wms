import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { goSmartBack, resolveBackTarget } from '../../lib/navigation/smartBack';
import { useAuth } from '../../contexts/AuthContext';
import { getDonation, updateDonation } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Donation } from '../../types';
import { formatCurrency, formatDate, cn } from "../../lib/utils/helpers";;
import { ArrowLeft, Edit, Trash2 } from 'lucide-react';
import { createDeletionRequest } from '../../lib/supabase/deletionRequests';
import { ToastBanner } from '../../components/ui/ToastBanner';

export function AdminDonationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const backTarget = resolveBackTarget(location.pathname, (location.state as { from?: string } | null)?.from);
  const handleSmartBack = () => goSmartBack(navigate, location.pathname, (location.state as { from?: string } | null)?.from);
  const { user } = useAuth();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success');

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
    fetchDonation();
  }, [id]);

  const handleDelete = async () => {
      if (!donation || !user?.id) return;
      setActionLoading(true);
      try {
        await createDeletionRequest({
          entityType: 'donation',
          entityId: donation.id,
          entityRef: donation.donation_number,
          requestedBy: user.id,
          reason: 'Requested from Donation Details',
        });
        setToastVariant('success');
        setToastMsg('Deletion request sent to the President for authorization.');
      } catch (err) {
        console.error('Failed to request donation deletion:', err);
        const errMsg = String((err as any)?.message || '');
      const isDup = (err as any)?.code === 'ALREADY_PENDING_DELETION' || /already has a pending deletion request|duplicate|already sent/i.test(errMsg);
      setToastVariant('error');
        setToastMsg(isDup ? 'This entry has already been sent to the President for deletion approval.' : 'Failed to send deletion request.');
      } finally {
        setActionLoading(false);
      }
    };

  if (loading) {
    return <div className="text-center py-12">Loading donation details...</div>;
  }

  if (!donation) {
    return <div className="text-center py-12">Donation not found.</div>;
  }

      return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <ToastBanner message={toastMsg} variant={toastVariant} onClose={() => setToastMsg(null)} />
      <div className="mb-4 p-4 rounded-xl border-2 border-red-500 bg-red-50 text-red-900 hidden data-[deleted=true]:block" data-deleted={Boolean((donation as { deleted_at?: string | null } | null | undefined)?.deleted_at)}>
        <div className="font-bold">Deleted Record</div>
        <div className="text-sm mt-1">This record has been soft-deleted and excluded from totals.</div>
      </div>
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={handleSmartBack}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back
        </Button>
        <Badge>{(donation as { deleted_at?: string | null })?.deleted_at ? 'deleted' : String(donation.status || 'pending')}</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Donation Details: {donation.donation_number}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><p className="text-xs text-gray-500">Received Date</p><p className="font-medium text-gray-900">{formatDate(donation.received_date)}</p></div>
              <div><p className="text-xs text-gray-500">Amount</p><p className="font-medium text-gray-900">{formatCurrency(donation.amount)}</p></div>
              <div><p className="text-xs text-gray-500">Payment Method</p><p className="font-medium text-gray-900">{donation.payment_method || '-'}</p></div>
              <div><p className="text-xs text-gray-500">Reference Number</p><p className="font-medium text-gray-900">{donation.reference_number || '-'}</p></div>
              <div><p className="text-xs text-gray-500">Note</p><p className="font-medium text-gray-900">{donation.note || '-'}</p></div>
          </div>
          {donation.rejection_reason && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-800">Rejection / Correction Reason</p>
              <p className="text-sm text-red-700 mt-1">{donation.rejection_reason}</p>
            </div>
          )}
          <div className="flex items-center gap-3 pt-2">
            <Button variant="danger" disabled={actionLoading} onClick={() => setShowDeleteConfirm(true)}>
              <Trash2 className="h-4 w-4 mr-2" /> Delete
            </Button>
          </div>
        </CardContent>
      </Card>
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">Confirm Deletion</h3>
            <p className="text-sm text-gray-600">This will soft-delete the record and log the action in Deletion Logs.</p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Cancel</Button>
              <Button variant="danger" onClick={() => { setShowDeleteConfirm(false); void handleDelete(); }}>Confirm</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}