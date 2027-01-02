import { supabase } from "../../../lib/supabase/client";
import type { SignatureProfile, SignatureAuditEntry } from "../types/signature";

const STORAGE_KEY = "dasteumeed_digital_signatures_v1";
const getRoleStorageKey = (role?: string) => (role ? `${STORAGE_KEY}_${role}` : STORAGE_KEY);
const AUDIT_KEY = "dasteumeed_signature_audit_v1";

const nowIso = () => new Date().toISOString();

const DEFAULT_PROFILES: SignatureProfile[] = [
  {
    id: "sig-danyal-siraj",
    fullName: "Danyal Siraj",
    designation: "Information Secretary",
    imageDataUrl: null,
    notes: "Official Information Secretary signatory",
    isActive: true,
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
  },
  {
    id: "sig-komail-ali-khan",
    fullName: "Komail Ali Khan",
    designation: "President",
    imageDataUrl: null,
    notes: "Official President signatory",
    isActive: true,
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
  },
];

export function loadSignatureProfiles(role?: string): SignatureProfile[] {
  const key = getRoleStorageKey(role);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(DEFAULT_PROFILES));
      return DEFAULT_PROFILES;
    }
    const parsed = JSON.parse(raw) as SignatureProfile[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_PROFILES;
    }
    return parsed;
  } catch {
    return DEFAULT_PROFILES;
  }
}

export function saveSignatureProfiles(profiles: SignatureProfile[], role?: string): void {
  const key = getRoleStorageKey(role);
  try {
    localStorage.setItem(key, JSON.stringify(profiles));
  } catch {
    throw new Error(
      "Browser storage limit reached. Please remove unused signatures or use a slightly smaller image. / براؤزر کی اسٹوریج حد پوری ہو گئی ہے۔"
    );
  }
}

export function recordSignatureAudit(
  action: SignatureAuditEntry["action"],
  signatoryId: string,
  signatoryName: string
): void {
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    const list: SignatureAuditEntry[] = raw ? JSON.parse(raw) : [];
    list.unshift({ timestamp: nowIso(), action, signatoryId, signatoryName });
    localStorage.setItem(AUDIT_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Ignore audit quota errors
  }
}

function findSignatureCropBounds(
  alphaOrMask: Uint8Array,
  w: number,
  h: number
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const visited = new Uint8Array(w * h);
  const components: {
    area: number;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  }[] = [];

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (visited[start] || !alphaOrMask[start]) continue;

      const stack = [start];
      visited[start] = 1;
      let area = 0;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;

      while (stack.length > 0) {
        const cur = stack.pop()!;
        const cx = cur % w;
        const cy = (cur - cx) / w;
        area++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        for (let d = 0; d < 4; d++) {
          const nx = cx + dirs[d][0];
          const ny = cy + dirs[d][1];
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const nIdx = ny * w + nx;
          if (!visited[nIdx] && alphaOrMask[nIdx]) {
            visited[nIdx] = 1;
            stack.push(nIdx);
          }
        }
      }

      const compW = maxX - minX + 1;
      const compH = maxY - minY + 1;
      const isBottomBanner =
        minY > h * 0.72 && compW > w * 0.35 && compH < h * 0.22;

      if (!isBottomBanner && area >= 12) {
        components.push({ area, minX, minY, maxX, maxY });
      }
    }
  }

  if (components.length === 0) return null;

  components.sort((a, b) => b.area - a.area);
  const primary = components[0];

  let minX = primary.minX;
  let minY = primary.minY;
  let maxX = primary.maxX;
  let maxY = primary.maxY;
  const mergeGap = Math.max(24, Math.round(Math.min(w, h) * 0.08));

  for (let i = 1; i < components.length; i++) {
    const c = components[i];
    const closeX = c.minX <= maxX + mergeGap && c.maxX >= minX - mergeGap;
    const closeY = c.minY <= maxY + mergeGap && c.maxY >= minY - mergeGap;
    if (closeX && closeY) {
      minX = Math.min(minX, c.minX);
      minY = Math.min(minY, c.minY);
      maxX = Math.max(maxX, c.maxX);
      maxY = Math.max(maxY, c.maxY);
    }
  }

  const pad = 10;
  return {
    minX: Math.max(0, minX - pad),
    minY: Math.max(0, minY - pad),
    maxX: Math.min(w - 1, maxX + pad),
    maxY: Math.min(h - 1, maxY + pad),
  };
}

