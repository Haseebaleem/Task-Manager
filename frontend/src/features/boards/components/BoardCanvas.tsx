import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import type { BoardData, CardSummary, Label, Member } from "@/types/api";
import type { PresenceUser } from "../hooks/useBoardRealtime";
import { cardsIn } from "../utils/board-cache";
import { AddCard } from "./AddCard";
import { CardTile, SortableCard } from "./CardTile";
import { KanbanColumn } from "./KanbanColumn";

export interface MoveRequest {
  card: CardSummary;
  columnId: string;
  /** Index among ALL open cards of the target column (without the moved card), as the API wants. */
  index: number;
}

interface Props {
  data: BoardData;
  /** Cards that pass the filters. */
  visible: CardSummary[];
  canEdit: boolean;
  presence: PresenceUser[];
  onOpen: (cardId: string) => void;
  onMove: (m: MoveRequest) => void;
  onAddCard: (columnId: string, title: string) => Promise<unknown>;
  onEditColumn: (columnId: string) => void;
  onMoveColumn: (columnId: string, index: number) => void;
  onAddColumn: () => void;
  /** Bumped by the "n" shortcut: opens the first column's composer. */
  composeSignal: number;
}

type Lists = Record<string, string[]>;

const listsOf = (data: BoardData, visible: CardSummary[]): Lists => {
  const shown = new Set(visible.map((c) => c.id));
  return Object.fromEntries(data.columns.map((col) => [col.id, cardsIn(data, col.id).filter((c) => shown.has(c.id)).map((c) => c.id)]));
};

/** The kanban: columns side by side, cards dragged within and between them. */
export function BoardCanvas({ data, visible, canEdit, presence, onOpen, onMove, onAddCard, onEditColumn, onMoveColumn, onAddColumn, composeSignal }: Props) {
  const [drag, setDrag] = useState<{ id: string; lists: Lists; from: string } | null>(null);
  const base = useMemo(() => listsOf(data, visible), [data, visible]);
  const lists = drag?.lists ?? base;

  const byId = useMemo(() => new Map(data.cards.map((c) => [c.id, c])), [data.cards]);
  const labels = useMemo(() => new Map<string, Label>(data.labels.map((l) => [l.id, l])), [data.labels]);
  const members = useMemo(() => new Map<string, Member>(data.members.map((m) => [m.id, m])), [data.members]);
  const viewersOf = (cardId: string) => presence.filter((p) => p.cardId === cardId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Phones: press and hold, so scrolling the board still works.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const containerOf = (id: string, l: Lists) => (id.startsWith("col:") ? id.slice(4) : Object.keys(l).find((k) => l[k]!.includes(id)));

  const onDragStart = (e: DragStartEvent) => {
    const id = String(e.active.id);
    setDrag({ id, lists: base, from: containerOf(id, base) ?? "" });
  };

  const onDragOver = (e: DragOverEvent) => {
    if (!drag || !e.over) return;
    const activeId = String(e.active.id);
    const overId = String(e.over.id);
    const from = containerOf(activeId, drag.lists);
    const to = containerOf(overId, drag.lists);
    if (!from || !to || from === to) return;
    setDrag((d) => {
      if (!d) return d;
      const next = { ...d.lists, [from]: d.lists[from]!.filter((x) => x !== activeId) };
      const target = [...(d.lists[to] ?? [])];
      const overIndex = target.indexOf(overId);
      target.splice(overIndex >= 0 ? overIndex : target.length, 0, activeId);
      next[to] = target;
      return { ...d, lists: next };
    });
  };

  const onDragEnd = (e: DragEndEvent) => {
    const current = drag;
    setDrag(null);
    if (!current || !e.over) return;
    const activeId = String(e.active.id);
    const to = containerOf(activeId, current.lists);
    if (!to) return;
    const order = [...current.lists[to]!];
    const overId = String(e.over.id);
    // Same list: dnd-kit reports the card it was dropped on.
    if (!overId.startsWith("col:") && overId !== activeId && order.includes(overId)) {
      const fromIdx = order.indexOf(activeId);
      const toIdx = order.indexOf(overId);
      order.splice(fromIdx, 1);
      order.splice(toIdx, 0, activeId);
    }
    const card = byId.get(activeId);
    if (!card) return;
    const visibleIndex = order.indexOf(activeId);
    // Unchanged spot: nothing to do.
    if (to === current.from && JSON.stringify(order) === JSON.stringify(base[to])) return;
    // With filters on, some cards are hidden: place it next to the same neighbours among all cards.
    const full = cardsIn(data, to).filter((c) => c.id !== activeId).map((c) => c.id);
    const next = order[visibleIndex + 1];
    const prev = order[visibleIndex - 1];
    const index = next ? full.indexOf(next) : prev ? full.indexOf(prev) + 1 : 0;
    onMove({ card, columnId: to, index: Math.max(0, index) });
  };

  const active = drag ? byId.get(drag.id) : undefined;
  const firstColumnId = data.columns[0]?.id;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDrag(null)}
      accessibility={{
        announcements: {
          onDragStart: ({ active: a }) => `Picked up ${byId.get(String(a.id))?.title ?? "card"}.`,
          onDragOver: ({ over }) => (over ? "Moving." : "Not over a column."),
          onDragEnd: ({ over }) => (over ? "Dropped." : "Move cancelled."),
          onDragCancel: () => "Move cancelled.",
        },
      }}
    >
      <div className="board-scroll flex h-full items-start gap-3 overflow-x-auto px-4 pb-4 sm:px-6" data-tour="board">
        {data.columns.map((col, i) => {
          const ids = lists[col.id] ?? [];
          return (
            <KanbanColumn
              key={col.id}
              column={col}
              ids={ids}
              total={data.cards.filter((c) => c.columnId === col.id).length}
              canEdit={canEdit}
              isFirst={i === 0}
              isLast={i === data.columns.length - 1}
              onEdit={() => onEditColumn(col.id)}
              onMove={(dir) => onMoveColumn(col.id, i + dir)}
              footer={canEdit ? <AddCard onAdd={(t) => onAddCard(col.id, t)} autoOpen={col.id === firstColumnId ? composeSignal : undefined} /> : undefined}
            >
              {ids.map((id) => {
                const card = byId.get(id);
                if (!card) return null;
                return <SortableCard key={id} card={card} boardKey={data.board.key} labels={labels} members={members} viewers={viewersOf(id)} onOpen={onOpen} disabled={!canEdit} />;
              })}
              {ids.length === 0 && <li className="list-none rounded-xl border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">{canEdit ? "Drop a card here" : "No cards"}</li>}
            </KanbanColumn>
          );
        })}
        {canEdit && (
          <button
            type="button"
            onClick={onAddColumn}
            className="flex w-[260px] shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-dashed py-6 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            data-tour="add-column"
          >
            <Plus className="size-4" /> Add a column
          </button>
        )}
      </div>
      <DragOverlay dropAnimation={{ duration: 180 }}>
        {active ? <CardTile card={active} boardKey={data.board.key} labels={labels} members={members} viewers={[]} onOpen={() => undefined} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
