import { useState, useMemo, useEffect, useRef } from "react";
import { FileDown, Sparkles, Download, ChevronDown, FileText, Plus, Trash2, PenTool, ArrowLeft, Shield } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase/client";
import "./styles/tokens.css";
import "./styles/print-a4.css";
import { PaginatedPreview } from "./components/letterhead/PaginatedPreview";
import type { AttendanceStatus, DocumentInput, PaymentMethod, TemplateId } from "./types/document";
import { renderTemplatePages } from "./components/templates/registry";
import { RichTextEditor } from "./components/editor/RichTextEditor";
import { DeliveryPersonnelSelect } from "./components/ration/DeliveryPersonnelSelect";
import { downloadBlankLetterheadDocx, type PaperSize } from "./utils/letterheadDocx";
import { downloadBlankLetterheadPdf } from "./utils/letterheadPdf";
import { downloadDocumentPdf } from "./utils/documentPdf";
import type { SignatureProfile, PdfStudioAuditLogRow } from "./types/signature";
import { loadSignatureProfiles, loadUserSignatureProfiles, saveUserSignatureProfiles, loadAllSignatureProfilesForAdmin, loadPdfStudioAuditLogs, subscribePdfStudioRealtime, recordPdfStudioAuditLog } from "./utils/signatureStorage";
import { SignatureManagerModal } from "./components/signatures/SignatureManagerModal";
import { getRoleConfig, TEMPLATE_LABELS } from "./config/roles";
import { formatMeetingTime } from "./utils/formatter";

const PARTICIPANT_OPTIONS = [
  "President",
  "Finance Officer",
  "Information Secretary",
  "Social Media Manager",
  "Advisor",
  "Chairman Committee",
  "General Members",
];

const DEFAULT_RATION_HTML = `<p><strong>1.</strong> Atta – 20 Kilo &nbsp;&nbsp; <strong>2.</strong> Chawal – 3 Kilo &nbsp;&nbsp; <strong>3.</strong> Cheeni – 3 Kilo &nbsp;&nbsp; <strong>4.</strong> Daal Chana – 1 Kilo &nbsp;&nbsp; <strong>5.</strong> Daal Maash – 1 Kilo &nbsp;&nbsp; <strong>6.</strong> Daal Moong – 1 Kilo &nbsp;&nbsp; <strong>7.</strong> Lobia – 1 Kilo &nbsp;&nbsp; <strong>8.</strong> Namak – 1 Packet &nbsp;&nbsp; <strong>9.</strong> Chai – 500 Gram (Aadha Kilo) &nbsp;&nbsp; <strong>10.</strong> Mix Masala – 500 Gram (Aadha Kilo) &nbsp;&nbsp; <strong>11.</strong> Ghee – 4 Kilo &nbsp;&nbsp; <strong>12.</strong> Doodh – 250 Milliliter (Pao Wala Carton) &nbsp;&nbsp; <strong>13.</strong> Machis – 2 Dibbiyan</p>`;

const OFFICIAL_REF_STORAGE_KEY = "dasteumeed_official_ref_seq_v2";

function getOfficialRefNumber(seq: number): string {
  const year = new Date().getFullYear();
  return `DEU-OFF-${year}-${String(seq).padStart(2, "0")}`;
}

