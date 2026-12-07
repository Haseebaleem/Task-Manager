import { Link } from "react-router";
import { Avatar } from "@/components/common/Avatar";
import { BoardDot } from "@/components/common/LabelChip";
import type { Activity } from "@/types/api";
import { timeAgo } from "@/utils/format";

type Change = { field: string; from?: string | null; to?: string | null; added?: string[]; removed?: string[] };

const FIELD: Record<string, string> = { title: "title", description: "description", priority: "priority", dueDate: "due date", assignees: "assignees", labels: "labels" };

function describeChange(c: Change) {
  if (c.field === "assignees" || c.field === "labels") {
    const parts = [];
    if (c.added?.length) parts.push(`added ${c.added.join(", ")}`);
    if (c.removed?.length) parts.push(`removed ${c.removed.join(", ")}`);
    return `${parts.join(" and ")} ${c.field === "labels" ? "(labels)" : ""}`.trim();
  }
  if (c.field === "description") return "edited the description";
  if (c.field === "dueDate") return c.to ? `set the due date to ${c.to}` : "removed the due date";
  return `changed the ${FIELD[c.field] ?? c.field}${c.to ? ` to ${c.to}` : ""}`;
}

/** One line of history, in words. */
function describe(a: Activity): string {
  const m = a.metadata as Record<string, unknown>;
  const s = (k: string) => String(m[k] ?? "");
  switch (a.type) {
    case "BOARD_CREATED":
      return `created the board`;
    case "BOARD_UPDATED":
      return "updated the board settings";
    case "MEMBER_ADDED":
      return `added ${s("name") || "a member"} as ${s("role").toLowerCase()}`;
    case "MEMBER_ROLE_CHANGED":
      return `made ${s("name")} ${s("to").toLowerCase()}`;
    case "MEMBER_REMOVED":
      return m.left ? "left the board" : `removed ${s("name")}`;
    case "COLUMN_CREATED":
      return `added the column ${s("name")}`;
    case "COLUMN_UPDATED":
      return `changed the column ${s("name")}`;
    case "COLUMN_DELETED":
      return `deleted the column ${s("name")}`;
    case "CARD_CREATED":
      return `created {card} in ${s("column")}`;
    case "CARD_UPDATED":
      return `updated {card}: ${((m.changes as Change[] | undefined) ?? []).map(describeChange).join("; ") || "edited"}`;
    case "CARD_MOVED":
      return `moved {card} from ${s("from")} to ${s("to")}`;
    case "CARD_MOVED_BACK":
      return `moved {card} back from ${s("from")} to ${s("to")}`;
    case "CARD_COMPLETED":
      return `completed {card}`;
    case "CARD_ARCHIVED":
      return "archived {card}";
    case "CARD_RESTORED":
      return "restored {card}";
    case "CARD_DELETED":
      return `deleted card #${s("number")} ${s("title")}`;
    case "COMMENT_ADDED":
      return m.reply ? "replied on {card}" : "commented on {card}";
  }
}

/** A history row: who, what, when (and on which board when shown outside a board). */
export function ActivityItem({ activity, boardLink }: { activity: Activity; boardLink?: boolean }) {
  const m = activity.metadata as Record<string, unknown>;
  const [before, after] = describe(activity).split("{card}");
  const card = activity.card;
  const cardNode = !card ? (
    "a card"
  ) : boardLink && activity.board ? (
    <Link to={`/app/boards/${activity.board.id}?card=${card.id}`} className="font-medium text-foreground hover:underline">
      {card.title}
    </Link>
  ) : (
    <span className="font-medium text-foreground">{card.title}</span>
  );
  return (
    <div className="flex gap-3">
      <Avatar person={activity.user} size="sm" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="leading-snug [overflow-wrap:anywhere]">
          <span className="font-medium">{activity.user.name}</span>{" "}
          <span className="text-muted-foreground">
            {before}
            {after !== undefined && cardNode}
            {after}
          </span>
        </p>
        {activity.type === "CARD_MOVED_BACK" && typeof m.reason === "string" && <p className="mt-1 rounded-md border-l-2 border-warning bg-warning/10 px-2 py-1 text-xs">“{m.reason}”</p>}
        {activity.type === "COMMENT_ADDED" && typeof m.excerpt === "string" && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">“{m.excerpt}”</p>}
        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          {boardLink && activity.board && (
            <Link to={`/app/boards/${activity.board.id}`} className="inline-flex items-center gap-1 hover:text-foreground">
              <BoardDot color={activity.board.color} /> {activity.board.name} ·
            </Link>
          )}
          <time dateTime={activity.createdAt} title={new Date(activity.createdAt).toLocaleString()}>
            {timeAgo(activity.createdAt)}
          </time>
        </p>
      </div>
    </div>
  );
}
