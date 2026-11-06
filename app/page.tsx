import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { homeForProfile } from "@/lib/roles";

export const instant = false;

export default async function Home() {
  const profile = await getCurrentProfile();
  redirect(profile ? homeForProfile(profile) : "/login");
}
