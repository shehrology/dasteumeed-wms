export type TemplateId =
  | "meeting_minutes"
  | "official_notes"
  | "ration_slip"
  | "resignation_letter"
  | "welcome_letter"
  | "membership_application"
  | "appointment_letter"
  | "membership_confirmation"
  | "experience_certificate"
  | "meeting_attendance"
  | "warning_notice"
  | "donation_receipt"
  | "volunteer_certificate";

export interface DeliveryPerson {
  id: string;
  name: string;
  fatherName: string;
  mobile: string;
}

export type AttendanceStatus = "Present" | "Absent" | "Excused" | "Late";

export interface AttendanceRow {
  id: string;
  name: string;
  designation: string;
  status: AttendanceStatus;
  signatureNote?: string;
}

export type MembershipCategory = "General Member" | "Volunteer" | "Advisory Member" | "Other";
export type ApplicationStatus = "Pending" | "Approved" | "Rejected";
export type CertificateKind = "Experience Certificate" | "Appreciation Certificate";
export type NoticeType =
  | "General Notice"
  | "Official Warning"
  | "Explanation Required"
  | "Administrative Reminder"
  | "Final Warning";
export type PaymentMethod = "JazzCash" | "Bank Transfer" | "Cash" | "Other";

export interface DocumentInput {
  templateId: TemplateId;
  title: string;
  date: string;
  referenceNo?: string;
  rawText: string;
  contentHtml: string;
  // Minutes of Meeting
  meetingTime?: string;
  meetingLocation?: string;
  selectedParticipants?: string[];
  customParticipants?: string;
  agendaItems?: string[];
  decisions?: string;
  actionItems?: string;
  nextMeeting?: string;
  presidentName?: string;
  secretaryName?: string;
  includePresidentSignature?: boolean;
  includeSecretarySignature?: boolean;
  // Official Notes
  subject?: string;
  preparedBy?: string;
  designation?: string;
  approvedBy?: string;
  salutation?: string;
  closing?: string;
  includePreparedBy?: boolean;
  includeApprovedBy?: boolean;
  preparedBySignatoryId?: string;
  approvedBySignatoryId?: string;
  includeDigitalSignatures?: boolean;
  extraSignatoryIds?: string[];
  usePresidentDigitalSignature?: boolean;
  useSecretaryDigitalSignature?: boolean;
  usePreparedByDigitalSignature?: boolean;
  useApprovedByDigitalSignature?: boolean;
  extraSignatoryDigitalMap?: Record<string, boolean>;
  // Ration Receiving Slip
  recipientName?: string;
  recipientPhone?: string;
  recipientCnic?: string;
  recipientAddress?: string;
  rationDetails?: string;
  representativeName?: string;
  selectedDeliveryPersons?: DeliveryPerson[];
  // Resignation Letter & Welcome Letter
  memberName?: string;
  fatherName?: string;
  memberDesignation?: string;
  memberPhone?: string;
  effectiveDate?: string;
  resignationReason?: string;
  membershipId?: string;
  joiningDate?: string;
  additionalRemarks?: string;
  presidentSignatoryId?: string;
  memberSignatoryId?: string;
  includeMemberSignature?: boolean;
  includePresidentApprovalSignature?: boolean;
  useMemberDigitalSignature?: boolean;
  usePresidentApprovalDigitalSignature?: boolean;
  // Membership Application Form
  dateOfBirth?: string;
  whatsappNumber?: string;
  completeAddress?: string;
  occupation?: string;
  education?: string;
  membershipCategory?: MembershipCategory;
  joinReason?: string;
  applicantDeclaration?: string;
  applicationStatus?: ApplicationStatus;
  // Appointment Letter
  departmentCommittee?: string;
  responsibilitiesText?: string;
  additionalTerms?: string;
  // Membership Confirmation Letter
  approvalDate?: string;
  // Experience / Appreciation Certificate
  servicePeriod?: string;
  certificateType?: CertificateKind;
  serviceDescription?: string;
  secondarySignatoryId?: string;
  includeSecondarySignature?: boolean;
  useSecondaryDigitalSignature?: boolean;
  // Meeting Attendance Sheet
  meetingTitle?: string;
  meetingEndTime?: string;
  meetingType?: string;
  attendanceRows?: AttendanceRow[];
  // Warning / Notice Letter
  recipientDesignation?: string;
  noticeType?: NoticeType;
  noticeReason?: string;
  requiredAction?: string;
  responseDeadline?: string;
  // Donation Acknowledgement Receipt
  donorName?: string;
  donationAmount?: string;
  amountInWords?: string;
  paymentMethod?: PaymentMethod;
  transactionRef?: string;
  donationPurpose?: string;
  // Volunteer Certificate
  volunteerRole?: string;
  activityInitiative?: string;
  contributionSummary?: string;
}

export interface ParsedBlock {
  kind: "heading" | "paragraph" | "bullet";
  text: string;
  isUrdu: boolean;
}

