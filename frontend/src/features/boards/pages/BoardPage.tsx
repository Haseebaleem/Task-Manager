import { Activity as ActivityIcon, Archive, ArrowLeft, Columns3, Eye, LayoutList, Settings, Wifi, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Avatar } from "@/components/common/Avatar";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip } from "@/components/ui/tooltip";
import { STORAGE } from "@/constants/storage";
import { tagStyle } from "@/constants/colors";
import { ApiError } from "@/services/api-client";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuthStore } from "@/store/auth.store";
import { cn } from "@/utils/cn";
import { BoardCanvas, type MoveRequest } from "../components/BoardCanvas";
import { BoardFiltersBar } from "../components/BoardFiltersBar";
import { BoardListView } from "../components/BoardListView";
import { BoardSettingsDialog, type SettingsTab } from "../components/BoardSettingsDialog";
import { ActivitySheet, ArchivedSheet } from "../components/BoardSheets";
import { CardPanel } from "../components/CardPanel";
import { ColumnDialog } from "../components/ColumnDialog";
import { ReasonDialog } from "../components/ReasonDialog";
import { useBoard, useBoardSettings, useCreateCard, useMoveCard } from "../hooks/useBoards";
import { useBoardRealtime } from "../hooks/useBoardRealtime";
import { filterCards, NO_FILTERS, type BoardFilters } from "../utils/board-filter";

type View = "board" | "list";
const readView = (id: string): View => {
  try {
    return window.localStorage.getItem(STORAGE.boardView + id) === "list" ? "list" : "board";
  } catch {
    return "board";
  }
};

const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

