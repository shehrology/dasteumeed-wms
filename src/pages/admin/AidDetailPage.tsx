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

    return null;
}