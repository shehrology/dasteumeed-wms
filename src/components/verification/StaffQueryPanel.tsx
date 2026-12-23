import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText, Image as ImageIcon } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import {
  addQueryResponse,
  getQueryResponses,
  listVerificationQueries,
  VerificationQuery,
  VerificationQueryResponse,
} from '../../lib/supabase/verificationQueries';

const formatDate = (val?: string | null) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatDateTime = (val?: string | null) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatCurrency = (val: any) => {
  const n = Number(val);
  if (Number.isNaN(n)) return String(val ?? '-');
  return 'PKR ' + n.toLocaleString();
};

const formatMethod = (val?: string | null) => {
  if (!val) return '-';
  return String(val).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const resolveStorageUrl = (pathOrUrl: string | null | undefined, bucket: string) => {
  if (!pathOrUrl) return null;
  const raw = String(pathOrUrl).trim();
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  const { data } = supabase.storage.from(bucket).getPublicUrl(raw);
  return data?.publicUrl || null;
};

const Field = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="rounded-lg bg-white border border-gray-200/80 px-3 py-2">
    <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{label}</p>
    <div className="mt-0.5 text-sm font-semibold text-gray-900 break-words">{value || '-'}</div>
  </div>
);

const MediaTile = ({ label, url, isPdf }: { label: string; url: string | null; isPdf?: boolean }) => {
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50 transition"
    >
      <span className="inline-flex items-center gap-2 truncate">
        {isPdf ? <FileText className="h-4 w-4 shrink-0 text-emerald-600" /> : <ImageIcon className="h-4 w-4 shrink-0 text-emerald-600" />}
        <span className="truncate">{label}</span>
      </span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70 group-hover:opacity-100" />
    </a>
  );
};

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
      if (!activeQuery && rows.length > 0) {
        void selectQuery(rows[0]);
      }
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

  const renderStructuredRecord = (q: VerificationQuery, d: Record<string, any>) => {
    if (q.record_type === 'donation') {
      const proofUrl = resolveStorageUrl(d.proof_url || d.receipt_url, 'donations');
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <Field label="Donation Number" value={d.donation_number || q.record_ref} />
            <Field label="Amount" value={formatCurrency(d.amount)} />
            <Field label="Received Date" value={formatDate(d.received_date || d.date)} />
            <Field label="Payment Method" value={formatMethod(d.payment_method)} />
            <Field label="Reference Number" value={d.reference_number || '-'} />
            <Field label="Status" value={<span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold uppercase text-emerald-800">{d.status || '-'}</span>} />
            <Field label="Approved At" value={formatDateTime(d.approved_at)} />
            <Field label="Month / Year" value={d.month && d.year ? `${d.month} / ${d.year}` : '-'} />
            <Field label="Donor Name" value={d.donor_name || '-'} />
          </div>
          {d.notes && (
            <div className="rounded-lg bg-white border border-gray-200/80 px-3 py-2 text-xs text-gray-700">
              <span className="font-semibold text-gray-900">Notes: </span>{d.notes}
            </div>
          )}
          {proofUrl && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <MediaTile label="View Donation Receipt / Proof" url={proofUrl} isPdf={String(proofUrl).toLowerCase().endsWith('.pdf')} />
            </div>
          )}
        </div>
      );
    }

    if (q.record_type === 'welfare_aid') {
      const distPhotoUrl = resolveStorageUrl(d.distribution_photo_url, 'welfare-aid');
      const addProofUrl = resolveStorageUrl(d.additional_proof_url, 'welfare-aid');
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <Field label="Aid Number" value={d.aid_number || q.record_ref} />
            <Field label="Amount" value={formatCurrency(d.amount)} />
            <Field label="Date" value={formatDate(d.date)} />
            <Field label="Payment Method" value={formatMethod(d.payment_method)} />
            <Field label="Reference Number" value={d.reference_number || '-'} />
            <Field label="Status" value={<span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold uppercase text-emerald-800">{d.status || '-'}</span>} />
            <Field label="Description" value={d.description || '-'} />
            <Field label="Approved At" value={formatDateTime(d.approved_at)} />
            <Field label="Month / Year" value={d.month && d.year ? `${d.month} / ${d.year}` : '-'} />
          </div>
          {(distPhotoUrl || addProofUrl) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <MediaTile label="View Distribution Photo" url={distPhotoUrl} isPdf={String(distPhotoUrl || '').toLowerCase().endsWith('.pdf')} />
              <MediaTile label="View Additional Proof" url={addProofUrl} isPdf={String(addProofUrl || '').toLowerCase().endsWith('.pdf')} />
            </div>
          )}
        </div>
      );
    }

    // Statement
    const pdfUrl = resolveStorageUrl(d.file_url || d.file_path || d.pdf_url, 'statements');
    const sizeKb = d.file_size ? `${Math.round(Number(d.file_size) / 1024)} KB` : '-';
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <Field label="Statement Number" value={d.statement_number || q.record_ref} />
          <Field label="Title" value={d.title || '-'} />
          <Field label="Statement Type" value={formatMethod(d.statement_type)} />
          <Field label="Period Start" value={formatDate(d.period_start)} />
          <Field label="Period End" value={formatDate(d.period_end)} />
          <Field label="File Size" value={sizeKb} />
          <Field label="Status" value={<span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold uppercase text-emerald-800">{d.status || '-'}</span>} />
          <Field label="Approved At" value={formatDateTime(d.approved_at)} />
          <Field label="Uploaded On" value={formatDateTime(d.created_at)} />
        </div>
        {pdfUrl && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <MediaTile label="Open Statement PDF" url={pdfUrl} isPdf={true} />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="rounded-xl bg-white border border-gray-200 p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Verification Queries</h3>
          <p className="text-xs text-gray-500">
            Review reported issues, inspect the complete linked record with attachments, and post responses.
          </p>
        </div>
        <button type="button" onClick={() => void load()} className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium hover:bg-gray-50">
          Refresh
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left List */}
        <div className="lg:col-span-4 divide-y divide-gray-100 border rounded-xl max-h-[68vh] overflow-y-auto">
          {queries.length === 0 ? (
            <p className="p-4 text-xs text-gray-500">No verification queries yet.</p>
          ) : (
            queries.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => void selectQuery(q)}
                className={'w-full text-left p-3.5 text-xs transition hover:bg-gray-50 ' + (activeQuery?.id === q.id ? 'bg-blue-50 border-l-4 border-l-blue-600' : '')}
              >
                <div className="flex items-center justify-between gap-2 font-semibold text-gray-900">
                  <span className="truncate">{q.query_code} · {q.record_ref}</span>
                  <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] uppercase text-gray-700">{q.status}</span>
                </div>
                <p className="mt-1 text-gray-600 line-clamp-2">{q.description}</p>
                <p className="mt-1 text-[10px] uppercase tracking-wide text-gray-400">{q.record_type.replace(/_/g, ' ')}</p>
              </button>
            ))
          )}
        </div>

        {/* Right Details */}
        <div className="lg:col-span-8 border rounded-xl p-4 space-y-4 max-h-[68vh] overflow-y-auto">
          {activeQuery ? (
            <>
              <div className="border-b pb-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-base font-bold text-gray-900">
                    {activeQuery.query_code} · {activeQuery.record_ref}
                  </h4>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-amber-800">
                    {activeQuery.record_type.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-sm text-gray-800">
                  <span className="font-semibold text-gray-900">Reported Issue:</span> {activeQuery.description}
                </p>
              </div>

              {/* Structured Linked Record Card */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                  Linked {activeQuery.record_type.replace(/_/g, ' ')} Record Details (Read-Only)
                </div>
                {recordLoading ? (
                  <p className="text-xs text-gray-500">Loading record details...</p>
                ) : !recordData ? (
                  <p className="text-xs text-gray-500">No details found for this record.</p>
                ) : (
                  renderStructuredRecord(activeQuery, recordData)
                )}
              </div>

              {/* Conversation History */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Conversation History</div>
                {responses.length === 0 ? (
                  <p className="text-xs text-gray-500">No responses yet. Post the first reply below.</p>
                ) : (
                  responses.map((r) => (
                    <div key={r.id} className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 mb-1">
                        <span className="font-semibold text-gray-800">
                          {(r as any).responder_name || (r as any).author_name || r.author_role}{' '}
                          <span className="uppercase text-[10px] text-gray-500">({r.author_role})</span>
                        </span>
                        <span>{formatDateTime(r.created_at)}</span>
                      </div>
                      <p className="text-sm text-gray-800">{r.message}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleReply} className="flex gap-2 pt-2 border-t">
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write your response..."
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? 'Sending...' : 'Send Reply'}
                </button>
              </form>
            </>
          ) : (
            <p className="text-sm text-gray-500">Select a query from the list to inspect the full record and reply.</p>
          )}
        </div>
      </div>
    </div>
  );
}