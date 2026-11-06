import type { Tables } from "@/lib/database.types";

export type Profile = Tables<"profiles">;

export function homeForProfile(profile: Pick<Profile, "role" | "status">) {
  if (profile.role === "teacher" && profile.status !== "active") {
    return "/pending-approval";
  }

  switch (profile.role) {
    case "student":
      return "/student/today";
    case "teacher":
      return "/teacher/dashboard";
    case "mentor":
      return "/mentor/queue";
    case "admin":
      return "/admin/dashboard";
  }

  return "/login";
}
