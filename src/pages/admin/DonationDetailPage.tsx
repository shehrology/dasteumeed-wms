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
import { ArrowLeft, Edit, Trash2 } from 'lucide-react';

export function AdminDonationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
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

  if (loading) {
    return <div className="text-center py-12">Loading donation details...</div>;
  }

  if (!donation) {
    return <div className="text-center py-12">Donation not found.</div>;
  }

    return null;
}