import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getWelfareAidById, updateWelfareAid } from '../../lib/supabase/queries';
import { createSignedUrl } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { WelfareAid } from '../../types';
import { formatCurrency, formatDate, cn } from "../../lib/utils/helpers";;
import { STORAGE_BUCKETS } from '../../lib/supabase/client';
import { CheckCircle, XCircle, AlertCircle, ArrowLeft, ExternalLink, Edit, Trash2, Image, Download } from 'lucide-react';

export function AdminAidDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [aid, setAid] = useState<WelfareAid | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showReasonBox, setShowReasonBox] = useState<'reject' | 'correction' | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [additionalProofUrl, setAdditionalProofUrl] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    const fetchAid = async () => {
      if (!id) return;
      try {
        const data = await getWelfareAidById(id);
        setAid(data);

        // Fetch signed URLs for private images
        if (data?.receipt_url) {
          const url = await createSignedUrl(STORAGE_BUCKETS.AID_RECEIPTS, data.receipt_url);
          setReceiptUrl(url);
        }
        if (data?.distribution_photo_url) {
          const url = await createSignedUrl(STORAGE_BUCKETS.AID_PHOTOS, data.distribution_photo_url);
          setPhotoUrl(url);
        }
        if (data?.additional_proof_url) {
          const url = await createSignedUrl(STORAGE_BUCKETS.AID_PHOTOS, data.additional_proof_url);
          setAdditionalProofUrl(url);
        }
      } catch (err) {
        console.error('Failed to fetch aid entry:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAid();
  }, [id]);

  const handleAction = async (status: 'approved' | 'rejected' | 'correction_requested') => {
    if (!user || !id || !aid) return;
    if ((status === 'rejected' || status === 'correction_requested') && !rejectionReason.trim()) {
      alert('Please provide a reason.');
      return;
    }

    setActionLoading(true);
    try {
      await updateWelfareAid(id, {
        status,
        approved_by: status === 'approved' ? user?.id || '' : null,
        approved_at: status === 'approved' ? new Date().toISOString() : null,
        rejection_reason: status !== 'approved' ? rejectionReason : null,
      });
      navigate('/admin/welfare-aid');
    } catch (err) {
      console.error('Failed to update aid status:', err);
      alert('Failed to update status. Please try again.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete aid entry ${aid?.aid_number}? This action will be logged.`)) return;
    try {
      await updateWelfareAid(id!, {
        deleted_at: new Date().toISOString(),
        deleted_by: user?.id || '',
      });
      navigate('/admin/welfare-aid');
    } catch (err) {
      console.error('Failed to delete aid:', err);
      alert('Failed to delete aid entry.');
    }
  };

  const handleRequestCorrection = () => {
    setShowReasonBox('correction');
  };

  if (loading) {
    return <div className="text-center py-12">Loading welfare aid details...</div>;
  }

  if (!aid) {
    return <div className="text-center py-12">Aid record not found.</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Button variant="outline" onClick={() => navigate('/admin/welfare-aid')}>
        <ArrowLeft className="h-4 w-4 mr-2" /> Back to Welfare Aid
      </Button>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Welfare Aid Details: {aid.aid_number}</CardTitle>
          <Badge status={aid.status} />
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
            <div>
              <p className="text-sm text-gray-500">Date</p>
              <p className="font-semibold text-gray-900">{formatDate(aid.date)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Amount</p>
              <p className="font-semibold text-red-600 text-lg">{formatCurrency(aid.amount)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Category</p>
              <p className="font-semibold text-gray-900">{aid.category?.name || 'Ration'}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Payment Method</p>
              <p className="font-semibold text-gray-900 uppercase">{aid.payment_method}</p>
            </div>
            <div className="col-span-2">
              <p className="text-sm text-gray-500">Description</p>
              <p className="font-semibold text-gray-900">{aid.description}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Reference Number</p>
              <p className="font-semibold text-gray-900">{aid.reference_number || 'N/A'}</p>
            </div>
          </div>

          {/* Photos and Receipts */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Original Receipt</p>
              {receiptUrl ? (
                <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col items-center p-2">
                  <img src={receiptUrl} alt="Receipt" className="max-h-48 object-contain" />
                  <div className="flex items-center gap-2 mt-2">
                    <a href={receiptUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 flex items-center hover:underline">
                      View Full Image <ExternalLink className="h-3 w-3 ml-1" />
                    </a>
                    <a href={receiptUrl} download className="text-xs text-primary-600 flex items-center hover:underline">
                      <Download className="h-3 w-3 mr-1" /> Download
                    </a>
                  </div>
                </div>
              ) : (
                <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-sm text-gray-400">
                  No Receipt
                </div>
              )}
            </div>

            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Distribution Photo</p>
              {photoUrl ? (
                <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col items-center p-2">
                  <img src={photoUrl} alt="Distribution" className="max-h-48 object-contain" />
                  <div className="flex items-center gap-2 mt-2">
                    <a href={photoUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 flex items-center hover:underline">
                      View Full Image <ExternalLink className="h-3 w-3 ml-1" />
                    </a>
                    <a href={photoUrl} download className="text-xs text-primary-600 flex items-center hover:underline">
                      <Download className="h-3 w-3 mr-1" /> Download
                    </a>
                  </div>
                </div>
              ) : (
                <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-sm text-gray-400">
                  No Distribution Photo
                </div>
              )}
            </div>

            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Additional Proof</p>
              {additionalProofUrl ? (
                <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col items-center p-2">
                  <img src={additionalProofUrl} alt="Additional Proof" className="max-h-48 object-contain" />
                  <div className="flex items-center gap-2 mt-2">
                    <a href={additionalProofUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 flex items-center hover:underline">
                      View Full Image <ExternalLink className="h-3 w-3 ml-1" />
                    </a>
                    <a href={additionalProofUrl} download className="text-xs text-primary-600 flex items-center hover:underline">
                      <Download className="h-3 w-3 mr-1" /> Download
                    </a>
                  </div>
                </div>
              ) : (
                <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-sm text-gray-400">
                  No Additional Proof
                </div>
              )}
            </div>
          </div>

          {aid.note && (
            <div>
              <p className="text-sm text-gray-500">Finance Note</p>
              <p className="text-gray-900 bg-gray-50 p-3 rounded-lg mt-1">{aid.note}</p>
            </div>
          )}

          {aid.proof_notes && (
            <div>
              <p className="text-sm text-gray-500">Proof Notes</p>
              <p className="text-gray-900 bg-gray-50 p-3 rounded-lg mt-1">{aid.proof_notes}</p>
            </div>
          )}

          {aid.rejection_reason && (
            <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
              <p className="text-sm font-semibold text-red-800">Rejection / Correction Reason</p>
              <p className="text-red-700 mt-1">{aid.rejection_reason}</p>
            </div>
          )}

          {/* Action Buttons */}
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
                {aid.status !== 'approved' && (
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
            <p className="text-gray-600 mb-6">Are you sure you want to deactivate aid entry <strong>{aid.aid_number}</strong>?</p>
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