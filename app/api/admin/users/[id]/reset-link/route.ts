import { getAdminRequest } from "@/lib/admin-request";
import { createAdminClient } from "@/lib/supabase/admin";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await getAdminRequest(request);
  if ("response" in gate) return gate.response;
  const { id } = await context.params;
  if (!uuid.test(id)) return Response.json({ error: "Invalid user." }, { status: 400 });
  const { data: target, error } = await gate.supabase.from("profiles").select("id, email, deleted").eq("id", id).maybeSingle();
  if (error || !target) return Response.json({ error: "User not found." }, { status: 404 });
  if (target.deleted) return Response.json({ error: "Reactivate this user before generating a reset link." }, { status: 409 });

  const service = createAdminClient();
  const { data, error: linkError } = await service.auth.admin.generateLink({ type: "recovery", email: target.email });
  const tokenHash = data.properties?.hashed_token;
  if (linkError || !tokenHash) return Response.json({ error: "Could not generate a reset link." }, { status: 400 });

  const url = new URL("/auth/confirm", request.url);
  url.searchParams.set("token_hash", tokenHash);
  url.searchParams.set("type", "recovery");
  const { error: auditError } = await service.from("audit_logs").insert({
    actor_id: gate.actorId, action: "admin.generate_password_reset_link", target_type: "profiles", target_id: id,
    after: { generated: true },
  });
  if (auditError) return Response.json({ error: "The link was generated, but its audit entry could not be saved. Generate a new link after refreshing." }, { status: 500 });
  return Response.json({ link: url.toString() });
}
