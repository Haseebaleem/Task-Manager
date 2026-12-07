import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ActivityItem } from "@/components/activity/ActivityItem";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { qk } from "@/constants/query-keys";
import { errorMessage } from "@/services/api-client";
import type { BoardData } from "@/types/api";
import { timeAgo } from "@/utils/format";
import { boardsApi, cardsApi } from "../services/boards.api";
import { upsertCard } from "../utils/board-cache";

/** Everything that happened on the board, newest first. */
export function ActivitySheet({ open, onClose, data }: { open: boolean; onClose: () => void; data: BoardData }) {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: qk.boardActivity(data.board.id, page), queryFn: () => boardsApi.activity(data.board.id, page), enabled: open });
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Board activity" description="Every change, move and comment, newest first.">
      <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      {q.isLoading && <Skeleton className="h-64" />}
      <ul className="space-y-4">
        {q.data?.items.map((a) => (
          <li key={a.id}>
            <ActivityItem activity={a} />
          </li>
        ))}
      </ul>
      {q.data && <Pagination page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
    </Sheet>
  );
}

/** Archived cards: open or restore them. */
export function ArchivedSheet({ open, onClose, data, onOpen }: { open: boolean; onClose: () => void; data: BoardData; onOpen: (id: string) => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.archived(data.board.id), queryFn: async () => (await boardsApi.archived(data.board.id)).cards, enabled: open });
  const restore = useMutation({
    mutationFn: (id: string) => cardsApi.restore(id),
    onSuccess: async ({ card }) => {
      upsertCard(qc, card);
      await Promise.all([qc.invalidateQueries({ queryKey: qk.archived(data.board.id) }), qc.invalidateQueries({ queryKey: qk.card(card.id) })]);
      toast.success("Card restored");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const canEdit = data.board.myRole !== "VIEWER";
  const columns = new Map(data.columns.map((c) => [c.id, c.name]));
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Archived cards" description="Out of the way, not gone. Restore puts a card back in its column.">
      <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      {q.isLoading && <Skeleton className="h-40" />}
      {q.data?.length === 0 && <EmptyState icon={Archive} title="Nothing archived" description="Archive a card from its panel when it is no longer needed on the board." />}
      <ul className="space-y-2">
        {q.data?.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5">
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(c.id)}>
              <div className="truncate text-sm font-medium">{c.title}</div>
              <div className="text-xs text-muted-foreground">
                <span className="num">
                  {data.board.key}-{c.number}
                </span>{" "}
                · {columns.get(c.columnId)} · archived {c.archivedAt ? timeAgo(c.archivedAt) : ""}
              </div>
            </button>
            {canEdit && (
              <Button size="sm" variant="outline" onClick={() => restore.mutate(c.id)} loading={restore.isPending && restore.variables === c.id}>
                <ArchiveRestore /> Restore
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
