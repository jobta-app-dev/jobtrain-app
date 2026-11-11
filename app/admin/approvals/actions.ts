"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import type { ActionState } from "@/lib/action-state";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type InviteState = ActionState & { code?: string };

export async function generateTeacherInvite(): Promise<InviteState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_teacher_invite_code");
  if (error || typeof data !== "string" || !/^[A-Z0-9]{20}$/.test(data)) {
    return { ok: false, message: "Could not generate an invite code. Try again." };
  }
  revalidatePath("/admin/approvals");
  return { ok: true, message: "Invite code generated.", code: data };
}

export async function decideTeacherRegistration(teacherId: string, decision: "approve" | "reject"): Promise<ActionState> {
  await requireRole("admin");
  if (!uuidPattern.test(teacherId) || !["approve", "reject"].includes(decision)) {
    return { ok: false, message: "Invalid teacher request." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc(decision === "approve" ? "approve_teacher_registration" : "reject_teacher_registration", {
    p_teacher_id: teacherId,
  });
  if (error) {
    return { ok: false, message: error.message.includes("no longer pending")
      ? "This request has already been reviewed. Refresh the page."
      : "Could not update this teacher request. Try again." };
  }
  revalidatePath("/admin/approvals");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/users");
  return { ok: true, message: decision === "approve" ? "Teacher approved and assigned to the requested classes." : "Teacher registration rejected." };
}
