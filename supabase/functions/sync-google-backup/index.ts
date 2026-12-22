import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sendAlert(subject: string, text: string) {
  const user = Deno.env.get('GMAIL_USER');
  const pass = Deno.env.get('GMAIL_APP_PASSWORD');
  const to = Deno.env.get('BACKUP_ALERT_EMAIL') || 'shehrology@gmail.com';
  if (!user || !pass) return;
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user: user.trim(), pass: pass.replace(/\s+/g, '') },
  });
  await transporter.sendMail({ from: `Dast-e-Umeed Backup <${user.trim()}>`, to, subject, text });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const webAppUrl = Deno.env.get('GAS_BACKUP_WEB_APP_URL');
  const backupSecret = Deno.env.get('GAS_BACKUP_SECRET');

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  const { data: logRow } = await admin
    .from('backup_logs')
    .insert({ status: 'started', backup_type: 'automatic' })
    .select('id')
    .single();
  const logId = logRow?.id;

  try {
    if (!webAppUrl || !backupSecret) {
      throw new Error('GAS_BACKUP_WEB_APP_URL or GAS_BACKUP_SECRET is missing in Supabase Secrets.');
    }

    // 1. Fetch ONLY APPROVED records (no deleted/rejected/pending)
    const [donRes, aidRes, stmRes] = await Promise.all([
      admin.from('donations').select('*').eq('status', 'approved'),
      admin.from('welfare_aid').select('*').eq('status', 'approved'),
      admin.from('statements').select('*').eq('status', 'approved'),
    ]);

    if (donRes.error) throw donRes.error;
    if (aidRes.error) throw aidRes.error;
    if (stmRes.error) throw stmRes.error;

    const payload = {
      secret: backupSecret,
      action: 'SYNC_APPROVED',
      tabs: {
        Donations: donRes.data ?? [],
        Welfare_Aid: aidRes.data ?? [],
        Statements: stmRes.data ?? [],
      },
      meta: { synced_at: new Date().toISOString() },
    };

    const resp = await fetch(webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const result = await resp.json().catch(() => ({ ok: false, error: `HTTP ${resp.status}` }));
    if (!resp.ok || !result.ok) {
      throw new Error(result.error || `Google Apps Script error (HTTP ${resp.status})`);
    }

    const rowCounts = {
      donations: donRes.data?.length ?? 0,
      welfare_aid: aidRes.data?.length ?? 0,
      statements: stmRes.data?.length ?? 0,
    };

    if (logId) {
      await admin.from('backup_logs').update({
        status: 'success',
        row_counts: rowCounts,
        completed_at: new Date().toISOString(),
      }).eq('id', logId);
    }

    return new Response(JSON.stringify({ ok: true, row_counts: rowCounts, result }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (logId) {
      await admin.from('backup_logs').update({
        status: 'failed',
        error_message: msg,
        completed_at: new Date().toISOString(),
      }).eq('id', logId);
    }
    await sendAlert(
      'ALERT: Dast-e-Umeed Google Sheets Backup Failed',
      `Backup failed at ${new Date().toISOString()}\n\nError: ${msg}`
    ).catch(() => {});
    return new Response(JSON.stringify({ ok: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});