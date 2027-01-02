import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { createDonation, getDonation, updateDonation, getConfigSettings } from '../../lib/supabase/queries';
import { supabase } from '../../lib/supabase/client';
import { useUndo } from '../../contexts/UndoContext';
import { createSignedUrl, STORAGE_BUCKETS } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { getCurrentMonthYear } from '../../lib/auth/auth';

export function FinanceDonationFormPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const [loading, setLoading] = useState(false);
  const [refError, setRefError] = useState('');
  const [initialLoading, setInitialLoading] = useState(isEdit);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [existingDonation, setExistingDonation] = useState<Awaited<ReturnType<typeof getDonation>> | null>(null);
  const [existingProofUrl, setExistingProofUrl] = useState<string | null>(null);
  const [paymentOptions, setPaymentOptions] = useState<{ value: string; label: string }[]>([{ value: 'jazzcash', label: 'JazzCash' }]);

  useEffect(() => {
    let active = true;
    getConfigSettings('donation_payment_method')
      .then((rows) => {
        if (!active) return;
        const enabled = rows
          .filter((r) => Boolean(r.value?.enabled))
          .map((r) => ({ value: r.key, label: r.value.label || r.key }));
        if (enabled.length > 0) {
          setPaymentOptions(enabled);
          setFormData((prev) =>
            enabled.some((o) => o.value === prev.payment_method)
              ? prev
              : { ...prev, payment_method: enabled[0].value }
          );
        }
      })
      .catch((err) => console.error('Failed to load donation payment methods:', err));
    return () => { active = false; };
  }, []);

  const [formData, setFormData] = useState({
    received_date: new Date().toISOString().split('T')[0],
    amount: '',
    payment_method: 'jazzcash',
    reference_number: '',
    note: '',
  });

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function loadExisting() {
      setInitialLoading(true);
      try {
        const existing = await getDonation(id!);
        if (!active || !existing) return;
        setRejectionReason(existing.rejection_reason ?? null);
        setExistingDonation(existing);
        const rawProof = (existing as any)?.receipt_url || (existing as any)?.proof_url || (existing as any)?.file_url || null;
        if (rawProof && /^https?:\/\//i.test(String(rawProof))) {
          setExistingProofUrl(String(rawProof));
        } else if (rawProof) {
          const bucket = (STORAGE_BUCKETS as any)?.DONATION_PROOFS || (STORAGE_BUCKETS as any)?.AID_RECEIPTS || 'donation-proofs';
          const signed = await createSignedUrl(bucket, String(rawProof), 3600).catch(() => null);
          setExistingProofUrl(signed || String(rawProof));
        } else {
          setExistingProofUrl(null);
        }
        setFormData({
          received_date: existing.received_date ? existing.received_date.split('T')[0] : new Date().toISOString().split('T')[0],
          amount: String(existing.amount ?? ''),
          payment_method: existing.payment_method || 'jazzcash',
          reference_number: existing.reference_number || '',
          note: existing.note || '',
        });
      } catch (err: any) {
      console.error('Could not load donation record for editing.:', err);
      const detail = err?.message || err?.details || err?.hint || '';
      alert(detail ? `Could not load donation record for editing. (${detail})` : 'Could not load donation record for editing.');
      } finally {
        if (active) setInitialLoading(false);
      }
    }
    void loadExisting();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!String(formData.reference_number || '').trim()) {
      setRefError('Please fill in this field');
      return;
    }
    setRefError('');
    if (!user) return;
    setLoading(true);

    const parsedDate = new Date(formData.received_date);
    const fallbackMY = getCurrentMonthYear();
    const month = Number.isNaN(parsedDate.getTime()) ? fallbackMY.month : parsedDate.getUTCMonth() + 1;
    const year = Number.isNaN(parsedDate.getTime()) ? fallbackMY.year : parsedDate.getUTCFullYear();

    try {
      if (isEdit && id) {
        await updateDonation(id, {
          received_date: formData.received_date,
          month,
          year,
          amount: parseFloat(formData.amount),
          payment_method: String(formData.payment_method || '').toLowerCase(),
          reference_number: formData.reference_number || null,
          note: formData.note || null,
          status: 'pending' as const,
          rejection_reason: null,
        });
        showUndo({
          title: 'Donation Resubmitted',
          message: 'Resubmitted for President approval. Click Undo within 5s to revert.',
          variant: 'success',
          durationMs: 5000,
          onUndo: async () => {
            await updateDonation(id, { status: 'correction_requested' } as any);
            navigate('/finance_officer/pending');
          },
        });
        navigate('/finance_officer/pending');
      } else {
        const payload = {
          received_date: formData.received_date,
          month,
          year,
          amount: parseFloat(formData.amount),
          payment_method: formData.payment_method,
          reference_number: formData.reference_number || null,
          note: formData.note || null,
          status: 'pending' as const,
          created_by: user?.id || '',
          approved_by: null,
          rejection_reason: null,
        };
        showUndo({
          title: 'Donation Scheduled',
          message: 'Will be submitted to President in 5s. Click Undo to cancel.',
          variant: 'success',
          durationMs: 5000,
          onUndo: () => {
            navigate('/finance_officer/donations/new');
          },
          onCommit: async () => {
            await createDonation(payload);
          },
        });
        navigate('/finance_officer/donations');
      }
    } catch (err: any) {
      console.error('Failed to save donation. Please try again.:', err);
      const detail = err?.message || err?.details || err?.hint || '';
      alert(detail ? `Failed to save donation. Please try again. (${detail})` : 'Failed to save donation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>{isEdit ? 'Edit & Resubmit Donation' : 'Add New Donation'}</CardTitle>
        </CardHeader>
        <CardContent>
          {initialLoading ? (
            <p className="text-sm text-gray-500">Loading donation details...</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {isEdit && (existingDonation?.donation_number || id) && (
                <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-900">
                  Editing: {existingDonation?.donation_number || id}
                </div>
              )}
              {isEdit && rejectionReason && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  <strong>Correction Note:</strong> {rejectionReason}
                </div>
              )}
              <Input
                label="Received Date"
                type="date"
                required
                value={formData.received_date}
                onChange={e => setFormData({ ...formData, received_date: e.target.value })}
              />
              <Input
                label="Amount (PKR)"
                type="number"
                required
                min="1"
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: e.target.value })}
              />
              <Select
              label="Payment Method"
              required
              options={paymentOptions}
              value={formData.payment_method}
              onChange={e => setFormData({ ...formData, payment_method: e.target.value })}
              />
              <Input
                label="Reference Number (Transaction ID)"
                required
                value={formData.reference_number}
                onChange={e => { setFormData({ ...formData, reference_number: e.target.value }); if (refError) setRefError(''); }}
              
                error={refError}
              />
              <Textarea
                label="Note"
                value={formData.note}
                onChange={e => setFormData({ ...formData, note: e.target.value })}
              />
              {isEdit && existingProofUrl && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                    Previously Uploaded Proof / Attachment
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {!String(existingProofUrl).toLowerCase().includes('.pdf') && (
                      <img
                        src={existingProofUrl}
                        alt="Existing Donation Proof"
                        className="h-24 w-24 rounded-lg border border-emerald-200 object-cover bg-white"
                      />
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={existingProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                      >
                        View Existing File
                      </a>
                      <a
                        href={existingProofUrl}
                        download
                        className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                  <p className="text-xs text-emerald-700">
                    This attachment is preserved automatically. You can resubmit without changing anything or re-uploading.
                  </p>
                </div>
              )}
              {isEdit && !existingProofUrl && (
                <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-600">
                  No previously uploaded attachment found for this donation. You can review the details above and resubmit directly without making changes.
                </div>
              )}
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => navigate(isEdit ? '/finance_officer/pending' : '/finance_officer/donations')}>Cancel</Button>
                <Button type="submit" loading={loading}>{isEdit ? 'Resubmit for Approval' : 'Save Donation'}</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
