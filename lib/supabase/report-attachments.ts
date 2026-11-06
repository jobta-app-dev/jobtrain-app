import type { Tables } from "@/lib/database.types";
import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export async function withSignedUrls(
  supabase: SupabaseServerClient,
  attachments: Tables<"report_attachments">[],
) {
  return Promise.all(attachments.map(async (attachment) => {
    const { data } = await supabase.storage
      .from("report-attachments")
      .createSignedUrl(attachment.storage_path, 300);
    return { ...attachment, signedUrl: data?.signedUrl ?? null };
  }));
}
