import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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
    const userId = String(body?.userId ?? "").trim();
    const nextStatus = String(body?.status ?? "").trim().toLowerCase();

    if (!userId || !["active", "disabled"].includes(nextStatus)) {
      return new Response(JSON.stringify({ error: "Valid userId and status ('active' or 'disabled') are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (userId === callerData.user.id && nextStatus === "disabled") {
      return new Response(JSON.stringify({ error: "You cannot disable your own active Admin account." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: target, error: targetErr } = await adminClient
      .from("profiles")
      .select("id, email, full_name, role, status")
      .eq("id", userId)
      .single();

    if (targetErr || !target) {
      return new Response(JSON.stringify({ error: "User profile not found." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Prevent enabling a second active single-seat holder
    if (nextStatus === "active" && SINGLE_SEAT_ROLES.has(target.role)) {
      const { data: conflict } = await adminClient
        .from("profiles")
        .select("id, full_name, email")
        .eq("role", target.role)
        .eq("status", "active")
        .neq("id", userId)
        .maybeSingle();

      if (conflict) {
        return new Response(
          JSON.stringify({
            error: `Cannot enable this ${target.role} account because ${conflict.full_name || conflict.email} is currently the active ${target.role}. Disable or replace the active holder first.`,
          }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // 1. Update Auth ban state (backend login enforcement)
    const { error: authUpdErr } = await adminClient.auth.admin.updateUserById(userId, {
      ban_duration: nextStatus === "disabled" ? "876000h" : "none",
    });

    if (authUpdErr) {
      return new Response(JSON.stringify({ error: `Auth status update failed: ${authUpdErr.message}` }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Update profile status
    const { error: profUpdErr } = await adminClient
      .from("profiles")
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("id", userId);

    if (profUpdErr) {
      // Revert Auth ban state if profile update fails
      await adminClient.auth.admin.updateUserById(userId, {
        ban_duration: target.status === "disabled" ? "876000h" : "none",
      });
      return new Response(JSON.stringify({ error: `Profile status update failed: ${profUpdErr.message}` }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. Log in audit_logs
    await adminClient.from("audit_logs").insert({
      user_id: callerData.user.id,
      user_role: "admin",
      action: nextStatus === "disabled" ? "disable_account" : "enable_account",
      entity_type: "profiles",
      entity_id: userId,
      old_values: { status: target.status, email: target.email, full_name: target.full_name },
      new_values: { status: nextStatus, email: target.email, full_name: target.full_name },
    });

    return new Response(JSON.stringify({ ok: true, userId, status: nextStatus }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Status update failed." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
