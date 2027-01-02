import type { DocumentInput } from "../../types/document";

const LABELS: Record<DocumentInput["templateId"], string> = {
  meeting_minutes: "Minutes of Meeting",
  official_notes: "Official Notes",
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

export function renderTemplatePages(doc: DocumentInput): {
  label: string;
  pagesHtmlKey: string;
  blocksList: unknown[][];
} {
  return {
    label: LABELS[doc.templateId] || "Official Document",
    pagesHtmlKey: doc.templateId,
    blocksList: [[]],
  };
}
