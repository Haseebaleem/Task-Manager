import { CheckSquare, MessageSquare } from "lucide-react";
import { AvatarStack } from "@/components/common/Avatar";
import { DueBadge } from "@/components/common/DueBadge";
import { LabelChip } from "@/components/common/LabelChip";
import { PriorityMark } from "@/components/common/StatusBadge";
import type { BoardData, CardSummary } from "@/types/api";
import { cardsIn } from "../utils/board-cache";

/** The same cards as a list, grouped by column: easier to scan on a phone or with many cards. */
export function BoardListView({ data, visible, onOpen }: { data: BoardData; visible: CardSummary[]; onOpen: (id: string) => void }) {
  const shown = new Set(visible.map((c) => c.id));
  const members = new Map(data.members.map((m) => [m.id, m]));
  const labels = new Map(data.labels.map((l) => [l.id, l]));
  return (
    <div className="space-y-6 px-4 pb-8 sm:px-6" data-tour="board">
      {data.columns.map((col) => {
        const cards = cardsIn(data, col.id).filter((c) => shown.has(c.id));
        return (
          <section key={col.id}>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              {col.name}
              <span className="num rounded-full bg-muted px-2 text-xs font-medium text-muted-foreground">{cards.length}</span>
            </h2>
            {cards.length === 0 ? (
              <p className="rounded-xl border border-dashed px-3 py-3 text-xs text-muted-foreground">No cards</p>
            ) : (
              <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                {cards.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => onOpen(c.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 text-left hover:bg-accent/60">
                      <span className="num w-14 shrink-0 text-xs text-muted-foreground">
                        {data.board.key}-{c.number}
                      </span>
                      <PriorityMark priority={c.priority} />
                      <span className={`min-w-0 flex-1 basis-40 text-sm font-medium ${c.completedAt ? "text-muted-foreground line-through" : ""}`}>{c.title}</span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {c.labelIds.map((id) => labels.get(id)).filter(Boolean).map((l) => <LabelChip key={l!.id} label={l!} />)}
                        {c.checklist.total > 0 && (
                          <span className="num inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <CheckSquare className="size-3" /> {c.checklist.done}/{c.checklist.total}
                          </span>
                        )}
                        {c.commentCount > 0 && (
                          <span className="num inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <MessageSquare className="size-3" /> {c.commentCount}
                          </span>
                        )}
                        {c.dueDate && <DueBadge due={c.dueDate} completed={Boolean(c.completedAt)} />}
                        <AvatarStack people={c.assigneeIds.map((id) => members.get(id)).filter((m) => m !== undefined)} size="xs" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
