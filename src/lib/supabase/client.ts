/// <reference types="vite/client" />

import { createClient } from '@supabase/supabase-js';
import { sanitizeStoragePath, validateUploadFile } from '../security/validation';

// Supabase configuration - values from environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env file.');
}

// Create browser client (for client-side operations)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Stateless public client (never sends expired/stale localStorage auth tokens)
export const supabasePublic = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storageKey: 'dasteumeed-public-anon',
  },
});

// Helper to get current session
export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

// Helper to get current user
export async function getCurrentUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

// Helper to sign out
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// Storage helpers
export const STORAGE_BUCKETS = {
  AID_RECEIPTS: 'aid-receipts',
  AID_PHOTOS: 'aid-photos',
  OFFICIAL_STATEMENTS: 'official-statements',
  PUBLIC_STATEMENTS: 'public-statements',
  DONATION_RECEIPTS: 'donation-receipts',
  AVATARS: 'avatars',
} as const;

export type StorageBucket = typeof STORAGE_BUCKETS[keyof typeof STORAGE_BUCKETS];

// Upload file to storage
export async function uploadFile(
  bucket: StorageBucket,
  path: string,
  file: File,
  options?: { upsert?: boolean }
) {
  const safePath = sanitizeStoragePath(path);
  const kind =
    bucket === STORAGE_BUCKETS.AVATARS
      ? 'avatar'
      : bucket === STORAGE_BUCKETS.AID_PHOTOS
        ? 'photo'
        : 'document';
  const { mime } = await validateUploadFile(file, kind);
  const { data, error } = await supabase.storage.from(bucket).upload(safePath, file, {
    upsert: options?.upsert ?? false,
    cacheControl: '3600',
    contentType: mime,
  });
  if (error) throw error;
  return data;
}

// Get public URL (for public buckets only - we use signed URLs for private)
export function getPublicUrl(bucket: StorageBucket, path: string) {
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

// Create signed URL (for private buckets - expires in 1 hour by default)
export async function createSignedUrl(bucket: StorageBucket, path: string, expiresIn = 3600, download?: string | boolean) {
  const options = download ? { download: typeof download === 'string' ? download : true } : undefined;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn, options);
  if (error) throw error;
  return data.signedUrl;
}

// Delete file from storage
export async function deleteFile(bucket: StorageBucket, paths: string[]) {
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (error) throw error;
}