import { createClient } from "npm:@supabase/supabase-js@2";

const PROJECT_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;

if (!PROJECT_URL || !SERVICE_KEY) throw new Error("Supabase server credentials are not configured.");

const admin = createClient(PROJECT_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const SITE_ORIGIN = "https://ahmadwebworks.dev";
const cors = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed." }, { status: 405, headers: cors });
  if (req.headers.get("origin") && req.headers.get("origin") !== SITE_ORIGIN) {
    return Response.json({ error: "Origin not allowed." }, { status: 403, headers: cors });
  }

  try {
    const authorization = req.headers.get("authorization") ?? "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token || token === authorization) {
      return Response.json({ error: "A valid Founder session is required." }, { status: 401, headers: cors });
    }

    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) {
      return Response.json({ error: "Your session is invalid or expired." }, { status: 401, headers: cors });
    }

    const { data: caller, error: callerError } = await admin
      .from("profiles").select("role,account_status").eq("id", authData.user.id).maybeSingle();
    if (callerError || !caller || caller.role !== "admin" || caller.account_status !== "active") {
      return Response.json({ error: "Only an active Founder administrator can invite partners." }, { status: 403, headers: cors });
    }

    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const fullName = String(body.full_name ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: "Enter a valid partner email address." }, { status: 400, headers: cors });
    }
    if (fullName.length < 2 || fullName.length > 100) {
      return Response.json({ error: "Enter a valid partner name (2–100 characters)." }, { status: 400, headers: cors });
    }

    const { data: users, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (usersError) throw usersError;
    if (users.users.some(u => (u.email ?? "").trim().toLowerCase() === email)) {
      return Response.json({ error: "An account already exists for this email. Do not send a duplicate invitation." }, { status: 409, headers: cors });
    }

    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: "https://ahmadwebworks.dev/portal.html?flow=invite",
      data: { full_name: fullName }
    });
    if (inviteError || !invited?.user?.id) throw inviteError ?? new Error("Invitation did not return a user.");

    const { data: assignedProfile, error: roleError } = await admin.from("profiles")
      .update({ role: "partner", account_status: "active" })
      .eq("id", invited.user.id)
      .select("id,role,account_status")
      .maybeSingle();
    if (roleError || !assignedProfile ||
        assignedProfile.role !== "partner" ||
        assignedProfile.account_status !== "active") {
      const { error: suspendError } = await admin.from("profiles")
        .update({ account_status: "suspended" })
        .eq("id", invited.user.id);
      console.error("Partner role assignment failed:", roleError?.message ?? "Profile row was not updated");
      if (suspendError) console.error("Partner account suspension also failed:", suspendError.message);
      throw new Error("The invitation account was created, but Partner access could not be verified. The account was suspended where possible; contact the Founder before retrying.");
    }

    return Response.json({
      ok: true,
      message: "Partner invitation sent. The recipient can accept the invitation, sign in and complete their public profile."
    }, { headers: cors });
  } catch (error) {
    console.error("invite-partner:", error);
    return Response.json({ error: error instanceof Error ? error.message : "Partner invitation failed." }, { status: 500, headers: cors });
  }
});
