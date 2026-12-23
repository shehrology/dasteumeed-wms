import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    setReplying(true);
    setError('');
    try {
      await addQueryResponse(selected.id, reply.trim());
      setReply('');
      const updated = await getQueryResponses(selected.id);
      setResponses(updated);
      const rows = await listVerificationQueries({
        status: statusFilter,
        recordType: typeFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setQueries(rows);
      const refreshed = rows.find((r) => r.id === selected.id) || { ...selected, status: 'open' as VerificationQueryStatus };
      setSelected(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post reply.');
    } finally {
      setReplying(false);
    }
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listVerificationQueries({
        status: statusFilter,
        recordType: typeFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      const visible = activeOnly ? rows.filter((r) => r.status !== 'cleared') : rows;
      setQueries(visible);
      const qParam = searchParams.get('query');
      if (qParam) {
        const match = rows.find((r) => r.id === qParam);
        if (match) void openThread(match);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load query history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [statusFilter, typeFilter, fromDate, toDate]);

  const openThread = async (q: VerificationQuery) => {
    setSelected(q);
    try {
      const thread = await getQueryResponses(q.id);
      setResponses(thread);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load responses.');
    }
  };

  const handleTransition = async (q: VerificationQuery, nextStatus: 'cleared' | 'open') => {
    setBusyId(q.id);
    setError('');
    try {
      const updated = await setVerificationQueryStatus(q.id, nextStatus);
      setQueries((prev) => activeOnly && updated.status === 'cleared' ? prev.filter((item) => item.id !== updated.id) : prev.map((item) => (item.id === updated.id ? updated : item)));
      if (selected?.id === updated.id) setSelected(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{activeOnly ? 'Query' : 'Query History'}</h1>
          <p className="text-sm text-gray-500">
            {activeOnly ? 'Open and responded queries awaiting review. Cleared queries move immediately to Query History.' : 'Complete permanent history of all open, responded, and cleared queries.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-gray-200">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="all">All Queries</option>
          <option value="open">Open</option>
          <option value="responded">Responded</option>
          {!activeOnly && <option value="cleared">Cleared</option>}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="all">All Record Types</option>
          <option value="donation">Donations</option>
          <option value="welfare_aid">Welfare Aid</option>
          <option value="statement">Statements</option>
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
      </div>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Query ID</th>
              <th className="px-4 py-3">Record Type</th>
              <th className="px-4 py-3">Record Reference</th>
              <th className="px-4 py-3">Issue Description</th>
              <th className="px-4 py-3">Submitted Date</th>
              <th className="px-4 py-3">Last Response</th>
              <th className="px-4 py-3">Responded By</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={9} className="px-4 py-6 text-center text-gray-500">Loading queries...</td></tr>
            ) : queries.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-6 text-center text-gray-500">No verification queries found.</td></tr>
            ) : (
              queries.map((q) => (
                <tr key={q.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{q.query_code}</td>
                  <td className="px-4 py-3 capitalize">{q.record_type.replace('_', ' ')}</td>
                  <td className="px-4 py-3">{q.record_ref}</td>
                  <td className="px-4 py-3 max-w-xs truncate" title={q.description}>{q.description}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{new Date(q.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {q.last_responded_at ? new Date(q.last_responded_at).toLocaleDateString() : '-'}
                  </td>
                  <td className="px-4 py-3 text-xs">{(q as any).last_responded_by_name ? `${(q as any).last_responded_by_name} (${String(q.last_responded_by_role || '').toUpperCase()})` : (q.last_responded_by_role ? String(q.last_responded_by_role).toUpperCase() : '-')}</td>
                  <td className="px-4 py-3 capitalize font-medium">{q.status}</td>
                  <td className="px-4 py-3 whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      onClick={() => void openThread(q)}
                      className="rounded border border-gray-300 px-2.5 py-1 text-xs hover:bg-gray-100"
                    >
                      Open Conversation
                    </button>
                    {q.status === 'responded' && (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => void handleTransition(q, 'cleared')}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-xs text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Mark as Cleared
                      </button>
                    )}
                    {q.status === 'cleared' && (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => void handleTransition(q, 'open')}
                        className="rounded bg-amber-600 px-2.5 py-1 text-xs text-white hover:bg-amber-700 disabled:opacity-50"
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

      {selected && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Conversation: {selected.query_code} ({selected.record_ref})
              </h2>
              <p className="text-sm text-gray-600 mt-1">{selected.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-sm text-gray-500 hover:text-gray-800"
            >
              Close
            </button>
          </div>
          <div className="space-y-3">
            {responses.length === 0 ? (
              <p className="text-sm text-gray-500">No responses yet from Administrator, President, or Finance.</p>
            ) : (
              responses.map((r) => (
                <div key={r.id} className="rounded-lg bg-gray-50 border border-gray-200 p-3">
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span className="font-semibold text-gray-800">{(r as any).responder_name || r.author_role} <span className="uppercase text-[10px] text-gray-500">({r.author_role})</span></span>
                    <span>{new Date(r.created_at).toLocaleString()}</span>
                  </div>
                  <p className="mt-1 text-sm text-gray-800">{r.message}</p>
                </div>
              ))
            )}
          </div>
          {selected.status !== 'cleared' && (
            <form onSubmit={handleReply} className="flex gap-2 pt-3 border-t border-gray-200">
              <input
                type="text"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Not satisfied? Write a follow-up reply to reopen for Admin, President & Finance..."
                className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={replying || !reply.trim()}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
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