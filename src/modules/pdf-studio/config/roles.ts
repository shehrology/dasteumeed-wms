import type { TemplateId } from "../types/document";

export type PdfStudioRole =
  | "president"
  | "information_secretary"
  | "chairman_committee"
  | "finance_officer"
  | "admin";

export interface RoleConfig {
  id: PdfStudioRole;
  label: string;
  urduLabel: string;
  description: string;
  templates: TemplateId[];
  canDownloadLetterhead: boolean;
}

export const TEMPLATE_LABELS: Record<TemplateId, string> = {
  official_notes: "Official Notes",
  meeting_minutes: "Minutes of Meeting",
  ration_slip: "Ration Receiving Slip",
  resignation_letter: "Resignation Letter",
  welcome_letter: "Welcome Letter – New Member",
  membership_application: "Membership Application Form",
  appointment_letter: "Appointment Letter",
  membership_confirmation: "Membership Confirmation Letter",
  experience_certificate: "Experience / Appreciation Certificate",
  meeting_attendance: "Meeting Attendance Sheet",
  warning_notice: "Warning / Notice Letter",
  donation_receipt: "Donation Acknowledgement Receipt",
  volunteer_certificate: "Volunteer Certificate",
};

export const ROLE_CONFIGS: RoleConfig[] = [
  {
    id: "president",
    label: "President",
    urduLabel: "صدر",
    description: "Appointments, confirmations, welcome letters, notices, certificates & blank letterhead.",
    templates: [
      "appointment_letter",
      "membership_confirmation",
      "welcome_letter",
      "warning_notice",
      "experience_certificate",
      "volunteer_certificate",
    ],
    canDownloadLetterhead: true,
  },
  {
    id: "information_secretary",
    label: "Information Secretary",
    urduLabel: "انفارمیشن سیکرٹری",
    description: "Official notes, minutes of meeting, attendance sheets, membership forms & resignations.",
    templates: [
      "official_notes",
      "meeting_minutes",
      "meeting_attendance",
      "membership_application",
      "resignation_letter",
    ],
    canDownloadLetterhead: false,
  },
  {
    id: "chairman_committee",
    label: "Chairman Committee",
    urduLabel: "چیئرمین کمیٹی",
    description: "Ration Receiving Slip (online filled PDF & 1-click blank manual PDF).",
    templates: ["ration_slip"],
    canDownloadLetterhead: false,
  },
  {
    id: "finance_officer",
    label: "Finance Officer",
    urduLabel: "فنانس آفیسر",
    description: "Donation Acknowledgement Receipt for verified digital donations.",
    templates: ["donation_receipt"],
    canDownloadLetterhead: false,
  },
  {
    id: "admin",
    label: "Administrator",
    urduLabel: "ایڈمن",
    description: "Full access to all 13 official templates and blank letterhead downloads.",
    templates: [
      "official_notes",
      "meeting_minutes",
      "ration_slip",
      "resignation_letter",
      "welcome_letter",
      "membership_application",
      "appointment_letter",
      "membership_confirmation",
      "experience_certificate",
      "meeting_attendance",
      "warning_notice",
      "donation_receipt",
      "volunteer_certificate",
    ],
    canDownloadLetterhead: true,
  },
];

export function getRoleConfig(role?: string | null): RoleConfig | null {
  if (!role) return null;
  return ROLE_CONFIGS.find((r) => r.id === role) ?? null;
}

export function isAuthorizedPdfRole(val?: string | null): val is PdfStudioRole {
  if (!val) return false;
  return ROLE_CONFIGS.some((r) => r.id === val);
}

