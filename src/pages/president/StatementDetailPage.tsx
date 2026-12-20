import { downloadPdfDirect } from '../../lib/utils/downloadPdf';
import { formatStatementType, formatDateTime } from "../../lib/utils/helpers";;
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { goSmartBack, resolveBackTarget } from '../../lib/navigation/smartBack';
import { useAuth } from '../../contexts/AuthContext';
import { useUndo } from '../../contexts/UndoContext';
import { getStatement, updateStatement } from '../../lib/supabase/queries';
import { createSignedUrl } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Statement } from '../../types';
import { formatDate, formatCurrency, cn } from "../../lib/utils/helpers";;
import { STORAGE_BUCKETS } from '../../lib/supabase/client';
import { CheckCircle, XCircle, AlertCircle, ArrowLeft, ExternalLink, Download } from 'lucide-react';

async function forcePdfDownload(url: string, filename: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch PDF');
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  const safeBase = String(filename || 'statement').replace(/[\\/:*?"<>|]+/g, '_');
  a.download = safeBase.toLowerCase().endsWith('.pdf') ? safeBase : `${safeBase}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
}

export function PresidentStatementDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const backTarget = resolveBackTarget(location.pathname, (location.state as { from?: string } | null)?.from);
  const handleSmartBack = () => goSmartBack(navigate, location.pathname, (location.state as { from?: string } | null)?.from);
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const [statement, setStatement] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showReasonBox, setShowReasonBox] = useState<'reject' | 'correction' | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatement = async () => {
      if (!id) return;
      try {
        const data = await getStatement(id);
        setStatement(data);

        // Fetch signed URL for PDF
        if (data?.file_url) {
          const url = await createSignedUrl(data.statement_type === 'official' ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS : STORAGE_BUCKETS.PUBLIC_STATEMENTS, data.file_url, 3600);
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

    const reasonText = rejectionReason.trim();
    const targetId = statement.id || id;
    const statusLabel =
      status === 'approved' ? 'Approved' : status === 'rejected' ? 'Rejected' : 'Correction Requested';

    showUndo({
      title: `Statement ${statusLabel}`,
      message: 'Will be finalized in 5s. Click Undo to keep it Pending.',
      variant: status === 'rejected' ? 'danger' : status === 'correction_requested' ? 'warning' : 'success',
      durationMs: 5000,
      onUndo: () => {
        navigate(`/president/statements/${targetId}`);
      },
      onCommit: async () => {
        setActionLoading(true);
        try {
          const payload: Record<string, unknown> = {
            status,
            rejection_reason: status === 'approved' ? null : reasonText,
          };
          if (status === 'approved') {
            payload.approved_by = user.id;
            payload.approved_at = new Date().toISOString();
          }
          await updateStatement(targetId, payload as never);
        } catch (err: any) {
          console.error('Failed to update statement status:', err);
          const detail = err?.message || err?.details || err?.hint || '';
          alert(detail ? `Failed to update status (${detail})` : 'Failed to update status. Please try again.');
        } finally {
          setActionLoading(false);
        }
      },
    });
    navigate('/president/pending');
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
        <Link to="/president/statements" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900">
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
                  <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!pdfUrl) { alert('No uploaded PDF available.'); return; } void forcePdfDownload(pdfUrl, `${statement?.statement_number || statement?.id || 'statement'}.pdf`); }} className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50">
                    <Download className="h-4 w-4 mr-2" /> Download PDF
                  </button>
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
          {statement.status === 'pending' && (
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
                    className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                    loading={actionLoading}
                    onClick={() => handleAction('approved')}
                  >
                    <CheckCircle className="h-5 w-5 mr-2" /> Approve Statement
                  </Button>
                  <Button
                    loading={actionLoading}
                    onClick={() => setShowReasonBox('reject')}
                   className="bg-red-600 hover:bg-red-700 text-white border-red-600">
                    <XCircle className="h-5 w-5 mr-2" /> Reject
                  </Button>
                  <Button
                    loading={actionLoading}
                    onClick={() => setShowReasonBox('correction')}
                   className="bg-amber-500 hover:bg-amber-600 text-white border-amber-500">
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