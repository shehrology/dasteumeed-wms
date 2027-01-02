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
  createdAt: string;
  updatedAt: string;
}

export interface SignatureAuditEntry {
  timestamp: string;
  action: "created" | "updated" | "image_replaced" | "toggled" | "deleted";
  signatoryId: string;
  signatoryName: string;
}

