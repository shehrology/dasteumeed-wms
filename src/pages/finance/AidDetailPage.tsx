import React, { useState, useEffect } from 'react';
import { openAidStatementPdf } from '../../lib/utils/aidStatementPdf';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { goSmartBack, resolveBackTarget } from '../../lib/navigation/smartBack';
import {
  getWelfareAidById,
  getBeneficiaries,
  getWelfareAidLinkedMembers,
  getWelfareAidApprovalHistory,
  BeneficiaryRecord,
  MemberRecord,
} from '../../lib/supabase/queries';
import { createSignedUrl, STORAGE_BUCKETS, supabase } from '../../lib/supabase/client';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge, UserRoleBadge } from '../../components/ui/Badge';
import { WelfareAid } from '../../types';
import { formatCurrency, formatDate, formatPaymentMethod } from '../../lib/utils/helpers';
import { ArrowLeft, ExternalLink, Download } from 'lucide-react';


import { useAuth } from '../../contexts/AuthContext';
const formatDisplayDate = (value?: string | null) => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', day: '2-digit', month: 'short', year: 'numeric'  });
};

const formatRoleLabel = (role?: string | null) => {
  const clean = String(role || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (!clean) return 'Staff';
  if (clean === 'finance_officer' || clean === 'finance officer') return 'Finance Officer';
  if (clean === 'president') return 'President';
  if (clean === 'admin' || clean === 'administrator') return 'Admin';
  return clean.replace(/\b\w/g, (c) => c.toUpperCase());
};

const getMemberContact = (m: any) => String(m?.phone || m?.contact_number || m?.mobile || m?.mobile_number || '').trim();
const getMemberFatherName = (m: any) => String(m?.father_name || m?.guardian_name || m?.parent_name || '').trim();
const getBeneficiaryPhone = (b: any, aid: any, parsed: any) => String(b?.contact_number || b?.phone || b?.mobile || aid?.beneficiary_contact || aid?.beneficiary_phone || parsed?.beneficiary?.contact || '').trim();
const getBeneficiaryFatherName = (b: any, aid: any, parsed: any) => String(b?.father_name || b?.guardian_name || aid?.beneficiary_father_name || parsed?.beneficiary?.fatherName || '').trim();

const parseAidNoteDetails = (raw?: string | null) => {
  const text = String(raw || '').trim();
  if (!text) return { beneficiary: null as null | { code?: string; name: string; area?: string }, members: [] as string[], notes: '' };
  const parts = text.split('|').map((p) => p.trim()).filter(Boolean);
  let beneficiary: null | { code?: string; name: string; area?: string } = null;
  const members: string[] = [];
  const notes: string[] = [];

  for (const part of parts) {
    const benMatch = part.match(/^Beneficiary\s*(?:\[([^\]]+)\])?\s*:\s*(.+)$/i);
    if (benMatch) {
      const code = (benMatch[1] || '').trim() || undefined;
      const rest = (benMatch[2] || '').trim();
      const areaMatch = rest.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      beneficiary = areaMatch
        ? { code, name: areaMatch[1].trim(), area: areaMatch[2].trim() }
        : { code, name: rest };
      continue;
    }
    const delMatch = part.match(/^Delivery\s+Persons?\s*:\s*(.+)$/i);
    if (delMatch) {
      const names = delMatch[1].split(',').map((s) => s.trim()).filter(Boolean);
      members.push(...names);
      continue;
    }
    notes.push(part);
  }

  return { beneficiary, members, notes: notes.join(' | ') };
};

