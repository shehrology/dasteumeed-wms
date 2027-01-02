import React, { useState } from "react";
import { X, Plus, Trash2, Edit2, CheckCircle2, Clock, ShieldAlert } from "lucide-react";
import type { SignatureProfile } from "../../types/signature";
import { recordSignatureAudit } from "../../utils/signatureStorage";
import { AddSignatoryWizardModal } from "./AddSignatoryWizardModal";

interface SignatureManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: SignatureProfile[];
  onSaveProfiles: (next: SignatureProfile[]) => void;
  isAdmin?: boolean;
  onOpenAuditLogs?: () => void;
}

export const SignatureManagerModal: React.FC<SignatureManagerModalProps> = ({
  isOpen,
  onClose,
  profiles,
  onSaveProfiles,
  isAdmin = false,
  onOpenAuditLogs,
}) => {
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<SignatureProfile | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [showPending, setShowPending] = useState<boolean>(false);
  const filteredProfiles = profiles.filter((p) => {
    const roleMatch = !isAdmin || roleFilter === "all" || (p.ownerRole || p.uploadedByRole || "admin") === roleFilter;
    const pendingMatch = !isAdmin || showPending || Boolean(p.imageDataUrl);
    return roleMatch && pendingMatch;
  });

  if (!isOpen) return null;

  const openAddWizard = () => {
    setErrorMsg(null);
    setEditingProfile(null);
    setWizardOpen(true);
  };

  const openEditWizard = (p: SignatureProfile) => {
    setErrorMsg(null);
    setEditingProfile(p);
    setWizardOpen(true);
  };

  const handleWizardSave = (payload: {
    id?: string;
    fullName: string;
    designation: string;
    notes: string;
    isActive: boolean;
    imageDataUrl: string | null;
    imageWidth?: number;
    imageHeight?: number;
  }) => {
    const now = new Date().toISOString();
    if (payload.id) {
      const next = profiles.map((p) =>
        p.id === payload.id
          ? {
              ...p,
              fullName: payload.fullName,
              designation: payload.designation,
              notes: payload.notes,
              isActive: payload.isActive,
              imageDataUrl: payload.imageDataUrl,
              imageWidth: payload.imageWidth,
              imageHeight: payload.imageHeight,
              updatedAt: now,
            }
          : p
      );
      onSaveProfiles(next);
      recordSignatureAudit("updated", payload.id, payload.fullName);
    } else {
      const id = `sig-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const created: SignatureProfile = {
        id,
        fullName: payload.fullName,
        designation: payload.designation,
        notes: payload.notes,
        isActive: payload.isActive,
        imageDataUrl: payload.imageDataUrl,
        imageWidth: payload.imageWidth,
        imageHeight: payload.imageHeight,
        createdAt: now,
        updatedAt: now,
      };
      onSaveProfiles([...profiles, created]);
      recordSignatureAudit("created", id, created.fullName);
    }
    setWizardOpen(false);
    setEditingProfile(null);
  };

  const handleToggleActive = (p: SignatureProfile) => {
    try {
      setErrorMsg(null);
      const next = profiles.map((item) =>
        item.id === p.id ? { ...item, isActive: !item.isActive, updatedAt: new Date().toISOString() } : item
      );
      onSaveProfiles(next);
      recordSignatureAudit("toggled", p.id, p.fullName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update signatory status.");
    }
  };

  const handleDelete = (p: SignatureProfile) => {
    const ok = window.confirm(
      `Permanently remove signatory "${p.fullName}${p.designation ? ` (${p.designation})` : ""}"?\n\nPreviously downloaded documents will not be affected.`
    );
    if (!ok) return;
    try {
      setErrorMsg(null);
      onSaveProfiles(profiles.filter((item) => item.id !== p.id));
      recordSignatureAudit("deleted", p.id, p.fullName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to remove signatory.");
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-2 sm:p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden border border-gray-200">
          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 bg-[#065F46] text-white shrink-0">
            <div>
              <h2 className="text-sm font-bold">Digital Signature Management</h2>
              <p className="text-[11px] text-emerald-100">
                Upload genuine transparent PNG signatures for authorized Dast-e-Umeed Welfare office bearers
              </p>
            </div>
            <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-emerald-800 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Notice */}
          <div className="px-4 sm:px-5 py-2 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-900 flex items-center gap-2 shrink-0">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-700" />
            <span>
              Uploaded PNGs are visual signature images for official documents (not cryptographic certificates). Upload only with the signatory&apos;s authorization.
            </span>
          </div>

          {/* Content */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            {errorMsg && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap justify-between items-center gap-2">
              <p className="text-xs font-semibold text-gray-700">
                Registered Signatories ({profiles.length})
              </p>
              <button
                type="button"
                onClick={openAddWizard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#065F46] text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add New Signatory
              </button>
            </div>

            {/* Signatory List */}
            <div className="divide-y border rounded-md bg-white">
              {filteredProfiles.map((p) => (
                <div key={p.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-[180px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-gray-900">{p.fullName}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          p.isActive ? "bg-emerald-50 text-[#065F46]" : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {p.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    {p.designation && <p className="text-[11px] text-gray-600">{p.designation}</p>}
                    {p.notes && <p className="text-[10px] text-gray-400">{p.notes}</p>}
                    {(p.uploadedByRole || p.ownerRole) && (
                      <p className="text-[10px] text-gray-500">Role: {p.ownerRole || p.uploadedByRole} • v{p.version || 1} • {new Date(p.updatedAt || p.createdAt).toLocaleString()}</p>
                    )}
                  </div>

                  {/* Signature Preview */}
                  <div className="flex-1 flex items-center justify-center border rounded bg-gray-50/70 px-3 py-2 min-h-[54px]">
                    {p.imageDataUrl ? (
                      <div className="flex items-center gap-2">
                        <img src={p.imageDataUrl} alt={p.fullName} className="max-h-10 max-w-[150px] object-contain" />
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#065F46] shrink-0" />
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-medium">
                        <Clock className="w-3.5 h-3.5" /> Pending Signature Upload
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(p)}
                      className="px-2.5 py-1.5 rounded border text-[11px] text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      {p.isActive ? "Disable" : "Enable"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditWizard(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border text-[11px] text-[#065F46] hover:bg-emerald-50 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" /> {p.imageDataUrl ? "Edit" : "Upload"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="p-1.5 rounded border text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Remove Signatory"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <AddSignatoryWizardModal
        isOpen={wizardOpen}
        editingProfile={editingProfile}
        existingProfiles={profiles}
        onClose={() => {
          setWizardOpen(false);
          setEditingProfile(null);
        }}
        onSave={handleWizardSave}
      />
    </>
  );
};