/**
 * Converts any uploaded image (JPG, JPEG, PNG, WEBP) to a transparent PNG,
 * preserves original signature strokes without smearing/blobbing,
 * and crops tightly to the signature bounds.
 */
export async function readAndPrepareSignatureImage(
  file: File
): Promise<{ dataUrl: string; width: number; height: number }> {
  if (/\.heic$/i.test(file.name) || /\.heif$/i.test(file.name) || /heic|heif/i.test(file.type)) { throw new Error("HEIC/HEIF images are not supported by browser decoding. Please upload PNG, JPG, or WEBP. / براہ کرم PNG، JPG یا WEBP تصویر اپ لوڈ کریں۔"); }
  if (!file.type.startsWith("image/") && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
    throw new Error(
      "Please select a valid image file. / براہ کرم درست تصویر منتخب کریں۔"
    );
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () =>
      reject(new Error("Failed to read image file. / تصویر پڑھنے میں مسئلہ آیا۔"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () =>
      reject(new Error("Unsupported or corrupted image file. / یہ تصویر خراب یا ناقابلِ استعمال ہے۔"));
    el.src = rawDataUrl;
  });

  const maxSide = 1200;
  let w = img.naturalWidth || 600;
  let h = img.naturalHeight || 300;
  if (Math.max(w, h) > maxSide) {
    const ratio = maxSide / Math.max(w, h);
    w = Math.max(1, Math.round(w * ratio));
    h = Math.max(1, Math.round(h * ratio));
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { dataUrl: rawDataUrl, width: w, height: h };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const px = imageData.data;

  // Flood-fill from borders to remove white/off-white background while keeping loops intact
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBgCandidate = (idx: number) => {
    const p = idx * 4;
    if (px[p + 3] < 20) return true;
    const r = px[p];
    const g = px[p + 1];
    const b = px[p + 2];
    const brightness = (r + g + b) / 3;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    return brightness >= 205 && sat <= 36;
  };

  const enqueue = (idx: number) => {
    if (visited[idx] || !isBgCandidate(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < w; x++) {
    enqueue(x);
    enqueue((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    enqueue(y * w);
    enqueue(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) enqueue(idx - 1);
    if (x < w - 1) enqueue(idx + 1);
    if (y > 0) enqueue(idx - w);
    if (y < h - 1) enqueue(idx + w);
  }

  const inkMask = new Uint8Array(w * h);

  // Erase exterior background and soften near-white edge halo without recoloring ink
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const alpha = px[p + 3];
    if (visited[i] || alpha < 20) {
      px[p + 3] = 0;
      continue;
    }

    const r = px[p];
    const g = px[p + 1];
    const b = px[p + 2];
    const brightness = (r + g + b) / 3;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    let nextAlpha = alpha;
    if (brightness >= 232 && sat <= 22) {
      nextAlpha = Math.min(alpha, 35);
    }

    // Clean pen-blue tint preserving anti-aliased edges (no stroke blurring)
    const darkness = Math.max(0.35, Math.min(1, (255 - brightness) / 170));
    px[p] = 18;      // #122C6F R
    px[p + 1] = 44;  // #122C6F G
    px[p + 2] = 111; // #122C6F B
    px[p + 3] = Math.min(255, Math.round(nextAlpha * Math.max(0.65, darkness)));

    if (px[p + 3] > 45) {
      inkMask[i] = 1;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  const bounds = findSignatureCropBounds(inkMask, w, h);
  if (bounds) {
    const cw = Math.max(1, bounds.maxX - bounds.minX + 1);
    const ch = Math.max(1, bounds.maxY - bounds.minY + 1);
    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    const outCtx = out.getContext("2d");
    if (outCtx) {
      outCtx.drawImage(canvas, bounds.minX, bounds.minY, cw, ch, 0, 0, cw, ch);
      return { dataUrl: out.toDataURL("image/png"), width: cw, height: ch };
    }
  }

  return { dataUrl: canvas.toDataURL("image/png"), width: w, height: h };
}

/**
 * Smart Auto-Crop: trims transparent margins and excludes bottom watermark bars.
 */
export async function autoTrimTransparentPng(
  dataUrl: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Unable to process PNG image."));
    el.src = dataUrl;
  });

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { dataUrl, width: w, height: h };

  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (data[i * 4 + 3] > 24) mask[i] = 1;
  }

  const bounds = findSignatureCropBounds(mask, w, h);
  if (!bounds) return { dataUrl, width: w, height: h };

  const cw = Math.max(1, bounds.maxX - bounds.minX + 1);
  const ch = Math.max(1, bounds.maxY - bounds.minY + 1);
  const out = document.createElement("canvas");
  out.width = cw;
  out.height = ch;
  const outCtx = out.getContext("2d");
  if (!outCtx) return { dataUrl, width: w, height: h };

  outCtx.drawImage(canvas, bounds.minX, bounds.minY, cw, ch, 0, 0, cw, ch);
  return { dataUrl: out.toDataURL("image/png"), width: cw, height: ch };
}

export function findActiveSignatureByName(
  profiles: SignatureProfile[],
  name?: string
): SignatureProfile | undefined {
  if (!name) return undefined;
  const target = name.trim().toLowerCase();
  return profiles.find(
    (p) => p.isActive && Boolean(p.imageDataUrl) && p.fullName.trim().toLowerCase() === target
  );
}

export function findSignatoryByIdOrName(
  profiles: SignatureProfile[],
  id?: string,
  fallbackName?: string
): SignatureProfile | undefined {
  if (id) {
    const byId = profiles.find((p) => p.id === id);
    if (byId) return byId;
  }
  if (fallbackName) {
    const target = fallbackName.trim().toLowerCase();
    return profiles.find((p) => p.fullName.trim().toLowerCase() === target);
  }
  return undefined;
}





// ============================================================================
// Supabase Per-User Digital Signature Storage (RLS-protected by auth.uid())
// ============================================================================

export async function loadUserSignatureProfiles(
  userId: string,
  role: string
): Promise<SignatureProfile[]> {
  try {
    const { data, error } = await supabase
      .from("pdf_studio_signatures")
      .select("id, user_id, role, full_name, designation, image_data_url, notes, is_active, uploaded_by_role, version, created_at, updated_at")
      .order("updated_at", { ascending: false });

    if (error) {
      console.warn("Supabase signature load fallback:", error.message);
      return loadSignatureProfiles(role);
    }

    const rows = Array.isArray(data) ? data : [];
    const ownRows = rows.filter((r) => String(r.user_id) === userId);

    if (ownRows.length === 0 && rows.length === 0) {
      const local = loadSignatureProfiles(role);
      const hasCustomLocal = local.some((p) => Boolean(p.imageDataUrl));
      const seed = hasCustomLocal ? local : DEFAULT_PROFILES;
      await saveUserSignatureProfiles(userId, role, seed);
      return seed;
    }

    // Merge own profile rows with latest uploaded cross-role signatures (e.g., Admin on-behalf updates)
    const byId = new Map<string, SignatureProfile>();
    for (const r of rows) {
      const id = String(r.id);
      const candidate: SignatureProfile = {
        id,
        fullName: String(r.full_name || ""),
        designation: String(r.designation || ""),
        imageDataUrl: r.image_data_url ? String(r.image_data_url) : null,
        notes: String(r.notes || ""),
        isActive: Boolean(r.is_active),
        ownerRole: r.role ? String(r.role) : undefined,
        uploadedByRole: r.uploaded_by_role ? String(r.uploaded_by_role) : r.role ? String(r.role) : undefined,
        version: typeof r.version === "number" ? r.version : 1,
        createdAt: String(r.created_at || nowIso()),
        updatedAt: String(r.updated_at || nowIso()),
      };
      const isOwn = String(r.user_id) === userId;
      const existing = byId.get(id);
      if (!existing) {
        byId.set(id, candidate);
      } else {
        const curTime = Date.parse(existing.updatedAt || existing.createdAt || "0") || 0;
        const nextTime = Date.parse(candidate.updatedAt || candidate.createdAt || "0") || 0;
        if (nextTime > curTime || (isOwn && !existing.imageDataUrl && candidate.imageDataUrl)) {
          byId.set(id, candidate);
        }
      }
    }

    const merged = Array.from(byId.values());
    saveSignatureProfiles(merged, role);
    return merged;
  } catch (err) {
    console.warn("Failed to load signatures from Supabase:", err);
    return loadSignatureProfiles(role);
  }
}

export async function saveUserSignatureProfiles(
  userId: string,
  role: string,
  profiles: SignatureProfile[]
): Promise<void> {
  const isAdminActor = role === "admin";
  const now = nowIso();

  // Fetch existing rows so Admin edits update original owner user_id rows too
  let existingQuery = supabase.from("pdf_studio_signatures").select("id, user_id, role, version");
  if (!isAdminActor) { existingQuery = existingQuery.eq("user_id", userId); }
  const { data: existingRows } = await existingQuery;

  const existingById = new Map<string, { user_id: string; role: string; version: number }[]>();
  for (const r of existingRows || []) {
    const id = String(r.id);
    const list = existingById.get(id) || [];
    list.push({
      user_id: String(r.user_id),
      role: String(r.role || role),
      version: typeof r.version === "number" ? r.version : 1,
    });
    existingById.set(id, list);
  }

  const rows: Record<string, unknown>[] = [];
  for (const p of profiles) {
    const matches = existingById.get(p.id) || [];
    const targetOwners = isAdminActor && matches.length > 0
      ? matches.map((m) => ({ user_id: m.user_id, role: m.role, version: m.version }))
      : [{ user_id: userId, role: (p.ownerRole || role), version: (matches[0]?.version ?? 0) }];

    for (const target of targetOwners) {
      rows.push({
        id: p.id,
        user_id: target.user_id,
        role: target.role,
        full_name: p.fullName,
        designation: p.designation || "",
        image_data_url: p.imageDataUrl ?? null,
        notes: p.notes || "",
        is_active: p.isActive !== false,
        uploaded_by_role: role,
        uploaded_by_user_id: userId,
        replaced_by_user_id: isAdminActor && target.user_id !== userId ? userId : null,
        version: target.version + 1,
        uploaded_at: now,
        created_at: p.createdAt || now,
        updated_at: now,
      });
    }
  }

  const { error: upsertError } = await supabase
    .from("pdf_studio_signatures")
    .upsert(rows, { onConflict: "user_id,id" });

  if (upsertError) {
    throw new Error(`Failed to save signatures: ${upsertError.message}`);
  }

  // Keep local role caches in sync for instant preview
  saveSignatureProfiles(profiles, role);
  if (isAdminActor) {
    for (const r of ["president", "information_secretary", "chairman_committee", "finance_officer"]) {
      saveSignatureProfiles(profiles, r);
    }
  }

  // Remove deleted profiles only for the current user's own rows (or all owners if admin)
  const keepIds = new Set(profiles.map((p) => p.id));
  const toDelete = (existingRows || [])
    .filter((r) => (isAdminActor ? true : String(r.user_id) === userId))
    .map((r) => String(r.id))
    .filter((id) => !keepIds.has(id));

  if (toDelete.length > 0) {
    const delQuery = supabase.from("pdf_studio_signatures").delete().in("id", toDelete);
    if (!isAdminActor) {
      await delQuery.eq("user_id", userId);
    } else {
      await delQuery;
    }
  }
}
// ============================================================================
// Centralized Admin Monitoring, Realtime Sync & Immutable Audit Log
// ============================================================================

export async function recordPdfStudioAuditLog(params: {
  actorUserId?: string;
  actorRole?: string;
  targetRole?: string | null;
  action: string;
  entityType: "signature" | "template" | "export";
  entityId: string;
  status: "success" | "failed";
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    const { error } = await supabase.rpc("record_pdf_studio_audit_log", {
      p_target_role: params.targetRole ?? null,
      p_action: params.action,
      p_entity_type: params.entityType,
      p_entity_id: params.entityId,
      p_status: params.status,
      p_details: params.details ?? {},
    });
    if (error) {
      console.warn("PDF Studio audit RPC failed:", error.message);
    }
  } catch (err) {
    console.warn("PDF Studio audit RPC error:", err);
  }
}
function collectLocalSignatureProfiles(): SignatureProfile[] {
  try {
    const merged = new Map<string, SignatureProfile>();
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(STORAGE_KEY)) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as SignatureProfile[];
      if (!Array.isArray(parsed)) continue;
      for (const p of parsed) {
        if (!p || !p.id) continue;
        const roleTag = k === STORAGE_KEY ? "admin" : k.replace(`${STORAGE_KEY}_`, "");
        const prev = merged.get(p.id);
        const candidate: SignatureProfile = {
          ...p,
          ownerRole: p.ownerRole || roleTag,
          uploadedByRole: p.uploadedByRole || roleTag,
        };
        if (!prev || (!prev.imageDataUrl && candidate.imageDataUrl)) {
          merged.set(p.id, candidate);
        }
      }
    }
    return merged.size > 0 ? Array.from(merged.values()) : DEFAULT_PROFILES;
  } catch {
    return DEFAULT_PROFILES;
  }
}
export async function loadAllSignatureProfilesForAdmin(): Promise<SignatureProfile[]> {
  const dedupe = (items: SignatureProfile[]): SignatureProfile[] => {
    const byKey = new Map<string, SignatureProfile>();
    for (const item of items) {
      const key = `${(item.fullName || "").trim().toLowerCase()}|${(item.designation || "").trim().toLowerCase()}`;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, item);
        continue;
      }
      const existingHasImg = Boolean(existing.imageDataUrl);
      const itemHasImg = Boolean(item.imageDataUrl);
      if (!existingHasImg && itemHasImg) {
        byKey.set(key, item);
        continue;
      }
      if (existingHasImg === itemHasImg) {
        const existingTime = Date.parse(existing.updatedAt || existing.createdAt || "0") || 0;
        const itemTime = Date.parse(item.updatedAt || item.createdAt || "0") || 0;
        if (itemTime >= existingTime) {
          byKey.set(key, item);
        }
      }
    }
    return Array.from(byKey.values()).sort((a, b) => {
      const aImg = a.imageDataUrl ? 0 : 1;
      const bImg = b.imageDataUrl ? 0 : 1;
      if (aImg !== bImg) return aImg - bImg;
      return a.fullName.localeCompare(b.fullName);
    });
  };

  try {
    const { data, error } = await supabase
      .from("pdf_studio_signatures")
      .select(
        "id, user_id, role, full_name, designation, image_data_url, notes, is_active, uploaded_by_role, uploaded_by_user_id, uploaded_at, version, created_at, updated_at"
      )
      .order("updated_at", { ascending: false });

    if (error || !data || data.length === 0) {
      return dedupe(collectLocalSignatureProfiles());
    }

    const mapped: SignatureProfile[] = data.map((row) => ({
      id: String(row.id),
      fullName: String(row.full_name || ""),
      designation: String(row.designation || ""),
      imageDataUrl: row.image_data_url ? String(row.image_data_url) : null,
      notes: String(row.notes || ""),
      isActive: Boolean(row.is_active),
      ownerRole: row.role ? String(row.role) : undefined,
      uploadedByRole: row.uploaded_by_role ? String(row.uploaded_by_role) : row.role ? String(row.role) : undefined,
      uploadedByUserId: row.uploaded_by_user_id ? String(row.uploaded_by_user_id) : null,
      uploadedAt: row.uploaded_at ? String(row.uploaded_at) : String(row.created_at || nowIso()),
      version: typeof row.version === "number" ? row.version : 1,
      createdAt: String(row.created_at || nowIso()),
      updatedAt: String(row.updated_at || nowIso()),
    }));

    return dedupe(mapped);
  } catch {
    return dedupe(collectLocalSignatureProfiles());
  }
}
export async function loadPdfStudioAuditLogs(limit = 100): Promise<import("../types/signature").PdfStudioAuditLogRow[]> {
  try {
    const { data, error } = await supabase
      .from("pdf_studio_audit_logs")
      .select("id, actor_user_id, actor_role, target_role, action, entity_type, entity_id, status, details, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) return [];
    return data.map((r) => ({
      id: String(r.id),
      actor_user_id: String(r.actor_user_id),
      actor_role: String(r.actor_role),
      target_role: r.target_role ? String(r.target_role) : null,
      action: String(r.action),
      entity_type: String(r.entity_type),
      entity_id: String(r.entity_id),
      status: r.status === "failed" ? "failed" : "success",
      details: (r.details && typeof r.details === "object" ? r.details : {}) as Record<string, unknown>,
      created_at: String(r.created_at),
    }));
  } catch {
    return [];
  }
}

export function subscribePdfStudioRealtime(onChange: (table: string) => void): () => void {
  const channel = supabase
    .channel("pdf-studio-admin-sync")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "pdf_studio_signatures" },
      () => onChange("pdf_studio_signatures")
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "pdf_studio_templates" },
      () => onChange("pdf_studio_templates")
    )
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "pdf_studio_audit_logs" },
      () => onChange("pdf_studio_audit_logs")
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}