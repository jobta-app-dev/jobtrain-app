import { schoolDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export async function getAdminTrainingPeriodsData() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("training_periods")
    .select("id, name, start_date, end_date, is_active")
    .order("start_date", { ascending: false }).order("name");
  if (error) throw new Error("Could not load training periods.");
  const periods = data ?? [];
  return { periods, active: periods.find((period) => period.is_active) ?? null, today: schoolDate() };
}
