export interface SignatureProfile {
  id: string;
  fullName: string;
  designation: string;
  imageDataUrl: string | null; // Transparent PNG Data URL
  imageWidth?: number;
  imageHeight?: number;
  scale?: number;
  notes?: string;
  isActive: boolean;
  ownerRole?: string;
  uploadedByRole?: string;
  uploadedByUserId?: string | null;
  uploadedAt?: string;
  version?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SignatureAuditEntry {
  timestamp: string;
  action: "created" | "updated" | "image_replaced" | "toggled" | "deleted";
  signatoryId: string;
  signatoryName: string;
  actorRole?: string;
  targetRole?: string;
  status?: "success" | "failed";
}

export interface PdfStudioAuditLogRow {
  id: string;
  actor_user_id: string;
  actor_role: string;
  target_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  status: "success" | "failed";
  details: Record<string, unknown>;
  created_at: string;
}