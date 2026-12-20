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
    setSubmitting(true);
    setFeedback(null);
    try {
      const nowIso = new Date().toISOString();
      const nextStatus =
        decisionMode === 'approve'
          ? 'approved'
          : decisionMode === 'reject'
          ? 'rejected'
          : 'correction_requested';

      if (confirmTarget.type === 'donation') {
        const { data: cur, error: rErr } = await supabase
          .from('donations')
          .select('status, amount')
          .eq('id', confirmTarget.item.id)
          .single();
        if (rErr) throw rErr;
        if (cur.status !== 'pending' || Number(cur.amount) !== Number(confirmTarget.item.amount)) {
          throw new Error('Record changed since you opened it. Refresh and review again.');
        }
        await updateDonation(confirmTarget.item.id, {
          status: nextStatus,
          ...(nextStatus === 'approved' ? { approved_by: user?.id ?? undefined, approved_at: nowIso } : {}),
          ...(nextStatus !== 'approved' && decisionNote.trim() ? { rejection_reason: decisionNote.trim() } : {}),
        } as Partial<Donation>);
      } else if (confirmTarget.type === 'aid') {
        const { data: cur, error: rErr } = await supabase
          .from('welfare_aid')
          .select('status, amount')
          .eq('id', confirmTarget.item.id)
          .single();
        if (rErr) throw rErr;
        if (cur.status !== 'pending' || Number(cur.amount) !== Number(confirmTarget.item.amount)) {
          throw new Error('Record changed since you opened it. Refresh and review again.');
        }
        await updateWelfareAid(confirmTarget.item.id, {
          status: nextStatus,
          ...(nextStatus === 'approved' ? { approved_by: user?.id ?? undefined, approved_at: nowIso } : {}),
          ...(nextStatus !== 'approved' && decisionNote.trim() ? { rejection_reason: decisionNote.trim() } : {}),
        } as Partial<WelfareAid>);
      } else {
        const { data: cur, error: rErr } = await supabase
          .from('statements')
          .select('status')
          .eq('id', confirmTarget.item.id)
          .single();
        if (rErr) throw rErr;
        if (cur.status !== 'pending') {
          throw new Error('Statement changed since you opened it. Refresh and review again.');
        }
        await updateStatement(confirmTarget.item.id, {
          status: nextStatus,
          ...(nextStatus === 'approved' ? { approved_by: user?.id ?? undefined, approved_at: nowIso } : {}),
          ...(nextStatus !== 'approved' && decisionNote.trim() ? { rejection_reason: decisionNote.trim() } : {}),
        } as Partial<Statement>);
      }

      const undoneTarget = confirmTarget;
      const undoneStatusLabel =
        nextStatus === 'approved' ? 'Approved' : nextStatus === 'rejected' ? 'Rejected' : 'Correction Requested';
      showUndo({
        title: `Entry ${undoneStatusLabel}`,
        message: 'You have 5 seconds to undo this decision.',
        variant: nextStatus === 'rejected' ? 'danger' : nextStatus === 'correction_requested' ? 'warning' : 'success',
        durationMs: 5000,
        onUndo: async () => {
          const revertPayload = {
            status: 'pending',
            approved_by: null,
            approved_at: null,
            rejection_reason: null,
          };
          if (undoneTarget.type === 'donation') {
            await updateDonation(undoneTarget.item.id, revertPayload as Partial<Donation>);
          } else if (undoneTarget.type === 'aid') {
            await updateWelfareAid(undoneTarget.item.id, revertPayload as Partial<WelfareAid>);
          } else {
            await updateStatement(undoneTarget.item.id, revertPayload as Partial<Statement>);
          }
          await loadAllPending();
        },
      });
      setConfirmTarget(null);
      setDecisionNote('');
      setFeedback({
        kind: 'success',
        message:
          nextStatus === 'approved'
            ? 'Record approved successfully.'
            : nextStatus === 'rejected'
            ? 'Record rejected.'
            : 'Correction requested.',
      });
      await loadAllPending();
    } catch (err: unknown) {
      setFeedback({ kind: 'error', message: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setSubmitting(false);
    }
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
      { header: 'Reference Number', cell: (d) => d.reference_number || '-' },
      { header: 'Date', cell: (d) => formatDate(d.received_date) },
      { header: 'Amount', cell: (d) => formatCurrency(d.amount) },
      { header: 'Method', cell: (d) => formatPaymentMethod(d.payment_method) },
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
