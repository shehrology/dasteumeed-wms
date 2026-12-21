import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useUndo } from '../../contexts/UndoContext';
import { supabase } from '../../lib/supabase/client';
import {
  createWelfareAid,
  getWelfareAidById,
  updateWelfareAid,
  uploadFile,
  getActiveExpenseCategories,
  getBeneficiaries,
  upsertBeneficiary,
  getNextBeneficiaryCode,
  getMembers,
  linkMembersToAid,
  getWelfareAidLinkedMembers,
  getWelfareAid,
  BeneficiaryRecord,
  MemberRecord,
} from '../../lib/supabase/queries';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { STORAGE_BUCKETS, createSignedUrl } from '../../lib/supabase/client';
import { ExpenseCategory, WelfareAid } from '../../types';
import { formatCurrency } from '../../lib/utils/helpers';
import { AlertCircle, CheckCircle, Search, X } from 'lucide-react';

const MAX_FILE_SIZE = 1 * 1024 * 1024; // 1 MB
const ALLOWED_FILE_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

let __aidUndoDraft: {
  formData: any;
  files: any;
  existingPreviews?: { receipt?: string | null; photo?: string | null; proof?: string | null };
  selectedDeliveryIds?: any;
  beneficiaryMode?: 'existing' | 'new';
  selectedBeneficiaryId?: string;
  beneficiarySearch?: string;
  generatedBeneficiaryCode?: string;
} | null = null;

