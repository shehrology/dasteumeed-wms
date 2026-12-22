import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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
      .select("role")
      .eq("id", userData.user.id)
      .single();

    if (callerProfile?.role !== "admin") {
      return new Response(JSON.stringify({ error: "Admin access required." }), {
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

    // Delete user-owned rows that should not remain orphaned
    for (const [table, col] of [
      ["notifications", "user_id"],
      ["verification_query_responses", "author_id"],
    ] as const) {
      const { error } = await adminClient.from(table).delete().eq(col, userId);
      if (error && !/does not exist|relation/i.test(error.message)) {
        return new Response(JSON.stringify({ error: ${table}. delete failed:  }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Detach all referencing foreign keys pointing to public.profiles(id)
    const detachTargets: Array<[string, string]> = [
      ["expense_categories", "created_by"],
      ["donations", "created_by"],
      ["donations", "approved_by"],
      ["donations", "deleted_by"],
      ["welfare_aid", "created_by"],
      ["welfare_aid", "approved_by"],
      ["welfare_aid", "deleted_by"],
      ["statements", "uploaded_by"],
      ["statements", "approved_by"],
      ["statements", "deleted_by"],
      ["audit_logs", "user_id"],
      ["deletion_logs", "deleted_by"],
      ["beneficiaries", "created_by"],
      ["members", "created_by"],
      ["approval_history", "submitted_by"],
      ["approval_history", "reviewed_by"],
      ["monthly_closings", "prepared_by"],
      ["monthly_closings", "reviewed_by"],
      ["monthly_closings", "closed_by"],
      ["reconciliations", "performed_by"],
      ["opening_balance", "set_by"],
      ["deletion_requests", "requested_by"],
      ["deletion_requests", "reviewed_by"],
      ["verification_queries", "created_by"],
      ["verification_queries", "cleared_by"],
    ];

    for (const [table, col] of detachTargets) {
      const { error } = await adminClient.from(table).update({ [col]: null }).eq(col, userId);
      if (error && !/does not exist|relation|column/i.test(error.message)) {
        return new Response(JSON.stringify({ error: ${table}. detach failed:  }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const { error: profErr } = await adminClient.from("profiles").delete().eq("id", userId);
    if (profErr) {
      return new Response(JSON.stringify({ error: profiles delete failed:  }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: delErr } = await adminClient.auth.admin.deleteUser(userId);
    if (delErr) {
      return new Response(
        JSON.stringify({
          error: delErr.message,
          code: delErr.code ?? null,
          status: delErr.status ?? null,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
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
