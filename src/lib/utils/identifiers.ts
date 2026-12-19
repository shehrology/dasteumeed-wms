export function formatMemberCode(sequenceNumber: number): string {
  const safeNum = Math.max(1, Math.floor(sequenceNumber));
  return `M-${String(safeNum).padStart(4, '0')}`;
}

export function displayMemberId(memberCode?: string | null, legacyCode?: string | null): string {
  if (memberCode && memberCode.trim()) return memberCode.trim();
  if (legacyCode && legacyCode.trim()) return `${legacyCode.trim()} (Legacy)`;
  return 'Unassigned';
}

export function buildStatementId(params: {
  typeCode: string;
  year: number;
  month: number;
  resubmissionSeq?: number;
}): string {
  const cleanType = params.typeCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'GEN';
  const mm = String(params.month).padStart(2, '0');
  const base = `STT-${cleanType}-${params.year}-${mm}`;
  if (params.resubmissionSeq && params.resubmissionSeq > 0) {
    return `${base}-R${params.resubmissionSeq}`;
  }
  return base;
}
