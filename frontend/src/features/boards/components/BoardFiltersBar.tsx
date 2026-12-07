import { CalendarClock, Filter, Search, Tag, Users, X } from "lucide-react";
import { forwardRef } from "react";
import { Avatar } from "@/components/common/Avatar";
import { MultiPicker } from "@/components/common/MultiPicker";
import { PRIORITY, PRIORITY_ORDER } from "@/constants/priority";
import { tagStyle } from "@/constants/colors";
import { useAuthStore } from "@/store/auth.store";
import type { BoardData, Priority } from "@/types/api";
import { cn } from "@/utils/cn";
import {
  activeFilterCount,
  NO_FILTERS,
  type BoardFilters,
  type DueFilter,
} from "../utils/board-filter";

const chip = (on: boolean) =>
  cn(
    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors [&_svg]:size-3.5",
    on
      ? "border-primary/40 bg-primary/10 text-primary"
      : "bg-card text-muted-foreground hover:text-foreground",
  );

const DUE: { value: DueFilter; label: string }[] = [
  { value: "any", label: "Any date" },
  { value: "overdue", label: "Overdue" },
  { value: "week", label: "Due this week" },
  { value: "none", label: "No date" },
];

interface Props {
  data: BoardData;
  filters: BoardFilters;
  onChange: (f: BoardFilters) => void;
  shown: number;
  total: number;
}

/** Search + member / label / priority / due filters. "/" focuses the search. */
export const BoardFiltersBar = forwardRef<HTMLInputElement, Props>(
  function BoardFiltersBar({ data, filters, onChange, shown, total }, ref) {
    const me = useAuthStore((s) => s.user?.id);
    const set = (patch: Partial<BoardFilters>) =>
      onChange({ ...filters, ...patch });
    const count = activeFilterCount(filters);
    const mine = Boolean(
      me && filters.members.length === 1 && filters.members[0] === me,
    );
    return (
      <div className="flex flex-wrap items-center gap-2" data-tour="filters">
        <label className="relative min-w-0 basis-full sm:max-w-64 sm:basis-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={ref}
            value={filters.q}
            onChange={(e) => set({ q: e.target.value })}
            onKeyDown={(e) =>
              e.key === "Escape" && (e.target as HTMLInputElement).blur()
            }
            placeholder={`Search cards or ${data.board.key}-12`}
            aria-label="Search cards"
            className="h-8 w-full rounded-lg border bg-card pr-8 pl-8 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-ring/30"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border px-1 text-[10px] text-muted-foreground sm:block">
            /
          </kbd>
        </label>
        <div className="-mx-4 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
          {me && (
            <button
              type="button"
              className={chip(mine)}
              onClick={() => set({ members: mine ? [] : [me] })}
              aria-pressed={mine}
            >
              <Filter /> My cards
            </button>
          )}
          <MultiPicker
            trigger={
              <button
                type="button"
                className={chip(filters.members.length > 0 && !mine)}
              >
                <Users /> People
                {filters.members.length > 0 && !mine
                  ? ` · ${filters.members.length}`
                  : ""}
              </button>
            }
            options={[
              { value: "none", label: "Unassigned" },
              ...data.members.map((m) => ({
                value: m.id,
                label: m.name,
                icon: <Avatar person={m} size="xs" />,
              })),
            ]}
            value={filters.members}
            onChange={(members) => set({ members })}
            placeholder="Search people"
          />
          <MultiPicker
            trigger={
              <button type="button" className={chip(filters.labels.length > 0)}>
                <Tag /> Labels
                {filters.labels.length ? ` · ${filters.labels.length}` : ""}
              </button>
            }
            options={data.labels.map((l) => ({
              value: l.id,
              label: l.name,
              icon: (
                <span
                  className="tag-solid size-2.5 rounded-full"
                  style={tagStyle(l.color)}
                />
              ),
            }))}
            value={filters.labels}
            onChange={(labels) => set({ labels })}
            placeholder="Search labels"
            empty="No labels on this board"
          />
          <MultiPicker
            trigger={
              <button
                type="button"
                className={chip(filters.priorities.length > 0)}
              >
                <Filter /> Priority
                {filters.priorities.length
                  ? ` · ${filters.priorities.length}`
                  : ""}
              </button>
            }
            options={PRIORITY_ORDER.map((p) => {
              const P = PRIORITY[p];
              return {
                value: p,
                label: P.label,
                icon: <P.icon className={cn("size-3.5", P.className)} />,
              };
            })}
            value={filters.priorities}
            onChange={(v) => set({ priorities: v as Priority[] })}
          />
          <div className="flex items-center" role="group" aria-label="Due date">
            <CalendarClock className="sr-only" />
            <select
              value={filters.due}
              onChange={(e) => set({ due: e.target.value as DueFilter })}
              aria-label="Due date"
              className={cn(
                chip(filters.due !== "any"),
                "cursor-pointer appearance-none pr-2.5 outline-none",
              )}
            >
              {DUE.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {count > 0 && (
          <>
            <button
              type="button"
              onClick={() => onChange(NO_FILTERS)}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" /> Clear
            </button>
            <span
              className="num text-xs text-muted-foreground"
              aria-live="polite"
            >
              {shown} of {total} cards
            </span>
          </>
        )}
      </div>
    );
  },
);
