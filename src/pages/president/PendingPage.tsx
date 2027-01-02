import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { getDonations, getWelfareAid, getStatements, updateDonation, updateWelfareAid, updateStatement } from '../../lib/supabase/queries';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../../contexts/AuthContext';
import { useUndo } from '../../contexts/UndoContext';
import { Donation, WelfareAid, Statement } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { formatCurrency, formatDate, formatNumber, formatPaymentMethod, formatMonth, formatStatementType } from '../../lib/utils/helpers';

type PendingTarget =
  | { type: 'donation'; item: Donation }
  | { type: 'aid'; item: WelfareAid }
  | { type: 'statement'; item: Statement };

export function PresidentPendingPage() {
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [aid, setAid] = useState<WelfareAid[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<PendingTarget | null>(null);
  const [decisionMode, setDecisionMode] = useState<'approve' | 'reject' | 'correction_requested'>('approve');
  const [decisionNote, setDecisionNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAllPending = async () => {
    setLoading(true);
    try {
      const [donRes, aidRes, stmtRes] = await Promise.all([
        getDonations({ page: 1, page_size: 200, status: 'pending', start_date: null, end_date: null, month: null, year: null }),
        getWelfareAid({ page: 1, page_size: 200, status: 'pending', start_date: null, end_date: null, month: null, year: null }),
        getStatements({ page: 1, page_size: 200, status: 'pending', start_date: null, end_date: null, month: null, year: null }),
      ]);
      setDonations(Array.isArray(donRes?.data) ? donRes.data : []);
      setAid(Array.isArray(aidRes?.data) ? aidRes.data : []);
      setStatements(Array.isArray(stmtRes?.data) ? stmtRes.data : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAllPending();
  }, []);

  const handleConfirmDecision = async () => {
    if (!confirmTarget) return;
    const target = confirmTarget;
    const mode = decisionMode;
    const note = decisionNote.trim();
    const nowIso = new Date().toISOString();
    const nextStatus =
      mode === 'approve'
        ? 'approved'
        : mode === 'reject'
        ? 'rejected'
        : 'correction_requested';
    const statusLabel =
      nextStatus === 'approved'
        ? 'Approved'
        : nextStatus === 'rejected'
        ? 'Rejected'
        : 'Correction Requested';

    // Remove optimistically from UI list right away
    if (target.type === 'donation') {
      setDonations((prev) => prev.filter((x) => x.id !== target.item.id));
    } else if (target.type === 'aid') {
      setAid((prev) => prev.filter((x) => x.id !== target.item.id));
    } else {
      setStatements((prev) => prev.filter((x) => x.id !== target.item.id));
    }
    setConfirmTarget(null);
    setDecisionNote('');
    setFeedback({ kind: 'success',
      message: `Entry marked ${statusLabel}. Click Undo within 5s to revert.`,
    });

    showUndo({
      title: `Entry ${statusLabel}`,
      message: 'Will be finalized in 5s. Click Undo to restore to Pending.',
      variant:
        nextStatus === 'rejected'
          ? 'danger'
          : nextStatus === 'correction_requested'
          ? 'warning'
          : 'success',
      durationMs: 5000,
      onUndo: () => {
        if (target.type === 'donation') {
          setDonations((prev) => [target.item as Donation, ...prev]);
        } else if (target.type === 'aid') {
          setAid((prev) => [target.item as WelfareAid, ...prev]);
        } else {
          setStatements((prev) => [target.item as Statement, ...prev]);
        }
        setFeedback({ kind: 'success', message: 'Decision cancelled. Record remains Pending.' });
      },
      onCommit: async () => {
        setSubmitting(true);
        try {
          const payload = {
            status: nextStatus,
            ...(nextStatus === 'approved' ? { approved_by: user?.id ?? undefined, approved_at: nowIso } : {}),
            ...(nextStatus !== 'approved' && note ? { rejection_reason: note } : {}),
          };
          if (target.type === 'donation') {
            await updateDonation(target.item.id, payload as Partial<Donation>);
          } else if (target.type === 'aid') {
            await updateWelfareAid(target.item.id, payload as Partial<WelfareAid>);
          } else {
            await updateStatement(target.item.id, payload as Partial<Statement>);
          }
          await loadAllPending();
        } catch (err: any) {
          console.error('Decision commit failed:', err);
          setFeedback({ kind: 'error', message: err?.message || 'Failed to update record.' });
          await loadAllPending();
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  const renderActions = (target: PendingTarget, detailPath: string) => (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <Link
        to={detailPath}
        className="inline-flex items-center rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
      >
        View
      </Link>
      <Button
        size="sm"
        className="bg-green-600 hover:bg-green-700 text-white border-green-600"
        onClick={() => {
          setDecisionMode('approve');
          setDecisionNote('');
          setConfirmTarget(target);
        }}
      >
        Approve
      </Button>
      <Button
        size="sm"
        className="bg-red-600 hover:bg-red-700 text-white border-red-600"
        onClick={() => {
          setDecisionMode('reject');
          setDecisionNote('');
          setConfirmTarget(target);
        }}
      >
        Reject
      </Button>
      <Button
        size="sm"
        className="bg-amber-500 hover:bg-amber-600 text-white border-amber-500"
        onClick={() => {
          setDecisionMode('correction_requested');
          setDecisionNote('');
          setConfirmTarget(target);
        }}
      >
        Correction
      </Button>
    </div>
  );

  const donationColumns: Column<Donation>[] = useMemo(
    () => [
      { header: '#', cell: (d: Donation) => formatNumber(donations.indexOf(d) + 1) },
      { header: 'ID', accessorKey: 'donation_number' },
      { header: 'Date', cell: (d) => formatDate(d.received_date) },
      { header: 'Amount', cell: (d) => formatCurrency(d.amount) },
      { header: 'Method', cell: (d) => formatPaymentMethod(d.payment_method) },
      { header: 'Reference Number', cell: (d) => d.reference_number || '-' },
      { header: 'Status', cell: (d) => <Badge status={d.status} /> },
      { header: 'Actions', cell: (d) => renderActions({ type: 'donation', item: d }, `/president/donations/${d.id}`) },
    ], [donations]);

  const aidColumns: Column<WelfareAid>[] = useMemo(
    () => [
      { header: '#', cell: (a: WelfareAid) => formatNumber(aid.indexOf(a) + 1) },
      { header: 'ID', accessorKey: 'aid_number' },
      { header: 'Date', cell: (a) => formatDate(a.date) },
      { header: 'Description', accessorKey: 'description' },
      { header: 'Amount', cell: (a) => formatCurrency(a.amount) },
      { header: 'Method', cell: (a) => formatPaymentMethod(a.payment_method) },
      { header: 'Status', cell: (a) => <Badge status={a.status} /> },
      { header: 'Actions', cell: (a) => renderActions({ type: 'aid', item: a }, `/president/aid/${a.id}`) },
    ], [aid]);

  const statementColumns: Column<Statement>[] = useMemo(
    () => [
      { header: '#', cell: (s: Statement) => formatNumber(statements.indexOf(s) + 1) },
      { header: 'Statement ID', cell: (s) => s.statement_number || s.id },
      { header: 'Period', cell: (s) => (s.period_start ? formatMonth(s.period_start) : s.title || '-') },
      { header: 'Type', cell: (s) => formatStatementType(s.statement_type) },
      { header: 'Status', cell: (s) => <Badge status={s.status} /> },
      { header: 'Actions', cell: (s) => renderActions({ type: 'statement', item: s }, `/president/statements/${s.id}`) },
    ], [statements]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pending Approvals</h1>
          <p className="text-gray-600">Donations, Welfare Aid, and Statements awaiting your review</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadAllPending()} disabled={loading}>
          Refresh
        </Button>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.kind === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Donation Records ({formatNumber(donations.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={donationColumns} data={donations} loading={loading} emptyMessage="No pending donations." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Welfare Aid Records ({formatNumber(aid.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={aidColumns} data={aid} loading={loading} emptyMessage="No pending welfare aid records." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Statement Records ({formatNumber(statements.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={statementColumns} data={statements} loading={loading} emptyMessage="No pending statements." />
        </CardContent>
      </Card>

      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-lg space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">
              {decisionMode === 'approve'
                ? 'Confirm Approval'
                : decisionMode === 'reject'
                ? 'Confirm Rejection'
                : 'Request Correction'}
            </h2>
            <p className="text-sm text-gray-600">
              {confirmTarget.type === 'donation' &&
                `Donation ${confirmTarget.item.donation_number} (${formatCurrency(confirmTarget.item.amount)})`}
              {confirmTarget.type === 'aid' &&
                `Welfare Aid ${confirmTarget.item.aid_number} (${formatCurrency(confirmTarget.item.amount)})`}
              {confirmTarget.type === 'statement' &&
                `Statement ${confirmTarget.item.statement_number || confirmTarget.item.id}`}
            </p>
            {decisionMode !== 'approve' && (
              <textarea
                rows={3}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none"
                placeholder={
                  decisionMode === 'reject'
                    ? 'Enter reason for rejection...'
                    : 'Enter correction note for Finance...'
                }
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
              />
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" disabled={submitting} onClick={() => setConfirmTarget(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={submitting}
                className={
                  decisionMode === 'approve'
                    ? 'bg-green-600 hover:bg-green-700 text-white border-green-600'
                    : decisionMode === 'reject'
                    ? 'bg-red-600 hover:bg-red-700 text-white border-red-600'
                    : 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500'
                }
                onClick={() => void handleConfirmDecision()}
              >
                {submitting
                  ? 'Saving...'
                  : decisionMode === 'approve'
                  ? 'Confirm Approve'
                  : decisionMode === 'reject'
                  ? 'Confirm Reject'
                  : 'Confirm Correction'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

