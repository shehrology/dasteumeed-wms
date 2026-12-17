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
import { CheckCircle, XCircle, AlertCircle, ArrowLeft, ExternalLink, Download, Trash2 } from 'lucide-react';

export function AdminStatementDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [statement, setStatement] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showReasonBox, setShowReasonBox] = useState<'reject' | 'correction' | null>(null);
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

  const handleAction = async (status: 'approved' | 'rejected' | 'correction_requested') => {
    if (!user || !id || !statement) return;
    if ((status === 'rejected' || status === 'correction_requested') && !rejectionReason.trim()) {
      alert('Please provide a reason.');
      return;
    }

    setActionLoading(true);
    try {
      await updateStatement(id, {
        status,
        approved_by: status === 'approved' ? user?.id || '' : null,
        approved_at: status === 'approved' ? new Date().toISOString() : null,
        rejection_reason: status !== 'approved' ? rejectionReason : null,
      });
      navigate('/admin/statements');
    } catch (err) {
      console.error('Failed to update statement status:', err);
      alert('Failed to update status. Please try again.');
    } finally {
      setActionLoading(false);
    }
  };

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

  const handleRequestCorrection = () => {
    setShowReasonBox('correction');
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

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/admin/statements" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to Statements
        </Link>
        <Badge status={statement.status} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{statement.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-500">Statement Number:</span>{" "}
              <span className="font-medium">{statement.statement_number}</span>
            </div>
            <div>
              <span className="text-gray-500">Type:</span>{" "}
              <span className="font-medium">{formatStatementType(statement.statement_type)}</span>
            </div>
            <div>
              <span className="text-gray-500">Period:</span>{" "}
              <span className="font-medium">
                {formatDate(statement.period_start)} - {formatDate(statement.period_end)}
              </span>
            </div>
            <div>
              <span className="text-gray-500">Uploaded:</span>{" "}
              <span className="font-medium">{formatDateTime(statement.created_at)}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200">
            {pdfUrl ? (
              <div className="space-y-3">
                <iframe
                  src={pdfUrl}
                  title={statement.title}
                  className="w-full h-96 border border-gray-200 rounded-lg"
                />
                <div className="flex justify-end">
                  <a
                    href={pdfUrl}
                    download
                    className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"
                  >
                    <Download className="h-4 w-4 mr-2" /> Download PDF
                  </a>
                </div>
              </div>
            ) : (
              <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-sm text-gray-400">
                No PDF available
              </div>
            )}
          </div>

          {statement.rejection_reason && (
            <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
              <p className="text-sm font-semibold text-red-800">Rejection / Correction Reason</p>
              <p className="text-red-700 mt-1">{statement.rejection_reason}</p>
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
                {statement.status !== 'approved' && (
                  <Button
                    className="bg-green-600 hover:bg-green-700 text-white"
                    loading={actionLoading}
                    onClick={() => handleAction('approved')}
                  >
                    <CheckCircle className="h-5 w-5 mr-2" /> Approve Statement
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
            <p className="text-gray-600 mb-6">Are you sure you want to deactivate statement <strong>{statement.statement_number}</strong>?</p>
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