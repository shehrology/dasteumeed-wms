import { formatStatementType, formatDateTime } from "../../lib/utils/helpers";;
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate , Link} from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getStatement, updateStatement } from '../../lib/supabase/queries';
import { createSignedUrl } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Statement } from '../../types';
import { formatDate, formatCurrency, cn } from "../../lib/utils/helpers";;
import { STORAGE_BUCKETS } from '../../lib/supabase/client';
import { ArrowLeft, ExternalLink, Download, Trash2 } from 'lucide-react';

export function AdminStatementDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [statement, setStatement] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    const fetchStatement = async () => {
      if (!id) return;
      try {
        const data = await getStatement(id);
        setStatement(data);

        // Fetch signed URL for PDF
        if (data?.file_url) {
          const url = await createSignedUrl(
            data.statement_type === 'official' ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS : STORAGE_BUCKETS.PUBLIC_STATEMENTS,
            data.file_url
          );
          setPdfUrl(url);
        }
      } catch (err) {
        console.error('Failed to fetch statement:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStatement();
  }, [id]);

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete statement ${statement?.statement_number}? This action will be logged.`)) return;
    try {
      await updateStatement(id!, {
        deleted_at: new Date().toISOString(),
        deleted_by: user?.id || '',
      });
      navigate('/admin/statements');
    } catch (err) {
      console.error('Failed to delete statement:', err);
      alert('Failed to delete statement.');
    }
  };

  const formatStatementType = (type: string) => {
    return type === 'official' ? 'Official (Private)' : 'Public';
  };

  if (loading) {
    return <div className="text-center py-12">Loading statement details...</div>;
  }

  if (!statement) {
    return <div className="text-center py-12">Statement not found.</div>;
  }

    return null;
}