import { Button } from "../../components/ui/Button";
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getWelfareAidById } from '../../lib/supabase/queries';
import { createSignedUrl } from '../../lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { WelfareAid } from '../../types';
import { formatCurrency, formatDate } from "../../lib/utils/helpers";;
import { STORAGE_BUCKETS } from '../../lib/supabase/client';
import { ArrowLeft, ExternalLink, Download } from 'lucide-react';

export function FinanceAidDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [aid, setAid] = useState<WelfareAid | null>(null);
  const [loading, setLoading] = useState(true);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [additionalProofUrl, setAdditionalProofUrl] = useState<string | null>(null);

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

  if (loading) {
    return <div className="text-center py-12">Loading welfare aid details...</div>;
  }

  if (!aid) {
    return <div className="text-center py-12">Aid record not found.</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Button variant="outline" onClick={() => navigate('/finance/aid')}>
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
              <p className="text-sm text-gray-500">Note</p>
              <p className="text-gray-900 bg-gray-50 p-3 rounded-lg mt-1">{aid.note}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}