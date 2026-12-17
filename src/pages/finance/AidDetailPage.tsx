import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getWelfareAidById } from '../../lib/supabase/queries';
import { createSignedUrl, STORAGE_BUCKETS } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { WelfareAid } from '../../types';
import { formatCurrency, formatDate, formatPaymentMethod } from '../../lib/utils/helpers';
import { ArrowLeft, ExternalLink, Download } from 'lucide-react';

export function FinanceAidDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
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
    void fetchAid();
  }, [id]);

  const handleDownloadPdf = () => {
    if (!aid) return;
    const categoryText = aid.category?.name_en || aid.category?.name || 'Ration';
    const proofBlock = (label: string, url: string | null) =>
      url
        ? `<div style="break-inside:avoid;border:1px solid #d1d5db;border-radius:8px;padding:10px;text-align:center;">
             <div style="font-weight:600;margin-bottom:6px;">${label}</div>
             <img src="${url}" alt="${label}" style="max-height:220px;max-width:100%;object-fit:contain;" />
           </div>`
        : `<div style="break-inside:avoid;border:1px solid #e5e7eb;border-radius:8px;padding:16px;text-align:center;color:#9ca3af;">
             <div style="font-weight:600;margin-bottom:4px;">${label}</div>
             <div>Not Provided</div>
           </div>`;

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
      alert('Please allow pop-ups to download the PDF report.');
      return;
    }

    printWindow.document.write(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Welfare Aid Report - ${aid.aid_number}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #111827; padding: 24px; line-height: 1.5; }
            h1 { margin: 0 0 4px 0; font-size: 22px; }
            .sub { color: #4b5563; margin-bottom: 20px; font-size: 13px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #f9fafb; padding: 16px; border-radius: 8px; border: 1px solid #e5e7eb; margin-bottom: 20px; }
            .label { font-size: 12px; color: #6b7280; }
            .val { font-weight: 600; font-size: 14px; }
            .proofs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
            .box { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin-bottom: 14px; }
            @media print { button { display: none; } }
          </style>
        </head>
        <body>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <h1>Dast-e-Umeed Welfare — Welfare Aid Record</h1>
              <div class="sub">Aid ID: <strong>${aid.aid_number}</strong> | Status: <strong>${aid.status}</strong></div>
            </div>
            <button onclick="window.print()" style="padding:8px 14px;cursor:pointer;">Print / Save PDF</button>
          </div>
          <div class="grid">
            <div><div class="label">Date</div><div class="val">${formatDate(aid.date)}</div></div>
            <div><div class="label">Amount</div><div class="val">${formatCurrency(aid.amount)}</div></div>
            <div><div class="label">Category</div><div class="val">${categoryText}</div></div>
            <div><div class="label">Payment Method</div><div class="val">${formatPaymentMethod(aid.payment_method)}</div></div>
            <div><div class="label">Reference Number</div><div class="val">${aid.reference_number || 'N/A'}</div></div>
            <div><div class="label">Status</div><div class="val">${aid.status}</div></div>
            <div style="grid-column:span 2;"><div class="label">Description</div><div class="val">${aid.description}</div></div>
          </div>
          <div class="proofs">
            ${proofBlock('Original Receipt', receiptUrl)}
            ${proofBlock('Distribution Photo', photoUrl)}
            ${proofBlock('Additional Proof', additionalProofUrl)}
          </div>
          ${aid.note ? `<div class="box"><div class="label">Finance Note</div><div class="val">${aid.note}</div></div>` : ''}
          ${aid.proof_notes ? `<div class="box"><div class="label">Proof Notes</div><div class="val">${aid.proof_notes}</div></div>` : ''}
          ${aid.rejection_reason ? `<div class="box"><div class="label">Approval / Review Notes</div><div class="val">${aid.rejection_reason}</div></div>` : ''}
          <div class="box">
            <div class="label">Submission & Approval Information</div>
            <div class="val">Submitted: ${formatDate(aid.created_at)}${aid.approved_at ? ` | Reviewed/Approved: ${formatDate(aid.approved_at)}` : ''}</div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
  };

  if (loading) {
    return <div className="text-center py-12">Loading welfare aid details...</div>;
  }

  if (!aid) {
    return <div className="text-center py-12">Aid record not found.</div>;
  }

  const categoryLabel = aid.category?.name_en || aid.category?.name || 'Ration';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" onClick={() => navigate('/finance/aid')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Welfare Aid
        </Button>
        <Button onClick={handleDownloadPdf}>
          <Download className="h-4 w-4 mr-2" /> Download PDF
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Welfare Aid Details: {aid.aid_number}</CardTitle>
          <Badge status={aid.status} />
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
            <div>
              <p className="text-sm text-gray-500">Welfare Aid ID</p>
              <p className="font-semibold text-gray-900">{aid.aid_number}</p>
            </div>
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
            <div>
              <p className="text-sm text-gray-500">Reference Number</p>
              <p className="font-semibold text-gray-900">{aid.reference_number || 'N/A'}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-sm text-gray-500">Description</p>
              <p className="font-semibold text-gray-900">{aid.description}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
              <p className="text-sm text-gray-500">Notes</p>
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
              <p className="text-sm font-semibold text-red-800">Approval / Review Notes</p>
              <p className="text-red-700 mt-1">{aid.rejection_reason}</p>
            </div>
          )}

          <div className="bg-gray-50 p-4 rounded-lg text-sm text-gray-600">
            <p className="font-semibold text-gray-800 mb-1">Submission & Approval History</p>
            <p>Submitted: {formatDate(aid.created_at)}</p>
            {aid.approved_at && <p>Reviewed / Approved: {formatDate(aid.approved_at)}</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
