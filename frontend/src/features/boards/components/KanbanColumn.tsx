import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ArrowLeft, ArrowRight, CheckCircle2, MoreHorizontal, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Column } from "@/types/api";
import { cn } from "@/utils/cn";

interface Props {
  column: Column;
  /** Card ids in this column (shown ones, in order). */
  ids: string[];
  /** All open cards in the column, for the count and the WIP limit. */
  total: number;
  canEdit: boolean;
  isFirst: boolean;
  isLast: boolean;
  onEdit: () => void;
  onMove: (dir: -1 | 1) => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** A board column: header with count and WIP limit, a droppable list, and the add-card box. */
export function KanbanColumn({ column, ids, total, canEdit, isFirst, isLast, onEdit, onMove, children, footer }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${column.id}`, data: { type: "column", columnId: column.id } });
  const over = column.wipLimit !== null && total > column.wipLimit;
  return (
    <section
      className="flex max-h-full w-[85vw] max-w-[320px] shrink-0 snap-start flex-col rounded-2xl bg-column sm:w-[300px]"
      aria-label={`${column.name}, ${total} cards`}
      data-column-id={column.id}
      data-tour="column"
    >
      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
        {column.isDone && <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Done column" />}
        <h2 className="min-w-0 truncate text-sm font-semibold">{column.name}</h2>
        <span
          className={cn("num rounded-full px-1.5 text-[11px] font-medium", over ? "bg-warning/15 text-warning" : "bg-card text-muted-foreground")}
          title={column.wipLimit ? `Work-in-progress limit: ${column.wipLimit}` : undefined}
        >
          {total}
          {column.wipLimit ? `/${column.wipLimit}` : ""}
        </span>
        {canEdit && (
          <DropdownMenu>
            <DropdownMenuTrigger className="ml-auto grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-card hover:text-foreground" aria-label={`${column.name} options`}>
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={onEdit}>
                <Pencil /> Edit column
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {!isFirst && (
                <DropdownMenuItem onClick={() => onMove(-1)}>
                  <ArrowLeft /> Move left
                </DropdownMenuItem>
              )}
              {!isLast && (
                <DropdownMenuItem onClick={() => onMove(1)}>
                  <ArrowRight /> Move right
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>
      {over && <p className="mx-3 mb-2 rounded-lg bg-warning/10 px-2 py-1 text-[11px] text-warning">Over the limit of {column.wipLimit}: finish something first.</p>}
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className={cn("min-h-16 flex-1 space-y-2 overflow-y-auto px-2 pb-2 scroll-thin transition-colors", isOver && "rounded-xl bg-primary/5")}>
          {children}
        </ul>
      </SortableContext>
      {footer && <div className="px-2 pb-2">{footer}</div>}
    </section>
  );
}