export default function BoardPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const openCardId = params.get("card");
  const me = useAuthStore((s) => s.user?.id);
  const { data, isLoading, error, refetch } = useBoard(id);
  const { presence, connected } = useBoardRealtime(id, openCardId);
  const move = useMoveCard(id);
  const createCard = useCreateCard(id);
  const settings = useBoardSettings(id);

  const [filters, setFilters] = useState<BoardFilters>(NO_FILTERS);
  const [view, setView] = useState<View>(() => readView(id));
  const [composeSignal, setComposeSignal] = useState(0);
  const [pendingBack, setPendingBack] = useState<MoveRequest | null>(null);
  const [columnDialog, setColumnDialog] = useState<{ id: string | null } | null>(null);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const [sheet, setSheet] = useState<"activity" | "archived" | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => setView(readView(id)), [id]);
  useDocumentTitle(data?.board.name ?? "Board");

  const changeView = (v: View) => {
    setView(v);
    try {
      window.localStorage.setItem(STORAGE.boardView + id, v);
    } catch {
      /* private mode */
    }
  };

  const openCard = useCallback(
    (cardId: string | null) =>
      setParams(
        (p) => {
          const n = new URLSearchParams(p);
          if (cardId) n.set("card", cardId);
          else n.delete("card");
          return n;
        },
        { replace: false },
      ),
    [setParams],
  );

  const visible = useMemo(() => (data ? filterCards(data.cards, filters, data.board.key) : []), [data, filters]);
  const canEdit = data ? data.board.myRole !== "VIEWER" : false;

  const columnIndex = (columnId: string) => data?.columns.findIndex((c) => c.id === columnId) ?? -1;
  const doMove = (m: MoveRequest, reason?: string) =>
    move.mutate(
      { cardId: m.card.id, columnId: m.columnId, index: m.index, reason },
      {
        onSuccess: () => setPendingBack(null),
        onError: (e) => {
          if (e instanceof ApiError && e.code === "REASON_REQUIRED") setPendingBack(m);
        },
      },
    );
  const onMove = (m: MoveRequest) => {
    // Going back to an earlier column asks why first.
    if (columnIndex(m.columnId) < columnIndex(m.card.columnId)) setPendingBack(m);
    else doMove(m);
  };
  const moveFromPanel = (cardId: string, columnId: string) => {
    const card = data?.cards.find((c) => c.id === cardId);
    if (!card || !data) return;
    // From the panel: to the top of the target column.
    onMove({ card, columnId, index: 0 });
  };

  // Keyboard: n = new card, / = search, Esc closes the panel (the sheet does that).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || document.querySelector('[role="dialog"]')) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "n" && canEdit && view === "board") {
        e.preventDefault();
        setComposeSignal((s) => s + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canEdit, view]);

  if (isLoading) {
    return (
      <div className="flex h-full flex-col gap-4 p-4 sm:p-6">
        <Skeleton className="h-9 w-64" />
        <div className="flex gap-3 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-96 w-[300px] shrink-0 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }
  if (error || !data) {
    const gone = error instanceof ApiError && (error.status === 404 || error.status === 403);
    return (
      <div className="mx-auto max-w-lg space-y-4 p-6">
        {gone ? (
          <div className="rounded-2xl border bg-card p-6 text-center">
            <h1 className="text-lg font-semibold">Board not found</h1>
            <p className="mt-1 text-sm text-muted-foreground">It was deleted, or you are not a member. Ask its owner to add you.</p>
            <Link to="/app/boards" className={cn(buttonVariants(), "mt-4")}>
              <ArrowLeft /> All boards
            </Link>
          </div>
        ) : (
          <ErrorAlert error={error} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }

  const others = presence.filter((p) => p.id !== me);
  const pendingFrom = pendingBack ? data.columns.find((c) => c.id === pendingBack.card.columnId)?.name ?? "" : "";
  const pendingTo = pendingBack ? data.columns.find((c) => c.id === pendingBack.columnId)?.name ?? "" : "";

  return (
    <div className="flex h-full flex-col bg-board">
      <div className="space-y-3 px-4 pt-4 pb-3 sm:px-6" data-tour="page-header">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link to="/app/boards" className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="All boards">
            <ArrowLeft className="size-4" />
          </Link>
          <span className="tag-solid size-3 rounded-[5px]" style={tagStyle(data.board.color)} aria-hidden />
          <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight">{data.board.name}</h1>
          {data.board.myRole === "VIEWER" && (
            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              <Eye className="size-3.5" /> View only
            </span>
          )}
          <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center gap-2" data-tour="presence">
              <Tooltip content={connected ? "Live: changes from others appear instantly" : "Reconnecting… your changes still save"}>
                <span className={cn("inline-flex items-center gap-1 text-xs", connected ? "text-success" : "text-warning")}>
                  {connected ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
                  <span className="hidden sm:inline">{connected ? "Live" : "Offline"}</span>
                </span>
              </Tooltip>
              {others.length > 0 && (
                <span className="flex -space-x-1.5" aria-label={`${others.length} other ${others.length === 1 ? "person" : "people"} here`}>
                  {others.slice(0, 5).map((p) => (
                    <span key={p.id} className="relative">
                      <Avatar person={p} size="sm" ring />
                      <span className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full bg-success ring-2 ring-card" />
                    </span>
                  ))}
                </span>
              )}
            </div>
            <div className="flex rounded-lg border bg-card p-0.5" role="group" aria-label="View" data-tour="view-toggle">
              <button type="button" aria-pressed={view === "board"} onClick={() => changeView("board")} className={cn("grid h-7 w-8 place-items-center rounded-md", view === "board" ? "bg-accent text-foreground" : "text-muted-foreground")} aria-label="Board view">
                <Columns3 className="size-4" />
              </button>
              <button type="button" aria-pressed={view === "list"} onClick={() => changeView("list")} className={cn("grid h-7 w-8 place-items-center rounded-md", view === "list" ? "bg-accent text-foreground" : "text-muted-foreground")} aria-label="List view">
                <LayoutList className="size-4" />
              </button>
            </div>
            <div className="flex items-center" data-tour="board-actions">
              <Tooltip content="Activity">
                <Button variant="ghost" size="icon-sm" aria-label="Board activity" onClick={() => setSheet("activity")}>
                  <ActivityIcon />
                </Button>
              </Tooltip>
              <Tooltip content={`Archived (${data.board.archivedCount})`}>
                <Button variant="ghost" size="icon-sm" aria-label="Archived cards" onClick={() => setSheet("archived")}>
                  <Archive />
                </Button>
              </Tooltip>
              <Tooltip content="Board settings">
                <Button variant="ghost" size="icon-sm" aria-label="Board settings" onClick={() => setSettingsTab("general")} data-tour="board-settings">
                  <Settings />
                </Button>
              </Tooltip>
            </div>
          </div>
        </div>
        {data.board.description && <p className="max-w-3xl text-sm text-muted-foreground">{data.board.description}</p>}
        <BoardFiltersBar ref={searchRef} data={data} filters={filters} onChange={setFilters} shown={visible.length} total={data.cards.length} />
      </div>

      <div className={cn("min-h-0 flex-1", view === "list" ? "overflow-y-auto" : "overflow-hidden")}>
        {view === "board" ? (
          <BoardCanvas
            data={data}
            visible={visible}
            canEdit={canEdit}
            presence={others}
            onOpen={openCard}
            onMove={onMove}
            onAddCard={(columnId, title) => createCard.mutateAsync({ columnId, title, ...(filters.members.length === 1 && filters.members[0] !== "none" && data.members.some((m) => m.id === filters.members[0] && m.role !== "VIEWER") ? { assigneeIds: [filters.members[0]!] } : {}) })}
            onEditColumn={(columnId) => setColumnDialog({ id: columnId })}
            onMoveColumn={(columnId, index) => settings.moveColumn.mutate({ id: columnId, index })}
            onAddColumn={() => setColumnDialog({ id: null })}
            composeSignal={composeSignal}
          />
        ) : (
          <BoardListView data={data} visible={visible} onOpen={openCard} />
        )}
      </div>

      <CardPanel cardId={openCardId} board={data} onClose={() => openCard(null)} onMoveTo={moveFromPanel} />
      <ReasonDialog
        open={Boolean(pendingBack)}
        from={pendingFrom}
        to={pendingTo}
        title={pendingBack?.card.title ?? ""}
        loading={move.isPending}
        onCancel={() => setPendingBack(null)}
        onConfirm={(reason) => pendingBack && doMove(pendingBack, reason)}
      />
      <ColumnDialog open={Boolean(columnDialog)} columnId={columnDialog?.id ?? null} data={data} onClose={() => setColumnDialog(null)} />
      <BoardSettingsDialog open={Boolean(settingsTab)} tab={settingsTab ?? "general"} onTab={setSettingsTab} data={data} onClose={() => setSettingsTab(null)} onLeft={() => setSettingsTab(null)} />
      <ActivitySheet open={sheet === "activity"} onClose={() => setSheet(null)} data={data} />
      <ArchivedSheet
        open={sheet === "archived"}
        onClose={() => setSheet(null)}
        data={data}
        onOpen={(cardId) => {
          setSheet(null);
          openCard(cardId);
        }}
      />
    </div>
  );
}
