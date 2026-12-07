import { KanbanSquare, Plus, Search } from "lucide-react";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { AvatarStack } from "@/components/common/Avatar";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { RoleBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { tagStyle } from "@/constants/colors";
import type { BoardListItem } from "@/types/api";
import { timeAgo } from "@/utils/format";
import { CreateBoardDialog } from "../components/CreateBoardDialog";
import { useBoardList } from "../hooks/useBoards";

function BoardCard({ b }: { b: BoardListItem }) {
  const open = b.cards.total - b.cards.completed;
  const pct = b.cards.total ? Math.round((b.cards.completed / b.cards.total) * 100) : 0;
  return (
    <Link
      to={`/app/boards/${b.id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg"
    >
      <span className="tag-solid absolute inset-x-0 top-0 h-1" style={tagStyle(b.color)} aria-hidden />
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold group-hover:text-primary">{b.name}</h2>
          <p className="num text-xs text-muted-foreground">{b.key}</p>
        </div>
        {b.isDemo && <Badge tone="brand">Demo</Badge>}
        <RoleBadge role={b.role} />
      </div>
      <p className="mt-2 line-clamp-2 min-h-10 text-sm text-muted-foreground">{b.description || "No description."}</p>
      <div className="mt-4 space-y-1.5">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span className="num">
            {open} open · {b.cards.completed} done
          </span>
          {b.cards.overdue > 0 && <span className="num font-medium text-danger">{b.cards.overdue} overdue</span>}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-label={`${pct}% done`}>
          <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <AvatarStack people={b.members} max={5} />
        <span className="text-[11px] text-muted-foreground">Updated {timeAgo(b.updatedAt)}</span>
      </div>
    </Link>
  );
}

export default function BoardsPage() {
  const { data, isLoading, error, refetch } = useBoardList();
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState("");
  useDocumentTitle("Boards");
  const shown = useMemo(() => (data ?? []).filter((b) => `${b.name} ${b.key} ${b.description ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())), [data, q]);

  return (
    <div>
      <div data-tour="page-header">
        <PageHeader
          title="Boards"
          description="Every board you are a member of. Open one to plan, move and discuss its cards."
          actions={
            <Button onClick={() => setCreating(true)} data-tour="new-board">
              <Plus /> New board
            </Button>
          }
        />
      </div>
      <ErrorAlert error={error} onRetry={() => void refetch()} />
      {(data?.length ?? 0) > 3 && (
        <label className="relative mb-4 block max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a board" aria-label="Find a board" className="h-10 w-full rounded-lg border bg-card pr-3 pl-9 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-ring/30" />
        </label>
      )}
      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      )}
      {data && data.length === 0 && (
        <EmptyState
          icon={KanbanSquare}
          title="No boards yet"
          description="Create a board for a project, then add columns and cards. Invite teammates by email."
          action={
            <Button onClick={() => setCreating(true)}>
              <Plus /> Create your first board
            </Button>
          }
        />
      )}
      {data && data.length > 0 && shown.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No board matches “{q}”.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" data-tour="list">
        {shown.map((b) => (
          <BoardCard key={b.id} b={b} />
        ))}
        {data && data.length > 0 && !q && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <Plus className="size-5" /> New board
          </button>
        )}
      </div>
      <CreateBoardDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
