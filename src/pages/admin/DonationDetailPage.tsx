import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getDonation, updateDonation } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Donation } from '../../types';
import { formatCurrency, formatDate, cn } from "../../lib/utils/helpers";;
import { CheckCircle, XCircle, AlertCircle, ArrowLeft, Edit, Trash2 } from 'lucide-react';

export function AdminDonationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showReasonBox, setShowReasonBox] = useState<'reject' | 'correction' | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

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

  const handleAction = async (status: 'approved' | 'rejected' | 'correction_requested') => {
    if (!user || !id || !donation) return;
    if ((status === 'rejected' || status === 'correction_requested') && !rejectionReason.trim()) {
      alert('Please provide a reason.');
      return;
    }

    setActionLoading(true);
    try {
      await updateDonation(id, {
        status,
        approved_by: status === 'approved' ? user?.id || '' : null,
        approved_at: status === 'approved' ? new Date().toISOString() : null,
        rejection_reason: status !== 'approved' ? rejectionReason : null,
      });
      navigate('/admin/donations');
    } catch (err) {
      console.error('Failed to update donation status:', err);
      alert('Failed to update status. Please try again.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete donation ${donation?.donation_number}? This action will be logged.`)) return;
    try {
      await updateDonation(id!, {
        deleted_at: new Date().toISOString(),
        deleted_by: user?.id || '',
      });
      navigate('/admin/donations');
    } catch (err) {
      console.error('Failed to delete donation:', err);
      alert('Failed to delete donation.');
    }
  };

  const handleRequestCorrection = () => {
    setShowReasonBox('correction');
  };

  if (loading) {
    return <div className="text-center py-12">Loading donation details...</div>;
  }

  if (!donation) {
    return <div className="text-center py-12">Donation not found.</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Button variant="outline" onClick={() => navigate('/admin/donations')}>
        <ArrowLeft className="h-4 w-4 mr-2" /> Back to Donations
      </Button>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Donation Details: {donation.donation_number}</CardTitle>
          <Badge status={donation.status} />
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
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
              <p className="font-semibold text-gray-900 uppercase">{donation.payment_method}</p>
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

          {/* Action Buttons (Admin - all records) */}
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
                {donation.status !== 'approved' && (
                  <Button
                    className="bg-green-600 hover:bg-green-700 text-white"
                    loading={actionLoading}
                    onClick={() => handleAction('approved')}
                  >
                    <CheckCircle className="h-5 w-5 mr-2" /> Approve
                  </Button>
                )}
                <Button
                  variant="danger"
                  loading={actionLoading}
                  onClick={() => setShowReasonBox('reject')}
                >
                  <XCircle className="h-5 w-5 mr-2" /> Reject
                </Button>
                <Button
                  variant="outline"
                  loading={actionLoading}
                  onClick={() => setShowReasonBox('correction')}
                >
                  <AlertCircle className="h-5 w-5 mr-2" /> Request Correction
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 className="h-5 w-5 mr-2" /> Delete
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white p-6 rounded-xl max-w-sm w-full border border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Confirm Deletion</h3>
            <p className="text-gray-600 mb-6">Are you sure you want to deactivate donation <strong>{donation.donation_number}</strong>?</p>
            <p className="text-sm text-gray-500 mb-4">This will soft-delete the record and log the action in Deletion Logs.</p>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Cancel</Button>
              <Button variant="danger" onClick={() => { handleDelete(); setShowDeleteConfirm(false); }}>Confirm</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}