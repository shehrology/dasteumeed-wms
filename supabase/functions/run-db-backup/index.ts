import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const TABLES_TO_BACKUP = [
  'donations',
  'welfare_aid',
  'statements',
  'profiles',
  'expense_categories',
  'config_settings',
];

async function sendFailureAlert(subject: string, bodyText: string) {
  const gmailUser = Deno.env.get('GMAIL_USER');
  const gmailPass = Deno.env.get('GMAIL_APP_PASSWORD');
  const alertTo = Deno.env.get('BACKUP_ALERT_EMAIL') || 'shehrology@gmail.com';
  if (!gmailUser || !gmailPass) return;

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gmailUser.trim(),
      pass: gmailPass.replace(/\s+/g, ''),
    },
  });

  await transporter.sendMail({
    from: `Dast-e-Umeed Backup Monitor <${gmailUser.trim()}>`,
    to: alertTo,
    subject,
    text: bodyText,
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  let backupType: 'automatic' | 'manual' = 'automatic';
  let triggeredBy: string | null = null;

  try {
    const body = await req.json().catch(() => ({}));
    if (body?.backup_type === 'manual') backupType = 'manual';
    if (body?.triggered_by) triggeredBy = String(body.triggered_by);
  } catch {
    // default automatic
  }

  // 1. Record backup start
  const { data: logRow, error: logInsertErr } = await adminClient
    .from('backup_logs')
    .insert({
      status: 'started',
      backup_type: backupType,
      triggered_by: triggeredBy,
    })
    .select('id')
    .single();

  if (logInsertErr) {
    return new Response(
      JSON.stringify({ ok: false, error: `Could not create backup log: ${logInsertErr.message}` }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const logId = logRow.id;

  try {
    // 2. Read all critical tables
    const snapshotData: Record<string, unknown[]> = {};
    const rowCounts: Record<string, number> = {};

    for (const table of TABLES_TO_BACKUP) {
      const { data, error } = await adminClient.from(table).select('*');
      if (error) {
        throw new Error(`Failed reading table "${table}": ${error.message}`);
      }
      snapshotData[table] = data ?? [];
      rowCounts[table] = snapshotData[table].length;
    }

    const payload = {
      project: 'Dast-e-Umeed WMS',
      created_at: new Date().toISOString(),
      backup_type: backupType,
      row_counts: rowCounts,
      tables: snapshotData,
    };

    const jsonString = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(jsonString);
    if (bytes.byteLength === 0) {
      throw new Error('Generated backup snapshot is empty (0 bytes).');
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const storagePath = `backups/deu-backup-${timestamp}.json`;

    // 3. Upload to private db-backups bucket
    const { error: uploadErr } = await adminClient.storage
      .from('db-backups')
      .upload(storagePath, bytes, {
        contentType: 'application/json',
        upsert: false,
      });

    if (uploadErr) {
      throw new Error(`Storage upload failed: ${uploadErr.message}`);
    }

    // 4. Mark backup as verified success
    await adminClient
      .from('backup_logs')
      .update({
        status: 'success',
        storage_path: storagePath,
        size_bytes: bytes.byteLength,
        row_counts: rowCounts,
        completed_at: new Date().toISOString(),
      })
      .eq('id', logId);

    return new Response(
      JSON.stringify({
        ok: true,
        log_id: logId,
        storage_path: storagePath,
        size_bytes: bytes.byteLength,
        row_counts: rowCounts,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);

    await adminClient
      .from('backup_logs')
      .update({
        status: 'failed',
        error_message: errMsg,
        completed_at: new Date().toISOString(),
      })
      .eq('id', logId);

    await sendFailureAlert(
      'ALERT: Dast-e-Umeed Database Backup Failed',
      `Database backup (${backupType}) FAILED at ${new Date().toISOString()}.\n\nError: ${errMsg}\nLog ID: ${logId}\n\nPlease check Supabase Dashboard -> backup_logs immediately.`
    ).catch((e) => console.error('Failed to send failure alert email:', e));

    return new Response(
      JSON.stringify({ ok: false, log_id: logId, error: errMsg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});