function loadOfficialRefSeq(): number {
  try {
    const raw = localStorage.getItem(OFFICIAL_REF_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 1;
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  } catch {
    return 1;
  }
}

function saveOfficialRefSeq(seq: number): void {
  try {
    localStorage.setItem(OFFICIAL_REF_STORAGE_KEY, String(seq));
  } catch {
    // Ignore storage errors
  }
}

const DEFAULT_DOCS: Record<TemplateId, DocumentInput> = {
  meeting_minutes: {
    templateId: "meeting_minutes",
    title: "Monthly Executive Committee Meeting — January 2027",
    date: "2027-01-01",
    referenceNo: "DEU-MOM-2027-01",
    meetingTime: "16:00",
    meetingLocation: "WhatsApp Call",
    selectedParticipants: [...PARTICIPANT_OPTIONS],
    customParticipants: "",
    agendaItems: [
      "Review of monthly ration distribution & deserving families list (Village Hund)",
      "Verification of digital donation records, reference numbers & closing balance",
      "Planning for upcoming month ration packages and volunteer assignments",
    ],
    rawText: "",
    contentHtml:
      "<p><strong>1. Ration Distribution Review:</strong> The committee reviewed last month's ration distribution across Village Hund. All beneficiary receiving slips were verified and archived.</p><p><strong>2. Financial Transparency:</strong> Finance Officer presented the digital-only donation ledger. Every rupee received was matched with its transaction reference number.</p><p><strong>3. Next Month Plan:</strong> The verification team will confirm any newly referred deserving families before the 10th of the month.</p>",
    decisions:
      "Approved the monthly ration budget and confirmed 100% digital-only donation verification for all incoming funds.",
    actionItems:
      "Finance Officer to share the updated monthly report by Jan 5; Verification Team to finalize new family assessments; Information Secretary to archive signed minutes.",
    nextMeeting: "January 15, 2027 at 04:00 PM PKT (WhatsApp Call)",
    presidentName: "Komail Ali Khan",
    secretaryName: "Danyal Siraj",
    includePresidentSignature: true,
    includeSecretarySignature: true,
    usePresidentDigitalSignature: true,
    useSecretaryDigitalSignature: true,
  },
  ration_slip: {
    templateId: "ration_slip",
    title: "Ration Receiving Slip",
    date: "2027-01-01",
    referenceNo: "DEU-RRS-2027-01",
    rawText: "",
    contentHtml: DEFAULT_RATION_HTML,
    recipientName: "",
    recipientPhone: "",
    recipientCnic: "",
    recipientAddress: "",
    representativeName: "",
    selectedDeliveryPersons: [],
  },
  official_notes: {
    templateId: "official_notes",
    title: "Official Administrative Circular",
    date: new Date().toISOString().slice(0, 10),
    referenceNo: getOfficialRefNumber(loadOfficialRefSeq()),
    rawText: "",
    contentHtml:
      "<p>Dear Sir/Madam,</p><p>All office bearers and volunteers of Dast-e-Umeed Welfare are hereby informed that monthly ration distribution records and signed beneficiary receiving slips must be submitted for official archival within 48 hours of distribution.</p><ul><li>Ensure every donation is received strictly through approved digital accounts with verifiable transaction reference numbers.</li><li>Maintain complete beneficiary dignity and privacy in all communications and records.</li></ul><p>Regards,</p>",
    subject: "Monthly Ration Documentation & Digital Record Compliance",
    preparedBy: "Danyal Siraj",
    designation: "Information Secretary",
    approvedBy: "Komail Ali Khan",
    includePreparedBy: true,
    includeApprovedBy: true,
    usePreparedByDigitalSignature: true,
    useApprovedByDigitalSignature: true,
  },
  resignation_letter: {
    templateId: "resignation_letter",
    title: "Resignation Letter",
    date: "2027-01-01",
    referenceNo: "DEU-RSG-2027-01",
    rawText: "",
    subject: "Resignation from Organizational Position / Membership",
    memberName: "",
    fatherName: "",
    memberDesignation: "General Member",
    memberPhone: "",
    effectiveDate: "2027-01-31",
    resignationReason: "",
    additionalRemarks: "Submitted for record; formal acceptance remains subject to executive review.",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    preparedBy: "Danyal Siraj",
    preparedBySignatoryId: "sig-danyal-siraj",
    includePreparedBy: true,
    usePreparedByDigitalSignature: true,
    includeMemberSignature: true,
    includePresidentApprovalSignature: true,
    useMemberDigitalSignature: true,
    usePresidentApprovalDigitalSignature: true,
    contentHtml:
      "<p>Respected President and Executive Committee,</p><p>Please accept this letter as formal submission of my resignation from my position/membership with Dast-e-Umeed Welfare, effective from the date noted above.</p><p>I am grateful for the opportunity to contribute to the organization&apos;s welfare work and remain available to assist with a smooth handover of any pending responsibilities.</p><p>Sincerely,</p>",
  },
  welcome_letter: {
    templateId: "welcome_letter",
    title: "Welcome Letter – New Member",
    date: "2027-01-01",
    referenceNo: "DEU-WLC-2027-01",
    rawText: "",
    subject: "Welcome to Dast-e-Umeed Welfare",
    memberName: "",
    fatherName: "",
    memberDesignation: "General Member",
    memberPhone: "",
    membershipId: "",
    joiningDate: "2027-01-01",
    additionalRemarks: "",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    includePresidentApprovalSignature: true,
    usePresidentApprovalDigitalSignature: true,
    contentHtml:
      "<p>Dear Member,</p><p>On behalf of Dast-e-Umeed Welfare, we are pleased to welcome you as a member of our organization.</p><p>We appreciate your willingness to become part of our mission of serving humanity and supporting deserving individuals and families through our welfare initiatives.</p><p>We look forward to your cooperation, dedication and positive contribution towards our shared goals. Welcome to Dast-e-Umeed Welfare.</p><p>Regards,</p>",
  },
  membership_application: {
    templateId: "membership_application",
    title: "Membership Application Form",
    date: "2027-01-01",
    referenceNo: "DEU-MEM-2027-001",
    rawText: "",
    memberName: "",
    fatherName: "",
    dateOfBirth: "",
    memberPhone: "",
    whatsappNumber: "",
    completeAddress: "",
    occupation: "",
    education: "",
    membershipCategory: "General Member",
    joinReason: "I want to join Dast-e-Umeed Welfare to contribute my time and skills toward helping deserving families in our community with dignity, transparency, and compassion.",
    applicantDeclaration: "I declare that the above information is accurate and I agree to follow the rules of Dast-e-Umeed Welfare.",
    applicationStatus: "Pending",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    preparedBy: "Danyal Siraj",
    preparedBySignatoryId: "sig-danyal-siraj",
    approvedBy: "Komail Ali Khan",
    approvedBySignatoryId: "sig-komail-ali-khan",
    includePreparedBy: true,
    includeApprovedBy: true,
    usePreparedByDigitalSignature: true,
    useApprovedByDigitalSignature: true,
    includeMemberSignature: true,
    includePresidentApprovalSignature: true,
    contentHtml: "<p>Submitted for official review and approval by the management committee of Dast-e-Umeed Welfare.</p>",
  },
  appointment_letter: {
    templateId: "appointment_letter",
    title: "Appointment Letter",
    date: "2027-01-01",
    referenceNo: "DEU-APT-2027-001",
    rawText: "",
    memberName: "",
    fatherName: "",
    memberPhone: "",
    memberDesignation: "Volunteer Coordinator",
    departmentCommittee: "Field Operations",
    effectiveDate: "2027-01-01",
    responsibilitiesText: "Coordinate local welfare activities and maintain accurate documentation.",
    additionalTerms: "",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    includeMemberSignature: true,
    includePresidentApprovalSignature: true,
    contentHtml: "<p>We are pleased to appoint you to the position mentioned above at Dast-e-Umeed Welfare. We trust you will carry out your duties honestly, responsibly, and in accordance with the rules of the organization.</p><p>Thank you for stepping forward to serve deserving families with us. We look forward to working with you.</p>",
  },
  membership_confirmation: {
    templateId: "membership_confirmation",
    title: "Membership Confirmation Letter",
    date: "2027-01-01",
    referenceNo: "DEU-MCF-2027-001",
    rawText: "",
    memberName: "",
    fatherName: "",
    membershipId: "",
    membershipCategory: "General Member",
    memberPhone: "",
    completeAddress: "",
    approvalDate: "2027-01-01",
    effectiveDate: "2027-01-01",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    includePresidentApprovalSignature: true,
    contentHtml: "<p>This letter confirms that you are an active member of Dast-e-Umeed Welfare, as per the details recorded above.</p><p>We appreciate your support and look forward to your active role in our welfare efforts for deserving families.</p>",
  },
  experience_certificate: {
    templateId: "experience_certificate",
    title: "Experience / Appreciation Certificate",
    date: "2027-01-01",
    referenceNo: "DEU-CERT-2027-001",
    rawText: "",
    memberName: "",
    fatherName: "",
    memberDesignation: "Volunteer",
    servicePeriod: "2026–2027",
    certificateType: "Experience Certificate",
    serviceDescription: "",
    additionalRemarks: "",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    includeSecondarySignature: false,
    contentHtml: "<p>This certificate is proudly presented to the recipient in recognition of their valuable contribution, dedication and services to Dast-e-Umeed Welfare. We sincerely appreciate their commitment to serving humanity and supporting our welfare mission.</p>",
  },
  meeting_attendance: {
    templateId: "meeting_attendance",
    title: "Meeting Attendance Sheet",
    date: "2027-01-01",
    referenceNo: "DEU-ATT-2027-001",
    rawText: "",
    meetingTitle: "Meeting Attendance Sheet",
    meetingLocation: "Via WhatsApp",
    meetingTime: "16:00",
    meetingEndTime: "17:00",
    meetingType: "General Meeting",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    preparedBy: "Danyal Siraj",
    preparedBySignatoryId: "sig-danyal-siraj",
    approvedBy: "Komail Ali Khan",
    approvedBySignatoryId: "sig-komail-ali-khan",
    includePreparedBy: true,
    includeApprovedBy: true,
    usePreparedByDigitalSignature: true,
    useApprovedByDigitalSignature: true,
    attendanceRows: [
      { id: "att-1", name: "Tabassam Ji", designation: "Member", status: "Present", signatureNote: "" },
      { id: "att-2", name: "Hasnain", designation: "Finance Officer", status: "Present", signatureNote: "" },
      { id: "att-3", name: "Hammad Azhar", designation: "Social Media Manager", status: "Present", signatureNote: "" },
      { id: "att-4", name: "Ahmar Noor", designation: "Member", status: "Present", signatureNote: "" },
      { id: "att-5", name: "Faisal Khan", designation: "Advisor", status: "Present", signatureNote: "" },
      { id: "att-6", name: "Danyal Khan", designation: "Member", status: "Present", signatureNote: "" },
      { id: "att-7", name: "Shehryar Khan", designation: "Member", status: "Present", signatureNote: "" },
      { id: "att-8", name: "Danyal Siraj", designation: "Information Secretary", status: "Present", signatureNote: "" },
      { id: "att-9", name: "Komail Ali Khan", designation: "President", status: "Present", signatureNote: "" },
      { id: "att-10", name: "Shahbaz Yousafzai", designation: "Member", status: "Present", signatureNote: "" },
      { id: "att-11", name: "Shayan Ali Khan", designation: "Chairman Committee", status: "Present", signatureNote: "" },
    ],
    contentHtml: "<p>Official attendance record for Dast-e-Umeed Welfare.</p>",
  },
  warning_notice: {
    templateId: "warning_notice",
    title: "Warning / Notice Letter",
    date: "2027-01-01",
    referenceNo: "DEU-NOT-2027-001",
    rawText: "",
    memberName: "",
    recipientDesignation: "",
    subject: "Official Administrative Notice",
    noticeType: "General Notice",
    noticeReason: "",
    requiredAction: "",
    responseDeadline: "",
    additionalRemarks: "",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    contentHtml: "<p>Please consider this notice in a constructive spirit to maintain organizational standards at Dast-e-Umeed Welfare.</p>",
  },
  donation_receipt: {
    templateId: "donation_receipt",
    title: "Donation Acknowledgement Receipt",
    date: "2027-01-01",
    referenceNo: "DEU-DON-2027-001",
    rawText: "",
    donorName: "",
    memberPhone: "",
    donationAmount: "",
    amountInWords: "",
    paymentMethod: "Bank Transfer",
    transactionRef: "",
    donationPurpose: "Ration & Welfare Support",
    additionalRemarks: "",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    contentHtml: "<p>Thank you for your generous contribution to Dast-e-Umeed Welfare. Your support helps us deliver dignified ration and household assistance to deserving families in Village Hund and surrounding areas.</p><p><strong>Transparency Note:</strong> This donation is recorded under the receipt reference number above. Final verification follows our official cashless finance ledger.</p><p>JazakAllah Khair for your support. May Allah accept your charity and bless you.</p>",
  },
  volunteer_certificate: {
    templateId: "volunteer_certificate",
    title: "Volunteer Certificate",
    date: "2027-01-01",
    referenceNo: "DEU-VOL-2027-001",
    rawText: "",
    memberName: "",
    fatherName: "",
    memberPhone: "",
    volunteerRole: "Field Volunteer",
    servicePeriod: "2026–2027",
    activityInitiative: "Ration Distribution",
    contributionSummary: "",
    additionalRemarks: "",
    presidentName: "Komail Ali Khan",
    presidentSignatoryId: "sig-komail-ali-khan",
    includeSecondarySignature: false,
    contentHtml: "<p>This certificate is presented to the volunteer in recognition of their valuable volunteer services, dedication and commitment to Dast-e-Umeed Welfare. We sincerely appreciate their efforts and contribution towards serving humanity.</p>",
  },
};

const TEMPLATE_SLUGS: Record<TemplateId, string> = {
  official_notes: "official-notes",
  meeting_minutes: "minutes-of-meeting",
  ration_slip: "ration-receiving-slip",
  resignation_letter: "resignation-letter",
  welcome_letter: "welcome-letter",
  membership_application: "membership-application",
  appointment_letter: "appointment-letter",
  membership_confirmation: "membership-confirmation",
  experience_certificate: "experience-certificate",
  meeting_attendance: "meeting-attendance",
  warning_notice: "warning-notice",
  donation_receipt: "donation-receipt",
  volunteer_certificate: "volunteer-certificate",
};

const NOTICE_TYPE_PRESETS: Record<
  "General Notice" | "Official Warning" | "Explanation Required" | "Administrative Reminder" | "Final Warning",
  { subject: string; contentHtml: string }
> = {
  "General Notice": {
    subject: "General Notice",
    contentHtml:
      "<p>Respected Member,</p><p>This is a general notice from Dast-e-Umeed Welfare regarding organizational coordination and record accuracy. Please review the details noted above and share any relevant updates with the administration.</p><p>We appreciate your cooperation in upholding our shared welfare standards.</p>",
  },
  "Official Warning": {
    subject: "Official Warning",
    contentHtml:
      "<p>Respected Member,</p><p>Please treat this letter as an official warning concerning the matter referenced above. Consistent adherence to Dast-e-Umeed Welfare guidelines, transparency rules, and assigned duties is essential for smooth operations.</p><p>No automatic penalty has been applied at this stage; please address the points noted below within the specified timeframe.</p>",
  },
  "Explanation Required": {
    subject: "Explanation Required",
    contentHtml:
      "<p>Respected Member,</p><p>Your written explanation is requested regarding the matter outlined above so that the committee can complete its review with full context.</p><p>Please submit your response along with any supporting details on or before the deadline mentioned above.</p>",
  },
  "Administrative Reminder": {
    subject: "Administrative Reminder",
    contentHtml:
      "<p>Respected Member,</p><p>This is a polite administrative reminder from Dast-e-Umeed Welfare to ensure timely completion of pending documentation, reporting, or handover items.</p><p>Thank you for your continued support and timely response.</p>",
  },
  "Final Warning": {
    subject: "Final Warning",
    contentHtml:
      "<p>Respected Member,</p><p>This letter serves as a final warning regarding the unresolved matter referenced above. Please treat this communication with urgency and complete the required action before the stated deadline.</p><p>Any further review will follow formal organizational procedures and governance rules.</p>",
  },
};

function amountToWords(rawAmount?: string): string {
  if (!rawAmount) return "";
  const cleaned = rawAmount.replace(/,/g, "").trim();
  const num = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(num) || num < 0) return "";
  if (num === 0) return "Zero Rupees Only";

  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
  const teens = [
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen",
    "Sixteen", "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const underThousand = (n: number): string => {
    let out = "";
    if (n >= 100) {
      out += ones[Math.floor(n / 100)] + " Hundred ";
      n %= 100;
    }
    if (n >= 20) {
      out += tens[Math.floor(n / 10)] + " ";
      n %= 10;
    }
    if (n >= 10) {
      out += teens[n - 10] + " ";
      n = 0;
    }
    if (n > 0) {
      out += ones[n] + " ";
    }
    return out.trim();
  };

  let remaining = num;
  const parts: string[] = [];
  if (remaining >= 10000000) {
    parts.push(underThousand(Math.floor(remaining / 10000000)) + " Crore");
    remaining %= 10000000;
  }
  if (remaining >= 100000) {
    parts.push(underThousand(Math.floor(remaining / 100000)) + " Lakh");
    remaining %= 100000;
  }
  if (remaining >= 1000) {
    parts.push(underThousand(Math.floor(remaining / 1000)) + " Thousand");
    remaining %= 1000;
  }
  if (remaining > 0) {
    parts.push(underThousand(remaining));
  }

  return `${parts.join(" ")} Rupees Only`;
}

const TEMPLATE_TITLES: Record<TemplateId, string> = {
  official_notes: "Official Notes — Dast-e-Umeed Welfare",
  meeting_minutes: "Minutes of Meeting — Dast-e-Umeed Welfare",
  ration_slip: "Ration Receiving Slip — Dast-e-Umeed Welfare",
  resignation_letter: "Resignation Letter — Dast-e-Umeed Welfare",
  welcome_letter: "Welcome Letter – New Member — Dast-e-Umeed Welfare",
  membership_application: "Membership Application Form",
  appointment_letter: "Appointment Letter — Dast-e-Umeed Welfare",
  membership_confirmation: "Membership Confirmation Letter",
  experience_certificate: "Experience / Appreciation Certificate — Dast-e-Umeed Welfare",
  meeting_attendance: "Meeting Attendance Sheet — Dast-e-Umeed Welfare",
  warning_notice: "Warning / Notice Letter — Dast-e-Umeed Welfare",
  donation_receipt: "Donation Acknowledgement Receipt — Dast-e-Umeed Welfare",
  volunteer_certificate: "Volunteer Certificate — Dast-e-Umeed Welfare",
};

function getCleanPath(): string {
  return window.location.pathname
    .replace(/^\/pdf-studio\/?/i, "")
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase();
}

function getTemplateFromPath(): TemplateId {
  const path = getCleanPath();
  if (path === "minutes-of-meeting") return "meeting_minutes";
  if (path === "ration-receiving-slip") return "ration_slip";
  if (path === "resignation-letter") return "resignation_letter";
  if (path === "welcome-letter") return "welcome_letter";
  if (path === "membership-application") return "membership_application";
  if (path === "appointment-letter") return "appointment_letter";
  if (path === "membership-confirmation") return "membership_confirmation";
  if (path === "experience-certificate") return "experience_certificate";
  if (path === "meeting-attendance") return "meeting_attendance";
  if (path === "warning-notice") return "warning_notice";
  if (path === "donation-receipt") return "donation_receipt";
  if (path === "volunteer-certificate") return "volunteer_certificate";
  return "official_notes";
}

