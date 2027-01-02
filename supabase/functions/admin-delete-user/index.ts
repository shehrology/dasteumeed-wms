import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const PROTECTED_ROLES = new Set(["admin", "president", "finance_officer", "information_secretary", "chairman_committee"]);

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
    const { data: userData, error: authErr } = await adminClient.auth.getUser(token);
    if (authErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Invalid session." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: callerProfile } = await adminClient
      .from("profiles")
      .select("role, status")
      .eq("id", userData.user.id)
      .single();

    if (callerProfile?.role !== "admin" || callerProfile?.status !== "active") {
      return new Response(JSON.stringify({ error: "Active Admin access required." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { userId } = await req.json();
    if (!userId) {
      return new Response(JSON.stringify({ error: "userId is required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (userId === userData.user.id) {
      return new Response(JSON.stringify({ error: "Cannot delete your own admin account." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch target profile and enforce role protection
    const { data: targetProfile } = await adminClient
      .from("profiles")
      .select("id, role, status, email, full_name")
      .eq("id", userId)
      .maybeSingle();

    if (!targetProfile) {
      return new Response(JSON.stringify({ error: "Target user profile not found." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (PROTECTED_ROLES.has(String(targetProfile.role).toLowerCase()) && String(targetProfile.status).toLowerCase() === "active") {
      return new Response(
        JSON.stringify({
          error: `Permanent deletion is blocked for active ${targetProfile.role} accounts. Disable or replace the account first.`,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Account cleanup (only explicitly associated records)
    for (const [table, col] of [
      ["notifications", "user_id"],
      ["notifications", "recipient_id"],
      ["verification_query_responses", "author_id"],
    ] as const) {
      const { error } = await adminClient.from(table).delete().eq(col, userId);
      if (error && !/does not exist|relation|column/i.test(error.message)) {
        return new Response(JSON.stringify({ error: `${table}.${col} delete failed: ${error.message}` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    for (const [table, col] of [
      ["verification_queries", "created_by"],
      ["verification_queries", "cleared_by"],
    ] as const) {
      const { error } = await adminClient.from(table).update({ [col]: null }).eq(col, userId);
      if (error && !/does not exist|relation|column/i.test(error.message)) {
        return new Response(JSON.stringify({ error: `${table}.${col} detach failed: ${error.message}` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Detach audit_logs.user_id safely via SECURITY DEFINER RPC (respects immutability trigger)
    const { error: auditErr } = await adminClient.rpc("detach_user_audit_logs", { p_user_id: userId });
    if (auditErr) {
      return new Response(JSON.stringify({ error: `audit_logs.user_id detach failed: ${auditErr.message}` }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: profErr } = await adminClient.from("profiles").delete().eq("id", userId);
    if (profErr) {
      return new Response(JSON.stringify({ error: `profiles delete failed: ${profErr.message}` }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: delErr } = await adminClient.auth.admin.deleteUser(userId);
    if (delErr) {
      return new Response(JSON.stringify({ error: delErr.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Delete failed." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

