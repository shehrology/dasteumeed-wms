import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ALLOWED_ROLES = new Set(["admin", "president", "finance_officer", "verification", "information_secretary", "chairman_committee"]);
const SINGLE_SEAT_ROLES = new Set(["admin", "president", "finance_officer", "information_secretary", "chairman_committee"]);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!supabaseUrl || !serviceRoleKey || !authHeader) {
      return new Response(JSON.stringify({ error: "Missing server config or auth token." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const { data: callerData, error: callerErr } = await adminClient.auth.getUser(token);
    if (callerErr || !callerData?.user) {
      return new Response(JSON.stringify({ error: "Invalid session." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: callerProfile } = await adminClient
      .from("profiles")
      .select("role, status")
      .eq("id", callerData.user.id)
      .single();

    if (callerProfile?.role !== "admin" || callerProfile?.status !== "active") {
      return new Response(JSON.stringify({ error: "Active Admin access required." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");
    const fullName = String(body?.full_name ?? "").trim();
    const mobile = String(body?.mobile ?? "").trim();
    const position = String(body?.position ?? "").trim();
    const role = String(body?.role ?? "finance_officer").trim().toLowerCase();
    const replaceExisting = Boolean(body?.replace_existing);

    if (!email || !fullName || !password) {
      return new Response(JSON.stringify({ error: "Full name, email, and password are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!ALLOWED_ROLES.has(role)) {
      return new Response(JSON.stringify({ error: `Invalid role: ${role}` }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check single-seat active account for admin, president, finance
    let existingHolder: { id: string; full_name: string | null; email: string; role: string } | null = null;
    if (SINGLE_SEAT_ROLES.has(role)) {
      const { data: existing } = await adminClient
        .from("profiles")
        .select("id, full_name, email, role")
        .eq("role", role)
        .eq("status", "active")
        .maybeSingle();

      if (existing) {
        existingHolder = existing;
        if (!replaceExisting) {
          return new Response(
            JSON.stringify({
              error: `An active ${role} account (${existing.full_name || existing.email}) already exists. Confirmation is required to replace it.`,
              requires_replacement: true,
              existing_user: existing,
            }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    }

    // Step 1: Create new Auth user first
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: existingHolder ? "verification" : role },
    });

    if (createErr || !created?.user) {
      return new Response(JSON.stringify({ error: createErr?.message || "Failed to create Auth user." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Step 2: Atomic replacement or normal profile insert
    if (SINGLE_SEAT_ROLES.has(role) && existingHolder) {
      const { error: rpcErr } = await adminClient.rpc("replace_single_seat_profile", {
        p_old_user_id: existingHolder.id,
        p_new_user_id: created.user.id,
        p_email: email,
        p_full_name: fullName,
        p_mobile: mobile,
        p_position: position,
        p_role: role,
        p_actor_id: callerData.user.id,
      });

      if (rpcErr) {
        // Rollback new Auth user so old account remains completely untouched
        await adminClient.auth.admin.deleteUser(created.user.id);
        return new Response(JSON.stringify({ error: `Atomic replacement failed: ${rpcErr.message}` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Step 3: Immediately revoke login access of the replaced Auth user
      await adminClient.auth.admin.updateUserById(existingHolder.id, {
        ban_duration: "876000h",
      });

      return new Response(
        JSON.stringify({
          ok: true,
          replaced: true,
          replacedUserId: existingHolder.id,
          replacedSelf: existingHolder.id === callerData.user.id,
          userId: created.user.id,
          email,
          role,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Normal creation (verification or first holder of a role)
    const { error: profileErr } = await adminClient.from("profiles").upsert({
      id: created.user.id,
      email,
      full_name: fullName,
      mobile,
      position: position || null,
      role,
      status: "active",
    });

    if (profileErr) {
      await adminClient.auth.admin.deleteUser(created.user.id);
      return new Response(JSON.stringify({ error: `Profile creation failed: ${profileErr.message}` }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true, replaced: false, userId: created.user.id, email, role }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Create user failed." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