function isDigitalSignaturePath(): boolean {
  return getCleanPath() === "digital-signatures";
}

export default function PdfStudioPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const selectedRole = profile?.status === "active" ? profile.role : null;
  const activeRoleConfig = getRoleConfig(selectedRole);

  const [activeTemplate, setActiveTemplate] = useState<TemplateId>(() => {
    const initial = getTemplateFromPath();
    if (activeRoleConfig && activeRoleConfig.templates.includes(initial)) {
      return initial;
    }
    return activeRoleConfig?.templates[0] ?? "official_notes";
  });
    const [docsByTemplate, setDocsByTemplate] = useState<Record<TemplateId, DocumentInput>>(DEFAULT_DOCS);
  const [lhMenuOpen, setLhMenuOpen] = useState(false);
  const [downloadingType, setDownloadingType] = useState<string | null>(null);
  const [signatureProfiles, setSignatureProfiles] = useState<SignatureProfile[]>(() => loadSignatureProfiles(selectedRole || undefined));

  useEffect(() => {
    if (!activeRoleConfig) return;
    if (!activeRoleConfig.templates.includes(activeTemplate)) {
      setActiveTemplate(activeRoleConfig.templates[0]);
    }
  }, [activeRoleConfig, activeTemplate]);

  useEffect(() => {
    if (!user?.id || !selectedRole) return;
    let cancelled = false;
    const refresh = async () => {
      const profiles =
        selectedRole === "admin"
          ? await loadAllSignatureProfilesForAdmin()
          : await loadUserSignatureProfiles(user.id, selectedRole);
      if (!cancelled) setSignatureProfiles(profiles);
      if (selectedRole === "admin") {
        const logs = await loadPdfStudioAuditLogs(100);
        if (!cancelled) setAuditLogs(logs);
      }
    };
    void refresh();
    const unsub = subscribePdfStudioRealtime(() => {
      void refresh();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [user?.id, selectedRole]);
  const [sigModalOpen, setSigModalOpen] = useState<boolean>(() => isDigitalSignaturePath());
  const [pdfChoiceOpen, setPdfChoiceOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<PdfStudioAuditLogRow[]>([]);
  const isAdminUser = selectedRole === "admin";
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const menuRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const doc = docsByTemplate[activeTemplate];

  const updateCurrentDoc = (
    updater: Partial<DocumentInput> | ((prev: DocumentInput) => DocumentInput)
  ) => {
    setDocsByTemplate((all) => {
      const current = all[activeTemplate];
      const next = typeof updater === "function" ? updater(current) : { ...current, ...updater };
      return { ...all, [activeTemplate]: next };
    });
  };

  const rendered = useMemo(() => renderTemplatePages(doc), [doc]);

  useEffect(() => {
    const targetPath = sigModalOpen ? "/pdf-studio/digital-signatures" : `/pdf-studio/${TEMPLATE_SLUGS[activeTemplate]}`;
    if (window.location.pathname !== targetPath || window.location.hash) {
      window.history.replaceState(null, "", targetPath);
    }
    document.title = sigModalOpen
      ? "Digital Signatures — Dast-e-Umeed Welfare"
      : TEMPLATE_TITLES[activeTemplate];
  }, [activeTemplate, sigModalOpen]);

  useEffect(() => {
    const onPopState = () => {
      if (isDigitalSignaturePath()) {
        setSigModalOpen(true);
      } else {
        setSigModalOpen(false);
        const nextTpl = getTemplateFromPath();
        if (activeRoleConfig && activeRoleConfig.templates.includes(nextTpl)) {
          setActiveTemplate(nextTpl);
        } else if (activeRoleConfig) {
          setActiveTemplate(activeRoleConfig.templates[0]);
        }
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: Event) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setLhMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleClickOutside);
    return () => document.removeEventListener("pointerdown", handleClickOutside);
  }, []);

  const toggleParticipant = (role: string) => {
    updateCurrentDoc((prev) => {
      const current = prev.selectedParticipants || [];
      const next = current.includes(role)
        ? current.filter((r) => r !== role)
        : [...current, role];
      return { ...prev, selectedParticipants: next };
    });
  };

  const updateAgendaItem = (idx: number, val: string) => {
    updateCurrentDoc((prev) => {
      const items = [...(prev.agendaItems || [])];
      items[idx] = val;
      return { ...prev, agendaItems: items };
    });
  };

  const addAgendaItem = () => {
    updateCurrentDoc((prev) => ({ ...prev, agendaItems: [...(prev.agendaItems || []), ""] }));
  };

  const removeAgendaItem = (idx: number) => {
    updateCurrentDoc((prev) => ({
      ...prev,
      agendaItems: (prev.agendaItems || []).filter((_, i) => i !== idx),
    }));
  };

  const handleSaveSignatureProfiles = (next: SignatureProfile[]) => {
    setSignatureProfiles(next);
    if (user?.id && selectedRole) {
      void saveUserSignatureProfiles(user.id, selectedRole, next).catch((err) => {
        console.error(err);
        alert("Failed to save digital signature to server. Please try again.");
      });
    }
  };

  const verifyServerAction = async (action: "export_pdf" | "download_letterhead") => {
    const { data, error } = await supabase.functions.invoke("pdf-studio-verify-action", {
      body: {
        action,
        templateId: activeTemplate,
        referenceNo: doc.referenceNo || "",
      },
    });
    if (error || !data?.authorized) {
      throw new Error(error?.message || "Unauthorized action.");
    }
  };

  const executeDownloadPdf = async (includeSigs: boolean) => {
    if (downloadingType) return;
    const prevIncludeSigs = doc.includeDigitalSignatures;
    try {
      setDownloadingType("PDF");
      await verifyServerAction("export_pdf");
      updateCurrentDoc({ includeDigitalSignatures: includeSigs });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => window.setTimeout(resolve, 200)))
      );
      if (!previewRef.current) throw new Error("Document preview is not ready yet.");
      const safeRef = (doc.referenceNo || doc.date || "document").replace(/[^a-zA-Z0-9-_]/g, "-");
      await downloadDocumentPdf(previewRef.current, `Dast-e-Umeed-${activeTemplate}-${safeRef}.pdf`, activeTemplate);
      if (activeTemplate === "official_notes") {
        const nextSeq = loadOfficialRefSeq() + 1;
        saveOfficialRefSeq(nextSeq);
        updateCurrentDoc({ referenceNo: getOfficialRefNumber(nextSeq) });
      }
    } catch (err) {
      console.error(err);
      alert("PDF generate karne mein masla aaya. Dobara koshish karein.");
    } finally {
      updateCurrentDoc({ includeDigitalSignatures: prevIncludeSigs });
      setDownloadingType(null);
    }
  };

  const handleBlankPdf = async (size: PaperSize) => {
    setLhMenuOpen(false);
    try {
      setDownloadingType(`PDF (${size})`);
      await verifyServerAction("download_letterhead");
      await downloadBlankLetterheadPdf(size);
    } catch (err) {
      console.error(err);
      alert("PDF download mein masla aaya.");
    } finally {
      setDownloadingType(null);
    }
  };

  const handleBlankDocx = async (size: PaperSize) => {
    setLhMenuOpen(false);
    try {
      setDownloadingType(`DOCX (${size})`);
      await verifyServerAction("download_letterhead");
      await downloadBlankLetterheadDocx(size);
    } catch (err) {
      console.error(err);
      alert("DOCX download mein masla aaya.");
    } finally {
      setDownloadingType(null);
    }
  };

  if (!user || !selectedRole || !activeRoleConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-8 max-w-md w-full text-center">
          <Shield className="mx-auto h-12 w-12 text-red-500" />
          <h1 className="mt-4 text-lg font-bold text-gray-900">Access Denied</h1>
          <p className="mt-2 text-sm text-gray-600">
            Your account role does not have permission to access PDF Studio.
          </p>
          <button
            type="button"
            onClick={() => navigate("/dashboard", { replace: true })}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#065F46] text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#F3F4F6] text-gray-900 flex flex-col">
      {/* Top Bar */}
      <header className="no-print bg-[#065F46] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.png" alt="Logo" className="w-8 h-8 rounded bg-white p-0.5 object-contain" />
          <div>
            <h1 className="text-sm font-bold leading-tight">Dast-e-Umeed Welfare — PDF Studio</h1>
            <p className="text-[11px] text-emerald-100">Standalone Document Generator (Urdu RTL &amp; English LTR)</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => navigate(`/${selectedRole}/dashboard`)}
            className="flex items-center gap-1.5 bg-emerald-900/70 hover:bg-emerald-900 text-emerald-50 px-2.5 py-1.5 rounded text-xs font-semibold border border-emerald-400/40 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
          <span className="bg-emerald-950/50 text-emerald-100 px-2.5 py-1.5 rounded text-xs font-semibold border border-emerald-400/30">
            {activeRoleConfig.label}
          </span>
          <select
            value={activeTemplate}
            onChange={(e) => setActiveTemplate(e.target.value as TemplateId)}
            aria-label="Select Template"
            className="bg-white text-[#065F46] px-3 py-1.5 rounded text-xs font-semibold border border-emerald-200 cursor-pointer"
          >
            {activeRoleConfig.templates.map((tid) => (
              <option key={tid} value={tid}>
                {TEMPLATE_LABELS[tid]}
              </option>
            ))}
          </select>

          {activeRoleConfig.canDownloadLetterhead && (<div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setLhMenuOpen((o) => !o)}
              disabled={Boolean(downloadingType)}
              className="flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-900 text-white px-3 py-1.5 rounded text-xs font-semibold border border-emerald-500/40 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingType ? `Exporting...` : "Download Letterhead"}
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {lhMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white text-gray-800 rounded-lg shadow-xl border border-gray-200 py-1.5 z-50 text-xs">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  Simple Letterhead (PDF)
                </div>
                <button type="button" onClick={() => handleBlankPdf("A4")} className="w-full text-left px-3 py-2 hover:bg-[#ECFDF5] hover:text-[#065F46] flex items-center gap-2 cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> PDF — A4 Size
                </button>
                <button type="button" onClick={() => handleBlankPdf("Legal")} className="w-full text-left px-3 py-2 hover:bg-[#ECFDF5] hover:text-[#065F46] flex items-center gap-2 cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> PDF — Legal Size
                </button>
                <div className="my-1 border-t border-gray-100" />
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  MS Word (.docx)
                </div>
                <button type="button" onClick={() => handleBlankDocx("A4")} className="w-full text-left px-3 py-2 hover:bg-[#ECFDF5] hover:text-[#065F46] flex items-center gap-2 cursor-pointer">
                  <FileText className="w-3.5 h-3.5" /> Word (.docx) — A4 Size
                </button>
                <button type="button" onClick={() => handleBlankDocx("Legal")} className="w-full text-left px-3 py-2 hover:bg-[#ECFDF5] hover:text-[#065F46] flex items-center gap-2 cursor-pointer">
                  <FileText className="w-3.5 h-3.5" /> Word (.docx) — Legal Size
                </button>
              </div>
            )}
          </div>)}

          <button
            type="button"
            onClick={() => setSigModalOpen(true)}
            className="flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-900 text-white px-3 py-1.5 rounded text-xs font-semibold border border-emerald-400/40 cursor-pointer"
          >
            <PenTool className="w-3.5 h-3.5" />
            Add Digital Signature
          </button>

          <button
            type="button"
            onClick={() => { if (activeTemplate === "ration_slip") { void executeDownloadPdf(false); } else { setPdfChoiceOpen(true); } }}
            disabled={Boolean(downloadingType)}
            className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 px-3.5 py-1.5 rounded text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
          >
            <FileDown className="w-4 h-4" />
            {downloadingType === "PDF" ? "Generating PDF..." : "Generate / Download PDF"}
          </button>
        </div>
      </header>

      {/* Mobile View Switcher (Phones & Tablets < 1024px) */}
      <div className="no-print lg:hidden bg-white border-b border-gray-200 px-3 py-2 sticky top-0 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setMobileTab("edit")}
          className={`flex-1 py-2 rounded text-xs font-bold transition cursor-pointer ${
            mobileTab === "edit"
              ? "bg-[#065F46] text-white shadow-sm"
              : "bg-gray-100 text-gray-700"
          }`}
        >
          Edit Document
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("preview")}
          className={`flex-1 py-2 rounded text-xs font-bold transition cursor-pointer ${
            mobileTab === "preview"
              ? "bg-[#065F46] text-white shadow-sm"
              : "bg-gray-100 text-gray-700"
          }`}
        >
          Live A4 Preview
        </button>
      </div>

      {/* 2-Pane Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-4">
        {/* Left Editor */}
        <section
          className={`no-print lg:col-span-5 bg-white rounded-lg border p-3.5 sm:p-4 space-y-3 lg:overflow-y-auto lg:max-h-[calc(100dvh-136px)] ${
            mobileTab === "edit" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex items-center justify-between border-b pb-2">
            <h2 className="text-sm font-bold text-[#065F46] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> {rendered.label}
            </h2>
          </div>

          {/* Date & Reference No */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-gray-500 mb-0.5">
                {activeTemplate === "ration_slip" ? "Receiving Date / تاریخ وصولی" : "Date"}
              </label>
              <input
                type="date"
                value={doc.date}
                onChange={(e) => updateCurrentDoc({ date: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-gray-500 mb-0.5">
                {activeTemplate === "ration_slip" ? "Slip Reference No. / رسید نمبر" : "Reference No."}
              </label>
              <input
                type="text"
                placeholder="e.g. DEU-2027-01"
                value={doc.referenceNo || ""}
                onChange={(e) => updateCurrentDoc({ referenceNo: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* MINUTES OF MEETING FIELDS */}
          {activeTemplate === "meeting_minutes" && (
            <div className="space-y-2.5">
              <input
                type="text"
                placeholder="Meeting Title"
                value={doc.title}
                onChange={(e) => updateCurrentDoc({ title: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-gray-500 mb-0.5">
                    Meeting Time ({formatMeetingTime(doc.meetingTime)})
                  </label>
                  <input
                    type="time"
                    value={doc.meetingTime || "16:00"}
                    onChange={(e) => updateCurrentDoc({ meetingTime: e.target.value })}
                    className="w-full border rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-gray-500 mb-0.5">
                    Venue / Platform
                  </label>
                  <input
                    type="text"
                    list="venue-presets"
                    placeholder="Physical, WhatsApp, Zoom..."
                    value={doc.meetingLocation || ""}
                    onChange={(e) => updateCurrentDoc({ meetingLocation: e.target.value })}
                    className="w-full border rounded px-2.5 py-1.5 text-xs"
                  />
                  <datalist id="venue-presets">
                    <option value="WhatsApp Call" />
                    <option value="Village Hund, Swabi" />
                    <option value="Google Meet" />
                    <option value="Zoom Meeting" />
                  </datalist>
                </div>
              </div>

              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <p className="text-[11px] font-semibold text-gray-700">
                  Participants (Uncheck anyone who did not attend)
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {PARTICIPANT_OPTIONS.map((role) => {
                    const checked = (doc.selectedParticipants || []).includes(role);
                    return (
                      <label key={role} className="flex items-center gap-1.5 text-xs cursor-pointer bg-white px-2 py-1 rounded border">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParticipant(role)}
                          className="accent-[#065F46]"
                        />
                        {role}
                      </label>
                    );
                  })}
                </div>
                <input
                  type="text"
                  placeholder="Other / Custom Participants (comma separated)"
                  value={doc.customParticipants || ""}
                  onChange={(e) => updateCurrentDoc({ customParticipants: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                />
              </div>

              <div className="border rounded p-2.5 bg-gray-50/70 space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-gray-700">Meeting Agenda Points</p>
                  <button
                    type="button"
                    onClick={addAgendaItem}
                    className="flex items-center gap-1 text-[11px] font-semibold text-[#065F46] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Point
                  </button>
                </div>
                {(doc.agendaItems || []).map((item, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-gray-500 w-4">{idx + 1}.</span>
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => updateAgendaItem(idx, e.target.value)}
                      placeholder={`Agenda point ${idx + 1}`}
                      className="flex-1 border rounded px-2 py-1 text-xs bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => removeAgendaItem(idx)}
                      className="text-gray-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* OFFICIAL NOTES FIELDS */}
          {activeTemplate === "official_notes" && (
            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Subject</label>
                <input
                  type="text"
                  placeholder="Subject / موضوع"
                  value={doc.subject || ""}
                  onChange={(e) => updateCurrentDoc({ subject: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          {/* RATION RECEIVING SLIP FIELDS */}
          {activeTemplate === "ration_slip" && (
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Beneficiary Name / راشن وصول کرنے والے کا نام"
                value={doc.recipientName || ""}
                onChange={(e) => updateCurrentDoc({ recipientName: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
                            <input
                type="text"
                placeholder="Mobile Number / موبائل نمبر"
                value={doc.recipientPhone || ""}
                onChange={(e) => updateCurrentDoc({ recipientPhone: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="CNIC No. / شناختی کارڈ نمبر (e.g. 16202-1234567-1)"
                value={doc.recipientCnic || ""}
                onChange={(e) => updateCurrentDoc({ recipientCnic: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="Complete Address / مکمل پتہ"
                value={doc.recipientAddress || ""}
                onChange={(e) => updateCurrentDoc({ recipientAddress: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
            </div>
          )}

          {/* RESIGNATION LETTER FIELDS */}
          {activeTemplate === "resignation_letter" && (
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Subject"
                value={doc.subject || ""}
                onChange={(e) => updateCurrentDoc({ subject: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Member Full Name *"
                  value={doc.memberName || ""}
                  onChange={(e) => updateCurrentDoc({ memberName: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Father's Name (optional)"
                  value={doc.fatherName || ""}
                  onChange={(e) => updateCurrentDoc({ fatherName: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Designation"
                  value={doc.memberDesignation || ""}
                  onChange={(e) => updateCurrentDoc({ memberDesignation: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Mobile Number (optional)"
                  value={doc.memberPhone || ""}
                  onChange={(e) => updateCurrentDoc({ memberPhone: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Effective Resignation Date</label>
                  <input
                    type="date"
                    value={doc.effectiveDate || ""}
                    onChange={(e) => updateCurrentDoc({ effectiveDate: e.target.value })}
                    className="w-full border rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Reason (optional)</label>
                  <input
                    type="text"
                    placeholder="Reason for Resignation"
                    value={doc.resignationReason || ""}
                    onChange={(e) => updateCurrentDoc({ resignationReason: e.target.value })}
                    className="w-full border rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="Additional Remarks (optional)"
                value={doc.additionalRemarks || ""}
                onChange={(e) => updateCurrentDoc({ additionalRemarks: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
            </div>
          )}

          {/* WELCOME LETTER – NEW MEMBER FIELDS */}
          {activeTemplate === "welcome_letter" && (
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Subject"
                value={doc.subject || ""}
                onChange={(e) => updateCurrentDoc({ subject: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Member Full Name *"
                  value={doc.memberName || ""}
                  onChange={(e) => updateCurrentDoc({ memberName: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Father's Name (optional)"
                  value={doc.fatherName || ""}
                  onChange={(e) => updateCurrentDoc({ fatherName: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Designation / Membership Category"
                  value={doc.memberDesignation || ""}
                  onChange={(e) => updateCurrentDoc({ memberDesignation: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Mobile Number (optional)"
                  value={doc.memberPhone || ""}
                  onChange={(e) => updateCurrentDoc({ memberPhone: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Membership ID (optional)"
                  value={doc.membershipId || ""}
                  onChange={(e) => updateCurrentDoc({ membershipId: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
                <div>
                  <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Joining Date</label>
                  <input
                    type="date"
                    value={doc.joiningDate || ""}
                    onChange={(e) => updateCurrentDoc({ joiningDate: e.target.value })}
                    className="w-full border rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTemplate === "appointment_letter" && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Appointee Full Name *" value={doc.memberName || ""} onChange={(e) => updateCurrentDoc({ memberName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Father's Name (optional)" value={doc.fatherName || ""} onChange={(e) => updateCurrentDoc({ fatherName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Designation *" value={doc.memberDesignation || ""} onChange={(e) => updateCurrentDoc({ memberDesignation: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Mobile Number (optional)" value={doc.memberPhone || ""} onChange={(e) => updateCurrentDoc({ memberPhone: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Department / Committee" value={doc.departmentCommittee || ""} onChange={(e) => updateCurrentDoc({ departmentCommittee: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="date" value={doc.effectiveDate || ""} onChange={(e) => updateCurrentDoc({ effectiveDate: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <input type="text" placeholder="Responsibilities / Duties" value={doc.responsibilitiesText || ""} onChange={(e) => updateCurrentDoc({ responsibilitiesText: e.target.value })} className="w-full border rounded px-2.5 py-1.5 text-xs" />
              <input type="text" placeholder="Additional Terms (optional)" value={doc.additionalTerms || ""} onChange={(e) => updateCurrentDoc({ additionalTerms: e.target.value })} className="w-full border rounded px-2.5 py-1.5 text-xs" />
            </div>
          )}

          {activeTemplate === "membership_confirmation" && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Member Full Name *" value={doc.memberName || ""} onChange={(e) => updateCurrentDoc({ memberName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Father's Name (optional)" value={doc.fatherName || ""} onChange={(e) => updateCurrentDoc({ fatherName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Membership ID *" value={doc.membershipId || ""} onChange={(e) => updateCurrentDoc({ membershipId: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <select value={doc.membershipCategory || "General Member"} onChange={(e) => updateCurrentDoc({ membershipCategory: e.target.value as DocumentInput["membershipCategory"] })} className="border rounded px-2.5 py-1.5 text-xs bg-white">
                  <option value="General Member">General Member</option>
                  <option value="Volunteer">Volunteer</option>
                  <option value="Advisory Member">Advisory Member</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Mobile Number (optional)" value={doc.memberPhone || ""} onChange={(e) => updateCurrentDoc({ memberPhone: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Complete Address (optional)" value={doc.completeAddress || ""} onChange={(e) => updateCurrentDoc({ completeAddress: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Approval Date</label>
                  <input type="date" value={doc.approvalDate || ""} onChange={(e) => updateCurrentDoc({ approvalDate: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs w-full" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Effective Date</label>
                  <input type="date" value={doc.effectiveDate || ""} onChange={(e) => updateCurrentDoc({ effectiveDate: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs w-full" />
                </div>
              </div>
            </div>
          )}

          {activeTemplate === "warning_notice" && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Recipient Name *"
                  value={doc.memberName || ""}
                  onChange={(e) => updateCurrentDoc({ memberName: e.target.value })}
                  className="border rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Designation (optional)"
                  value={doc.recipientDesignation || ""}
                  onChange={(e) => updateCurrentDoc({ recipientDesignation: e.target.value })}
                  className="border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={doc.noticeType || "General Notice"}
                  onChange={(e) => {
                    const nextType = e.target.value as keyof typeof NOTICE_TYPE_PRESETS;
                    const preset = NOTICE_TYPE_PRESETS[nextType];
                    updateCurrentDoc({
                      noticeType: nextType,
                      subject: preset?.subject || doc.subject,
                      contentHtml: preset?.contentHtml || doc.contentHtml,
                    });
                  }}
                  className="border rounded px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="General Notice">General Notice</option>
                  <option value="Official Warning">Official Warning</option>
                  <option value="Explanation Required">Explanation Required</option>
                  <option value="Administrative Reminder">Administrative Reminder</option>
                  <option value="Final Warning">Final Warning</option>
                </select>
                <div>
                  <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Response Deadline</label>
                  <input
                    type="date"
                    value={doc.responseDeadline || ""}
                    onChange={(e) => updateCurrentDoc({ responseDeadline: e.target.value })}
                    className="w-full border rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="Required Action"
                value={doc.requiredAction || ""}
                onChange={(e) => updateCurrentDoc({ requiredAction: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
            </div>
          )}

          {activeTemplate === "experience_certificate" && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Recipient Full Name *" value={doc.memberName || ""} onChange={(e) => updateCurrentDoc({ memberName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Father's Name (optional)" value={doc.fatherName || ""} onChange={(e) => updateCurrentDoc({ fatherName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Designation / Role *" value={doc.memberDesignation || ""} onChange={(e) => updateCurrentDoc({ memberDesignation: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Service Period (optional)" value={doc.servicePeriod || ""} onChange={(e) => updateCurrentDoc({ servicePeriod: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <select value={doc.certificateType || "Experience Certificate"} onChange={(e) => updateCurrentDoc({ certificateType: e.target.value as DocumentInput["certificateType"] })} className="w-full border rounded px-2.5 py-1.5 text-xs bg-white">
                <option value="Experience Certificate">Experience Certificate</option>
                <option value="Appreciation Certificate">Appreciation Certificate</option>
              </select>
              <input type="text" placeholder="Description of Services (optional)" value={doc.serviceDescription || ""} onChange={(e) => updateCurrentDoc({ serviceDescription: e.target.value })} className="w-full border rounded px-2.5 py-1.5 text-xs" />
              <input type="text" placeholder="Additional Remarks (optional)" value={doc.additionalRemarks || ""} onChange={(e) => updateCurrentDoc({ additionalRemarks: e.target.value })} className="w-full border rounded px-2.5 py-1.5 text-xs" />
            </div>
          )}

          {activeTemplate === "volunteer_certificate" && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Volunteer Name *" value={doc.memberName || ""} onChange={(e) => updateCurrentDoc({ memberName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Father's Name (optional)" value={doc.fatherName || ""} onChange={(e) => updateCurrentDoc({ fatherName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Volunteer Role *" value={doc.volunteerRole || ""} onChange={(e) => updateCurrentDoc({ volunteerRole: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Mobile Number (optional)" value={doc.memberPhone || ""} onChange={(e) => updateCurrentDoc({ memberPhone: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Service Period *" value={doc.servicePeriod || ""} onChange={(e) => updateCurrentDoc({ servicePeriod: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Initiative / Activity *" value={doc.activityInitiative || ""} onChange={(e) => updateCurrentDoc({ activityInitiative: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <input type="text" placeholder="Description of Contribution (optional)" value={doc.contributionSummary || ""} onChange={(e) => updateCurrentDoc({ contributionSummary: e.target.value })} className="w-full border rounded px-2.5 py-1.5 text-xs" />
              <input type="text" placeholder="Additional Remarks (optional)" value={doc.additionalRemarks || ""} onChange={(e) => updateCurrentDoc({ additionalRemarks: e.target.value })} className="w-full border rounded px-2.5 py-1.5 text-xs" />
            </div>
          )}

          {activeTemplate === "donation_receipt" && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Donor Full Name *"
                  value={doc.donorName || ""}
                  onChange={(e) => updateCurrentDoc({ donorName: e.target.value })}
                  className="border rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Mobile Number (optional)"
                  value={doc.memberPhone || ""}
                  onChange={(e) => updateCurrentDoc({ memberPhone: e.target.value })}
                  className="border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Amount (e.g. 5000) *"
                  value={doc.donationAmount || ""}
                  onChange={(e) => {
                    const amt = e.target.value;
                    updateCurrentDoc({
                      donationAmount: amt,
                      amountInWords: amountToWords(amt),
                    });
                  }}
                  className="border rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Amount in Words (auto)"
                  value={doc.amountInWords || ""}
                  onChange={(e) => updateCurrentDoc({ amountInWords: e.target.value })}
                  className="border rounded px-2.5 py-1.5 text-xs bg-gray-50"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={doc.paymentMethod || "Bank Transfer"}
                  onChange={(e) => updateCurrentDoc({ paymentMethod: e.target.value as PaymentMethod })}
                  className="border rounded px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="JazzCash">JazzCash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  type="text"
                  placeholder="Transaction Ref. (optional)"
                  value={doc.transactionRef || ""}
                  onChange={(e) => updateCurrentDoc({ transactionRef: e.target.value })}
                  className="border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <input
                type="text"
                placeholder="Donation Purpose"
                value={doc.donationPurpose || "Ration & Welfare Support"}
                onChange={(e) => updateCurrentDoc({ donationPurpose: e.target.value })}
                className="w-full border rounded px-2.5 py-1.5 text-xs"
              />
            </div>
          )}

          {activeTemplate === "meeting_attendance" && (() => {
            const rows = doc.attendanceRows || [];
            const statuses: Array<"Present" | "Absent" | "Excused" | "Late"> = ["Present", "Absent", "Excused", "Late"];
            const setRowStatus = (id: string, status: "Present" | "Absent" | "Excused" | "Late") => {
              updateCurrentDoc({
                attendanceRows: rows.map((r) => (r.id === id ? { ...r, status } : r)),
              });
            };
            const availableForBucket = (bucket: "Present" | "Absent" | "Excused" | "Late") =>
              rows.filter((r) => r.name.trim() !== "" && r.status !== bucket);

            const parseMins = (t?: string) => {
              if (!t) return null;
              const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
              if (!m) return null;
              const hh = Number(m[1]);
              const mm = Number(m[2]);
              return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 ? hh * 60 + mm : null;
            };
            const startMins = parseMins(doc.meetingTime);
            const endMins = parseMins(doc.meetingEndTime);
            const durationMins = startMins !== null && endMins !== null ? endMins - startMins : null;
            const durationLabel =
              durationMins !== null && durationMins > 0
                ? [
                    Math.floor(durationMins / 60) > 0
                      ? `${Math.floor(durationMins / 60)} hr${Math.floor(durationMins / 60) > 1 ? "s" : ""}`
                      : "",
                    durationMins % 60 > 0 ? `${durationMins % 60} min` : "",
                  ]
                    .filter(Boolean)
                    .join(" ")
                : "";
            const invalidTimeRange = durationMins !== null && durationMins <= 0;

            return (
              <div className="space-y-2.5 border rounded p-2.5 bg-gray-50/70">
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Venue / Platform</label>
                      <input
                        type="text"
                        placeholder="Venue / Platform"
                        value={doc.meetingLocation || ""}
                        onChange={(e) => updateCurrentDoc({ meetingLocation: e.target.value })}
                        className="w-full border rounded px-2 py-1 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Meeting Type</label>
                      <select
                        value={doc.meetingType || "General Meeting"}
                        onChange={(e) => updateCurrentDoc({ meetingType: e.target.value })}
                        className="w-full border rounded px-2 py-1 text-xs bg-white"
                      >
                        <option value="General Meeting">General Meeting</option>
                        <option value="Annual Meeting">Annual Meeting</option>
                        <option value="Executive Meeting">Executive Meeting</option>
                        <option value="Emergency Meeting">Emergency Meeting</option>
                        <option value="Committee Meeting">Committee Meeting</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[10px] font-medium text-gray-500 mb-0.5">
                        From Time {doc.meetingTime ? `(${formatMeetingTime(doc.meetingTime).replace(/\s*PKT$/i, "")})` : ""}
                      </label>
                      <input
                        type="time"
                        value={doc.meetingTime || "16:00"}
                        onChange={(e) => updateCurrentDoc({ meetingTime: e.target.value })}
                        className="w-full border rounded px-2 py-1 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-gray-500 mb-0.5">
                        To Time {doc.meetingEndTime ? `(${formatMeetingTime(doc.meetingEndTime).replace(/\s*PKT$/i, "")})` : ""}
                      </label>
                      <input
                        type="time"
                        value={doc.meetingEndTime || ""}
                        onChange={(e) => updateCurrentDoc({ meetingEndTime: e.target.value })}
                        className="w-full border rounded px-2 py-1 text-xs bg-white"
                      />
                    </div>
                  </div>
                  {(durationLabel || invalidTimeRange) && (
                    <div
                      className={`text-[11px] px-2 py-1 rounded border ${
                        invalidTimeRange
                          ? "bg-amber-50 border-amber-300 text-amber-800"
                          : "bg-emerald-50 border-emerald-200 text-[#065F46] font-medium"
                      }`}
                    >
                      {invalidTimeRange
                        ? "To Time must be after From Time to calculate total duration."
                        : `Total Duration: ${durationLabel}`}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Attendance by Status ({rows.length} Total)</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateCurrentDoc({
                        attendanceRows: [
                          ...rows,
                          { id: "att-" + Date.now(), name: "", designation: "Member", status: "Present", signatureNote: "" },
                        ],
                      })
                    }
                    className="px-2 py-1 rounded bg-[#065F46] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    + Add Member
                  </button>
                </div>

                {statuses.map((bucket) => {
                  const bucketRows = rows.filter((r) => r.status === bucket);
                  const candidates = availableForBucket(bucket);
                  return (
                    <div key={bucket} className="border rounded bg-white p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#065F46]">
                          {bucket} ({bucketRows.length})
                        </span>
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) setRowStatus(e.target.value, bucket);
                          }}
                          className="border rounded px-1.5 py-0.5 text-[11px] bg-gray-50 max-w-[180px]"
                        >
                          <option value="">+ Select member for {bucket}</option>
                          {candidates.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.status})
                            </option>
                          ))}
                        </select>
                      </div>

                      {bucketRows.length === 0 ? (
                        <p className="text-[11px] text-gray-400">No members in {bucket}</p>
                      ) : (
                        <div className="space-y-1">
                          {bucketRows.map((r) => (
                            <div key={r.id} className="flex items-center justify-between gap-1.5 text-xs border-t pt-1">
                              <input
                                type="text"
                                placeholder="Member Name"
                                value={r.name}
                                onChange={(e) =>
                                  updateCurrentDoc({
                                    attendanceRows: rows.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)),
                                  })
                                }
                                className="flex-1 border rounded px-2 py-0.5 text-xs"
                              />
                              <select
                                value={r.status}
                                onChange={(e) => setRowStatus(r.id, e.target.value as AttendanceStatus)}
                                className="border rounded px-1.5 py-0.5 text-[11px] bg-white"
                              >
                                {statuses.map((s) => (
                                  <option key={s} value={s}>{s}</option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {activeTemplate === "membership_application" && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Full Name *" value={doc.memberName || ""} onChange={(e) => updateCurrentDoc({ memberName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
                <input type="text" placeholder="Father's Name *" value={doc.fatherName || ""} onChange={(e) => updateCurrentDoc({ fatherName: e.target.value })} className="border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-gray-500 mb-0.5">WhatsApp Number *</label>
                  <input type="text" placeholder="e.g. 0300-1234567" value={doc.whatsappNumber || ""} onChange={(e) => updateCurrentDoc({ whatsappNumber: e.target.value })} className="w-full border rounded px-2.5 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Membership Category</label>
                  <select value={doc.membershipCategory || "General Member"} onChange={(e) => updateCurrentDoc({ membershipCategory: e.target.value as DocumentInput["membershipCategory"] })} className="w-full border rounded px-2.5 py-1.5 text-xs bg-white">
                    <option value="General Member">General Member</option>
                    <option value="Volunteer">Volunteer</option>
                    <option value="Advisory Member">Advisory Member</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <input type="text" placeholder="Complete Address *" value={doc.completeAddress || ""} onChange={(e) => updateCurrentDoc({ completeAddress: e.target.value })} className="w-full border rounded px-2.5 py-1.5 text-xs" />
              <div>
                <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Why do you want to join Dast-e-Umeed Welfare?</label>
                <textarea
                  rows={2}
                  placeholder="Why do you want to join Dast-e-Umeed Welfare?"
                  value={doc.joinReason ?? "I want to join Dast-e-Umeed Welfare to contribute my time and skills toward helping deserving families in our community with dignity, transparency, and compassion."}
                  onChange={(e) => updateCurrentDoc({ joinReason: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs resize-none"
                />
              </div>
            </div>
          )}

          {/* Rich Text Editor (Keyed by activeTemplate so each template stays independent) */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              {activeTemplate === "ration_slip"
                ? "Ration Details / راشن کی تفصیلات (Rich Text)"
                : activeTemplate === "meeting_minutes"
                ? "Discussion & Decisions (Rich Text — Urdu & English)"
                : activeTemplate === "donation_receipt"
                ? "Donation Acknowledgement Message (Urdu & English)"
                : activeTemplate === "official_notes"
                ? "Official Note Content (Urdu & English)"
                : activeTemplate === "welcome_letter"
                ? "Welcome Message (Urdu & English)"
                : activeTemplate === "resignation_letter"
                ? "Resignation Letter Content (Urdu & English)"
                : activeTemplate === "appointment_letter"
                ? "Appointment Letter Content (Urdu & English)"
                : activeTemplate === "membership_confirmation"
                ? "Confirmation Message (Urdu & English)"
                : activeTemplate === "membership_application"
                ? "Application Notes / Declaration (Urdu & English)"
                : activeTemplate === "warning_notice"
                ? "Notice / Warning Message (Urdu & English)"
                : activeTemplate === "experience_certificate" || activeTemplate === "volunteer_certificate"
                ? "Certificate Text (Urdu & English)"
                : "Document Content (Urdu & English)"}
            </label>
            <RichTextEditor
              key={activeTemplate}
              value={doc.contentHtml}
              onChange={(html) => updateCurrentDoc({ contentHtml: html })}
              contentClassName={activeTemplate === "official_notes" ? "text-[16px]" : "text-xs"}
            />
          </div>

          {/* OFFICIAL NOTES: Prepared By & Approved By (Dynamic Active Signatories) */}
          {activeTemplate === "official_notes" && (
            <div className="space-y-2.5 pt-1">
              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-gray-700">Prepared By</p>
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-gray-600">
                    <input
                      type="checkbox"
                      checked={doc.includePreparedBy === false}
                      onChange={(e) => updateCurrentDoc({ includePreparedBy: !e.target.checked })}
                      className="accent-[#065F46]"
                    />
                    None (Hide)
                  </label>
                </div>

                {doc.includePreparedBy !== false && (
                  <>
                    <select
                      aria-label="Select Prepared By Signatory"
                      value={doc.preparedBySignatoryId || "sig-danyal-siraj"}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          includePreparedBy: true,
                          preparedBySignatoryId: e.target.value,
                          preparedBy: chosen?.fullName || doc.preparedBy,
                          designation: chosen?.designation || doc.designation,
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      {signatureProfiles
                        .filter((p) => p.isActive || p.id === (doc.preparedBySignatoryId || "sig-danyal-siraj"))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName}{p.designation ? ` – ${p.designation}` : ""}{!p.isActive ? " (Inactive)" : ""}
                          </option>
                        ))}
                    </select>

                    <div className="flex flex-wrap gap-3 pl-1 text-[11px] text-gray-700">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="off-prep-sig"
                          checked={doc.usePreparedByDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ usePreparedByDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="off-prep-sig"
                          checked={doc.usePreparedByDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ usePreparedByDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>

              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-gray-700">Approved By</p>
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-gray-600">
                    <input
                      type="checkbox"
                      checked={doc.includeApprovedBy === false}
                      onChange={(e) => updateCurrentDoc({ includeApprovedBy: !e.target.checked })}
                      className="accent-[#065F46]"
                    />
                    None (Hide)
                  </label>
                </div>

                {doc.includeApprovedBy !== false && (
                  <>
                    <select
                      aria-label="Select Approved By Signatory"
                      value={doc.approvedBySignatoryId || "sig-komail-ali-khan"}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          includeApprovedBy: true,
                          approvedBySignatoryId: e.target.value,
                          approvedBy: chosen?.fullName || doc.approvedBy,
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      {signatureProfiles
                        .filter((p) => p.isActive || p.id === (doc.approvedBySignatoryId || "sig-komail-ali-khan"))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName}{p.designation ? ` – ${p.designation}` : ""}{!p.isActive ? " (Inactive)" : ""}
                          </option>
                        ))}
                    </select>

                    <div className="flex flex-wrap gap-3 pl-1 text-[11px] text-gray-700">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="off-app-sig"
                          checked={doc.useApprovedByDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ useApprovedByDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="off-app-sig"
                          checked={doc.useApprovedByDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ useApprovedByDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>
              {/* Additional Signatories (Unchecked by default; shown in Official Notes only when checked) */}
              {signatureProfiles.some(
                (p) =>
                  p.id !== "sig-danyal-siraj" &&
                  p.id !== "sig-komail-ali-khan" &&
                  (p.isActive || (doc.extraSignatoryIds || []).includes(p.id))
              ) && (
                <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                  <p className="text-[11px] font-semibold text-gray-700">
                    Signatures to Include
                  </p>
                  {signatureProfiles
                    .filter(
                      (p) =>
                        p.id !== "sig-danyal-siraj" &&
                        p.id !== "sig-komail-ali-khan" &&
                        (p.isActive || (doc.extraSignatoryIds || []).includes(p.id))
                    )
                    .map((extra) => {
                      const isSelected = (doc.extraSignatoryIds || []).includes(extra.id);
                      const useDigital = doc.extraSignatoryDigitalMap?.[extra.id] !== false;
                      return (
                        <div key={extra.id} className="bg-white rounded border p-2 space-y-1.5">
                          <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                const prev = doc.extraSignatoryIds || [];
                                const nextIds = e.target.checked
                                  ? [...prev, extra.id]
                                  : prev.filter((id) => id !== extra.id);
                                updateCurrentDoc({ extraSignatoryIds: nextIds });
                              }}
                              className="accent-[#065F46]"
                            />
                            {extra.designation ? `${extra.designation} – ` : ""}
                            {extra.fullName}
                          </label>
                          {isSelected && (
                            <div className="flex flex-wrap gap-3 pl-5 text-[11px] text-gray-700">
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input
                                  type="radio"
                                  name={`off-extra-${extra.id}`}
                                  checked={useDigital}
                                  onChange={() =>
                                    updateCurrentDoc({
                                      extraSignatoryDigitalMap: {
                                        ...(doc.extraSignatoryDigitalMap || {}),
                                        [extra.id]: true,
                                      },
                                    })
                                  }
                                  className="accent-[#065F46]"
                                />
                                Include Digital Signature
                              </label>
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input
                                  type="radio"
                                  name={`off-extra-${extra.id}`}
                                  checked={!useDigital}
                                  onChange={() =>
                                    updateCurrentDoc({
                                      extraSignatoryDigitalMap: {
                                        ...(doc.extraSignatoryDigitalMap || {}),
                                        [extra.id]: false,
                                      },
                                    })
                                  }
                                  className="accent-[#065F46]"
                                />
                                Without Digital Signature
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* RESIGNATION LETTER SIGNATURES */}
          {activeTemplate === "resignation_letter" && (
            <div className="space-y-2.5 pt-1">
              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doc.includeMemberSignature !== false}
                    onChange={(e) => updateCurrentDoc({ includeMemberSignature: e.target.checked })}
                    className="accent-[#065F46]"
                  />
                  Resigning Member Signature
                </label>
                {doc.includeMemberSignature !== false && (
                  <>
                    <select
                      value={doc.memberSignatoryId || ""}
                      onChange={(e) => updateCurrentDoc({ memberSignatoryId: e.target.value })}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value="">Match by Member Name (Manual / Optional)</option>
                      {signatureProfiles.filter((p) => p.isActive).map((p) => (
                        <option key={p.id} value={p.id}>{p.fullName} – {p.designation}</option>
                      ))}
                    </select>
                    <div className="flex gap-3 text-[11px]">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="rsg-mem-sig"
                          checked={doc.useMemberDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ useMemberDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="rsg-mem-sig"
                          checked={doc.useMemberDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ useMemberDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>

              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doc.includePreparedBy !== false}
                    onChange={(e) => updateCurrentDoc({ includePreparedBy: e.target.checked })}
                    className="accent-[#065F46]"
                  />
                  Prepared By
                </label>
                {doc.includePreparedBy !== false && (
                  <>
                    <select
                      aria-label="Select Prepared By Signatory"
                      value={doc.preparedBySignatoryId || "sig-danyal-siraj"}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          includePreparedBy: true,
                          preparedBySignatoryId: e.target.value,
                          preparedBy: chosen?.fullName || doc.preparedBy,
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      {signatureProfiles
                        .filter((p) => p.isActive || p.id === (doc.preparedBySignatoryId || "sig-danyal-siraj"))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName}{p.designation ? ` – ${p.designation}` : ""}{!p.isActive ? " (Inactive)" : ""}
                          </option>
                        ))}
                    </select>
                    <div className="flex gap-3 text-[11px]">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="rsg-prep-sig"
                          checked={doc.usePreparedByDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ usePreparedByDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="rsg-prep-sig"
                          checked={doc.usePreparedByDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ usePreparedByDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>
              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doc.includePresidentApprovalSignature !== false}
                    onChange={(e) => updateCurrentDoc({ includePresidentApprovalSignature: e.target.checked })}
                    className="accent-[#065F46]"
                  />
                  President / Authorized Representative Acknowledgement
                </label>
                {doc.includePresidentApprovalSignature !== false && (
                  <>
                    <select
                      value={doc.presidentSignatoryId || "sig-komail-ali-khan"}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          presidentSignatoryId: e.target.value,
                          presidentName: chosen?.fullName || doc.presidentName,
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      {signatureProfiles.filter((p) => p.isActive).map((p) => (
                        <option key={p.id} value={p.id}>{p.fullName} – {p.designation}</option>
                      ))}
                    </select>
                    <div className="flex gap-3 text-[11px]">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="rsg-pres-sig"
                          checked={doc.usePresidentApprovalDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ usePresidentApprovalDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="rsg-pres-sig"
                          checked={doc.usePresidentApprovalDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ usePresidentApprovalDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* WELCOME LETTER SIGNATURES */}
          {activeTemplate === "welcome_letter" && (
            <div className="border rounded p-2.5 bg-gray-50/70 space-y-2 mt-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={doc.includePresidentApprovalSignature !== false}
                  onChange={(e) => updateCurrentDoc({ includePresidentApprovalSignature: e.target.checked })}
                  className="accent-[#065F46]"
                />
                President Signature
              </label>
              {doc.includePresidentApprovalSignature !== false && (
                <>
                  <select
                    value={doc.presidentSignatoryId || "sig-komail-ali-khan"}
                    onChange={(e) => {
                      const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                      updateCurrentDoc({
                        presidentSignatoryId: e.target.value,
                        presidentName: chosen?.fullName || doc.presidentName,
                      });
                    }}
                    className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                  >
                    {signatureProfiles.filter((p) => p.isActive).map((p) => (
                      <option key={p.id} value={p.id}>{p.fullName} – {p.designation}</option>
                    ))}
                  </select>
                  <div className="flex gap-3 text-[11px]">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="wlc-pres-sig"
                        checked={doc.usePresidentApprovalDigitalSignature !== false}
                        onChange={() => updateCurrentDoc({ usePresidentApprovalDigitalSignature: true })}
                        className="accent-[#065F46]"
                      />
                      Include Digital Signature
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="wlc-pres-sig"
                        checked={doc.usePresidentApprovalDigitalSignature === false}
                        onChange={() => updateCurrentDoc({ usePresidentApprovalDigitalSignature: false })}
                        className="accent-[#065F46]"
                      />
                      Without Digital Signature
                    </label>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTemplate === "membership_application" && (
            <div className="space-y-2.5 pt-1">
              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-gray-700">Prepared By</p>
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-gray-600">
                    <input
                      type="checkbox"
                      checked={doc.includePreparedBy === false}
                      onChange={(e) => updateCurrentDoc({ includePreparedBy: !e.target.checked })}
                      className="accent-[#065F46]"
                    />
                    None (Hide)
                  </label>
                </div>
                {doc.includePreparedBy !== false && (
                  <>
                    <select
                      aria-label="Select Prepared By Signatory"
                      value={doc.preparedBySignatoryId || "sig-danyal-siraj"}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          includePreparedBy: true,
                          preparedBySignatoryId: e.target.value,
                          preparedBy: chosen?.fullName || doc.preparedBy,
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      {signatureProfiles
                        .filter((p) => p.isActive || p.id === (doc.preparedBySignatoryId || "sig-danyal-siraj"))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName}{p.designation ? ` – ${p.designation}` : ""}{!p.isActive ? " (Inactive)" : ""}
                          </option>
                        ))}
                    </select>
                    <div className="flex flex-wrap gap-3 pl-1 text-[11px] text-gray-700">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input type="radio" name="mem-app-prep-sig" checked={doc.usePreparedByDigitalSignature !== false} onChange={() => updateCurrentDoc({ usePreparedByDigitalSignature: true })} className="accent-[#065F46]" />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input type="radio" name="mem-app-prep-sig" checked={doc.usePreparedByDigitalSignature === false} onChange={() => updateCurrentDoc({ usePreparedByDigitalSignature: false })} className="accent-[#065F46]" />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>

              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-gray-700">Approved By</p>
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-gray-600">
                    <input
                      type="checkbox"
                      checked={doc.includeApprovedBy === false}
                      onChange={(e) => updateCurrentDoc({ includeApprovedBy: !e.target.checked, includePresidentApprovalSignature: !e.target.checked })}
                      className="accent-[#065F46]"
                    />
                    None (Hide)
                  </label>
                </div>
                {doc.includeApprovedBy !== false && (
                  <>
                    <select
                      aria-label="Select Approved By Signatory"
                      value={doc.approvedBySignatoryId || doc.presidentSignatoryId || "sig-komail-ali-khan"}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          includeApprovedBy: true,
                          includePresidentApprovalSignature: true,
                          approvedBySignatoryId: e.target.value,
                          approvedBy: chosen?.fullName || doc.approvedBy,
                          presidentSignatoryId: e.target.value,
                          presidentName: chosen?.fullName || doc.presidentName,
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      {signatureProfiles
                        .filter((p) => p.isActive || p.id === (doc.approvedBySignatoryId || doc.presidentSignatoryId || "sig-komail-ali-khan"))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName}{p.designation ? ` – ${p.designation}` : ""}{!p.isActive ? " (Inactive)" : ""}
                          </option>
                        ))}
                    </select>
                    <div className="flex flex-wrap gap-3 pl-1 text-[11px] text-gray-700">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input type="radio" name="mem-app-app-sig" checked={(doc.useApprovedByDigitalSignature !== undefined ? doc.useApprovedByDigitalSignature : doc.usePresidentApprovalDigitalSignature !== false)} onChange={() => updateCurrentDoc({ useApprovedByDigitalSignature: true, usePresidentApprovalDigitalSignature: true })} className="accent-[#065F46]" />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input type="radio" name="mem-app-app-sig" checked={(doc.useApprovedByDigitalSignature !== undefined ? doc.useApprovedByDigitalSignature : doc.usePresidentApprovalDigitalSignature !== false) === false} onChange={() => updateCurrentDoc({ useApprovedByDigitalSignature: false, usePresidentApprovalDigitalSignature: false })} className="accent-[#065F46]" />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>

              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-gray-700">Applicant Signature</p>
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-gray-600">
                    <input
                      type="checkbox"
                      checked={doc.includeMemberSignature === false}
                      onChange={(e) => updateCurrentDoc({ includeMemberSignature: !e.target.checked })}
                      className="accent-[#065F46]"
                    />
                    None (Hide)
                  </label>
                </div>
                {doc.includeMemberSignature !== false && (
                  <>
                    <select
                      aria-label="Select Applicant Signatory"
                      value={doc.memberSignatoryId || ""}
                      onChange={(e) => updateCurrentDoc({ memberSignatoryId: e.target.value || undefined })}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value="">Manual Signature Line (Blank)</option>
                      {signatureProfiles
                        .filter((p) => p.isActive || p.id === doc.memberSignatoryId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName}{p.designation ? ` – ${p.designation}` : ""}{!p.isActive ? " (Inactive)" : ""}
                          </option>
                        ))}
                    </select>
                    <div className="flex flex-wrap gap-3 pl-1 text-[11px] text-gray-700">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input type="radio" name="mem-app-mem-sig" checked={doc.useMemberDigitalSignature !== false} onChange={() => updateCurrentDoc({ useMemberDigitalSignature: true })} className="accent-[#065F46]" />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input type="radio" name="mem-app-mem-sig" checked={doc.useMemberDigitalSignature === false} onChange={() => updateCurrentDoc({ useMemberDigitalSignature: false })} className="accent-[#065F46]" />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
          {activeTemplate === "appointment_letter" && (
            <div className="border rounded p-2.5 bg-gray-50/70 space-y-3 mt-1">
              <p className="text-[11px] font-semibold text-gray-700 uppercase tracking-wide">
                Signatories
              </p>

              {/* President / Authorized Representative */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doc.includePresidentApprovalSignature !== false}
                    onChange={(e) => updateCurrentDoc({ includePresidentApprovalSignature: e.target.checked })}
                    className="accent-[#065F46]"
                  />
                  President / Authorized Representative Signature
                </label>
                {doc.includePresidentApprovalSignature !== false && (
                  <>
                    <select
                      aria-label="Select President or Authorized Representative Signatory"
                      value={doc.presidentSignatoryId || "sig-komail-ali-khan"}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          presidentSignatoryId: e.target.value,
                          presidentName: chosen?.fullName || doc.presidentName,
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      {signatureProfiles.filter((p) => p.isActive).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.designation})
                        </option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-3 text-[11px]">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="apt-pres-sig"
                          checked={doc.usePresidentApprovalDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ usePresidentApprovalDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="apt-pres-sig"
                          checked={doc.usePresidentApprovalDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ usePresidentApprovalDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>

              {/* Appointed Member (Acceptance) */}
              <div className="space-y-2 border-t pt-2.5">
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doc.includeMemberSignature !== false}
                    onChange={(e) => updateCurrentDoc({ includeMemberSignature: e.target.checked })}
                    className="accent-[#065F46]"
                  />
                  Appointed Member (Acceptance) Signature
                </label>
                {doc.includeMemberSignature !== false && (
                  <>
                    <select
                      aria-label="Select Appointed Member Signatory"
                      value={doc.memberSignatoryId || ""}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          memberSignatoryId: e.target.value || undefined,
                          ...(chosen && !doc.memberName ? { memberName: chosen.fullName } : {}),
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value="">Manual Signature / Use Appointee Name</option>
                      {signatureProfiles.filter((p) => p.isActive).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.designation})
                        </option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-3 text-[11px]">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="apt-member-sig"
                          checked={doc.useMemberDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ useMemberDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="apt-member-sig"
                          checked={doc.useMemberDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ useMemberDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
          {activeTemplate === "meeting_attendance" && (
            <div className="space-y-2.5 pt-1">
              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-gray-700">Prepared By</p>
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-gray-600">
                    <input
                      type="checkbox"
                      checked={doc.includePreparedBy === false}
                      onChange={(e) => updateCurrentDoc({ includePreparedBy: !e.target.checked })}
                      className="accent-[#065F46]"
                    />
                    None (Hide)
                  </label>
                </div>

                {doc.includePreparedBy !== false && (
                  <>
                    <select
                      aria-label="Select Prepared By Signatory"
                      value={doc.preparedBySignatoryId || "sig-danyal-siraj"}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          includePreparedBy: true,
                          preparedBySignatoryId: e.target.value,
                          preparedBy: chosen?.fullName || doc.preparedBy,
                          designation: chosen?.designation || doc.designation,
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      {signatureProfiles
                        .filter((p) => p.isActive || p.id === (doc.preparedBySignatoryId || "sig-danyal-siraj"))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName}{p.designation ? ` – ${p.designation}` : ""}{!p.isActive ? " (Inactive)" : ""}
                          </option>
                        ))}
                    </select>

                    <div className="flex flex-wrap gap-3 pl-1 text-[11px] text-gray-700">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="att-prep-sig"
                          checked={doc.usePreparedByDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ usePreparedByDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="att-prep-sig"
                          checked={doc.usePreparedByDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ usePreparedByDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>

              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-gray-700">Approved By</p>
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-gray-600">
                    <input
                      type="checkbox"
                      checked={doc.includeApprovedBy === false}
                      onChange={(e) => updateCurrentDoc({ includeApprovedBy: !e.target.checked })}
                      className="accent-[#065F46]"
                    />
                    None (Hide)
                  </label>
                </div>

                {doc.includeApprovedBy !== false && (
                  <>
                    <select
                      aria-label="Select Approved By Signatory"
                      value={doc.approvedBySignatoryId || doc.presidentSignatoryId || "sig-komail-ali-khan"}
                      onChange={(e) => {
                        const chosen = signatureProfiles.find((p) => p.id === e.target.value);
                        updateCurrentDoc({
                          includeApprovedBy: true,
                          approvedBySignatoryId: e.target.value,
                          approvedBy: chosen?.fullName || doc.approvedBy,
                          presidentSignatoryId: e.target.value,
                          presidentName: chosen?.fullName || doc.presidentName,
                        });
                      }}
                      className="w-full border rounded px-2.5 py-1.5 text-xs bg-white"
                    >
                      {signatureProfiles
                        .filter((p) => p.isActive || p.id === (doc.approvedBySignatoryId || doc.presidentSignatoryId || "sig-komail-ali-khan"))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.fullName}{p.designation ? ` – ${p.designation}` : ""}{!p.isActive ? " (Inactive)" : ""}
                          </option>
                        ))}
                    </select>

                    <div className="flex flex-wrap gap-3 pl-1 text-[11px] text-gray-700">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="att-app-sig"
                          checked={doc.useApprovedByDigitalSignature !== undefined ? doc.useApprovedByDigitalSignature : doc.usePresidentApprovalDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ useApprovedByDigitalSignature: true, usePresidentApprovalDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="att-app-sig"
                          checked={(doc.useApprovedByDigitalSignature !== undefined ? doc.useApprovedByDigitalSignature : doc.usePresidentApprovalDigitalSignature !== false) === false}
                          onChange={() => updateCurrentDoc({ useApprovedByDigitalSignature: false, usePresidentApprovalDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
          {activeTemplate === "donation_receipt" && (
            <div className="space-y-2">
              <div className="border rounded-md p-2.5 bg-gray-50 space-y-2.5">
                <p className="text-[11px] font-semibold text-gray-700 uppercase tracking-wide">Signatories (Finance Officer &amp; President)</p>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-gray-800">
                      <input
                        type="checkbox"
                        checked={doc.includeSecondarySignature !== false}
                        onChange={(e) => updateCurrentDoc({ includeSecondarySignature: e.target.checked })}
                      />
                      Include Finance Officer
                    </label>
                    {doc.includeSecondarySignature !== false && (
                      <label className="flex items-center gap-1 text-[11px] text-gray-600">
                        <input
                          type="checkbox"
                          checked={doc.useSecondaryDigitalSignature !== false}
                          onChange={(e) => updateCurrentDoc({ useSecondaryDigitalSignature: e.target.checked })}
                        />
                        Digital Sig
                      </label>
                    )}
                  </div>
                  {doc.includeSecondarySignature !== false && (
                    <select
                      value={doc.secondarySignatoryId || ""}
                      onChange={(e) => updateCurrentDoc({ secondarySignatoryId: e.target.value || undefined })}
                      className="w-full border rounded px-2 py-1 text-xs bg-white"
                    >
                      <option value="">Auto-detect Finance Officer Signature</option>
                      {signatureProfiles.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.fullName} ({sp.designation})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="space-y-1.5 border-t pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-gray-800">
                      <input
                        type="checkbox"
                        checked={doc.includePresidentApprovalSignature !== false}
                        onChange={(e) => updateCurrentDoc({ includePresidentApprovalSignature: e.target.checked })}
                      />
                      Include President
                    </label>
                    {doc.includePresidentApprovalSignature !== false && (
                      <label className="flex items-center gap-1 text-[11px] text-gray-600">
                        <input
                          type="checkbox"
                          checked={doc.usePresidentApprovalDigitalSignature !== false}
                          onChange={(e) => updateCurrentDoc({ usePresidentApprovalDigitalSignature: e.target.checked })}
                        />
                        Digital Sig
                      </label>
                    )}
                  </div>
                  {doc.includePresidentApprovalSignature !== false && (
                    <select
                      value={doc.presidentSignatoryId || "sig-komail-ali-khan"}
                      onChange={(e) => updateCurrentDoc({ presidentSignatoryId: e.target.value })}
                      className="w-full border rounded px-2 py-1 text-xs bg-white"
                    >
                      {signatureProfiles.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.fullName} ({sp.designation})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>
          )}
          {/* RATION SLIP: Delivery Personnel */}
          {activeTemplate === "ration_slip" && (
            <div className="pt-1">
              <DeliveryPersonnelSelect
                selected={doc.selectedDeliveryPersons || []}
                onChange={(selectedDeliveryPersons) => updateCurrentDoc({ selectedDeliveryPersons })}
              />
            </div>
          )}

          {/* MINUTES OF MEETING: Summary & Per-Signatory Digital Signature Controls */}
          {activeTemplate === "meeting_minutes" && (
            <div className="space-y-2 pt-1">
              <div>
                <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Key Decisions</label>
                <input
                  type="text"
                  placeholder="Key Decisions (Optional summary)"
                  value={doc.decisions || ""}
                  onChange={(e) => updateCurrentDoc({ decisions: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Action Items &amp; Responsibilities</label>
                <input
                  type="text"
                  placeholder="Action Items & Responsibilities (Optional)"
                  value={doc.actionItems || ""}
                  onChange={(e) => updateCurrentDoc({ actionItems: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-500 mb-0.5">Next Meeting</label>
                <input
                  type="text"
                  placeholder="Next Meeting Date / Note (Optional)"
                  value={doc.nextMeeting || ""}
                  onChange={(e) => updateCurrentDoc({ nextMeeting: e.target.value })}
                  className="w-full border rounded px-2.5 py-1.5 text-xs"
                />
              </div>

              <div className="border rounded p-2.5 bg-gray-50/70 space-y-2 pt-2">
                <p className="text-[11px] font-semibold text-gray-700">
                  Signatures to Include
                </p>

                {/* President — Komail Ali Khan */}
                <div className="bg-white rounded border p-2 space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={doc.includePresidentSignature !== false}
                      onChange={(e) =>
                        updateCurrentDoc({ includePresidentSignature: e.target.checked })
                      }
                      className="accent-[#065F46]"
                    />
                    President – Komail Ali Khan
                  </label>
                  {doc.includePresidentSignature !== false && (
                    <div className="flex flex-wrap gap-3 pl-5 text-[11px] text-gray-700">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="mom-pres-sig"
                          checked={doc.usePresidentDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ usePresidentDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="mom-pres-sig"
                          checked={doc.usePresidentDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ usePresidentDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  )}
                </div>

                {/* Information Secretary — Danyal Siraj */}
                <div className="bg-white rounded border p-2 space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={doc.includeSecretarySignature !== false}
                      onChange={(e) =>
                        updateCurrentDoc({ includeSecretarySignature: e.target.checked })
                      }
                      className="accent-[#065F46]"
                    />
                    Information Secretary – Danyal Siraj
                  </label>
                  {doc.includeSecretarySignature !== false && (
                    <div className="flex flex-wrap gap-3 pl-5 text-[11px] text-gray-700">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="mom-sec-sig"
                          checked={doc.useSecretaryDigitalSignature !== false}
                          onChange={() => updateCurrentDoc({ useSecretaryDigitalSignature: true })}
                          className="accent-[#065F46]"
                        />
                        Include Digital Signature
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="mom-sec-sig"
                          checked={doc.useSecretaryDigitalSignature === false}
                          onChange={() => updateCurrentDoc({ useSecretaryDigitalSignature: false })}
                          className="accent-[#065F46]"
                        />
                        Without Digital Signature
                      </label>
                    </div>
                  )}
                </div>

                {/* Additional Future Signatories */}
                {signatureProfiles
                  .filter(
                    (p) =>
                      p.fullName.trim().toLowerCase() !== "komail ali khan" &&
                      p.fullName.trim().toLowerCase() !== "danyal siraj"
                  )
                  .map((extra) => {
                    const isSelected = (doc.extraSignatoryIds || []).includes(extra.id);
                    const useDigital = doc.extraSignatoryDigitalMap?.[extra.id] !== false;
                    return (
                      <div key={extra.id} className="bg-white rounded border p-2 space-y-1.5">
                        <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              const prev = doc.extraSignatoryIds || [];
                              const nextIds = e.target.checked
                                ? [...prev, extra.id]
                                : prev.filter((id) => id !== extra.id);
                              updateCurrentDoc({ extraSignatoryIds: nextIds });
                            }}
                            className="accent-[#065F46]"
                          />
                          {extra.designation} – {extra.fullName}
                        </label>
                        {isSelected && (
                          <div className="flex flex-wrap gap-3 pl-5 text-[11px] text-gray-700">
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="radio"
                                name={`mom-extra-${extra.id}`}
                                checked={useDigital}
                                onChange={() =>
                                  updateCurrentDoc({
                                    extraSignatoryDigitalMap: {
                                      ...(doc.extraSignatoryDigitalMap || {}),
                                      [extra.id]: true,
                                    },
                                  })
                                }
                                className="accent-[#065F46]"
                              />
                              Include Digital Signature
                            </label>
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="radio"
                                name={`mom-extra-${extra.id}`}
                                checked={!useDigital}
                                onChange={() =>
                                  updateCurrentDoc({
                                    extraSignatoryDigitalMap: {
                                      ...(doc.extraSignatoryDigitalMap || {}),
                                      [extra.id]: false,
                                    },
                                  })
                                }
                                className="accent-[#065F46]"
                              />
                              Without Digital Signature
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </section>

        {/* Right Live Preview */}
        <section className={`lg:col-span-7 flex flex-col items-center gap-3 lg:overflow-auto lg:max-h-[calc(100dvh-136px)] ${mobileTab === "preview" ? "relative" : "fixed -left-[99999px] top-0 opacity-0 pointer-events-none lg:static lg:opacity-100 lg:pointer-events-auto"}`}>
          <PaginatedPreview
            doc={doc}
            documentLabel={rendered.label}
            activeTemplate={activeTemplate}
            exportSourceRef={previewRef}
            signatureProfiles={signatureProfiles}
          />
        </section>
      </div>

      {/* App Footer */}
      <footer className="no-print bg-white border-t border-gray-200 px-5 py-2.5 text-[11px] text-gray-500 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://dasteumeedwelfare.pages.dev/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#065F46] hover:underline"
          >
            Dast-e-Umeed Welfare Management System
          </a>
          <span className="text-gray-300">|</span>
          <span className="bg-emerald-50 text-[#065F46] font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded">
            v1.0.0
          </span>
          <span className="text-gray-300">|</span>
          <span>Last Updated: 2027-01-01</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span>
            Developed by{" "}
            <a
              href="https://www.instagram.com/shehrology"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#065F46] hover:underline"
            >
              Shehryar Khan
            </a>
          </span>
          <span className="text-gray-300">|</span>
          <span>&copy; 2027 <a href="https://dasteumeedwelfare.pages.dev/" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#065F46] hover:underline">Dast-e-Umeed Welfare</a>. All Rights Reserved.</span>
        </div>
      </footer>

      <SignatureManagerModal
        isOpen={sigModalOpen}
        onClose={() => setSigModalOpen(false)}
        profiles={signatureProfiles}
        onSaveProfiles={handleSaveSignatureProfiles}
      />

      {pdfChoiceOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md border border-gray-200 overflow-hidden">
            <div className="px-5 py-3 bg-[#065F46] text-white">
              <h3 className="text-sm font-bold">
                Include Digital Signatures in PDF?
              </h3>
            </div>
            <div className="p-5 space-y-3 text-xs text-gray-700">
              <p>Choose whether to embed uploaded PNG signature images or leave blank lines for manual signing:</p>
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPdfChoiceOpen(false);
                    executeDownloadPdf(true);
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded border border-[#065F46] bg-emerald-50 hover:bg-emerald-100 font-semibold text-[#065F46] cursor-pointer"
                >
                  ✓ Yes – Include Digital Signatures
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPdfChoiceOpen(false);
                    executeDownloadPdf(false);
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded border border-gray-300 bg-white hover:bg-gray-50 font-semibold text-gray-800 cursor-pointer"
                >
                  No – Download Without Digital Signatures (Manual Signing)
                </button>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setPdfChoiceOpen(false)}
                  className="text-xs text-gray-500 hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




































