import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { code } = await req.json().catch(() => ({ code: '' }));
    const cleanCode = String(code || '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      return new Response(JSON.stringify({ error: 'Enter a valid 6-digit code.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('Authorization') || '';
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: record, error: fetchErr } = await adminClient
      .from('email_otp_codes')
      .select('*')
      .eq('user_id', user.id)
      .is('used_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchErr || !record) {
      return new Response(JSON.stringify({ error: 'No active verification code found. Request a new code.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (new Date(record.expires_at).getTime() < Date.now()) {
      await adminClient.from('email_otp_codes').update({ used_at: new Date().toISOString() }).eq('id', record.id);
      return new Response(JSON.stringify({ error: 'Verification code expired. Please request a new code.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (record.attempts >= record.max_attempts) {
      await adminClient.from('email_otp_codes').update({ used_at: new Date().toISOString() }).eq('id', record.id);
      return new Response(JSON.stringify({ error: 'Too many failed attempts. Please request a new code.' }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const expectedHash = await sha256Hex(`${user.id}:${cleanCode}`);
    if (expectedHash !== record.code_hash) {
      await adminClient
        .from('email_otp_codes')
        .update({ attempts: record.attempts + 1 })
        .eq('id', record.id);
      const remaining = Math.max(0, record.max_attempts - (record.attempts + 1));
      return new Response(JSON.stringify({ error: `Invalid code. ${remaining} attempt(s) remaining.` }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Mark as used to prevent reuse
    await adminClient
      .from('email_otp_codes')
      .update({ used_at: new Date().toISOString() })
      .eq('id', record.id);

    return new Response(JSON.stringify({ ok: true, verified: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});