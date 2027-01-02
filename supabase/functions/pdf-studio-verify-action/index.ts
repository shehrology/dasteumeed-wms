import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://dasteumeedwelfare.pages.dev",
  "http://localhost:5173",
  "http://localhost:4173",
]);

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://dasteumeedwelfare.pages.dev";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const ROLE_TEMPLATES: Record<string, string[]> = {
  president: [
    "appointment_letter",
    "membership_confirmation",
    "welcome_letter",
    "warning_notice",
    "experience_certificate",
    "volunteer_certificate",
  ],
  information_secretary: [
    "official_notes",
    "meeting_minutes",
    "meeting_attendance",
    "membership_application",
    "resignation_letter",
  ],
  chairman_committee: ["ration_slip"],
  finance_officer: ["donation_receipt"],
  admin: [
    "official_notes",
    "meeting_minutes",
    "ration_slip",
    "resignation_letter",
    "welcome_letter",
    "membership_application",
    "appointment_letter",
    "membership_confirmation",
    "experience_certificate",
    "meeting_attendance",
    "warning_notice",
    "donation_receipt",
    "volunteer_certificate",
  ],
};

const LETTERHEAD_ROLES = new Set(["admin", "president"]);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: buildCorsHeaders(req) });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";

    if (!supabaseUrl || !serviceRoleKey || !authHeader) {
      return new Response(JSON.stringify({ error: "Missing server config or auth token." }), {
        status: 401,
        headers: { ...buildCorsHeaders(req), "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    const { data: callerData, error: callerErr } = await adminClient.auth.getUser(token);

    if (callerErr || !callerData?.user) {
      return new Response(JSON.stringify({ error: "Invalid or expired session" }), {
        status: 401,
        headers: { ...buildCorsHeaders(req), "Content-Type": "application/json" },
      });
    }

    const user = callerData.user;
    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("id, role, status")
      .eq("id", user.id)
      .single();

    if (profileError || !profile || profile.status !== "active") {
      return new Response(JSON.stringify({ error: "Account is not active" }), {
        status: 403,
        headers: { ...buildCorsHeaders(req), "Content-Type": "application/json" },
      });
    }

    const role = String(profile.role);
    const allowedTemplates = ROLE_TEMPLATES[role];
    if (!allowedTemplates) {
      return new Response(JSON.stringify({ error: "Role is not authorized for PDF Studio" }), {
        status: 403,
        headers: { ...buildCorsHeaders(req), "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "export_pdf");
    const templateId = String(body?.templateId || "");
    const referenceNo = String(body?.referenceNo || "");

    if (action === "manage_signature" || action === "sync_template") {
      if (role !== "admin") {
        return new Response(JSON.stringify({ error: "Administrator role required" }), {
          status: 403,
          headers: { ...buildCorsHeaders(req), "Content-Type": "application/json" },
        });
      }
    } else if (action === "download_letterhead") {
      if (!LETTERHEAD_ROLES.has(role)) {
        return new Response(JSON.stringify({ error: "Not authorized to download blank letterhead" }), {
          status: 403,
          headers: { ...buildCorsHeaders(req), "Content-Type": "application/json" },
        });
      }
    } else {
      if (!templateId || !allowedTemplates.includes(templateId)) {
        return new Response(JSON.stringify({ error: "Not authorized for this template" }), {
          status: 403,
          headers: { ...buildCorsHeaders(req), "Content-Type": "application/json" },
        });
      }
    }

    try {
      const { error: auditErr } = await adminClient.from("audit_logs").insert({
        user_id: user.id,
        user_role: role,
        action: `pdf_studio_${action}`,
        entity_type: "pdf_studio",
        entity_id: templateId || "blank_letterhead",
        new_values: { template_id: templateId || null, reference_no: referenceNo || null },
      });
    } catch {
      // Ignore non-critical audit insert issues
    }

    return new Response(
      JSON.stringify({ authorized: true, role, templateId: templateId || null }),
      { status: 200, headers: { ...buildCorsHeaders(req), "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Server error" }),
      { status: 500, headers: { ...buildCorsHeaders(req), "Content-Type": "application/json" } }
    );
  }
});

