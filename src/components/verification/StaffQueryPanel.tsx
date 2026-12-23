import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import {
  addQueryResponse,
  getQueryResponses,
  listVerificationQueries,
  VerificationQuery,
  VerificationQueryResponse,
} from '../../lib/supabase/verificationQueries';

const formatLabel = (key: string) =>
  key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const HIDDEN_KEYS = new Set([
  'id',
  'created_by',
  'updated_by',
  'approved_by',
  'user_id',
  'receipt_url',
  'file_url',
  'proof_url',
  'document_url',
  'metadata',
]);

export function StaffQueryPanel() {
  const [queries, setQueries] = useState<VerificationQuery[]>([]);
  const [activeQuery, setActiveQuery] = useState<VerificationQuery | null>(null);
  const [recordData, setRecordData] = useState<Record<string, any> | null>(null);
  const [recordLoading, setRecordLoading] = useState(false);
  const [responses, setResponses] = useState<VerificationQueryResponse[]>([]);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const rows = await listVerificationQueries({ status: 'all' });
      setQueries(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load verification queries.');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const loadLinkedRecord = async (q: VerificationQuery) => {
    setRecordLoading(true);
    setRecordData(null);
    try {
      const table =
        q.record_type === 'donation'
          ? 'donations'
          : q.record_type === 'welfare_aid'
            ? 'welfare_aid'
            : 'statements';

      const { data, error: fetchErr } = await supabase
        .from(table)
        .select('*')
        .eq('id', q.record_id)
        .maybeSingle();

      if (!fetchErr && data) {
        setRecordData(data as Record<string, any>);
      }
    } catch {
      setRecordData(null);
    } finally {
      setRecordLoading(false);
    }
  };

  const selectQuery = async (q: VerificationQuery) => {
    setActiveQuery(q);
    setError('');
    void loadLinkedRecord(q);
    try {
      setResponses(await getQueryResponses(q.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load thread.');
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuery || !reply.trim()) return;
    setSaving(true);
    setError('');
    try {
      await addQueryResponse(activeQuery.id, reply.trim());
      setReply('');
      setResponses(await getQueryResponses(activeQuery.id));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post response.');
    } finally {
      setSaving(false);
    }
  };

  const visibleEntries = recordData
    ? Object.entries(recordData).filter(
        ([k, v]) => !HIDDEN_KEYS.has(k) && v !== null && v !== undefined && v !== ''
      )
    : [];

  return (
    <div className="rounded-xl bg-white border border-gray-200 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Verification Queries</h3>
          <p className="text-xs text-gray-500">
            Review issues reported by Verification users, inspect the linked record, and post responses.
          </p>
        </div>
        <button type="button" onClick={() => void load()} className="rounded border px-3 py-1.5 text-xs">
          Refresh
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="divide-y divide-gray-100 border rounded-lg max-h-96 overflow-y-auto">
          {queries.length === 0 ? (
            <p className="p-4 text-xs text-gray-500">No verification queries yet.</p>
          ) : (
            queries.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => void selectQuery(q)}
                className={'w-full text-left p-3 text-xs hover:bg-gray-50 ' + (activeQuery?.id === q.id ? 'bg-blue-50' : '')}
              >
                <div className="flex justify-between font-semibold text-gray-900">
                  <span>{q.query_code} · {q.record_ref}</span>
                  <span className="uppercase">{q.status}</span>
                </div>
                <p className="mt-1 text-gray-600 line-clamp-2">{q.description}</p>
              </button>
            ))
          )}
        </div>
        <div className="border rounded-lg p-3 space-y-3">
          {activeQuery ? (
            <>
              <div className="text-xs text-gray-700 border-b pb-2 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900">
                    {activeQuery.query_code} · {activeQuery.record_ref}
                  </span>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-gray-700">
                    {activeQuery.record_type.replace(/_/g, ' ')}
                  </span>
                </div>
                <p><span className="font-semibold">Issue:</span> {activeQuery.description}</p>
              </div>

              {/* Linked Original Record Details (Read-Only) */}
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 text-xs space-y-1.5">
                <div className="font-semibold text-emerald-900">
                  Linked {activeQuery.record_type.replace(/_/g, ' ')} Record Details
                </div>
                {recordLoading ? (
                  <p className="text-gray-500">Loading record details...</p>
                ) : visibleEntries.length === 0 ? (
                  <p className="text-gray-500">No details found for this record.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                    {visibleEntries.map(([key, value]) => (
                      <div key={key} className="truncate">
                        <span className="text-gray-500">{formatLabel(key)}:</span>{' '}
                        <span className="font-medium text-gray-900">
                          {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto">
                {responses.map((r) => (
                  <div key={r.id} className="rounded bg-gray-50 p-2 text-xs">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 mb-0.5">
                      <span className="font-semibold text-gray-800">
                        {(r as any).responder_name || (r as any).author_name || r.author_role}{' '}
                        <span className="uppercase text-[10px] text-gray-500">({r.author_role})</span>
                      </span>
                      <span>{r.created_at ? new Date(r.created_at).toLocaleString() : ''}</span>
                    </div>
                    <p className="text-gray-700">{r.message}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleReply} className="flex gap-2">
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write response..."
                  className="flex-1 rounded border border-gray-300 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded bg-primary-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                >
                  {saving ? 'Sending...' : 'Send Reply'}
                </button>
              </form>
            </>
          ) : (
            <p className="text-xs text-gray-500">Select a query from the list to view linked record details and reply.</p>
          )}
        </div>
      </div>
    </div>
  );
}