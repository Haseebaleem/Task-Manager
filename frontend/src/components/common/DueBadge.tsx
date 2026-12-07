import { CalendarClock, CheckCircle2 } from "lucide-react";
import { cn } from "@/utils/cn";
import { dueLabel, dueState } from "@/utils/format";

const TONE = {
  overdue: "bg-danger/12 text-danger",
  today: "bg-warning/15 text-warning",
  soon: "bg-warning/10 text-warning",
  later: "bg-muted text-muted-foreground",
  done: "bg-success/12 text-success",
} as const;

/** Due date as "Today" / "Tomorrow" / "Fri 24 Dec", coloured by how close it is. */
export function DueBadge({ due, completed, className }: { due: string; completed?: boolean; className?: string }) {
  const state = dueState(due, completed);
  const Icon = state === "done" ? CheckCircle2 : CalendarClock;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap", TONE[state], className)} title={state === "overdue" ? "Overdue" : "Due date"}>
      <Icon className="size-3" aria-hidden />
      {dueLabel(due)}
    </span>
  );
}
