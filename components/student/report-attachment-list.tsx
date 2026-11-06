import { Eye, FileText, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export type AttachmentLink = { id: string; file_name: string; mime_type?: string; signedUrl: string | null };

export function ReportAttachmentList({ attachments }: { attachments: AttachmentLink[] }) {
  if (!attachments.length) return null;
  return <ul className="grid gap-2">
    {attachments.map((attachment) => {
      const isPdf = attachment.mime_type === "application/pdf" || attachment.file_name.toLowerCase().endsWith(".pdf");
      const Icon = isPdf ? FileText : ImageIcon;
      return <li key={attachment.id} className="flex min-w-0 items-center gap-2.5 rounded-md border p-2.5">
        <span aria-hidden="true" className="grid size-[46px] shrink-0 place-items-center rounded-md bg-primary/[0.07]"><Icon className="size-[22px]" strokeWidth={1.8} /></span>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{attachment.file_name}</span><span className="block text-xs text-muted-foreground">{attachment.signedUrl ? isPdf ? "PDF attachment" : "Photo attachment" : "Preview unavailable"}</span></span>
        <Button size="sm" variant="outline" className="h-11 shrink-0 md:h-[34px]" disabled={!attachment.signedUrl} nativeButton={false}
          render={<a href={attachment.signedUrl ?? undefined} target="_blank" rel="noreferrer" />} aria-label={`View ${attachment.file_name}`}><Eye aria-hidden="true" />View</Button>
      </li>;
    })}
  </ul>;
}
