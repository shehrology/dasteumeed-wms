import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText, Image as ImageIcon } from 'lucide-react';
import { supabase, STORAGE_BUCKETS, createSignedUrl } from '../../lib/supabase/client';
import { getWelfareAidLinkedMembers } from '../../lib/supabase/queries';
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

const formatMonth = (d: Record<string, any>) => {
  if (d.period_start) {
    const dt = new Date(d.period_start);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    }
  }
  if (d.month && d.year) {
    const dt = new Date(Number(d.year), Number(d.month) - 1, 1);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    }
  }
  return '-';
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

const resolveUrlWithHelper = async (pathOrUrl: string | null | undefined, bucket: any): Promise<string | null> => {
  if (!pathOrUrl) return null;
  const raw = String(pathOrUrl).trim().replace(/^\/+/, '');
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  try {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(raw, 3600);
    if (!error && data?.signedUrl) return data.signedUrl;
    if (error) console.warn('[QueryMedia] direct signedUrl failed:', bucket, raw, error.message);
  } catch (e) {
    console.warn('[QueryMedia] direct signedUrl exception:', bucket, raw, e);
  }
  try {
    const url = await createSignedUrl(bucket, raw);
    if (url) return url;
  } catch (e) {
    console.warn('[QueryMedia] helper signedUrl exception:', bucket, raw, e);
  }
  return null;
};

