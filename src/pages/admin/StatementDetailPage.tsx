import { downloadPdfDirect } from '../../lib/utils/downloadPdf';
import { formatStatementType, formatDateTime } from "../../lib/utils/helpers";;
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { goSmartBack, resolveBackTarget } from '../../lib/navigation/smartBack';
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
import { createDeletionRequest } from '../../lib/supabase/deletionRequests';
import { ToastBanner } from '../../components/ui/ToastBanner';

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

export function AdminStatementDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const backTarget = resolveBackTarget(location.pathname, (location.state as { from?: string } | null)?.from);
  const handleSmartBack = () => goSmartBack(navigate, location.pathname, (location.state as { from?: string } | null)?.from);
  const { user } = useAuth();
  const [statement, setStatement] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success');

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
          // preview only; explicit button triggers download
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
      if (!statement || !user?.id) return;
      setActionLoading(true);
      try {
        await createDeletionRequest({
          entityType: 'statement',
          entityId: statement.id,
          entityRef: statement.statement_number,
          requestedBy: user.id,
          reason: 'Requested from Statement Details',
        });
        setToastVariant('success');
        setToastMsg('Deletion request sent to the President for authorization.');
      } catch (err) {
        console.error('Failed to request statement deletion:', err);
        const errMsg = String((err as any)?.message || '');
      const isDup = (err as any)?.code === 'ALREADY_PENDING_DELETION' || /already has a pending deletion request|duplicate|already sent/i.test(errMsg);
      setToastVariant('error');
        setToastMsg(isDup ? 'This entry has already been sent to the President for deletion approval.' : 'Failed to send deletion request.');
      } finally {
        setActionLoading(false);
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

      return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <ToastBanner message={toastMsg} variant={toastVariant} onClose={() => setToastMsg(null)} />
      {(statement as { deleted_at?: string | null; deletion_reason?: string | null })?.deleted_at && (
        <div className="mb-4 p-4 rounded-xl border-2 border-red-500 bg-red-50 text-red-900">
          <div className="font-bold">Deleted Record (Status: deleted)</div>
          <div className="text-sm mt-1">Reason: {(statement as { deletion_reason?: string | null })?.deletion_reason || '-'}</div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={handleSmartBack}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back
        </Button>
        <Badge>{(statement as { deleted_at?: string | null })?.deleted_at ? 'deleted' : String(statement.status || 'pending')}</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Statement Details: {statement.statement_number}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><p className="text-xs text-gray-500">Title</p><p className="font-medium text-gray-900">{statement.title || '-'}</p></div>
              <div><p className="text-xs text-gray-500">Type</p><p className="font-medium text-gray-900">{statement.statement_type || '-'}</p></div>
              <div><p className="text-xs text-gray-500">Period</p><p className="font-medium text-gray-900">{`${formatDate(statement.period_start)} - ${formatDate(statement.period_end)}`}</p></div>
              <div><p className="text-xs text-gray-500">Status</p><p className="font-medium text-gray-900">{((statement as { deleted_at?: string | null })?.deleted_at ? 'deleted' : statement.status) || '-'}</p></div>
          </div>
          {statement.rejection_reason && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-800">Rejection / Correction Reason</p>
              <p className="text-sm text-red-700 mt-1">{statement.rejection_reason}</p>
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
      {pdfUrl && (
        <div className="mt-6 rounded-xl border border-gray-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-gray-900">Statement PDF</h3>
            <div className="flex items-center gap-3"><a href={pdfUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-blue-600 underline">
              Open PDF in new tab
            </a><button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!pdfUrl) { alert('No uploaded PDF available.'); return; } void forcePdfDownload(pdfUrl, `${statement?.statement_number || statement?.id || 'statement'}.pdf`); }} className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-gray-300 bg-white px-3 py-1.5 text-gray-700 hover:bg-gray-50"><Download className="h-4 w-4 mr-1.5 inline" />Download PDF</button></div>
          </div>
          <iframe src={pdfUrl} className="w-full h-[650px] border rounded-lg" title="Statement PDF" />
        </div>
      )}
    </div>
  );
}