import { PRIORITY } from "@/constants/priority";
import { Badge } from "@/components/ui/badge";
import type { BoardRole, Priority } from "@/types/api";
import { cn } from "@/utils/cn";

/** Icon (and optional word) for a card's priority. */
export function PriorityMark({ priority, withLabel, className }: { priority: Priority; withLabel?: boolean; className?: string }) {
  const p = PRIORITY[priority];
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", p.className, className)} title={`Priority: ${p.label}`}>
      <p.icon className="size-3.5" aria-hidden />
      {withLabel ? p.label : <span className="sr-only">{p.label}</span>}
    </span>
  );
}

export function RoleBadge({ role }: { role: BoardRole }) {
  return role === "OWNER" ? <Badge tone="brand">Owner</Badge> : role === "EDITOR" ? <Badge tone="primary">Editor</Badge> : <Badge>Viewer</Badge>;
}