export function FinanceAidDetailPage() {
  const { user: presUser, profile: presProfile } = useAuth() as any;
  const isPresident = (presProfile?.role || presUser?.role) === 'president';
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewReason, setReviewReason] = useState('');
  const [reviewMode, setReviewMode] = useState<'reject' | 'correction' | null>(null);
  const handlePresidentAction = async (nextStatus: 'approved' | 'rejected' | 'correction_requested') => {
    const targetId = (aid as any)?.id || id;
    if (!targetId) return;
    if ((nextStatus === 'rejected' || nextStatus === 'correction_requested') && !reviewReason.trim()) {
      alert('Please enter a reason before rejecting or requesting correction.');
      return;
    }
    setReviewLoading(true);
    try {
      const payload: Record<string, unknown> = {
        status: nextStatus,
        rejection_reason: nextStatus === 'approved' ? null : reviewReason.trim(),
      };
      if (nextStatus === 'approved') {
        payload.approved_by = presUser?.id ?? null;
        payload.approved_at = new Date().toISOString();
      }
      const { error } = await supabase.from('welfare_aid').update(payload).eq('id', targetId);
      if (error) throw error;
      window.location.reload();
    } catch (err: any) {
      alert(err?.message || 'Failed to update welfare aid status.');
    } finally {
      setReviewLoading(false);
    }
  };
  const authCtx = useAuth() as { user?: any; profile?: any };
  const user = authCtx.user;
  const profile = authCtx.profile;
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const backTarget = resolveBackTarget(location.pathname, (location.state as { from?: string } | null)?.from);
  const handleSmartBack = () => goSmartBack(navigate, location.pathname, (location.state as { from?: string } | null)?.from);
  const [aid, setAid] = useState<WelfareAid | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [additionalProofUrl, setAdditionalProofUrl] = useState<string | null>(null);
  const [matchedBeneficiary, setMatchedBeneficiary] = useState<BeneficiaryRecord | null>(null);
  const [linkedMembers, setlinkedMembers] = useState<MemberRecord[]>([]);
  const [approvalHistory, setApprovalHistory] = useState<Array<{
    id: string;
    action: string;
    actor_name: string;
    actor_role: string;
    created_at: string;
    reason?: string | null;
  }>>([]);

  useEffect(() => {
    let active = true;
    const fetchAid = async () => {
      if (!id) {
        if (active) {
          setErrorMsg('Invalid Welfare Aid record ID.');
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await getWelfareAidById(id);
        if (!active) return;
        setAid(data);

        if (!data) {
          setLoading(false);
          return;
        }

        const [bens, dps, hist] = await Promise.all([
          getBeneficiaries(),
          getWelfareAidLinkedMembers(data.id),
          getWelfareAidApprovalHistory(data.id),
        ]);

        if (!active) return;
        setlinkedMembers(dps);
        setApprovalHistory(hist);

        const noteLower = (data.note || '').toLowerCase();
        const foundBen = bens.find(
          b =>
            noteLower.includes(`[${b.beneficiary_code.toLowerCase()}]`) ||
            noteLower.includes(b.name.trim().toLowerCase())
        ) || null;
        const benId = (data as any)?.beneficiary_id;
        const byId = (data as any)?.beneficiary || (benId ? (bens || []).find((b: any) => b.id === benId) || null : null);
setMatchedBeneficiary(byId || foundBen);

        if (data.receipt_url) {
          const url = await createSignedUrl(STORAGE_BUCKETS.AID_RECEIPTS, data.receipt_url);
          if (active) setReceiptUrl(url);
        } else {
          setReceiptUrl(null);
        }

        if (data.distribution_photo_url) {
          const url = await createSignedUrl(STORAGE_BUCKETS.AID_PHOTOS, data.distribution_photo_url);
          if (active) setPhotoUrl(url);
        } else {
          setPhotoUrl(null);
        }

        if (data.additional_proof_url) {
          const url = await createSignedUrl(STORAGE_BUCKETS.AID_PHOTOS, data.additional_proof_url);
          if (active) setAdditionalProofUrl(url);
        } else {
          setAdditionalProofUrl(null);
        }
      } catch (err: unknown) {
        console.error('Failed to fetch aid entry:', err);
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load Welfare Aid record.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchAid();
    return () => {
      active = false;
    };
  }, [id]);

  const handleDownloadPdf = () => {
    if (!aid) return;
    const categoryText = aid.category?.name_en || aid.category?.name || 'Ration';
    const submittedBy = aid.created_by_profile?.full_name || aid.created_by_profile?.email || aid.created_by || 'N/A';
    const reviewedBy = aid.approved_by_profile?.full_name || aid.approved_by_profile?.email || aid.approved_by || 'Pending Review';

    const benAny = (matchedBeneficiary || (aid as any)?.beneficiary || null) as any;
    const bCode = benAny?.beneficiary_code || (aid as any)?.beneficiary_code || parsedNote.beneficiary?.code || '';
    const bName = benAny?.name || (aid as any)?.beneficiary_name || parsedNote.beneficiary?.name || '';
    const bFather = getBeneficiaryFatherName(benAny, aid, parsedNote);
    const bArea = benAny?.village_area || (aid as any)?.beneficiary_village || parsedNote.beneficiary?.area || '';
    const bContact = getBeneficiaryPhone(benAny, aid, parsedNote);

    const beneficiaryLines: string[] = [];
    if (bCode) beneficiaryLines.push(`<div><span style="color:#6b7280">Beneficiary ID:</span> <strong>${bCode}</strong></div>`);
    if (bName) beneficiaryLines.push(`<div><span style="color:#6b7280">Name:</span> <strong>${bName}</strong></div>`);
    if (bFather) beneficiaryLines.push(`<div><span style="color:#6b7280">Father Name:</span> ${bFather}</div>`);
    if (bArea) beneficiaryLines.push(`<div><span style="color:#6b7280">Address:</span> ${bArea}</div>`);
    if (bContact) beneficiaryLines.push(`<div><span style="color:#6b7280">Contact:</span> ${bContact}</div>`);
    const beneficiaryHtml = beneficiaryLines.length > 0
      ? beneficiaryLines.join('')
      : '<div style="color:#6b7280">No beneficiary record linked.</div>';

    const deliveryHtml = linkedMembers.length > 0
      ? linkedMembers.map((dp: any) => {
          const phone = getMemberContact(dp);
          const father = getMemberFatherName(dp);
          const code = dp.member_code ? ` (${dp.member_code})` : '';
          const meta = [father ? `S/O ${father}` : '', phone, dp.role_designation || ''].filter(Boolean).join(' \u2022 ');
          return `<div style="margin-bottom:6px"><div><strong>${dp.name}</strong><span style="color:#6b7280">${code}</span></div>${meta ? `<div style="font-size:11px;color:#4b5563">${meta}</div>` : ''}</div>`;
        }).join('')
      : parsedNote.members.length > 0
        ? parsedNote.members.map((p: string) => `<div><strong>${p}</strong></div>`).join('')
        : '<div style="color:#6b7280">No delivery personnel assigned.</div>';

    const submittedLine = `Submitted by: ${submittedBy} on ${formatDate(aid.created_at)}`;
    const reviewedLine = aid.approved_at
      ? `Reviewed / Approved by: ${reviewedBy} on ${formatDate(aid.approved_at)}`
      : `Reviewed / Approved by: ${reviewedBy}`;

    openAidStatementPdf({
      aidNumber: String(aid.aid_number || aid.id),
      status: isSoftDeleted ? 'deleted' : String(aid.status || 'pending'),
      date: formatDate(aid.date),
      category: categoryText,
      description: String(aid.description || '-'),
      amount: formatCurrency(aid.amount),
      paymentMethod: formatPaymentMethod(aid.payment_method),
      referenceNumber: String(aid.reference_number || '-'),
      beneficiaryHtml,
      deliveryHtml,
      receiptUrl,
      photoUrl,
      additionalProofUrl,
      submittedLine,
      reviewedLine,
    });
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-600">Loading welfare aid details...</div>;
  }

  if (errorMsg) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center space-y-4">
        <p className="text-red-600 font-medium">{errorMsg}</p>
        <Button variant="outline" onClick={handleSmartBack}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Welfare Aid
        </Button>
      </div>
    );
  }

  if (!aid) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center space-y-4">
        <p className="text-gray-700 font-medium">Aid record not found.</p>
        <Button variant="outline" onClick={handleSmartBack}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Welfare Aid
        </Button>
      </div>
    );
  }

  const categoryLabel = aid.category?.name_en || aid.category?.name || 'Ration';
  const parsedNote = parseAidNoteDetails(aid.note);
  const cleanNotes = parsedNote.notes.trim();
  const submittedByLabel = aid.created_by_profile?.full_name || aid.created_by_profile?.email || aid.created_by || 'N/A';

  const currentRole = String(((profile as any)?.role || (user as any)?.user_metadata?.role || '') || '').toLowerCase();
  const isPresidentRole = currentRole === 'president' || window.location.pathname.startsWith('/president');
  const isAdminRole = currentRole === 'admin' || window.location.pathname.startsWith('/admin');
  const normalizedStatus = String(aid.status || '').toLowerCase().replace(/\s+/g, '_');
  const isSoftDeleted = Boolean((aid as { deleted_at?: string | null } | null | undefined)?.deleted_at);
  const displayStatus = isSoftDeleted ? 'deleted' : aid.status;
  const isPendingReview = normalizedStatus === 'pending_review' || normalizedStatus === 'pending';
  const canReviewAid = isPresidentRole && isPendingReview;
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" onClick={handleSmartBack}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Welfare Aid
        </Button>
        <Button onClick={handleDownloadPdf}>
          <Download className="h-4 w-4 mr-2" /> Download Complete PDF
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <CardTitle className="pt-1">Welfare Aid Details: {aid.aid_number}</CardTitle>
          {isSoftDeleted ? (
            <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-right text-red-900 shrink-0">
              <div className="text-sm font-semibold">Status: Deleted</div>
              <div className="text-xs">Reason: {(aid as { deletion_reason?: string | null; rejection_reason?: string | null } | null | undefined)?.deletion_reason || aid.rejection_reason || '-'}</div>
            </div>
          ) : (
            <Badge status={displayStatus} />
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-gray-50 rounded-lg border border-gray-200 divide-y divide-gray-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            <div>
              <p className="text-sm text-gray-500">Welfare Aid ID</p>
              <p className="font-semibold text-gray-900">{aid.aid_number}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Date</p>
              <p className="font-semibold text-gray-900">{formatDate(aid.date)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Category</p>
              <p className="font-semibold text-gray-900">{categoryLabel}</p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Amount</p>
              <p className="font-semibold text-red-600 text-lg">{formatCurrency(aid.amount)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Payment Method</p>
              <p className="font-semibold text-gray-900">{formatPaymentMethod(aid.payment_method)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Reference Number</p>
              <p className="font-semibold text-gray-900">{aid.reference_number || '-'}</p>
            </div>
            </div>
            <div className="p-5 space-y-1.5">
              <p className="text-sm font-semibold text-gray-800">Description</p>
              <p className="text-sm leading-7 text-gray-900 whitespace-pre-line break-words">
                {aid.description || '-'}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200">
            <div className="p-5 h-full flex flex-col space-y-2">
              <p className="text-sm font-semibold text-gray-800">Beneficiary Details</p>
              {(() => {
                const benAny = (matchedBeneficiary || (aid as any)?.beneficiary || null) as any;
                const code = benAny?.beneficiary_code || (aid as any)?.beneficiary_code || parsedNote.beneficiary?.code || '';
                const name = benAny?.name || (aid as any)?.beneficiary_name || parsedNote.beneficiary?.name || '';
                const fatherName = getBeneficiaryFatherName(benAny, aid, parsedNote);
                const area = benAny?.village_area || (aid as any)?.beneficiary_village || parsedNote.beneficiary?.area || '';
                const contact = getBeneficiaryPhone(benAny, aid, parsedNote);
                if (!code && !name && !area && !contact && !fatherName) {
                  return <p className="text-sm text-gray-600">No beneficiary record linked.</p>;
                }
                return (
                  <div className="text-sm text-gray-700 space-y-0.5">
                    {code && <p><span className="text-gray-500">Beneficiary ID:</span> <span className="font-medium">{code}</span></p>}
                    {name && <p><span className="text-gray-500">Name:</span> <span className="font-medium">{name}</span></p>}
                    {fatherName && <p><span className="text-gray-500">Father Name:</span> <span className="font-medium">{fatherName}</span></p>}
                    {area && <p><span className="text-gray-500">Address:</span> <span className="font-medium">{area}</span></p>}
                    {contact && <p><span className="text-gray-500">Contact:</span> <span className="font-medium">{contact}</span></p>}
                  </div>
                );
              })()}
            </div>
            <div className="p-5 h-full flex flex-col space-y-2">
              <p className="text-sm font-semibold text-gray-800">Delivery Person Details</p>
              {linkedMembers.length > 0 ? (
                <ul className="text-sm text-gray-700 space-y-2">
                  {linkedMembers.map((dp: any) => {
                    const phone = getMemberContact(dp);
                    const fatherName = getMemberFatherName(dp);
                    return (
                      <li key={dp.id} className="space-y-0.5">
                        <p><span className="font-medium">{dp.name}</span> {dp.member_code && <span className="text-gray-500">({dp.member_code})</span>}</p>
                        {fatherName && <p className="text-sm text-gray-700"><span className="text-gray-500">Father Name:</span> {fatherName}</p>}
                        {phone && <p className="text-sm text-gray-700"><span className="text-gray-500">Mobile:</span> {phone}</p>}
                      </li>
                    );
                  })}
                </ul>
              ) : parsedNote.members.length > 0 ? (
                <ul className="text-sm text-gray-700 space-y-1.5">
                  {parsedNote.members.map((person: string, i: number) => (<li key={i} className="font-medium">{person}</li>))}
                </ul>
              ) : (
                <p className="text-sm text-gray-600">No delivery personnel assigned.</p>
              )}
            </div>
          </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Original Receipt</p>
              {receiptUrl ? (
                <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col items-center p-2">
                  <img src={receiptUrl} alt="Original Receipt" className="max-h-48 object-contain" />
                  <div className="flex items-center gap-3 mt-2">
                    <a href={receiptUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 flex items-center hover:underline">
                      Open <ExternalLink className="h-3 w-3 ml-1" />
                    </a>
                    <a href={receiptUrl} download className="text-xs text-primary-600 flex items-center hover:underline">
                      <Download className="h-3 w-3 mr-1" /> Download
                    </a>
                  </div>
                </div>
              ) : (
                <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-sm text-gray-400">
                  No Original Receipt
                </div>
              )}
            </div>

            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Distribution Photo</p>
              {photoUrl ? (
                <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col items-center p-2">
                  <img src={photoUrl} alt="Distribution Photo" className="max-h-48 object-contain" />
                  <div className="flex items-center gap-3 mt-2">
                    <a href={photoUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 flex items-center hover:underline">
                      Open <ExternalLink className="h-3 w-3 ml-1" />
                    </a>
                    <a href={photoUrl} download className="text-xs text-primary-600 flex items-center hover:underline">
                      <Download className="h-3 w-3 mr-1" /> Download
                    </a>
                  </div>
                </div>
              ) : (
                <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-sm text-gray-400">
                  No Distribution Photo
                </div>
              )}
            </div>

            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Additional Proof</p>
              {additionalProofUrl ? (
                <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50 flex flex-col items-center p-2">
                  <img src={additionalProofUrl} alt="Additional Proof" className="max-h-48 object-contain" />
                  <div className="flex items-center gap-3 mt-2">
                    <a href={additionalProofUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 flex items-center hover:underline">
                      Open <ExternalLink className="h-3 w-3 ml-1" />
                    </a>
                    <a href={additionalProofUrl} download className="text-xs text-primary-600 flex items-center hover:underline">
                      <Download className="h-3 w-3 mr-1" /> Download
                    </a>
                  </div>
                </div>
              ) : (
                <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-sm text-gray-400">
                  No Additional Proof
                </div>
              )}
            </div>
          </div>

          {Boolean(cleanNotes) && (
            <div>
              <p className="text-sm text-gray-500">Notes</p>
              <p className="text-gray-900 bg-gray-50 p-3 rounded-lg border border-gray-200 mt-1">{cleanNotes}</p>
            </div>
          )}

          {aid.proof_notes && (
            <div>
              <p className="text-sm text-gray-500">Proof Notes</p>
              <p className="text-gray-900 bg-gray-50 p-3 rounded-lg border border-gray-200 mt-1">{aid.proof_notes}</p>
            </div>
          )}

          {aid.status === 'correction_requested' && (<div className="mb-4 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3"><span className="text-sm font-medium text-amber-900">Correction requested - update this record and resubmit.</span><button type="button" onClick={() => navigate(`/finance_officer/aid/${aid.id}/edit`)} className="px-3.5 py-1.5 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700">Edit & Resubmit</button></div>)}{aid.rejection_reason && (
            <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
              <p className="text-sm font-semibold text-red-800">Approval / Review Notes</p>
              <p className="text-red-700 mt-1">{aid.rejection_reason}</p>
            </div>
          )}

          <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 text-sm text-gray-700 space-y-2">
            <p className="font-semibold text-gray-900">Submission Information & Approval History</p>
            <p><span className="text-gray-500">Submitted by:</span> <UserRoleBadge name={submittedByLabel} role={aid.created_by_profile?.role || 'finance_officer'} showRole /> on {formatDisplayDate(aid.created_at)}</p>
            {aid.approved_at && <p><span className="text-gray-500">Reviewed / Approved by:</span> <UserRoleBadge name={aid.approved_by_profile?.full_name || 'President'} role={aid.approved_by_profile?.role || 'president'} showRole /> on {formatDisplayDate(aid.approved_at)}</p>}
            {approvalHistory.length > 0 && (
              <div className="pt-2 border-t border-gray-200 space-y-1">
                {approvalHistory.map(item => (
                  <div key={item.id} className="text-xs text-gray-600">
                    <span className="font-medium text-gray-800">{item.action}</span> by <UserRoleBadge name={item.actor_name} role={item.actor_role} showRole /> on {formatDate(item.created_at)}
                    {item.reason ? ` ï¿½ ${item.reason}` : ''}
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    
      {isPresident && ['pending', 'pending_review', 'correction_requested'].includes(String((aid as any)?.status || '').toLowerCase()) && (
        <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
          <div className="text-sm font-semibold text-gray-900">President Review Actions</div>
          {reviewMode && (
            <div className="space-y-2">
              <textarea
                rows={3}
                className="input w-full"
                placeholder={reviewMode === 'reject' ? 'Enter reason for rejection...' : 'Enter correction instructions for Finance...' }
                value={reviewReason}
                onChange={(e) => setReviewReason(e.target.value)}
              />
              <div className="flex gap-2">
                <Button disabled={reviewLoading} onClick={() => void handlePresidentAction(reviewMode === 'reject' ? 'rejected' : 'correction_requested')}>
                  {reviewMode === 'reject' ? 'Confirm Rejection' : 'Confirm Correction Request'}
                </Button>
                <Button variant="outline" onClick={() => { setReviewMode(null); setReviewReason(''); }}>Cancel</Button>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={reviewLoading} className="bg-green-600 hover:bg-green-700 text-white border-green-600" onClick={() => void handlePresidentAction('approved')}>Approve Aid</Button>
            <Button disabled={reviewLoading} className="bg-amber-500 hover:bg-amber-600 text-white border-amber-500" onClick={() => setReviewMode('correction')}>Request Correction</Button>
            <Button disabled={reviewLoading} className="bg-red-600 hover:bg-red-700 text-white border-red-600" onClick={() => setReviewMode('reject')}>Reject</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default FinanceAidDetailPage;

