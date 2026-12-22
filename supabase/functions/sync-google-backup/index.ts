import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December'
];

function parseDateParts(raw: unknown) {
  const d = raw ? new Date(String(raw)) : new Date();
  if (isNaN(d.getTime())) {
    const now = new Date();
    return {
      date: now.toISOString().slice(0, 10),
      month: MONTHS[now.getMonth()],
      year: now.getFullYear(),
    };
  }
  return {
    date: d.toISOString().slice(0, 10),
    month: MONTHS[d.getMonth()],
    year: d.getFullYear(),
  };
}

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

    // Fetch ONLY APPROVED records for Donations, Welfare Aid, Statements + Members
    const [donRes, aidRes, stmRes, memRes] = await Promise.all([
      admin.from('donations').select('*').eq('status', 'approved').order('created_at', { ascending: true }),
      admin.from('welfare_aid').select('*').eq('status', 'approved').order('created_at', { ascending: true }),
      admin.from('statements').select('*').eq('status', 'approved').order('created_at', { ascending: true }),
      admin.from('profiles').select('id, full_name, email, mobile, role, position, status, last_seen_at, last_login_at, updated_at').order('full_name', { ascending: true }),
    ]);

    if (donRes.error) throw donRes.error;
    if (aidRes.error) throw aidRes.error;
    if (stmRes.error) throw stmRes.error;
    if (memRes.error) throw memRes.error;

    // 1. Donations: [ID, Date, Month, Year, Donor Name, Amount, Payment Method, Reference Number, Note, Google Drive Link]
    const donationRows = (donRes.data ?? []).map((r: any) => {
      const p = parseDateParts(r.date || r.donation_date || r.created_at);
      return [
        r.id ?? '',
        p.date,
        p.month,
        p.year,
        r.donor_name ?? '',
        Number(r.amount ?? 0),
        r.payment_method ?? '',
        r.transaction_ref ?? r.reference_number ?? '',
        r.note ?? r.notes ?? '',
        r.drive_backup_url ?? r.receipt_url ?? '',
      ];
    });

    // 2. Welfare Aid: [ID, Date, Month, Year, Category, Description, Amount, Payment Method, Reference Number, Beneficiary Details, Delivery Person Details, Notes, Google Drive Folder Link]
    const aidRows = (aidRes.data ?? []).map((r: any) => {
      const p = parseDateParts(r.date || r.aid_date || r.created_at);
      return [
        r.id ?? '',
        p.date,
        p.month,
        p.year,
        r.category ?? '',
        r.description ?? '',
        Number(r.amount ?? 0),
        r.payment_method ?? '',
        r.reference_number ?? r.transaction_ref ?? '',
        r.beneficiary_details ?? r.beneficiary_name ?? '',
        r.delivery_person_details ?? r.delivery_person ?? '',
        r.notes ?? r.note ?? '',
        r.drive_folder_url ?? r.drive_backup_url ?? '',
      ];
    });

    // 3. Statements: [ID, Month, Year, Type, Google Drive Link]
    const statementRows = (stmRes.data ?? []).map((r: any) => {
      const p = parseDateParts(r.created_at);
      return [
        r.id ?? '',
        r.month ?? p.month,
        r.year ?? p.year,
        r.type ?? r.statement_type ?? r.title ?? '',
        r.drive_backup_url ?? r.file_url ?? '',
      ];
    });

    // 4. Members: [ID, Full Name, Email, Mobile, Role, Position, Status, Last Activity]
    const memberRows = (memRes.data ?? []).map((r: any) => [
      r.id ?? '',
      r.full_name ?? '',
      r.email ?? '',
      r.mobile ?? '',
      r.role ?? '',
      r.position ?? '',
      r.status ?? '',
      r.last_seen_at ?? r.last_login_at ?? r.updated_at ?? '',
    ]);

    const payload = {
      secret: backupSecret,
      action: 'SYNC_APPROVED',
      tabs: {
        Donations: donationRows,
        Welfare_Aid: aidRows,
        Statements: statementRows,
        Members: memberRows,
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
      donations: donationRows.length,
      welfare_aid: aidRows.length,
      statements: statementRows.length,
      members: memberRows.length,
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