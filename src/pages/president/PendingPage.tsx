import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../../contexts/AuthContext';
import { getDonations, getWelfareAid, getStatements, updateDonation, updateWelfareAid, updateStatement } from '../../lib/supabase/queries';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Donation, WelfareAid, Statement } from '../../types';
import { formatCurrency, formatDate, formatNumber, formatPaymentMethod } from '../../lib/utils/helpers';

type PendingTarget =
  | { type: 'donation'; item: Donation }
  | { type: 'aid'; item: WelfareAid }
  | { type: 'statement'; item: Statement };

const PAGE_SIZE = 20;

export function PresidentPendingPage() {
  const { user } = useAuth();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [aidList, setAidList] = useState<WelfareAid[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [donationPage, setDonationPage] = useState(1);
  const [aidPage, setAidPage] = useState(1);
  const [statementPage, setStatementPage] = useState(1);
  const [confirmTarget, setConfirmTarget] = useState<PendingTarget | null>(null);
  const [decisionMode, setDecisionMode] = useState<'approve' | 'reject' | 'correction_requested'>('approve');
  const [decisionNote, setDecisionNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAllPending = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const [donRes, aidRes, stmtRes] = await Promise.all([
        getDonations({ page: 1, page_size: 500, status: 'pending', start_date: null, end_date: null, month: null, year: null }),
        getWelfareAid({ page: 1, page_size: 500, status: 'pending', start_date: null, end_date: null, month: null, year: null }),
        getStatements({ page: 1, page_size: 500, status: 'pending', start_date: null, end_date: null, month: null, year: null }),
      ]);
      setDonations(Array.isArray(donRes?.data) ? donRes.data : []);
      setAidList(Array.isArray(aidRes?.data) ? aidRes.data : []);
      setStatements(Array.isArray(stmtRes?.data) ? stmtRes.data : []);
    } catch (err: unknown) {
      setFeedback({ kind: 'error', message: err instanceof Error ? err.message : 'Failed to load pending entries.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadAllPending(); }, []);

  const paginate = <T,>(items: T[], page: number) => {
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return { rows: items.slice(start, start + PAGE_SIZE), totalPages, safePage, start };
  };

  const donPaged = useMemo(() => paginate(donations, donationPage), [donations, donationPage]);
  const aidPaged = useMemo(() => paginate(aidList, aidPage), [aidList, aidPage]);
  const stmtPaged = useMemo(() => paginate(statements, statementPage), [statements, statementPage]);

  const handleConfirmApprove = async () => {
    if (!confirmTarget) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const nowIso = new Date().toISOString();
      const nextStatus = decisionMode === 'approve' ? 'approved' : decisionMode === 'reject' ? 'rejected' : 'correction_requested';
      if (confirmTarget.type === 'donation') {
        const { data: cur, error: rErr } = await supabase.from('donations').select('status, amount').eq('id', confirmTarget.item.id).single();
        if (rErr) throw rErr;
        if (cur.status !== 'pending' || Number(cur.amount) !== Number(confirmTarget.item.amount)) throw new Error('Record changed since you opened it. Refresh and review again.');
        await updateDonation(confirmTarget.item.id, { status: nextStatus, ...(nextStatus === 'approved' ? { approved_by: user?.id ?? undefined, approved_at: nowIso } : {}), ...(nextStatus !== 'approved' && decisionNote.trim() ? { rejection_reason: decisionNote.trim() } : {}) } as Partial<Donation>);
      } else if (confirmTarget.type === 'aid') {
        const { data: cur, error: rErr } = await supabase.from('welfare_aid').select('status, amount').eq('id', confirmTarget.item.id).single();
        if (rErr) throw rErr;
        if (cur.status !== 'pending' || Number(cur.amount) !== Number(confirmTarget.item.amount)) throw new Error('Record changed since you opened it. Refresh and review again.');
        await updateWelfareAid(confirmTarget.item.id, { status: nextStatus, ...(nextStatus === 'approved' ? { approved_by: user?.id ?? undefined, approved_at: nowIso } : {}), ...(nextStatus !== 'approved' && decisionNote.trim() ? { rejection_reason: decisionNote.trim() } : {}) } as Partial<WelfareAid>);
      } else {
        const { data: cur, error: rErr } = await supabase.from('statements').select('status').eq('id', confirmTarget.item.id).single();
        if (rErr) throw rErr;
        if (cur.status !== 'pending') throw new Error('Statement changed since you opened it. Refresh and review again.');
        await updateStatement(confirmTarget.item.id, { status: nextStatus, ...(nextStatus === 'approved' ? { approved_by: user?.id ?? undefined, approved_at: nowIso } : {}), ...(nextStatus !== 'approved' && decisionNote.trim() ? { rejection_reason: decisionNote.trim() } : {}) } as Partial<Statement>);
      }
      setConfirmTarget(null);
      setFeedback({ kind: 'success', message: nextStatus === 'approved' ? 'Record approved successfully.' : nextStatus === 'rejected' ? 'Record rejected.' : 'Correction requested.' });
      await loadAllPending();
    } catch (err: unknown) {
      setFeedback({ kind: 'error', message: err instanceof Error ? err.message : 'Approval failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pending Your Review</h1>
          <p className="text-gray-600">Donations, Welfare Aid, and Statements awaiting approval</p>
        </div>
        <Button size="sm" onClick={() => void loadAllPending()} disabled={loading}>Refresh</Button>
      </div>
      {feedback && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${feedback.kind === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {feedback.message}
        </div>
      )}
      <Card>
        <CardHeader><CardTitle>Donation Records ({formatNumber(donations.length)})</CardTitle></CardHeader>
        <CardContent>
          <div>
            <table>
              <thead><tr><th className="px-4 py-3 text-left whitespace-nowrap">#</th><th className="px-4 py-3 text-left whitespace-nowrap">ID</th><th className="px-4 py-3 text-left whitespace-nowrap">Date</th><th className="px-4 py-3 text-left whitespace-nowrap">Amount</th><th className="px-4 py-3 text-left whitespace-nowrap">Method</th><th className="px-4 py-3 text-left whitespace-nowrap">Reference</th><th className="px-4 py-3 text-left whitespace-nowrap">Status</th><th className="px-4 py-3 text-left whitespace-nowrap">Actions</th></tr></thead>
              <tbody>
                {loading ? <tr><td className="px-4 py-3 whitespace-nowrap" colSpan={8}>Loading...</td></tr> : donPaged.rows.length === 0 ? <tr><td className="px-4 py-3 whitespace-nowrap" colSpan={8}>No pending donation records.</td></tr> : donPaged.rows.map((d, idx) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 whitespace-nowrap">{donPaged.start + idx + 1}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{d.donation_number}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(d.received_date)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatCurrency(d.amount)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatPaymentMethod(d.payment_method)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{d.reference_number || '-'}</td>
                    <td className="px-4 py-3 whitespace-nowrap"><Badge status={d.status} /></td>
                    <td className="shrink-0 whitespace-nowrap px-4 py-3 whitespace-nowrap"><div className="flex items-center gap-2"><Link to={`/president/donations/${d.id}`}>View</Link>
                      <Button size="sm" onClick={() => { setDecisionMode('approve'); setDecisionNote(''); setConfirmTarget({ type: 'donation', item: d }); }} className="bg-green-600 hover:bg-green-700 text-white border-green-600 shrink-0 whitespace-nowrap">Approve</Button>
                      <Button size="sm" onClick={() => { setDecisionMode('reject'); setDecisionNote(''); setConfirmTarget({ type: 'donation', item: d }); }} className="bg-red-600 hover:bg-red-700 text-white border-red-600 shrink-0 whitespace-nowrap">Reject</Button>
                      <Button size="sm" onClick={() => { setDecisionMode('correction_requested'); setDecisionNote(''); setConfirmTarget({ type: 'donation', item: d }); }} className="bg-amber-500 hover:bg-amber-600 text-white border-amber-500 shrink-0 whitespace-nowrap">Correction</Button></div></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          <div>
            <span>Page {donPaged.safePage} of {donPaged.totalPages}</span>
            <div>
              <Button size="sm" disabled={donationPage <= 1} onClick={() => setDonationPage(p => p - 1)}>Previous</Button>
              <Button size="sm" disabled={donationPage >= donPaged.totalPages} onClick={() => setDonationPage(p => p + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Welfare Aid Records ({formatNumber(aidList.length)})</CardTitle></CardHeader>
        <CardContent>
          <div>
            <table>
              <thead><tr><th className="shrink-0 whitespace-nowrap px-4 py-3 text-left">#</th><th className="px-4 py-3 text-left whitespace-nowrap">ID</th><th className="px-4 py-3 text-left whitespace-nowrap">Date</th><th className="px-4 py-3 text-left whitespace-nowrap">Description</th><th className="px-4 py-3 text-left whitespace-nowrap">Amount</th><th className="px-4 py-3 text-left whitespace-nowrap">Method</th><th className="px-4 py-3 text-left whitespace-nowrap">Status</th><th className="px-4 py-3 text-left whitespace-nowrap">Actions</th></tr></thead>
              <tbody>
                {loading ? <tr><td className="px-4 py-3 whitespace-nowrap" colSpan={8}>Loading...</td></tr> : aidPaged.rows.length === 0 ? <tr><td className="px-4 py-3 whitespace-nowrap" colSpan={8}>No pending welfare aid records.</td></tr> : aidPaged.rows.map((a, idx) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 whitespace-nowrap">{aidPaged.start + idx + 1}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{a.aid_number}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(a.date)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{a.description}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatCurrency(a.amount)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatPaymentMethod(a.payment_method)}</td>
                    <td className="px-4 py-3 whitespace-nowrap"><Badge status={a.status} /></td>
                    <td className="px-4 py-3 whitespace-nowrap"><div className="flex items-center gap-2"><Link to={`/president/aid/${a.id}`}>View</Link>
                      <Button size="sm" onClick={() => { setDecisionMode('approve'); setDecisionNote(''); setConfirmTarget({ type: 'aid', item: a }); }} className="bg-green-600 hover:bg-green-700 text-white border-green-600 shrink-0 whitespace-nowrap">Approve</Button>
                      <Button size="sm" onClick={() => { setDecisionMode('reject'); setDecisionNote(''); setConfirmTarget({ type: 'aid', item: a }); }} className="bg-red-600 hover:bg-red-700 text-white border-red-600 shrink-0 whitespace-nowrap">Reject</Button>
                      <Button size="sm" onClick={() => { setDecisionMode('correction_requested'); setDecisionNote(''); setConfirmTarget({ type: 'aid', item: a }); }} className="bg-amber-500 hover:bg-amber-600 text-white border-amber-500 shrink-0 whitespace-nowrap">Correction</Button></div></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          <div>
            <span>Page {aidPaged.safePage} of {aidPaged.totalPages}</span>
            <div>
              <Button size="sm" disabled={aidPage <= 1} onClick={() => setAidPage(p => p - 1)}>Previous</Button>
              <Button size="sm" disabled={aidPage >= aidPaged.totalPages} onClick={() => setAidPage(p => p + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Statement Records ({formatNumber(statements.length)})</CardTitle></CardHeader>
        <CardContent>
          <div>
            <table>
              <thead><tr><th className="shrink-0 whitespace-nowrap px-4 py-3 text-left">#</th><th className="px-4 py-3 text-left whitespace-nowrap">Statement ID</th><th className="px-4 py-3 text-left whitespace-nowrap">Period</th><th className="px-4 py-3 text-left whitespace-nowrap">Status</th><th className="px-4 py-3 text-left whitespace-nowrap">Actions</th></tr></thead>
              <tbody>
                {loading ? <tr><td className="px-4 py-3 whitespace-nowrap" colSpan={5}>Loading...</td></tr> : stmtPaged.rows.length === 0 ? <tr><td className="px-4 py-3 whitespace-nowrap" colSpan={5}>No pending statement records.</td></tr> : stmtPaged.rows.map((s, idx) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 whitespace-nowrap">{stmtPaged.start + idx + 1}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{s.statement_number || s.id}</td>
                    <td className="px-4 py-3 whitespace-nowrap">(s.period_start ? new Date(s.period_start).toLocaleDateString() : s.title || '-')</td>
                    <td className="px-4 py-3 whitespace-nowrap"><Badge status={s.status} /></td>
                    <td className="px-4 py-3 whitespace-nowrap"><div className="flex items-center gap-2"><Link to={`/president/statements/${s.id}`}>View</Link>
                      <Button size="sm" onClick={() => { setDecisionMode('approve'); setDecisionNote(''); setConfirmTarget({ type: 'statement', item: s }); }} className="bg-green-600 hover:bg-green-700 text-white border-green-600 shrink-0 whitespace-nowrap">Approve</Button>
                      <Button size="sm" onClick={() => { setDecisionMode('reject'); setDecisionNote(''); setConfirmTarget({ type: 'statement', item: s }); }} className="bg-red-600 hover:bg-red-700 text-white border-red-600 shrink-0 whitespace-nowrap">Reject</Button>
                      <Button size="sm" onClick={() => { setDecisionMode('correction_requested'); setDecisionNote(''); setConfirmTarget({ type: 'statement', item: s }); }} className="bg-amber-500 hover:bg-amber-600 text-white border-amber-500 shrink-0 whitespace-nowrap">Correction</Button></div></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          <div className="flex items-center justify-between mt-4 text-sm text-gray-500">
            <span>Page {stmtPaged.safePage} of {stmtPaged.totalPages}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={statementPage <= 1} onClick={() => setStatementPage(p => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={statementPage >= stmtPaged.totalPages} onClick={() => setStatementPage(p => p + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>
      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">Confirm Approval</h2>
            <p className="text-sm text-gray-600">
              {confirmTarget.type === 'donation' && `Approve donation ${confirmTarget.item.donation_number} for ${formatCurrency(confirmTarget.item.amount)}?`}
              {confirmTarget.type === 'aid' && `Approve welfare aid ${confirmTarget.item.aid_number} for ${formatCurrency(confirmTarget.item.amount)}?`}
              {confirmTarget.type === 'statement' && `Approve statement ${confirmTarget.item.statement_number || confirmTarget.item.id}?`}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" disabled={submitting} onClick={() => setConfirmTarget(null)}>Cancel</Button>
              <Button size="sm" disabled={submitting} className={`shrink-0 whitespace-nowrap ${decisionMode === 'approve' ? 'bg-green-600 hover:bg-green-700 text-white border-green-600' : decisionMode === 'reject' ? 'bg-red-600 hover:bg-red-700 text-white border-red-600' : 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500'}`} onClick={() => void handleConfirmApprove()}>
  {submitting ? 'Saving...' : decisionMode === 'approve' ? 'Confirm Approve' : decisionMode === 'reject' ? 'Confirm Reject' : 'Confirm Correction'}
</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
