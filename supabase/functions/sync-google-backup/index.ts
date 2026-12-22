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
    return { date: now.toISOString().slice(0, 10), month: MONTHS[now.getMonth()], year: now.getFullYear() };
  }
  return { date: d.toISOString().slice(0, 10), month: MONTHS[d.getMonth()], year: d.getFullYear() };
}

function monthName(val: unknown, fallback: string) {
  if (typeof val === 'number' && val >= 1 && val <= 12) return MONTHS[val - 1];
  const s = String(val ?? '').trim();
  const n = Number(s);
  if (!isNaN(n) && n >= 1 && n <= 12) return MONTHS[n - 1];
  return s || fallback;
}

function formatPaymentMethod(val: unknown) {
  const s = String(val ?? '').trim().toLowerCase();
  if (s === 'bank_transfer') return 'Bank Transfer';
  if (s === 'jazzcash') return 'JazzCash';
  if (s === 'easypaisa') return 'EasyPaisa';
  if (s === 'cash') return 'Cash';
  return s ? s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';
}

function formatBeneficiary(b: any) {
  if (!b) return '';
  const code = b.beneficiary_code || b.beneficiary_id || '';
  const parts = [
    code ? `[${code}]` : '',
    b.name,
    b.village_area ? `Area: ${b.village_area}` : '',
    b.contact_number ? `Tel: ${b.contact_number}` : '',
  ].filter(Boolean);
  return parts.join(' | ');
}

function formatMember(m: any) {
  if (!m) return '';
  const parts = [
    m.name || m.full_name,
    m.mobile_number || m.phone,
    m.role_designation,
  ].filter(Boolean);
  return parts.join(' | ');
}

async function resolveStorageUrl(admin: any, rawPath: string, defaultBucket: string) {
  if (!rawPath) return '';
  if (rawPath.startsWith('http://') || rawPath.startsWith('https://')) return rawPath;
  const parts = rawPath.split('/').filter(Boolean);
  const knownBuckets = ['aid-receipts', 'aid-photos', 'official-statements', 'public-statements', 'donation-receipts'];
  let bucket = defaultBucket;
  let objectPath = rawPath;
  if (parts.length > 1 && knownBuckets.includes(parts[0])) {
    bucket = parts[0];
    objectPath = parts.slice(1).join('/');
  }
  const { data } = await admin.storage.from(bucket).createSignedUrl(objectPath, 60 * 60 * 24);
  return data?.signedUrl || '';
}

