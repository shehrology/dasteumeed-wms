import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useUndo } from '../../contexts/UndoContext';
import { createStatement, getStatement, getStatements, updateStatement, uploadFile } from '../../lib/supabase/queries';
import { createSignedUrl } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { supabase, STORAGE_BUCKETS } from '../../lib/supabase/client';
import { buildStatementId } from '../../lib/utils/identifiers';
import { StatementType } from '../../types';
import { AlertCircle, CheckCircle } from 'lucide-react';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MONTH_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function FinanceStatementFormPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const [existingStatement, setExistingStatement] = useState<Awaited<ReturnType<typeof getStatement>> | null>(null);
  const [existingPdfUrl, setExistingPdfUrl] = useState<string | null>(null);
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    statement_type: 'public' as StatementType,
    period_start: defaultStart,
    period_end: defaultEnd,
  });
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>('');
  const [previewId, setPreviewId] = useState<string>('STM-DEC-2026-01');
  const [eligibleMonths, setEligibleMonths] = useState<Array<{ key: string; label: string; year: number; month: number; start: string; end: string }>>([]);

  const computeNextStatementNumber = async (
    periodStartStr: string,
    statementType: StatementType,
  ): Promise<string> => {
    const parsed = new Date(`${periodStartStr}T00:00:00`);
    const year = parsed.getFullYear();
    const month = parsed.getMonth() + 1;
    const typeCode = statementType === 'official' ? 'OFF' : 'PUB';
    const baseId = buildStatementId({ typeCode, year, month });

    const existing = await getStatements({
      page: 1,
      page_size: 1000,
      start_date: null,
      end_date: null,
      month: null,
      year: null,
    });

    const matchingCount = existing.data.filter(
      (s) => s.statement_number === baseId || s.statement_number?.startsWith(`${baseId}-R`),
    ).length;

    return matchingCount === 0
      ? baseId
      : buildStatementId({ typeCode, year, month, resubmissionSeq: matchingCount });
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      const parsed = new Date(`${formData.period_start}T00:00:00`);
      const year = parsed.getFullYear();
      const month = parsed.getMonth() + 1;
      const typeCode = formData.statement_type === 'official' ? 'OFF' : 'PUB';
      try {
        const nextId = await computeNextStatementNumber(formData.period_start, formData.statement_type);
        if (active) setPreviewId(nextId);
      } catch {
        if (active) setPreviewId(buildStatementId({ typeCode, year, month }));
      }
    })();
    return () => { active = false; };
  }, [formData.period_start, formData.statement_type]);
  useEffect(() => {
    if (!id) return;
    let active = true;
    void (async function loadExistingStatement() {
      try {
        const rec = await getStatement(id);
        if (!active || !rec) return;
        setExistingStatement(rec);
        if (rec?.file_url) {
          const bucket = rec.statement_type === 'official' ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS : STORAGE_BUCKETS.PUBLIC_STATEMENTS;
          createSignedUrl(bucket, rec.file_url, 3600).then(u => setExistingPdfUrl(u || null)).catch(() => setExistingPdfUrl(null));
        }
        setFormData({
          statement_type: rec.statement_type,
          period_start: rec.period_start ? rec.period_start.split('T')[0] : '',
          period_end: rec.period_end ? rec.period_end.split('T')[0] : '',
        });
      } catch (err) {
        console.error('Failed to load statement for edit:', err);
      }
    })();
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [donRes, aidRes, stmtRes] = await Promise.all([
          supabase.from('donations').select('year, month').eq('status', 'approved').is('deleted_at', null),
          supabase.from('welfare_aid').select('year, month').eq('status', 'approved').is('deleted_at', null),
          supabase.from('statements').select('period_start, period_end, statement_type, status').eq('status', 'approved').is('deleted_at', null),
        ]);
        if (!active) return;

        const approvedStmtKeys = new Set(
          (stmtRes.data || [])
            .filter((r: any) => r.statement_type === formData.statement_type && r.period_start)
            .map((r: any) => String(r.period_start).slice(0, 7))
        );

        const monthMap = new Map<string, { key: string; label: string; year: number; month: number; start: string; end: string }>();
        for (const r of [...(donRes.data || []), ...(aidRes.data || [])]) {
          const y = Number(r.year);
          const m = Number(r.month);
          if (!y || !m || m < 1 || m > 12) continue;
          const key = `${y}-${String(m).padStart(2, '0')}`;
          if (approvedStmtKeys.has(key)) continue;
          const start = `${y}-${String(m).padStart(2, '0')}-01`;
          const lastDay = new Date(y, m, 0).getDate();
          const end = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
          monthMap.set(key, { key, label: `${MONTH_ABBR[m - 1]} ${y}`, year: y, month: m, start, end });
        }

        const list = Array.from(monthMap.values()).sort((a, b) => b.key.localeCompare(a.key));
        setEligibleMonths(list);

        if (!isEdit && list.length > 0) {
          const cur = formData.period_start ? formData.period_start.slice(0, 7) : '';
          if (!list.some(item => item.key === cur)) {
            setFormData(prev => ({ ...prev, period_start: list[0].start, period_end: list[0].end }));
          }
        }
      } catch (err) {
        console.error('Failed to load eligible statement months:', err);
      }
    })();
    return () => { active = false; };
  }, [formData.statement_type, isEdit]);


  const handleFileChange = (selected: File | null) => {
    setFile(selected);
    if (!selected) {
      setFileError('');
      return;
    }
    if (selected.type !== 'application/pdf') {
      setFileError('Only PDF files are allowed.');
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      setFileError(`File size exceeds 5 MB limit (${(selected.size / 1024 / 1024).toFixed(2)} MB).`);
      return;
    }
    setFileError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!isEdit && !file) {
      alert('Please select a PDF statement file.');
      return;
    }
    if (fileError) {
      alert(fileError);
      return;
    }

    setLoading(true);
    try {
      const statementNumber = isEdit && existingStatement?.statement_number ? existingStatement.statement_number : await computeNextStatementNumber(formData.period_start, formData.statement_type);
      const parsedStart = new Date(`${formData.period_start}T00:00:00`);
      const month = parsedStart.getMonth() + 1;
      const year = parsedStart.getFullYear();

      const timestamp = Date.now();
      const filePath = `${user.id}/${timestamp}_${statementNumber}.pdf`;
      let resolvedFilePath = existingStatement?.file_url || '';
      let resolvedSize = existingStatement?.file_size ?? null;
      let resolvedMime = existingStatement?.file_mime_type ?? null;
      if (file) {
        resolvedFilePath = `${user.id}/${timestamp}_${statementNumber}.pdf`;
        await uploadFile((formData.statement_type === 'official' ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS : STORAGE_BUCKETS.PUBLIC_STATEMENTS), resolvedFilePath, file);
        resolvedSize = file.size;
        resolvedMime = file.type;
      }

      if (isEdit && id) {
        await updateStatement(id, {
          statement_type: formData.statement_type,
          title: statementNumber,
          period_start: formData.period_start,
          period_end: formData.period_end,

          file_url: resolvedFilePath,
          file_size: resolvedSize,
          file_mime_type: resolvedMime,
          status: 'pending',
          rejection_reason: null,
        } as never);
        showUndo({
          title: 'Statement Resubmitted',
          message: 'Resubmitted for President approval. Click Undo within 5s to revert.',
          variant: 'success',
          durationMs: 5000,
          onUndo: async () => {
            await updateStatement(id, { status: 'correction_requested' } as any);
            navigate('/finance/pending');
          },
        });
        navigate('/finance/pending');
        return;
      }

      const created = await createStatement({
        statement_number: statementNumber,
        statement_type: formData.statement_type,
        title: statementNumber,
        period_start: formData.period_start,
        period_end: formData.period_end,

        file_url: resolvedFilePath,
        file_size: resolvedSize,
        file_mime_type: resolvedMime,
        status: 'pending',
        uploaded_by: user.id,
        rejection_reason: null,
      } as never);

      if (created?.id) {
        showUndo({
          title: 'Statement Submitted',
          message: 'Uploaded for President approval. Click Undo within 5s to revert.',
          variant: 'success',
          durationMs: 5000,
          onUndo: async () => {
            await supabase.from('statements').delete().eq('id', created.id);
            navigate('/finance/statements/new');
          },
        });
      }

      navigate('/finance/statements');
    } catch (err: any) {
      console.error('Failed to upload statement:', err);
      const msg = err?.message || err?.details || err?.hint || (err instanceof Error ? err.message : 'Failed to upload statement.');
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Upload Financial Statement</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
              {isEdit && (existingStatement?.statement_number || id) && (
                <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-900">
                  Editing: {existingStatement?.statement_number || id}
                </div>
              )}
              {isEdit && existingStatement?.rejection_reason && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  <span className="font-semibold">Correction Requested:</span> {existingStatement.rejection_reason}
                </div>
              )}
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm">
              <span className="text-gray-500">Statement ID (auto-generated): </span>
              <strong className="text-gray-900">{previewId}</strong>
            </div>

            <Select
              label="Statement Type"
              required
              options={[
                { value: 'public', label: 'Public' },
                { value: 'official', label: 'Official (Private)' },
              ]}
              value={formData.statement_type}
              onChange={e => setFormData({ ...formData, statement_type: e.target.value as StatementType })}
            />

            <div>
                <label className="label">Period Start (Reporting Month) <span className="text-red-500">*</span></label>
                <select
                  className="input mt-1"
                  value={formData.period_start ? formData.period_start.slice(0, 7) : ''}
                  onChange={e => {
                    const selected = eligibleMonths.find(item => item.key === e.target.value);
                    if (selected) {
                      setFormData(prev => ({
                        ...prev,
                        period_start: selected.start,
                        period_end: selected.end,
                      }));
                    }
                  }}
                  required
                >
                  <option value="">Select month with approved entries</option>
                  {eligibleMonths.map(item => (
                    <option key={item.key} value={item.key}>{item.label}</option>
                  ))}
                  {isEdit && formData.period_start && !eligibleMonths.some(item => item.key === formData.period_start.slice(0, 7)) && (
                    <option value={formData.period_start.slice(0, 7)}>{formData.period_start.slice(0, 7)}</option>
                  )}
                </select>
              </div>

            <div>
              <label className="label">Statement PDF <span className="text-red-500">*</span></label>
              <input type="file" accept="application/pdf" required={!isEdit}
                onChange={e => handleFileChange(e.target.files?.[0] || null)}
                className={`input mt-1 ${fileError ? 'input-error' : ''}`}
              />
              {isEdit && existingStatement?.file_url && (
                <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-emerald-900 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">Previously Uploaded Statement PDF</span>
                    <div className="flex items-center gap-2">
                      {existingPdfUrl && (
                        <>
                          <a href={existingPdfUrl} target="_blank" rel="noopener noreferrer" className="rounded-md border border-emerald-300 bg-white px-2.5 py-1 font-medium text-emerald-800 hover:bg-emerald-50">
                            View PDF
                          </a>
                          <a href={existingPdfUrl} download className="rounded-md bg-emerald-600 px-2.5 py-1 font-medium text-white hover:bg-emerald-700">
                            Download
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-emerald-700 break-all">{existingStatement.file_url}</p>
                  <p className="text-[11px] text-emerald-700">
                    This PDF is preserved automatically. You can resubmit without uploading a new file or changing any field.
                  </p>
                </div>
              )}
              {fileError && (
                <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {fileError}
                </p>
              )}
              {file && !fileError && (
                <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                  <CheckCircle className="h-3 w-3" /> {file.name} ({(file.size / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => navigate('/finance/statements')}>
                Cancel
              </Button>
              <Button type="submit" loading={loading}>
                {isEdit ? 'Resubmit for Approval' : 'Submit Statement'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

