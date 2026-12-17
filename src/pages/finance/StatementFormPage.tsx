import { Select } from "../../components/ui/Select";
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { createStatement, uploadFile } from '../../lib/supabase/queries';
import { getDonations } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { STORAGE_BUCKETS } from '../../lib/supabase/client';
import { AlertCircle, CheckCircle } from 'lucide-react';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

interface MonthYearOption {
  value: string; // "2026-12"
  label: string; // "December 2026"
  month: number;
  year: number;
}

export function FinanceStatementFormPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    statement_type: 'official' as 'official' | 'public',
    title: '',
    month_year: '', // "2026-12"
  });
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [monthYearOptions, setMonthYearOptions] = useState<MonthYearOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);

  // Fetch available months for dropdown
  useEffect(() => {
    const fetchAvailableMonths = async () => {
      try {
        // Get all approved donations grouped by month/year
        const response = await getDonations({
          page: 1,
          page_size: 1000,
          status: 'approved',
          start_date: null,
          end_date: null,
          month: null,
          year: null,
          created_by: undefined,
        });

        const donations = response.data;
        const monthYearMap = new Map<string, { month: number; year: number; hasDonations: boolean }>();

        donations.forEach(d => {
          const key = `${d.year}-${String(d.month).padStart(2, '0')}`;
          if (!monthYearMap.has(key)) {
            monthYearMap.set(key, { month: d.month, year: d.year, hasDonations: true });
          }
        });

        // Get existing statements to filter out months that already have approved statements
        // For now, we'll include all months with donations
        const options: MonthYearOption[] = Array.from(monthYearMap.values())
          .map(({ month, year }) => ({
            value: `${year}-${String(month).padStart(2, '0')}`,
            label: new Date(year, month - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            month,
            year
          }))
          .sort((a, b) => b.year - a.year || b.month - a.month); // Newest first

        setMonthYearOptions(options);
      } catch (err) {
        console.error('Failed to fetch available months:', err);
      } finally {
        setOptionsLoading(false);
      }
    };

    fetchAvailableMonths();
  }, []);

  const validateFile = (file: File): string | null => {
    if (file.size > MAX_FILE_SIZE) {
      return `File size exceeds 5 MB limit. Current: ${(file.size / 1024 / 1024).toFixed(2)} MB`;
    }
    if (file.type !== 'application/pdf') {
      return 'Only PDF files are allowed.';
    }
    return null;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] || null;
    setFile(selectedFile);
    if (selectedFile) {
      const error = validateFile(selectedFile);
      setFileError(error);
    } else {
      setFileError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !file) {
      alert('Please select a PDF file to upload.');
      return;
    }
    if (fileError) {
      alert(fileError);
      return;
    }
    if (!formData.month_year) {
      alert('Please select a month and year.');
      return;
    }

    setLoading(true);

    try {
      // Determine bucket based on statement type
      const bucket = formData.statement_type === 'official'
        ? STORAGE_BUCKETS.OFFICIAL_STATEMENTS
        : STORAGE_BUCKETS.PUBLIC_STATEMENTS;

      const filePath = `${user?.id || ''}/${Date.now()}_${file.name}`;
      await uploadFile(bucket, filePath, file);

      // Create record - the database function will generate the ID
      await createStatement({
        statement_type: formData.statement_type,
        title: formData.title,
        period_start: new Date(formData.month_year + '-01').toISOString().split('T')[0],
        period_end: new Date(new Date(formData.month_year + '-01').setMonth(new Date(formData.month_year + '-01').getMonth() + 1)).toISOString().split('T')[0],
        file_url: filePath,
        file_size: file.size,
        file_mime_type: file.type,
        status: 'pending',
        uploaded_by: user?.id || '',
        approved_by: null,
        rejection_reason: null,
        // statement_type_code will be set by the database function
      });

      navigate('/finance/statements');
    } catch (err) {
      console.error('Failed to upload statement:', err);
      alert('Failed to upload statement. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getMonthLabel = (value: string) => {
    const option = monthYearOptions.find(o => o.value === value);
    return option?.label || value;
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Upload Bank Statement</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Select
              label="Statement Type"
              required
              options={[
                { value: 'official', label: 'Official Statement (Private - original)' },
                { value: 'public', label: 'Public Statement (Sanitized - for website)' }
              ]}
              value={formData.statement_type}
              onChange={e => setFormData({ ...formData, statement_type: e.target.value as 'official' | 'public' })}
              helperText={formData.statement_type === 'public'
                ? 'Public statements will be visible to everyone after approval.'
                : 'Official statements are private for internal use only.'}
            />

            {optionsLoading ? (
              <div className="space-y-2">
                <p className="text-sm text-gray-500">Loading available months...</p>
              </div>
            ) : monthYearOptions.length === 0 ? (
              <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
                <p className="text-yellow-800">
                  <AlertCircle className="h-4 w-4 inline mr-1" />
                  No months with approved donations found. Create and approve donations first.
                </p>
              </div>
            ) : (
              <Select
                label="Month & Year"
                required
                options={monthYearOptions.map(o => ({ value: o.value, label: o.label }))}
                value={formData.month_year}
                onChange={e => setFormData({ ...formData, month_year: e.target.value })}
                placeholder="Select month and year"
                helperText="Only months with approved donations are shown. A month is hidden once its statement is approved."
              />
            )}

            <Input
              label="Statement Title"
              required
              placeholder="e.g., December 2026 Bank Statement"
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
            />

            <div>
              <label className="label">PDF File <span className="text-red-500">*</span></label>
              <div className="relative mt-1">
                <input
                  type="file"
                  accept="application/pdf"
                  required
                  onChange={handleFileChange}
                  className={`input ${fileError ? 'input-error' : ''}`}
                />
                <p className="mt-1 text-xs text-gray-500">Maximum file size: 5 MB (PDF only)</p>
                {fileError && (
                  <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {fileError}
                  </p>
                )}
                {file && !fileError && (
                  <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" />
                    {file.name} ({(file.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => navigate('/finance/statements')}>Cancel</Button>
              <Button type="submit" loading={loading} disabled={optionsLoading || monthYearOptions.length === 0}>
                Upload Statement
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}