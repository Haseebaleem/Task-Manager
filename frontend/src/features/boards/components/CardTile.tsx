import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlignLeft, CheckSquare, MessageSquare } from "lucide-react";
import { memo } from "react";
import { Avatar, AvatarStack } from "@/components/common/Avatar";
import { DueBadge } from "@/components/common/DueBadge";
import { LabelChip } from "@/components/common/LabelChip";
import { PriorityMark } from "@/components/common/StatusBadge";
import type { CardSummary, Label, Member } from "@/types/api";
import { cn } from "@/utils/cn";
import type { PresenceUser } from "../hooks/useBoardRealtime";

interface TileProps {
  card: CardSummary;
  boardKey: string;
  labels: Map<string, Label>;
  members: Map<string, Member>;
  viewers: PresenceUser[];
  onOpen: (id: string) => void;
  overlay?: boolean;
}

/** One card on the board. */
export const CardTile = memo(function CardTile({ card, boardKey, labels, members, viewers, onOpen, overlay }: TileProps) {
  const cardLabels = card.labelIds.map((id) => labels.get(id)).filter((l): l is Label => Boolean(l));
  const assignees = card.assigneeIds.map((id) => members.get(id)).filter((m): m is Member => Boolean(m));
  const checklistDone = card.checklist.total > 0 && card.checklist.done === card.checklist.total;
  return (
    <div
      className={cn(
        "group relative rounded-xl border bg-card p-3 text-left shadow-card transition-[border-color,box-shadow]",
        "hover:border-primary/40",
        overlay && "rotate-[1.5deg] cursor-grabbing border-primary/50 shadow-2xl",
        viewers.length > 0 && "ring-2 ring-offset-1 ring-offset-column",
      )}
      style={viewers[0] ? { ["--tw-ring-color" as string]: `oklch(0.62 0.17 ${viewers[0].avatarHue})` } : undefined}
    >
      <button type="button" onClick={() => onOpen(card.id)} className="absolute inset-0 z-0 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label={`Open ${boardKey}-${card.number}: ${card.title}`} />
      <div className="pointer-events-none relative z-[1] space-y-2">
        {cardLabels.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {cardLabels.map((l) => (
              <LabelChip key={l.id} label={l} />
            ))}
          </div>
        )}
        <p className={cn("text-sm leading-snug font-medium [overflow-wrap:anywhere]", card.completedAt && "text-muted-foreground")}>{card.title}</p>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] text-muted-foreground">
          <span className="num font-medium">{boardKey}-{card.number}</span>
          {card.priority !== "NONE" && <PriorityMark priority={card.priority} />}
          {card.dueDate && <DueBadge due={card.dueDate} completed={Boolean(card.completedAt)} />}
          {card.checklist.total > 0 && (
            <span className={cn("inline-flex items-center gap-1", checklistDone && "text-success")} title="Checklist">
              <CheckSquare className="size-3" /> <span className="num">{card.checklist.done}/{card.checklist.total}</span>
            </span>
          )}
          {card.commentCount > 0 && (
            <span className="inline-flex items-center gap-1" title="Comments">
              <MessageSquare className="size-3" /> <span className="num">{card.commentCount}</span>
            </span>
          )}
          {card.hasDescription && <AlignLeft className="size-3" aria-label="Has a description" />}
          {assignees.length > 0 && (
            <span className="ml-auto">
              <AvatarStack people={assignees} max={3} size="xs" />
            </span>
          )}
        </div>
      </div>
      {viewers.length > 0 && (
        <span className="pointer-events-none absolute -top-2 -right-2 z-[2] flex -space-x-1" title={`${viewers.map((v) => v.name).join(", ")} looking at this card`}>
          {viewers.slice(0, 2).map((v) => (
            <Avatar key={v.id} person={v} size="xs" ring />
          ))}
        </span>
      )}
    </div>
  );
});

/** A card that can be dragged (editors and owners). */
export function SortableCard(props: TileProps & { disabled: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.card.id, disabled: props.disabled, data: { type: "card" } });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("touch-manipulation list-none", isDragging && "opacity-40", !props.disabled && "cursor-grab active:cursor-grabbing")}
      data-card-id={props.card.id}
      {...attributes}
      {...listeners}
      // The tile has its own button; the drag handle is the whole tile, not a tab stop.
      tabIndex={-1}
      role="listitem"
      aria-roledescription={props.disabled ? undefined : "draggable card"}
    >
      <CardTile {...props} />
    </li>
  );
}
