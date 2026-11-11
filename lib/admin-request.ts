import { createClient } from "@/lib/supabase/server";

export async function getAdminRequest(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return { response: Response.json({ error: "Request not allowed." }, { status: 403 }) };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { response: Response.json({ error: "Sign in as an admin." }, { status: 401 }) };

  const { data: profile } = await supabase.from("profiles").select("id, role, status, deleted").eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "admin" || profile.status !== "active" || profile.deleted) {
    return { response: Response.json({ error: "Admin access required." }, { status: 403 }) };
  }
  return { supabase, actorId: user.id };
}
