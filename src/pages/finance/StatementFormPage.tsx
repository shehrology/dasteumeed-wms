import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { createStatement, getStatements, uploadFile } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { STORAGE_BUCKETS } from '../../lib/supabase/client';
import { StatementType } from '../../types';
import { AlertCircle, CheckCircle } from 'lucide-react';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MONTH_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function FinanceStatementFormPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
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

  const computeNextStatementNumber = async (periodStartStr: string): Promise<string> => {
    const parsed = new Date(`${periodStartStr}T00:00:00`);
    const year = parsed.getFullYear();
    const monthIndex = parsed.getMonth();
    const mmm = MONTH_ABBR[monthIndex] || 'JAN';
    const prefix = `STM-${mmm}-${year}-`;

    const existing = await getStatements({
      page: 1,
      page_size: 1000,
      start_date: null,
      end_date: null,
      month: null,
      year: null,
    });

    let maxSeq = 0;
    for (const s of existing.data) {
      if (s.statement_number && s.statement_number.startsWith(prefix)) {
        const suffix = s.statement_number.slice(prefix.length);
        const num = parseInt(suffix, 10);
        if (!Number.isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    }
    const nextSeq = String(maxSeq + 1).padStart(2, '0');
    return `${prefix}${nextSeq}`;
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const nextId = await computeNextStatementNumber(formData.period_start);
        if (active) setPreviewId(nextId);
      } catch {
        const parsed = new Date(`${formData.period_start}T00:00:00`);
        const mmm = MONTH_ABBR[parsed.getMonth()] || 'JAN';
        if (active) setPreviewId(`STM-${mmm}-${parsed.getFullYear()}-01`);
      }
    })();
    return () => { active = false; };
  }, [formData.period_start]);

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
    if (!file) {
      alert('Please select a PDF statement file.');
      return;
    }
    if (fileError) {
      alert(fileError);
      return;
    }

    setLoading(true);
    try {
      const statementNumber = await computeNextStatementNumber(formData.period_start);
      const parsedStart = new Date(`${formData.period_start}T00:00:00`);
      const month = parsedStart.getMonth() + 1;
      const year = parsedStart.getFullYear();

      const timestamp = Date.now();
      const filePath = `${user.id}/${timestamp}_${statementNumber}.pdf`;
      await uploadFile((formData.statement_type === 'official' ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS : STORAGE_BUCKETS.PUBLIC_STATEMENTS), filePath, file);

      await createStatement({
        statement_number: statementNumber,
        statement_type: formData.statement_type,
        title: statementNumber,
        period_start: formData.period_start,
        period_end: formData.period_end,
        month,
        year,
        file_url: filePath,
        file_size: file.size,
        file_mime_type: file.type,
        status: 'pending',
        uploaded_by: user.id,
        approved_by: null,
        rejection_reason: null,
      } as never);

      navigate('/finance/statements');
    } catch (err: unknown) {
      console.error('Failed to upload statement:', err);
      const msg = err instanceof Error ? err.message : 'Failed to upload statement.';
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Period Start (Reporting Month)"
                type="date"
                required
                value={formData.period_start}
                onChange={e => setFormData({ ...formData, period_start: e.target.value })}
              />
              <Input
                label="Period End"
                type="date"
                required
                value={formData.period_end}
                onChange={e => setFormData({ ...formData, period_end: e.target.value })}
              />
            </div>

            <div>
              <label className="label">Statement PDF <span className="text-red-500">*</span></label>
              <input
                type="file"
                accept="application/pdf"
                required
                onChange={e => handleFileChange(e.target.files?.[0] || null)}
                className={`input mt-1 ${fileError ? 'input-error' : ''}`}
              />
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
                Submit Statement
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

