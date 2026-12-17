import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { createWelfareAid, uploadFile, getActiveExpenseCategories } from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { getCurrentMonthYear } from '../../lib/auth/auth';
import { STORAGE_BUCKETS } from '../../lib/supabase/client';
import { ExpenseCategory } from '../../types';
import { AlertCircle, CheckCircle } from 'lucide-react';

const MAX_FILE_SIZE = 1 * 1024 * 1024; // 1 MB
const ALLOWED_FILE_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

export function FinanceAidFormPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    category_id: '',
    description: '',
    amount: '',
    payment_method: 'bank_transfer',
    reference_number: '',
    note: '',
  });
  const [files, setFiles] = useState<{
    receipt: File | null;
    photo: File | null;
    additional_proof: File | null;
  }>({ receipt: null, photo: null, additional_proof: null });
  const [fileErrors, setFileErrors] = useState<Record<string, string>>({});

  // Fetch categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const cats = await getActiveExpenseCategories();
        setCategories(cats);
        if (cats.length > 0 && !formData.category_id) {
          setFormData(prev => ({ ...prev, category_id: cats[0].id }));
        }
      } catch (err) {
        console.error('Failed to fetch categories:', err);
      } finally {
        setCategoriesLoading(false);
      }
    };
    fetchCategories();
  }, []);

  const validateFile = (file: File, fieldName: string): string | null => {
    if (file.size > MAX_FILE_SIZE) {
      return `File size exceeds 1 MB limit. Current: ${(file.size / 1024 / 1024).toFixed(2)} MB`;
    }
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      return 'Only JPG, PNG, and PDF files are allowed.';
    }
    return null;
  };

  const handleFileChange = (field: 'receipt' | 'photo' | 'additional_proof', file: File | null) => {
    setFiles(prev => ({ ...prev, [field]: file }));
    if (file) {
      const error = validateFile(file, field);
      setFileErrors(prev => ({ ...prev, [field]: error || '' }));
    } else {
      setFileErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // Validate required files
    const missingFiles = [];
    if (!files.receipt) missingFiles.push('Original Receipt');
    if (!files.photo) missingFiles.push('Distribution Photo');
    if (missingFiles.length > 0) {
      alert(`Please upload: ${missingFiles.join(', ')}`);
      return;
    }

    // Validate file sizes
    const fileErrors: string[] = [];
    if (files.receipt) {
      const err = validateFile(files.receipt, 'receipt');
      if (err) fileErrors.push(`Original Receipt: ${err}`);
    }
    if (files.photo) {
      const err = validateFile(files.photo, 'photo');
      if (err) fileErrors.push(`Distribution Photo: ${err}`);
    }
    if (files.additional_proof) {
      const err = validateFile(files.additional_proof, 'additional_proof');
      if (err) fileErrors.push(`Additional Proof: ${err}`);
    }
    if (fileErrors.length > 0) {
      alert(fileErrors.join('\n'));
      return;
    }

    setLoading(true);

    const { month, year } = getCurrentMonthYear();

    try {
      // Upload files
      const timestamp = Date.now();
      const receiptPath = `${user?.id || ''}/${timestamp}_receipt.${files.receipt?.name.split('.').pop() || 'jpg'}`;
      const photoPath = `${user?.id || ''}/${timestamp}_photo.${files.photo?.name.split('.').pop() || 'jpg'}`;
      const additionalProofPath = files.additional_proof
        ? `${user?.id || ''}/${timestamp}_additional.${files.additional_proof.name.split('.').pop() || 'jpg'}`
        : null;

      await uploadFile(STORAGE_BUCKETS.AID_RECEIPTS, receiptPath, files.receipt!);
      await uploadFile(STORAGE_BUCKETS.AID_PHOTOS, photoPath, files.photo!);
      if (additionalProofPath && files.additional_proof) {
        await uploadFile(STORAGE_BUCKETS.AID_PHOTOS, additionalProofPath, files.additional_proof);
      }

      // Create record
      await createWelfareAid({
        date: formData.date,
        month,
        year,
        category_id: formData.category_id,
        description: formData.description,
        amount: parseFloat(formData.amount),
        payment_method: formData.payment_method,
        reference_number: formData.reference_number || null,
        note: formData.note || null,
        receipt_url: receiptPath,
        distribution_photo_url: photoPath,
        additional_proof_url: additionalProofPath,
        status: 'pending',
        created_by: user?.id || '',
        approved_by: null,
        rejection_reason: null,
      });
      navigate('/finance/aid');
    } catch (err) {
      console.error('Failed to create aid:', err);
      alert('Failed to save aid entry. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Add Welfare Aid Entry</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Date"
              type="date"
              required
              value={formData.date}
              onChange={e => setFormData({ ...formData, date: e.target.value })}
            />
            <Select
              label="Category"
              required
              options={categories.map(c => ({ value: c.id, label: c.name_en }))}
              value={formData.category_id}
              onChange={e => setFormData({ ...formData, category_id: e.target.value })}
              disabled={categoriesLoading}
            />
            {categoriesLoading && <p className="text-sm text-gray-500">Loading categories...</p>}
            <Input
              label="Description"
              required
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
            />
            <Input
              label="Amount (PKR)"
              type="number"
              required
              min="1"
              value={formData.amount}
              onChange={e => setFormData({ ...formData, amount: e.target.value })}
            />
            <Select
              label="Payment Method"
              required
              options={[
                { value: 'jazzcash', label: 'JazzCash' },
                { value: 'bank_transfer', label: 'Bank Transfer' },
                { value: 'cash', label: 'Cash' },
                { value: 'easypaisa', label: 'EasyPaisa' },
              ]}
              value={formData.payment_method}
              onChange={e => setFormData({ ...formData, payment_method: e.target.value })}
            />
            <Input
              label="Reference Number"
              value={formData.reference_number}
              onChange={e => setFormData({ ...formData, reference_number: e.target.value })}
            />
            <div className="space-y-4">
              <div>
                <label className="label">Original Receipt <span className="text-red-500">*</span></label>
                <div className="relative mt-1">
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    required
                    onChange={e => handleFileChange('receipt', e.target.files?.[0] || null)}
                    className={`input ${fileErrors.receipt ? 'input-error' : ''}`}
                  />
                  <p className="mt-1 text-xs text-gray-500">Maximum file size: 1 MB (JPG, PNG, PDF)</p>
                  {fileErrors.receipt && (
                    <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {fileErrors.receipt}
                    </p>
                  )}
                  {files.receipt && !fileErrors.receipt && (
                    <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                      <CheckCircle className="h-3 w-3" />
                      {files.receipt.name} ({(files.receipt.size / 1024).toFixed(1)} KB)
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="label">Distribution Photo <span className="text-red-500">*</span></label>
                <div className="relative mt-1">
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    required
                    onChange={e => handleFileChange('photo', e.target.files?.[0] || null)}
                    className={`input ${fileErrors.photo ? 'input-error' : ''}`}
                  />
                  <p className="mt-1 text-xs text-gray-500">Maximum file size: 1 MB (JPG, PNG, PDF)</p>
                  {fileErrors.photo && (
                    <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {fileErrors.photo}
                    </p>
                  )}
                  {files.photo && !fileErrors.photo && (
                    <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                      <CheckCircle className="h-3 w-3" />
                      {files.photo.name} ({(files.photo.size / 1024).toFixed(1)} KB)
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="label">Additional Proof</label>
                <div className="relative mt-1">
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={e => handleFileChange('additional_proof', e.target.files?.[0] || null)}
                    className={`input ${fileErrors.additional_proof ? 'input-error' : ''}`}
                  />
                  <p className="mt-1 text-xs text-gray-500">Maximum file size: 1 MB (JPG, PNG, PDF) — Optional</p>
                  {fileErrors.additional_proof && (
                    <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {fileErrors.additional_proof}
                    </p>
                  )}
                  {files.additional_proof && !fileErrors.additional_proof && (
                    <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                      <CheckCircle className="h-3 w-3" />
                      {files.additional_proof.name} ({(files.additional_proof.size / 1024).toFixed(1)} KB)
                    </p>
                  )}
                </div>
              </div>
            </div>

            <Textarea
              label="Note"
              value={formData.note}
              onChange={e => setFormData({ ...formData, note: e.target.value })}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => navigate('/finance/aid')}>Cancel</Button>
              <Button type="submit" loading={loading}>Save Aid Entry</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}