export function FinanceAidFormPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const [existingAid, setExistingAid] = useState<Awaited<ReturnType<typeof getWelfareAidById>> | null>(null);
  const [existingPreviews, setExistingPreviews] = useState<{ receipt?: string | null; photo?: string | null; proof?: string | null }>({});
  const { user } = useAuth();
  const { showUndo } = useUndo();
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryRecord[]>([]);
  const allBeneficiariesRef = React.useRef<BeneficiaryRecord[]>([]);
  const [approvedAidBeneficiaryIds, setApprovedAidBeneficiaryIds] = useState<Set<string>>(new Set());
  const [members, setmembers] = useState<MemberRecord[]>([]);
  const [allAidRecords, setAllAidRecords] = useState<WelfareAid[]>([]);
  const [beneficiaryMode, setBeneficiaryMode] = useState<'existing' | 'new'>('existing');
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState('');
  const [beneficiarySearch, setBeneficiarySearch] = useState('');
  const [generatedBeneficiaryCode, setGeneratedBeneficiaryCode] = useState('');

  const [deliverySearch, setDeliverySearch] = useState('');
  const [selectedDeliveryIds, setSelectedDeliveryIds] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    category_id: '',
    description: '',
    amount: '',
    payment_method: 'bank_transfer',
    reference_number: '',
    note: '',
    beneficiary_name: '',
    beneficiary_village: '',
    beneficiary_contact: '',
  });

  const [files, setFiles] = useState<{
    receipt: File | null;
    photo: File | null;
    additional_proof: File | null;
  }>({ receipt: null, photo: null, additional_proof: null });

  const [fileErrors, setFileErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isEdit && __aidUndoDraft) {
      const d = __aidUndoDraft;
      __aidUndoDraft = null;
      if (d.formData) setFormData(d.formData);
      if (d.files) setFiles(d.files);
      if (d.existingPreviews) setExistingPreviews(d.existingPreviews);
      if (Array.isArray(d.selectedDeliveryIds)) setSelectedDeliveryIds(d.selectedDeliveryIds);
      if (d.beneficiaryMode) setBeneficiaryMode(d.beneficiaryMode);
      if (typeof d.selectedBeneficiaryId === 'string') setSelectedBeneficiaryId(d.selectedBeneficiaryId);
      if (typeof d.beneficiarySearch === 'string') setBeneficiarySearch(d.beneficiarySearch);
      if (typeof d.generatedBeneficiaryCode === 'string') setGeneratedBeneficiaryCode(d.generatedBeneficiaryCode);
    }
  }, [isEdit]);

  useEffect(() => {
    const initFormData = async () => {
      try {
        const [cats, bens, dps, aidRes] = await Promise.all([
          getActiveExpenseCategories(),
          getBeneficiaries(),
          getMembers(),
          getWelfareAid({ page: 1, page_size: 2000, start_date: null, end_date: null, month: null, year: null }),
        ]);
        const aidList = Array.isArray((aidRes as any)?.data) ? (aidRes as any).data : (Array.isArray(aidRes) ? aidRes : []);
        const approvedSet = new Set<string>(aidList.filter((r: any) => String(r?.status || '').toLowerCase() === 'approved').map((r: any) => String(r?.beneficiary_id ?? '')).filter(Boolean));
        setApprovedAidBeneficiaryIds(approvedSet);
        setCategories(cats);
        if (cats.length > 0) {
          setFormData(prev => (prev.category_id ? prev : { ...prev, category_id: cats[0].id }));
        }
        allBeneficiariesRef.current = Array.isArray(bens) ? bens : [];
        const approvedBenList = Array.isArray(bens) ? bens.filter((b: any) => approvedSet.has(String(b?.id ?? '')) || approvedSet.has(String(b?.beneficiary_id ?? ''))) : [];
        setBeneficiaries(approvedBenList);
        setmembers(dps);
        setAllAidRecords(aidRes.data || []);
        const nextCode = await getNextBeneficiaryCode(new Date());
        setGeneratedBeneficiaryCode(nextCode);

        if (id) {
          const aidRecord = await getWelfareAidById(id);
          if (aidRecord) {
            setExistingAid(aidRecord);
            const recUrl = aidRecord.receipt_url;
            const photoUrl = (aidRecord as any)?.distribution_photo_url;
            const proofUrl = (aidRecord as any)?.additional_proof_url;
            const [rUrl, pUrl, prUrl] = await Promise.all([
              recUrl ? createSignedUrl(STORAGE_BUCKETS.AID_RECEIPTS, recUrl).catch(() => null) : Promise.resolve(null),
              photoUrl ? createSignedUrl(STORAGE_BUCKETS.AID_PHOTOS, photoUrl).catch(() => null) : Promise.resolve(null),
              proofUrl ? createSignedUrl(STORAGE_BUCKETS.AID_PHOTOS, proofUrl).catch(() => null) : Promise.resolve(null),
            ]);
            setExistingPreviews({ receipt: rUrl, photo: pUrl, proof: prUrl });
            const rec = aidRecord as any;
            setFormData(prev => ({
              ...prev,
              date: aidRecord.date ? String(aidRecord.date).split('T')[0] : prev.date,
              category_id: aidRecord.category_id || prev.category_id,
              description: aidRecord.description || '',
              amount: aidRecord.amount !== undefined && aidRecord.amount !== null ? String(aidRecord.amount) : '',
              payment_method: aidRecord.payment_method || prev.payment_method,
              reference_number: aidRecord.reference_number || '',
              note: aidRecord.note || '',
              beneficiary_name: rec.beneficiary_name || prev.beneficiary_name,
              beneficiary_village: rec.beneficiary_village || prev.beneficiary_village,
              beneficiary_contact: rec.beneficiary_contact || prev.beneficiary_contact,
            }));
            if (rec.beneficiary_id) {
              setSelectedBeneficiaryId(rec.beneficiary_id);
              setBeneficiaries(prev => prev.some((b: any) => b.id === rec.beneficiary_id) ? prev : allBeneficiariesRef.current.filter((b: any) => b.id === rec.beneficiary_id));
              setBeneficiaryMode('existing');
            }
            const linkedRows = await getWelfareAidLinkedMembers(aidRecord.id || id).catch(() => []);
            const linkedIds = (linkedRows || []).map((m: any) => m.id).filter(Boolean);
            if (linkedIds.length > 0) {
              setSelectedDeliveryIds(linkedIds);
            } else if (Array.isArray(rec.member_ids) && rec.member_ids.length > 0) {
              setSelectedDeliveryIds(rec.member_ids);
            } else {
              const noteDeliveryMatch = String(rec.note || '').match(/Delivery Persons:\s*([^|\n]+)/i);
              if (noteDeliveryMatch && typeof setSelectedDeliveryIds === 'function') {
                const rawNames = noteDeliveryMatch[1].split(',').map((x: string) => x.trim().toLowerCase());
                const matchedIds = (dps || []).filter((dp: any) => rawNames.some((n: string) => n.includes(String(dp.name || '').toLowerCase()) || (dp.member_code && n.includes(String(dp.member_code).toLowerCase())))).map((dp: any) => dp.id);
                if (matchedIds.length > 0) setSelectedDeliveryIds(matchedIds);
              }
            }
          }
        }
      } catch (err) {
        console.error('Failed to load aid form data:', err);
      } finally {
        setCategoriesLoading(false);
      }
    };
    void initFormData();
  }, [id]);

  const filteredBeneficiaries = useMemo(() => {
    const base = approvedAidBeneficiaryIds.size > 0 || id ? beneficiaries.filter((b: any) => approvedAidBeneficiaryIds.has(String(b?.id ?? '')) || approvedAidBeneficiaryIds.has(String(b?.beneficiary_id ?? '')) || b?.id === selectedBeneficiaryId) : [];
    const q = beneficiarySearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      b =>
        b.beneficiary_code.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.village_area.toLowerCase().includes(q)
    );
  }, [beneficiaries, beneficiarySearch]);

  const activeBeneficiary = useMemo(
    () => beneficiaries.find(b => b.id === selectedBeneficiaryId) || null,
    [beneficiaries, selectedBeneficiaryId]
  );

  const beneficiaryHistory = useMemo(() => {
    const target = activeBeneficiary;
    if (!target) return { approvedAid: [] as WelfareAid[], totalApproved: 0 };
    const codeTag = `[${target.beneficiary_code}]`;
    const matched = allAidRecords.filter(r => {
      const noteText = (r.note || '').toLowerCase();
      return noteText.includes(codeTag.toLowerCase()) || noteText.includes(target.name.trim().toLowerCase());
    });
    const approvedAid = matched.filter(r => r.status === 'approved');
    const totalApproved = approvedAid.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    return { approvedAid, totalApproved };
  }, [activeBeneficiary, allAidRecords]);

  const activeMembers = useMemo(
    () => members.filter((m: any) => (m.status ?? 'active').toString().toLowerCase() === 'active'),
    [members]
  );

  const filteredMembers = useMemo(() => {
    const available = activeMembers.filter((dp: any) => !selectedDeliveryIds.includes(dp.id));
    const q = deliverySearch.trim().toLowerCase();
    if (!q) return available;
    return available.filter(
      (dp: any) =>
        String(dp.name || '').toLowerCase().includes(q) ||
        String(dp.father_name || '').toLowerCase().includes(q) ||
        String(dp.mobile_number || '').toLowerCase().includes(q) ||
        String(dp.member_code || '').toLowerCase().includes(q)
    );
  }, [activeMembers, deliverySearch, selectedDeliveryIds]);

  const selectedMembers = useMemo(
    () => members.filter(dp => selectedDeliveryIds.includes(dp.id)),
    [members, selectedDeliveryIds]
  );

  const toggleMember = (id: string) => {
    setSelectedDeliveryIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const validateFile = (file: File): string | null => {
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
      const error = validateFile(file);
      setFileErrors(prev => ({ ...prev, [field]: error || '' }));
    } else {
      setFileErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    let resolvedBeneficiary: BeneficiaryRecord | null = null;
    if (beneficiaryMode === 'existing') {
      if (!selectedBeneficiaryId) {
        alert('Please select an existing beneficiary or switch to Register New Beneficiary.');
        return;
      }
      resolvedBeneficiary = beneficiaries.find(b => b.id === selectedBeneficiaryId) || null;
    } else {
      const nameVal = formData.beneficiary_name.trim();
      const villageVal = formData.beneficiary_village.trim();
      if (!nameVal) {
        alert('Beneficiary Name is required.');
        return;
      }
      if (!villageVal) {
        alert('Village/Area is required for a new beneficiary.');
        return;
      }
      try {
        resolvedBeneficiary = await upsertBeneficiary({
          name: nameVal,
          village_area: villageVal,
          contact_number: formData.beneficiary_contact.trim() || null,
        });
      } catch (benErr: any) {
        console.error('upsertBeneficiary failed:', benErr);
        alert(`Beneficiary save error: ${benErr?.message || benErr?.details || 'Unknown error'}`);
        return;
      }
      if (!resolvedBeneficiary?.id) {
        alert('Beneficiary ID is missing after saving beneficiary. Please check beneficiaries permissions.');
        return;
      }
    }

    const missingFiles: string[] = [];
    if (!isEdit && !files.receipt) missingFiles.push('Original Receipt');
    if (!isEdit && !files.photo) missingFiles.push('Distribution Photo');
    if (missingFiles.length > 0) {
      alert(`Please upload: ${missingFiles.join(', ')}`);
      return;
    }

    const validationErrors: string[] = [];
    if (files.receipt) {
      const err = validateFile(files.receipt);
      if (err) validationErrors.push(`Original Receipt: ${err}`);
    }
    if (files.photo) {
      const err = validateFile(files.photo);
      if (err) validationErrors.push(`Distribution Photo: ${err}`);
    }
    if (files.additional_proof) {
      const err = validateFile(files.additional_proof);
      if (err) validationErrors.push(`Additional Proof: ${err}`);
    }
    if (validationErrors.length > 0) {
      alert(validationErrors.join('\n'));
      return;
    }

    setLoading(true);
    const parsedDate = new Date(`${formData.date}T00:00:00`);
    const month = parsedDate.getMonth() + 1;
    const year = parsedDate.getFullYear();

    try {
      const timestamp = Date.now();
      let receiptPath: string | null = existingAid?.receipt_url || null;
      let photoPath: string | null = (existingAid as any)?.distribution_photo_url || null;
      let additionalProofPath: string | null = (existingAid as any)?.additional_proof_url || null;

      if (files.receipt) {
        receiptPath = `${user.id}/${timestamp}_receipt.${files.receipt.name.split('.').pop() || 'jpg'}`;
        await uploadFile(STORAGE_BUCKETS.AID_RECEIPTS, receiptPath, files.receipt);
      }
      if (files.photo) {
        photoPath = `${user.id}/${timestamp}_photo.${files.photo.name.split('.').pop() || 'jpg'}`;
        await uploadFile(STORAGE_BUCKETS.AID_PHOTOS, photoPath, files.photo);
      }
      if (files.additional_proof) {
        additionalProofPath = `${user.id}/${timestamp}_additional.${files.additional_proof.name.split('.').pop() || 'jpg'}`;
        await uploadFile(STORAGE_BUCKETS.AID_PHOTOS, additionalProofPath, files.additional_proof);
      }

      const deliverySummary =
        selectedMembers.length > 0
          ? `Delivery Persons: ${selectedMembers.map(dp => `${dp.name} (${dp.member_code})`).join(', ')}`
          : '';

      const beneficiarySummary = resolvedBeneficiary
        ? `Beneficiary [${resolvedBeneficiary.beneficiary_code}]: ${resolvedBeneficiary.name} (${resolvedBeneficiary.village_area})`
        : '';

      const combinedNote = formData.note.trim() || null;

      if (isEdit && id) {
        const uuidReEdit = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        const updatedAid = await updateWelfareAid(id, {
          date: formData.date,
          month,
          year,
          category_id: formData.category_id,
          description: formData.description,
          amount: parseFloat(formData.amount),
          payment_method: formData.payment_method,
          reference_number: formData.reference_number.trim() || null,
          note: combinedNote || null,
          receipt_url: receiptPath,
          distribution_photo_url: photoPath,
          additional_proof_url: additionalProofPath,
          beneficiary_id: resolvedBeneficiary!.id,
          status: 'pending' as const,
          rejection_reason: null,
        } as never);
        const targetAidId = updatedAid?.id || existingAid?.id || id;
        const validDeliveryIds = (selectedDeliveryIds || []).filter((mid) => uuidReEdit.test(String(mid || '')));
        if (uuidReEdit.test(String(targetAidId || '')) && validDeliveryIds.length > 0) {
          await linkMembersToAid(String(targetAidId), validDeliveryIds);
        }
        showUndo({
          title: 'Welfare Aid Resubmitted',
          message: 'Resubmitted for President approval. Click Undo within 5s to revert.',
          variant: 'success',
          durationMs: 5000,
          onUndo: async () => {
            await updateWelfareAid(id, { status: 'correction_requested' } as any);
            navigate('/finance/pending');
          },
        });
        navigate('/finance/pending');
        return;
      }

      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
            const checks: Array<[string, unknown]> = [
              ['category_id', formData.category_id],
              ['beneficiary_id', resolvedBeneficiary?.id],
              ['created_by', user.id],
            ];
            for (const [k, v] of checks) {
              if (!uuidRe.test(String(v ?? ''))) {
                throw new Error(`Invalid UUID in ${k}: "${String(v ?? '')}"`);
              }
            }
            const validDeliveryIds = (selectedDeliveryIds || []).filter((id) => uuidRe.test(String(id || '')));
            const aidPayload = {
        date: formData.date,
        month,
        year,
        category_id: formData.category_id,
        description: formData.description,
        amount: parseFloat(formData.amount),
        payment_method: formData.payment_method,
        reference_number: formData.reference_number.trim() || null,
        note: combinedNote || null,
        receipt_url: receiptPath,
        distribution_photo_url: photoPath,
        additional_proof_url: additionalProofPath,
        beneficiary_id: resolvedBeneficiary!.id,
        status: 'pending' as const,
        created_by: user.id,
        approved_by: null,
        rejection_reason: null,
      };
      __aidUndoDraft = {
        formData: { ...formData },
        files: { ...files },
        existingPreviews: {
          receipt: existingPreviews.receipt || (files.receipt ? URL.createObjectURL(files.receipt) : null),
          photo: existingPreviews.photo || (files.photo ? URL.createObjectURL(files.photo) : null),
          proof: existingPreviews.proof || (files.additional_proof ? URL.createObjectURL(files.additional_proof) : null),
        },
        selectedDeliveryIds: [...selectedDeliveryIds],
        beneficiaryMode,
        selectedBeneficiaryId,
        beneficiarySearch,
        generatedBeneficiaryCode,
      };
      showUndo({
        title: 'Welfare Aid Scheduled',
        message: 'Will be submitted to President in 5s. Click Undo to cancel.',
        variant: 'success',
        durationMs: 5000,
        onUndo: () => {
          navigate('/finance/aid/new', { state: { restoreAidDraft: true } });
        },
        onCommit: async () => {
          __aidUndoDraft = null;
          const createdAid = await createWelfareAid(aidPayload);
          if (createdAid?.id && validDeliveryIds.length > 0) {
            await linkMembersToAid(createdAid.id, validDeliveryIds);
          }
        },
      });
      navigate('/finance/aid');
    } catch (err: any) {
      console.error('Failed to save aid entry. Please try again.:', err);
      const detail = err?.message || err?.details || err?.hint || '';
      alert(detail ? `Failed to save aid entry. Please try again. (${detail})` : 'Failed to save aid entry. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>{isEdit ? 'Edit & Resubmit Welfare Aid Entry' : 'Add Welfare Aid Entry'}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {isEdit && (existingAid?.aid_number || id) && (
              <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-900">
                Editing: {existingAid?.aid_number || id}
              </div>
            )}
            {isEdit && (existingAid as any)?.rejection_reason && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <strong>Correction Note:</strong> {(existingAid as any).rejection_reason}
              </div>
            )}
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
              options={categories.map(c => ({ value: c.id, label: c.name_en || c.name }))}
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

            <div className="border-t border-gray-200 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-gray-800">Beneficiary Details</h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBeneficiaryMode('existing')}
                    className={`px-3 py-1 text-xs rounded-md border ${
                      beneficiaryMode === 'existing'
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    Select Existing Beneficiary
                  </button>
                  <button
                    type="button"
                    onClick={() => setBeneficiaryMode('new')}
                    className={`px-3 py-1 text-xs rounded-md border ${
                      beneficiaryMode === 'new'
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    Register New Beneficiary
                  </button>
                </div>
              </div>

              {beneficiaryMode === 'existing' ? (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search by Beneficiary ID (DEU-...), Name, or Village/Area..."
                      value={beneficiarySearch}
                      onChange={e => setBeneficiarySearch(e.target.value)}
                      className="input pl-10"
                    />
                  </div>
                  <Select
                    label="Beneficiary ID & Name"
                    required
                    options={[
                      { value: '', label: 'Select Beneficiary...' },
                      ...filteredBeneficiaries.map(b => ({
                        value: b.id,
                        label: `${b.beneficiary_code} � ${b.name} (${b.village_area})`,
                      })),
                    ]}
                    value={selectedBeneficiaryId}
                    onChange={e => setSelectedBeneficiaryId(e.target.value)}
                  />
                  {activeBeneficiary && (
                    <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs space-y-1">
                      <p className="font-semibold text-gray-800">
                        {activeBeneficiary.beneficiary_code} � {activeBeneficiary.name} ({activeBeneficiary.village_area})
                      </p>
                      <p className="text-gray-600">
                        Total Aid Received (Approved): <span className="font-semibold text-gray-900">{formatCurrency(beneficiaryHistory.totalApproved)}</span>
                      </p>
                      <p className="text-gray-600">
                        Previous Approved Aid Entries: {beneficiaryHistory.approvedAid.length}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Beneficiary ID (Auto-Generated)"
                    value={generatedBeneficiaryCode}
                    disabled
                  />
                  <Input
                    label="Beneficiary Name"
                    required
                    value={formData.beneficiary_name}
                    onChange={e => setFormData({ ...formData, beneficiary_name: e.target.value })}
                  />
                  <Input
                    label="Village/Area"
                    required
                    value={formData.beneficiary_village}
                    onChange={e => setFormData({ ...formData, beneficiary_village: e.target.value })}
                  />
                  <Input
                    label="Contact Number (optional)"
                    value={formData.beneficiary_contact}
                    onChange={e => setFormData({ ...formData, beneficiary_contact: e.target.value })}
                  />
                </div>
              )}
            </div>

            <div className="border-t border-gray-200 pt-4 space-y-3">
              <h3 className="text-sm font-semibold text-gray-800">Delivery Person Details</h3>
              <p className="text-xs text-gray-500">
                Select one or more Administrator-registered delivery persons from the list below.
              </p>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search delivery person by ID, Name, Father's Name, or Mobile..."
                  value={deliverySearch}
                  onChange={e => setDeliverySearch(e.target.value)}
                  className="input pl-10"
                />
              </div>

              {selectedMembers.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedMembers.map(dp => (
                    <span
                      key={dp.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary-50 text-primary-800 border border-primary-200"
                    >
                      {dp.member_code} � {dp.name}
                      <button
                        type="button"
                        onClick={() => toggleMember(dp.id)}
                        className="text-primary-700 hover:text-primary-900"
                        aria-label={`Remove ${dp.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="max-h-44 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100 bg-white">
                {filteredMembers.length === 0 ? (
                  <div className="p-3 text-xs text-gray-500">No delivery persons found.</div>
                ) : (
                  filteredMembers.map(dp => {
                    const checked = selectedDeliveryIds.includes(dp.id);
                    return (
                      <label
                        key={dp.id}
                        className="flex items-center justify-between p-2.5 text-sm hover:bg-gray-50 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMember(dp.id)}
                            className="h-4 w-4 rounded border-gray-300"
                          />
                          <div>
                            <span className="font-medium text-gray-900">{dp.name}</span>
                            <span className="text-xs text-gray-500 ml-2">({dp.member_code})</span>
                            <div className="text-xs text-gray-500">
                              S/O {dp.father_name} � {dp.mobile_number}
                              {dp.role_designation ? ` � ${dp.role_designation}` : ''}
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="border-t border-gray-200 pt-4 space-y-4">
              <div>
                <label className="label">Original Receipt {!isEdit && <span className="text-red-500">*</span>}</label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  required={!isEdit}
                  onChange={e => handleFileChange('receipt', e.target.files?.[0] || null)}
                  className={`input mt-1 ${fileErrors.receipt ? 'input-error' : ''}`}
                />
                <p className="mt-1 text-xs text-gray-500">Maximum file size: 1 MB</p>
                {isEdit && (existingPreviews.receipt || (existingAid as any)?.receipt_url) && (
                  <div className="mt-2 rounded-lg border border-gray-200 bg-gray-50 p-2.5 flex items-center gap-3">
                    {existingPreviews.receipt && !String((existingAid as any)?.receipt_url || '').toLowerCase().endsWith('.pdf') ? (
                      <img
                        src={existingPreviews.receipt}
                        alt="Current Original Receipt"
                        className="h-16 w-16 rounded object-cover border border-gray-300"
                      />
                    ) : null}
                    <div className="text-xs text-gray-700 space-y-1">
                      <p className="font-medium text-gray-900">Current uploaded file</p>
                      {existingPreviews.receipt ? (
                        <a
                          href={existingPreviews.receipt}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-700 underline"
                        >
                          Open current Original Receipt
                        </a>
                      ) : (
                        <span className="text-gray-500">{String((existingAid as any)?.receipt_url)}</span>
                      )}
                    </div>
                  </div>
                )}
                {fileErrors.receipt && (
                  <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> {fileErrors.receipt}
                  </p>
                )}
                {files.receipt && !fileErrors.receipt && (
                  <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" /> {files.receipt.name} ({(files.receipt.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              <div>
                <label className="label">Distribution Photo {!isEdit && <span className="text-red-500">*</span>}</label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  required={!isEdit}
                  onChange={e => handleFileChange('photo', e.target.files?.[0] || null)}
                  className={`input mt-1 ${fileErrors.photo ? 'input-error' : ''}`}
                />
                <p className="mt-1 text-xs text-gray-500">Maximum file size: 1 MB</p>
                {isEdit && (existingPreviews.photo || (existingAid as any)?.distribution_photo_url) && (
                  <div className="mt-2 rounded-lg border border-gray-200 bg-gray-50 p-2.5 flex items-center gap-3">
                    {existingPreviews.photo && !String((existingAid as any)?.distribution_photo_url || '').toLowerCase().endsWith('.pdf') ? (
                      <img
                        src={existingPreviews.photo}
                        alt="Current Distribution Photo"
                        className="h-16 w-16 rounded object-cover border border-gray-300"
                      />
                    ) : null}
                    <div className="text-xs text-gray-700 space-y-1">
                      <p className="font-medium text-gray-900">Current uploaded file</p>
                      {existingPreviews.photo ? (
                        <a
                          href={existingPreviews.photo}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-700 underline"
                        >
                          Open current Distribution Photo
                        </a>
                      ) : (
                        <span className="text-gray-500">{String((existingAid as any)?.distribution_photo_url)}</span>
                      )}
                    </div>
                  </div>
                )}
                {fileErrors.photo && (
                  <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> {fileErrors.photo}
                  </p>
                )}
                {files.photo && !fileErrors.photo && (
                  <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" /> {files.photo.name} ({(files.photo.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              <div>
                <label className="label">Additional Proof</label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={e => handleFileChange('additional_proof', e.target.files?.[0] || null)}
                  className={`input mt-1 ${fileErrors.additional_proof ? 'input-error' : ''}`}
                />
                <p className="mt-1 text-xs text-gray-500">Maximum file size: 1 MB</p>
                {isEdit && (existingPreviews.proof || (existingAid as any)?.additional_proof_url) && (
                  <div className="mt-2 rounded-lg border border-gray-200 bg-gray-50 p-2.5 flex items-center gap-3">
                    {existingPreviews.proof && !String((existingAid as any)?.additional_proof_url || '').toLowerCase().endsWith('.pdf') ? (
                      <img
                        src={existingPreviews.proof}
                        alt="Current Additional Proof"
                        className="h-16 w-16 rounded object-cover border border-gray-300"
                      />
                    ) : null}
                    <div className="text-xs text-gray-700 space-y-1">
                      <p className="font-medium text-gray-900">Current uploaded file</p>
                      {existingPreviews.proof ? (
                        <a
                          href={existingPreviews.proof}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-700 underline"
                        >
                          Open current Additional Proof
                        </a>
                      ) : (
                        <span className="text-gray-500">{String((existingAid as any)?.additional_proof_url)}</span>
                      )}
                    </div>
                  </div>
                )}
                {fileErrors.additional_proof && (
                  <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> {fileErrors.additional_proof}
                  </p>
                )}
                {files.additional_proof && !fileErrors.additional_proof && (
                  <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" /> {files.additional_proof.name} ({(files.additional_proof.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>
            </div>

            <Textarea
              label="Note"
              value={formData.note}
              onChange={e => setFormData({ ...formData, note: e.target.value })}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => navigate('/finance/aid')}>Cancel</Button>
              <Button type="submit" loading={loading}>{isEdit ? 'Resubmit for Approval' : 'Save Aid Entry'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

