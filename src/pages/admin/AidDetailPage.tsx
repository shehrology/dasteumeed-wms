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
import { ArrowLeft, ExternalLink, Edit, Trash2, Image, Download } from 'lucide-react';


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

export function AdminAidDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [aid, setAid] = useState<WelfareAid | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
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

  if (loading) {
    return <div className="text-center py-12">Loading welfare aid details...</div>;
  }

  if (!aid) {
    return <div className="text-center py-12">Aid record not found.</div>;
  }

      return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back
        </Button>
        <Badge>{String(aid.status || 'pending')}</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Welfare Aid Details: {aid.aid_number}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><p className="text-xs text-gray-500">Date</p><p className="font-medium text-gray-900">{formatDate(aid.date)}</p></div>
              <div><p className="text-xs text-gray-500">Amount</p><p className="font-medium text-gray-900">{formatCurrency(aid.amount)}</p></div>
              <div><p className="text-xs text-gray-500">Payment Method</p><p className="font-medium text-gray-900">{aid.payment_method || '-'}</p></div>
              <div><p className="text-xs text-gray-500">Reference Number</p><p className="font-medium text-gray-900">{aid.reference_number || '-'}</p></div>
              <div><p className="text-xs text-gray-500">Description</p><p className="font-medium text-gray-900">{aid.description || '-'}</p></div>
              <div><p className="text-xs text-gray-500">Note</p><p className="font-medium text-gray-900">{aid.note || '-'}</p></div>
          </div>
          {aid.rejection_reason && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-800">Rejection / Correction Reason</p>
              <p className="text-sm text-red-700 mt-1">{aid.rejection_reason}</p>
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