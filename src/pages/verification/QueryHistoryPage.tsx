import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RoleBadge, UserRoleBadge } from '../../components/ui/Badge';
import {
  addQueryResponse,
  getQueryResponses,
  listVerificationQueries,
  setVerificationQueryStatus,
  VerificationQuery,
  VerificationQueryResponse,
  VerificationQueryStatus,
  VerificationRecordType,
} from '../../lib/supabase/verificationQueries';

const STATUS_BADGE: Record<string, string> = {
  open: 'bg-amber-50 text-amber-700 border-amber-200',
  responded: 'bg-blue-50 text-blue-700 border-blue-200',
  cleared: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const ROLE_BADGE: Record<string, string> = {
  admin: 'bg-indigo-100 text-indigo-700',
  president: 'bg-purple-100 text-purple-700',
  finance_officer: 'bg-emerald-100 text-emerald-700',
  verification: 'bg-amber-100 text-amber-800',
  information_secretary: 'bg-slate-200 text-slate-800',
  chairman_committee: 'bg-amber-100 text-stone-800',
};

const formatRecordType = (t: string) =>
  t === 'welfare_aid' ? 'Welfare Aid' : t.charAt(0).toUpperCase() + t.slice(1);

export function VerificationQueryHistoryPage({ activeOnly = false }: { activeOnly?: boolean }) {
  const [queries, setQueries] = useState<VerificationQuery[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationQueryStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | VerificationRecordType>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<VerificationQuery | null>(null);
  const [responses, setResponses] = useState<VerificationQueryResponse[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [replying, setReplying] = useState(false);
  const [error, setError] = useState('');
  const [searchParams] = useSearchParams();

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listVerificationQueries({
        status: activeOnly ? 'all' : statusFilter,
        recordType: activeOnly ? 'all' : typeFilter,
        fromDate: activeOnly ? undefined : fromDate || undefined,
        toDate: activeOnly ? undefined : toDate || undefined,
      });
      // Query tab: sirf Open aur Responded (Cleared ghaib)
      // Query History tab: tamam records
      const filtered = activeOnly ? rows.filter((q) => q.status !== 'cleared') : rows;
      setQueries(filtered);
      return filtered;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load queries.');
      return [];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      const rows = await load();
      if (!active) return;
      const qId = searchParams.get('query');
      if (qId) {
        const found = rows.find((r) => r.id === qId);
        if (found) void openConversation(found);
      }
    })();
    return () => {
      active = false;
    };
  }, [activeOnly, statusFilter, typeFilter, fromDate, toDate]);

  const openConversation = async (q: VerificationQuery) => {
    setSelected(q);
    setReply('');
    setError('');
    try {
      const list = await getQueryResponses(q.id);
      setResponses(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversation.');
    }
  };

  const handleTransition = async (q: VerificationQuery, nextStatus: 'open' | 'cleared') => {
    setBusyId(q.id);
    setError('');
    try {
      await setVerificationQueryStatus(q.id, nextStatus);
      const rows = await load();
      if (selected?.id === q.id) {
        const updated = rows.find((r) => r.id === q.id) || null;
        setSelected(updated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update query status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    setReplying(true);
    setError('');
    try {
      await addQueryResponse(selected.id, reply.trim());
      setReply('');
      const updatedResponses = await getQueryResponses(selected.id);
      setResponses(updatedResponses);
      const rows = await load();
      const refreshed = rows.find((r) => r.id === selected.id) || {
        ...selected,
        status: 'open' as VerificationQueryStatus,
      };
      setSelected(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reply.');
    } finally {
      setReplying(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            {activeOnly ? 'Verification Queries' : 'Query History'}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {activeOnly
              ? 'Active queries awaiting response or clearance. Cleared queries move to Query History.'
              : 'Complete archive of all open, responded, and cleared verification queries.'}
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
          <span>Total:</span>
          <span className="font-bold text-gray-900">{queries.length}</span>
        </div>
      </div>

      {/* Filters (Sirf Query History tab par show honge) */}
      {!activeOnly && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | VerificationQueryStatus)}
              className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="responded">Responded</option>
              <option value="cleared">Cleared</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Record Type</label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | VerificationRecordType)}
              className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">All Types</option>
              <option value="donation">Donation</option>
              <option value="welfare_aid">Welfare Aid</option>
              <option value="statement">Statement</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr className="text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3">Query ID</th>
              <th className="px-4 py-3">Record Type</th>
              <th className="px-4 py-3">Record Reference</th>
              <th className="px-4 py-3">Issue Description</th>
              <th className="px-4 py-3">Submitted Date</th>
              <th className="px-4 py-3">Last Response</th>
              <th className="px-4 py-3">Responded By</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {loading ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-gray-500">
                  Loading queries...
                </td>
              </tr>
            ) : queries.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-gray-500">
                  No verification queries found.
                </td>
              </tr>
            ) : (
              queries.map((q) => (
                <tr
                  key={q.id}
                  className={`transition-colors hover:bg-gray-50 ${
                    selected?.id === q.id ? 'bg-amber-50/40' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-gray-900 whitespace-nowrap">
                    {q.query_code}
                  </td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                    {formatRecordType(q.record_type)}
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">
                    {q.record_ref}
                  </td>
                  <td className="px-4 py-3 text-gray-700 max-w-[220px] truncate" title={q.description}>
                    {q.description}
                  </td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                    {new Date(q.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                    {q.last_responded_at ? new Date(q.last_responded_at).toLocaleDateString() : 'â€”'}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold uppercase text-gray-600 whitespace-nowrap">
                    {q.last_responded_by_role ? <RoleBadge role={q.last_responded_by_role} /> : 'â€”'}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                        STATUS_BADGE[q.status] || 'bg-gray-50 text-gray-700 border-gray-200'
                      }`}
                    >
                      {q.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => void openConversation(q)}
                      className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Open Conversation
                    </button>
                    {q.status === 'responded' && (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => void handleTransition(q, 'cleared')}
                        className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Mark as Cleared
                      </button>
                    )}
                    {q.status === 'cleared' && (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => void handleTransition(q, 'open')}
                        className="rounded-md bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                      >
                        Reopen
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Conversation Panel */}
      {selected && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 border-b border-gray-200 bg-gray-50/70 px-5 py-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-gray-900">
                  {selected.query_code} Â· {selected.record_ref}
                </h2>
                <span className="rounded bg-gray-200/70 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                  {formatRecordType(selected.record_type)}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                    STATUS_BADGE[selected.status] || 'bg-gray-50 text-gray-700 border-gray-200'
                  }`}
                >
                  {selected.status}
                </span>
              </div>
              <p className="text-sm text-gray-600">{selected.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="self-start rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100"
            >
              Close
            </button>
          </div>

          <div className="p-5 space-y-3 max-h-[380px] overflow-y-auto bg-gray-50/30">
            {responses.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                No responses yet from Administrator, President, or Finance.
              </p>
            ) : (
              responses.map((r) => {
                const isVerification = ['verification', 'information_secretary', 'chairman_committee'].includes(r.author_role as string);
                const roleBadge = ROLE_BADGE[r.author_role] || 'bg-gray-100 text-gray-700';
                return (
                  <div
                    key={r.id}
                    className={`flex ${isVerification ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl border px-4 py-2.5 shadow-sm ${
                        isVerification
                          ? 'bg-amber-50 border-amber-200'
                          : 'bg-white border-gray-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <UserRoleBadge name={(r as any).responder_name || (isVerification ? "Verification" : r.author_role)} role={r.author_role} showRole />
                        <span className="text-gray-400">
                          {new Date(r.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-gray-800 whitespace-pre-wrap">{r.message}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {selected.status !== 'cleared' && (
            <form
              onSubmit={handleReply}
              className="flex flex-col sm:flex-row gap-2 border-t border-gray-200 bg-white p-4"
            >
              <input
                type="text"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Not satisfied? Write a follow-up reply to reopen for Admin, President & Finance..."
                className="flex-1 rounded-lg border border-gray-300 px-3.5 py-2 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-100 focus:outline-none"
              />
              <button
                type="submit"
                disabled={replying || !reply.trim()}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap"
              >
                {replying ? 'Sending...' : 'Send Reply & Reopen'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