function fileNameFromUrl(raw: string, fallback: string) {
  const clean = raw.split('?')[0];
  const last = clean.split('/').pop();
  return last ? decodeURIComponent(last) : fallback;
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
      throw new Error('GAS_BACKUP_WEB_APP_URL or GAS_BACKUP_SECRET is missing.');
    }

    const [donRes, aidRes, stmRes, memRes, usrRes, catRes, benRes, aidMemRes] = await Promise.all([
      admin.from('donations').select('*').eq('status', 'approved').is('deleted_at', null).order('received_date', { ascending: true }),
      admin.from('welfare_aid').select('*').eq('status', 'approved').is('deleted_at', null).order('date', { ascending: true }),
      admin.from('statements').select('*').eq('status', 'approved').is('deleted_at', null).order('created_at', { ascending: true }),
      admin.from('members').select('*').order('created_at', { ascending: true }),
      admin.from('profiles').select('id, full_name, email, mobile, role, position, status, last_seen_at, last_login_at, updated_at').order('full_name', { ascending: true }),
      admin.from('expense_categories').select('*'),
      admin.from('beneficiaries').select('*'),
      admin.from('welfare_aid_members').select('*'),
    ]);

    if (donRes.error) throw donRes.error;
    if (aidRes.error) throw aidRes.error;
    if (stmRes.error) throw stmRes.error;
    if (memRes.error) throw memRes.error;
    if (usrRes.error) throw usrRes.error;

    const catMap = new Map<string, string>();
    (catRes.data ?? []).forEach((c: any) => {
      catMap.set(String(c.id), c.name || c.title || c.label || String(c.id));
    });

    const benMap = new Map<string, any>();
    (benRes.data ?? []).forEach((b: any) => benMap.set(String(b.id), b));

    const memMap = new Map<string, any>();
    (memRes.data ?? []).forEach((m: any) => memMap.set(String(m.id), m));

    const aidMembersMap = new Map<string, string[]>();
    (aidMemRes.data ?? []).forEach((am: any) => {
      const m = memMap.get(String(am.member_id));
      if (!m) return;
      const list = aidMembersMap.get(String(am.welfare_aid_id)) ?? [];
      list.push(formatMember(m));
      aidMembersMap.set(String(am.welfare_aid_id), list);
    });

    const donationRows = (donRes.data ?? []).map((r: any) => {
      const p = parseDateParts(r.received_date || r.created_at);
      return [
        r.donation_number ?? r.id ?? '',
        p.date,
        monthName(r.month, p.month),
        r.year ?? p.year,
        '',
        Number(r.amount ?? 0),
        formatPaymentMethod(r.payment_method),
        r.reference_number ?? '',
        r.note ?? '',
      ];
    });

    const aidFiles: Record<string, Array<{ url: string; name: string }>> = {};
    const aidRows = await Promise.all(
      (aidRes.data ?? []).map(async (r: any) => {
        const p = parseDateParts(r.date || r.created_at);
        const aidCode = String(r.aid_number ?? r.id ?? '');
        const catName = catMap.get(String(r.category_id)) ?? '';
        const benText = formatBeneficiary(benMap.get(String(r.beneficiary_id)));
        const deliveryList = aidMembersMap.get(String(r.id)) ?? [];
        if (deliveryList.length === 0 && r.member_id) {
          const directMem = formatMember(memMap.get(String(r.member_id)));
          if (directMem) deliveryList.push(directMem);
        }

        const rawFiles = [
          { raw: r.receipt_url, bucket: 'aid-receipts', fallback: `${aidCode}_receipt.jpg` },
          { raw: r.distribution_photo_url, bucket: 'aid-photos', fallback: `${aidCode}_photo.jpg` },
          { raw: r.additional_proof_url, bucket: 'aid-photos', fallback: `${aidCode}_proof.jpg` },
        ].filter((x) => Boolean(x.raw));

        const resolvedFiles: Array<{ url: string; name: string }> = [];
        for (const f of rawFiles) {
          const signed = await resolveStorageUrl(admin, String(f.raw), f.bucket);
          if (signed) resolvedFiles.push({ url: signed, name: fileNameFromUrl(String(f.raw), f.fallback) });
        }
        if (resolvedFiles.length > 0) aidFiles[aidCode] = resolvedFiles;

        return [
          aidCode,
          p.date,
          monthName(r.month, p.month),
          r.year ?? p.year,
          catName,
          r.description ?? '',
          Number(r.amount ?? 0),
          formatPaymentMethod(r.payment_method),
          r.reference_number ?? '',
          benText,
          deliveryList.join('; '),
          r.note ?? r.proof_notes ?? '',
          '',
        ];
      })
    );

    const statementFiles: Record<string, { name: string; year: number; month: string }> = {};
    const statementRows = await Promise.all(
      (stmRes.data ?? []).map(async (r: any) => {
        const p = parseDateParts(r.period_start || r.created_at);
        const stType = r.statement_type ?? r.statement_type_code ?? r.title ?? '';
        const defaultBucket = String(stType).toLowerCase().includes('official')
          ? 'official-statements'
          : 'public-statements';
        const signed = await resolveStorageUrl(admin, String(r.file_url ?? ''), defaultBucket);
        const stId = String(r.statement_number ?? r.id ?? '');
        const fname = fileNameFromUrl(String(r.file_url ?? ''), `${stId}.pdf`);
        if (signed) {
          statementFiles[stId] = { name: fname, year: Number(p.year), month: p.month };
        }
        return [stId, p.month, p.year, stType, signed];
      })
    );

    const userRows = (usrRes.data ?? []).map((r: any) => [
      r.id ?? '', r.full_name ?? '', r.email ?? '', r.mobile ?? '',
      r.role ?? '', r.position ?? '', r.status ?? '', r.last_seen_at ?? r.last_login_at ?? r.updated_at ?? '',
    ]);

    const memberRows = (memRes.data ?? []).map((r: any) => [
      r.member_code ?? r.legacy_code ?? r.id ?? '', r.member_code ?? r.legacy_code ?? '',
      r.name ?? '', r.father_name ?? '', r.mobile_number ?? '', r.role_designation ?? '',
      r.is_active ? 'Active' : 'Inactive', r.notes ?? '',
    ]);

    const payload = {
      secret: backupSecret,
      action: 'SYNC_APPROVED',
      tabs: {
        Donations: donationRows,
        Welfare_Aid: aidRows,
        Statements: statementRows,
        User: userRows,
        Members: memberRows,
      },
      aidFiles,
      statementFiles,
      allowTrashCleanup: true,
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
      user: userRows.length,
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
    const msg = err instanceof Error ? err.message : (typeof err === 'object' && err !== null && 'message' in err ? String((err as { message: unknown }).message) : JSON.stringify(err));
    if (logId) {
      await admin.from('backup_logs').update({
        status: 'failed',
        error_message: msg,
        completed_at: new Date().toISOString(),
      }).eq('id', logId);
    }
    await sendAlert('ALERT: Dast-e-Umeed Google Sheets Backup Failed', `Backup failed at ${new Date().toISOString()}\n\nError: ${msg}`).catch(() => {});
    return new Response(JSON.stringify({ ok: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});