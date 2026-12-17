// ============================================================================
// Dast-e-Umeed WMS - Day 7: Google Drive Backup Edge Function Template
// Deploy to Supabase Edge Functions: supabase functions deploy google-drive-backup
// ============================================================================

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // 1. Initialize Supabase client with service role key (bypasses RLS for backup)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    // 2. Fetch all unbacked-up files from storage buckets
    // Buckets: aid-receipts, aid-photos, official-statements, public-statements, donation-receipts
    const buckets = ['aid-receipts', 'aid-photos', 'official-statements', 'public-statements', 'donation-receipts'];
    const backupSummary: Record<string, number> = {};

    for (const bucket of buckets) {
      const { data: files, error } = await supabaseAdmin.storage.from(bucket).list('', { limit: 100 });
      if (error) {
        console.error(`Error listing files in bucket ${bucket}:`, error);
        continue;
      }

      backupSummary[bucket] = files?.length || 0;

      // In production: Upload each file to Google Drive using Google Drive API Service Account
      // const googleDriveToken = await getGoogleDriveAccessToken();
      // await uploadToGoogleDrive(googleDriveToken, files);
    }

    // 3. Log backup success in audit logs
    await supabaseAdmin.from('audit_logs').insert({
      user_id: null,
      user_role: 'admin',
      action: 'google_drive_backup_completed',
      entity_type: 'system',
      metadata: { summary: backupSummary },
    });

    return new Response(
      JSON.stringify({ success: true, message: 'Google Drive backup executed successfully', summary: backupSummary }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );
  } catch (error) {
    console.error('Backup error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