const parseDeliveryFromNotes = (notes?: string | null): string | null => {
  if (!notes) return null;
  const parts = String(notes).split(/\r?\n|\|/).map((p) => p.trim());
  for (const part of parts) {
    const m = part.match(/^Delivery\s+Persons?\s*:\s*(.+)$/i);
    if (m && m[1]?.trim()) return m[1].trim();
  }
  return null;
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

interface ResolvedMedia {
  label: string;
  url: string;
  isPdf?: boolean;
}

export function StaffQueryPanel() {
  const [queries, setQueries] = useState<VerificationQuery[]>([]);
  const [activeQuery, setActiveQuery] = useState<VerificationQuery | null>(null);
  const [recordData, setRecordData] = useState<Record<string, any> | null>(null);
  const [deliveryMembers, setDeliveryMembers] = useState<string[]>([]);
  const [mediaLinks, setMediaLinks] = useState<ResolvedMedia[]>([]);
  const [recordLoading, setRecordLoading] = useState(false);
  const [responses, setResponses] = useState<VerificationQueryResponse[]>([]);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const allRows = await listVerificationQueries({ status: 'all' });
      const rows = allRows.filter((r) => r.status !== 'cleared');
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
    setDeliveryMembers([]);
    setMediaLinks([]);
    try {
      const table =
        q.record_type === 'donation'
          ? 'donations'
          : q.record_type === 'welfare_aid'
            ? 'welfare_aid'
            : 'statements';

      const selectCols =
        q.record_type === 'welfare_aid'
          ? '*, beneficiary:beneficiaries(beneficiary_code)'
          : '*';

      const { data, error: fetchErr } = await supabase
        .from(table)
        .select(selectCols)
        .eq('id', q.record_id)
        .maybeSingle();

      if (!fetchErr && data) {
        const d = data as Record<string, any>;
        setRecordData(d);

        // Fetch linked Delivery Persons (from member_ids or proof_notes)
        if (q.record_type === 'welfare_aid') {
          const memberNames: string[] = [];
          if (Array.isArray(d.member_ids) && d.member_ids.length > 0) {
            try {
              const { data: mems } = await supabase
                .from('members')
                .select('full_name, name, phone, member_code, role')
                .in('id', d.member_ids);
              if (Array.isArray(mems)) {
                for (const m of mems as any[]) {
                  const n = m.full_name || m.name || m.member_code || 'Member';
                  const extras = [m.member_code, m.role, m.phone].filter(Boolean).join(' · ');
                  memberNames.push(extras ? `${n} (${extras})` : n);
                }
              }
            } catch {
              // ignore
            }
          }
          try {
            const linked = await getWelfareAidLinkedMembers(d.id);
            if (Array.isArray(linked)) {
              for (const m of linked as any[]) {
                const n = m.full_name || m.name || m.member_code || 'Member';
                const extras = [m.member_code, m.role, m.phone].filter(Boolean).join(' · ');
                const label = extras ? n + ' (' + extras + ')' : n;
                if (!memberNames.includes(label)) memberNames.push(label);
              }
            }
          } catch {
            // ignore
          }
          if (memberNames.length === 0) {
            const fromNotes = parseDeliveryFromNotes(d.note) || parseDeliveryFromNotes(d.proof_notes);
            if (fromNotes) memberNames.push(fromNotes);
          }
          setDeliveryMembers(memberNames);
        }

        // Resolve attachments using project's exact createSignedUrl helper + STORAGE_BUCKETS
        const links: ResolvedMedia[] = [];
        if (q.record_type === 'donation') {
          const url = await resolveUrlWithHelper(d.proof_url || d.receipt_url, STORAGE_BUCKETS.DONATION_RECEIPTS);
          if (url) links.push({ label: 'View Donation Receipt / Proof', url, isPdf: url.toLowerCase().includes('.pdf') });
        } else if (q.record_type === 'welfare_aid') {
          const recUrl = await resolveUrlWithHelper(d.receipt_url, STORAGE_BUCKETS.AID_RECEIPTS);
          const distUrl = await resolveUrlWithHelper(d.distribution_photo_url, STORAGE_BUCKETS.AID_PHOTOS);
          const addUrl = await resolveUrlWithHelper(d.additional_proof_url, STORAGE_BUCKETS.AID_PHOTOS);
          if (recUrl) links.push({ label: 'View Original Receipt', url: recUrl, isPdf: recUrl.toLowerCase().includes('.pdf') });
          if (distUrl) links.push({ label: 'View Distribution Photo', url: distUrl, isPdf: distUrl.toLowerCase().includes('.pdf') });
          if (addUrl) links.push({ label: 'View Additional Proof', url: addUrl, isPdf: addUrl.toLowerCase().includes('.pdf') });
        } else {
          const bucket =
            String(d.statement_type || '').toLowerCase() === 'public'
              ? STORAGE_BUCKETS.PUBLIC_STATEMENTS
              : STORAGE_BUCKETS.OFFICIAL_STATEMENTS;
          const pdfUrl = await resolveUrlWithHelper(d.file_url || d.file_path || d.pdf_url, bucket);
          if (pdfUrl) links.push({ label: 'Open Statement PDF', url: pdfUrl, isPdf: true });
        }
        setMediaLinks(links);
      }
    } catch {
      setRecordData(null);
      setDeliveryMembers([]);
      setMediaLinks([]);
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

  const handleAgree = async () => {
    if (!activeQuery || saving) return;
    setSaving(true);
    setError('');
    try {
      await addQueryResponse(activeQuery.id, 'Agreed with the previous reply.');
      setReply('');
      const remaining = queries.filter((r) => r.id !== activeQuery.id);
      setQueries(remaining);
      setActiveQuery(null);
      setRecordData(null);
      setResponses([]);
      setMediaLinks([]);
      setDeliveryMembers([]);
      if (remaining.length > 0) void selectQuery(remaining[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit agreement.');
    } finally {
      setSaving(false);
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
      const remaining = queries.filter((r) => r.id !== activeQuery.id);
      setQueries(remaining);
      setActiveQuery(null); setRecordData(null); setResponses([]); setMediaLinks([]); setDeliveryMembers([]);
      if (remaining.length > 0) void selectQuery(remaining[0]);
      return;

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post response.');
    } finally {
      setSaving(false);
    }
  };

  const renderStructuredRecord = (q: VerificationQuery, d: Record<string, any>) => {
    if (q.record_type === 'donation') {
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <Field label="Donation ID" value={d.donation_number || q.record_ref} />
            <Field label="Received Date" value={formatDate(d.received_date || d.date)} />
            <Field label="Amount" value={formatCurrency(d.amount)} />
            <Field label="Payment Method" value={formatMethod(d.payment_method)} />
            <Field label="Reference Number" value={d.reference_number || '-'} />
            <Field label="Status" value={<span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold uppercase text-emerald-800">{d.status || '-'}</span>} />
          </div>
          <div className="rounded-lg bg-white border border-gray-200/80 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">Description</p>
            <p className="mt-1 text-sm leading-6 text-gray-900 whitespace-pre-line break-words">
              {d.description || '-'}
            </p>
          </div>
          {d.notes && (
            <div className="rounded-lg bg-white border border-gray-200/80 px-3 py-2 text-xs text-gray-700">
              <span className="font-semibold text-gray-900">Notes: </span>{d.notes}
            </div>
          )}
          {mediaLinks.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {mediaLinks.map((m) => (
                <MediaTile key={m.label} label={m.label} url={m.url} isPdf={m.isPdf} />
              ))}
            </div>
          )}
        </div>
      );
    }

    if (q.record_type === 'welfare_aid') {
      const beneficiaryCode = d.beneficiary?.beneficiary_code || d.beneficiary_code || '-';
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <Field label="Aid ID" value={d.aid_number || q.record_ref} />
            <Field label="Date" value={formatDate(d.date)} />
            <Field label="Amount" value={formatCurrency(d.amount)} />
            <Field label="Payment Method" value={formatMethod(d.payment_method)} />
            <Field label="Reference Number" value={d.reference_number || '-'} />
            <Field label="Beneficiary ID" value={beneficiaryCode} />
            <Field
              label="Delivery Person"
              value={deliveryMembers.length > 0 ? deliveryMembers.join(', ') : 'No delivery person assigned'}
            />
            <Field label="Status" value={<span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold uppercase text-emerald-800">{d.status || '-'}</span>} />
          </div>
          <div className="rounded-lg bg-white border border-gray-200/80 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">Description</p>
            <p className="mt-1 text-sm leading-6 text-gray-900 whitespace-pre-line break-words">
              {d.description || '-'}
            </p>
          </div>
          {mediaLinks.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {mediaLinks.map((m) => (
                <MediaTile key={m.label} label={m.label} url={m.url} isPdf={m.isPdf} />
              ))}
            </div>
          )}
        </div>
      );
    }

    // Statement: clean minimal layout (Title, Statement Type, Month, Status + PDF)
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <Field label="Title" value={d.title || '-'} />
          <Field label="Statement Type" value={formatMethod(d.statement_type)} />
          <Field label="Month" value={formatMonth(d)} />
          <Field label="Status" value={<span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold uppercase text-emerald-800">{d.status || '-'}</span>} />
        </div>
        {mediaLinks.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {mediaLinks.map((m) => (
              <MediaTile key={m.label} label={m.label} url={m.url} isPdf={m.isPdf} />
            ))}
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
                  {responses.some((r) => (r.author_role as string) !== 'verification') && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleAgree()}
                      className="rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 whitespace-nowrap"
                    >
                      Agree / Same Reply
                    </button>
                  )}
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