export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_DOC_BYTES = 10 * 1024 * 1024; // 10 MB

const IMAGE_MIME_EXT: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};

const DOC_MIME_EXT: Record<string, string[]> = {
  ...IMAGE_MIME_EXT,
  'application/pdf': ['pdf'],
};

export function sanitizeStoragePath(rawPath: string): string {
  const cleaned = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..')) {
    throw new Error('Invalid storage path.');
  }
  return cleaned;
}

async function matchesMagicBytes(file: File, ext: string): Promise<boolean> {
  const buf = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (ext === 'jpg' || ext === 'jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === 'png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (ext === 'webp') {
    return (
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    );
  }
  if (ext === 'pdf') {
    return (
      buf[0] === 0x25 &&
      buf[1] === 0x50 &&
      buf[2] === 0x44 &&
      buf[3] === 0x46
    );
  }
  return false;
}

export async function validateUploadFile(
  file: File,
  kind: 'avatar' | 'photo' | 'document'
): Promise<{ ext: string; mime: string }> {
  if (!file || file.size <= 0) {
    throw new Error('File is empty.');
  }

  const maxBytes = kind === 'avatar' ? MAX_IMAGE_BYTES : MAX_DOC_BYTES;
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`File must be ${mb} MB or smaller.`);
  }

  const rawExt = (file.name.split('.').pop() || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();
  const allowMap = kind === 'document' ? DOC_MIME_EXT : IMAGE_MIME_EXT;
  const allowedExts = allowMap[mime];

  if (!allowedExts || !allowedExts.includes(rawExt)) {
    throw new Error('Unsupported file type or extension.');
  }

  const validSig = await matchesMagicBytes(file, rawExt);
  if (!validSig) {
    throw new Error('File content does not match its extension.');
  }

  return { ext: rawExt, mime };
}

export function parsePositiveAmount(input: number | string, max = 100_000_000): number {
  const value = typeof input === 'number' ? input : Number(String(input).trim());
  if (!Number.isFinite(value) || value <= 0 || value > max) {
    throw new Error('Amount must be a positive number within allowed limits.');
  }
  return Math.round(value * 100) / 100;
}

export function requireCleanText(input: string, label: string, maxLen = 200): string {
  const trimmed = String(input ?? '').trim();
  if (!trimmed) {
    throw new Error(`${label} is required.`);
  }
  if (trimmed.length > maxLen) {
    throw new Error(`${label} exceeds maximum length.`);
  }
  return trimmed;
}

export function isValidIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}