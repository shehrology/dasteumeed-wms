import React, { useState } from 'react';
import { createVerificationQuery, VerificationRecordType } from '../../lib/supabase/verificationQueries';

interface ReportIssueModalProps {
  open: boolean;
  onClose: () => void;
  recordType: VerificationRecordType;
  recordId: string;
  recordRef: string;
  recordSummary: string;
  onSubmitted?: (queryCode: string) => void;
}

export function ReportIssueModal({
  open,
  onClose,
  recordType,
  recordId,
  recordRef,
  recordSummary,
  onSubmitted,
}: ReportIssueModalProps) {
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (description.trim().length < 5) {
      setError('Please describe the issue (at least 5 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createVerificationQuery({
        recordType,
        recordId,
        recordRef,
        description,
      });
      setDescription('');
      onSubmitted?.(created.query_code);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit issue.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900">Report an Issue</h3>
        <p className="mt-1 text-xs text-gray-500">
          Record: <span className="font-medium text-gray-800">{recordRef}</span> ({recordType.replace('_', ' ')})
        </p>
        <div className="mt-3 rounded-lg bg-gray-50 p-3 text-xs text-gray-700 border border-gray-200">
          {recordSummary}
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Issue Description
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the discrepancy, missing receipt, or verification concern..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
              required
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Issue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}