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
import { formatCurrency, formatDate } from "../../lib/utils/helpers";;
import { ArrowLeft, Eye } from 'lucide-react';

export function FinanceDonationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const backTarget = resolveBackTarget(location.pathname, (location.state as { from?: string } | null)?.from);
  const handleSmartBack = () => goSmartBack(navigate, location.pathname, (location.state as { from?: string } | null)?.from);
  const { user } = useAuth();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [loading, setLoading] = useState(true);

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
              <p className="font-semibold text-gray-900 uppercase">{donation.payment_method}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Reference Number</p>
              <p className="font-semibold text-gray-900">{donation.reference_number || 'N/A'}</p>
            </div>
          </div>

          {donation.note && (
            <div>
              <p className="text-sm text-gray-500">Note</p>
              <p className="text-gray-900 bg-gray-50 p-3 rounded-lg mt-1">{donation.note}</p>
            </div>
          )}

          {donation.status === 'correction_requested' && (<div className="mb-4 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3"><span className="text-sm font-medium text-amber-900">Correction requested - update this record and resubmit.</span><button type="button" onClick={() => navigate(`/finance_officer/donations/${donation.id}/edit`)} className="px-3.5 py-1.5 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700">Edit & Resubmit</button></div>)}{donation.rejection_reason && (
            <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
              <p className="text-sm font-semibold text-red-800">Rejection / Correction Reason</p>
              <p className="text-red-700 mt-1">{donation.rejection_reason}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
