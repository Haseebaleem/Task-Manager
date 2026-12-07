import { CheckSquare, MessageSquare } from "lucide-react";
import { Link } from "react-router";
import { DueBadge } from "@/components/common/DueBadge";
import { BoardDot, LabelChip } from "@/components/common/LabelChip";
import { PriorityMark } from "@/components/common/StatusBadge";
import type { Task } from "@/types/api";
import { cn } from "@/utils/cn";

/** One card assigned to me, linking to its board with the card open. */
export function TaskRow({ task, compact }: { task: Task; compact?: boolean }) {
  const done = Boolean(task.completedAt);
  return (
    <Link
      to={`/app/boards/${task.board.id}?card=${task.id}`}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-accent/60"
    >
      <PriorityMark priority={task.priority} />
      <span className="min-w-0 flex-1 basis-48">
        <span className={cn("block truncate text-sm font-medium", done && "text-muted-foreground line-through")}>{task.title}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <BoardDot color={task.board.color} />
          <span className="truncate">{task.board.name}</span>
          <span className="num">
            · {task.board.key}-{task.number}
          </span>
          <span>· {task.column.name}</span>
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-2">
        {!compact && task.labels.slice(0, 3).map((l) => <LabelChip key={l.id} label={l} />)}
        {!compact && task.checklist.total > 0 && (
          <span className="num inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <CheckSquare className="size-3" /> {task.checklist.done}/{task.checklist.total}
          </span>
        )}
        {!compact && task.commentCount > 0 && (
          <span className="num inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <MessageSquare className="size-3" /> {task.commentCount}
          </span>
        )}
        {task.dueDate && <DueBadge due={task.dueDate} completed={done} />}
      </span>
    </Link>
  );
}
