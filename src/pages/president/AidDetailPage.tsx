import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getWelfareAidById, updateWelfareAid } from '../../lib/supabase/queries';
import { createSignedUrl, STORAGE_BUCKETS } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { WelfareAid } from '../../types';
import { formatCurrency, formatDate } from '../../lib/utils/helpers';
import { CheckCircle, XCircle, AlertCircle, ArrowLeft, ExternalLink, Download } from 'lucide-react';


const formatDisplayDate = (value?: string | null) => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatRoleLabel = (role?: string | null) => {
  const clean = String(role || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (!clean) return 'Staff';
  if (clean === 'finance' || clean === 'finance officer') return 'Finance Officer';
  if (clean === 'president') return 'President';
  if (clean === 'admin' || clean === 'administrator') return 'Admin';
  return clean.replace(/\b\w/g, (c) => c.toUpperCase());
};

const parseAidNoteDetails = (raw?: string | null) => {
  const text = String(raw || '').trim();
  if (!text) return { beneficiary: null as null | { code?: string; name: string; area?: string }, deliveryPersons: [] as string[], notes: '' };
  const parts = text.split('|').map((p) => p.trim()).filter(Boolean);
  let beneficiary: null | { code?: string; name: string; area?: string } = null;
  const deliveryPersons: string[] = [];
  const notes: string[] = [];

  for (const part of parts) {
    const benMatch = part.match(/^Beneficiary\s*(?:\[([^\]]+)\])?\s*:\s*(.+)$/i);
    if (benMatch) {
      const code = (benMatch[1] || '').trim() || undefined;
      const rest = (benMatch[2] || '').trim();
      const areaMatch = rest.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      beneficiary = areaMatch
        ? { code, name: areaMatch[1].trim(), area: areaMatch[2].trim() }
        : { code, name: rest };
      continue;
    }
    const delMatch = part.match(/^Delivery\s+Persons?\s*:\s*(.+)$/i);
    if (delMatch) {
      const names = delMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
      deliveryPersons.push(...names);
      continue;
    }
    notes.push(part);
  }

  return { beneficiary, deliveryPersons, notes: notes.join(' | ') };
};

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

export function PresidentAidDetailPage() {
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
  const [additionalPhotoUrl, setAdditionalPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    const fetchAid = async () => {
      if (!id) return;
      try {
        const data = await getWelfareAidById(id);
        setAid(data);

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
          setAdditionalPhotoUrl(url);
        }
      } catch (err) {
        console.error('Failed to fetch aid entry:', err);
      } finally {
        setLoading(false);
      }
    };
    void fetchAid();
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
        approved_by: status === 'approved' ? user.id : null,
        approved_at: status === 'approved' ? new Date().toISOString() : null,
        rejection_reason: status !== 'approved' ? rejectionReason : null,
      });
      navigate('/president/aid');
    } catch (err: unknown) {
      console.error('Failed to update aid status:', err);
      const message = err instanceof Error ? err.message : 'Failed to update status. Please try again.';
      alert(message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading welfare aid details...</div>;
  }

  if (!aid) {
    return <div className="text-center py-12">Aid record not found.</div>;
  }

  const categoryLabel = aid.category?.name_en || aid.category?.name || 'Ration';

          const aidRecord = aid as unknown as Record<string, unknown>;
          const rawNote = String(aid.note || aid.description || '');
          const benMatch = rawNote.match(/Beneficiary\s*\[([^\]]+)\]\s*:\s*([^|]+)/i);
          const delMatch = rawNote.match(/Delivery Person\s*:\s*([^|]+)/i);
          const beneficiaryText = benMatch ? benMatch[2].trim() : String(aidRecord.beneficiary_name || 'N/A');
          const beneficiaryId = benMatch ? benMatch[1].trim() : String(aidRecord.beneficiary_id || 'N/A');
          const deliveryPersonText = delMatch ? delMatch[1].trim() : String(aidRecord.delivery_person_name || 'N/A');
          const financeNoteText = rawNote.split('|').map((x) => x.trim()).filter(Boolean).join(' ? ') || 'N/A';


  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Button variant="outline" onClick={() => navigate('/president/aid')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Welfare Aid
        </Button>
        <Button variant="outline" onClick={() => window.print()}>
          <Download className="h-4 w-4 mr-2" /> Download PDF
        </Button>
      </div>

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
              <p className="font-semibold text-gray-900">{categoryLabel}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Payment Method</p>
              <p className="font-semibold text-gray-900">{formatPaymentMethod(aid.payment_method)}</p>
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Original Receipt</p>
              {receiptUrl ? (
                <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col items-center p-2">
                  <img src={receiptUrl} alt="Receipt" className="max-h-48 object-contain" />
                  <a href={receiptUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 flex items-center mt-2 hover:underline">
                    View Full Image <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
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
                  <a href={photoUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 flex items-center mt-2 hover:underline">
                    View Full Image <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </div>
              ) : (
                <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-sm text-gray-400">
                  No Distribution Photo
                </div>
              )}
            </div>

            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Additional Proof</p>
              {additionalPhotoUrl ? (
                <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col items-center p-2">
                  <img src={additionalPhotoUrl} alt="Additional Proof" className="max-h-48 object-contain" />
                  <a href={additionalPhotoUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 flex items-center mt-2 hover:underline">
                    View Full Image <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </div>
              ) : (
                <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-sm text-gray-400">
                  No Additional Photo
                </div>
              )}
            </div>
          </div>

          {aid.note && (
            <div>
              <p className="text-sm text-gray-500">Finance Note</p>
              <p className="text-gray-900 bg-gray-50 p-3 rounded-lg mt-1">{parseAidNoteDetails(aid.note).notes}</p>
            </div>
          )}

          {aid.rejection_reason && (
            <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
              <p className="text-sm font-semibold text-red-800">Rejection / Correction Reason</p>
              <p className="text-red-700 mt-1">{aid.rejection_reason}</p>
            </div>
          )}

          {(aid.status === 'pending' || (aid.status as string) === 'correction_requested') && (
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
                    className="bg-green-600 hover:bg-green-700 text-white"
                    loading={actionLoading}
                    onClick={() => handleAction('approved')}
                  >
                    <CheckCircle className="h-5 w-5 mr-2" /> Approve Welfare Aid
                  </Button>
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
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
