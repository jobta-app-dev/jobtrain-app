import { ShieldCheck } from "lucide-react";

export function Brand() {
  return <span className="inline-flex items-center gap-2.5 whitespace-nowrap text-base font-bold tracking-display">
    <span aria-hidden="true" className="grid size-[34px] shrink-0 place-items-center rounded-md bg-primary text-primary-foreground"><ShieldCheck className="size-[19px]" strokeWidth={1.8} /></span>
    JobTrain Reporter
  </span>;
}
