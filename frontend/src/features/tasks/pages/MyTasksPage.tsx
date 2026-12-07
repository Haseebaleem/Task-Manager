import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ListChecks, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { PRIORITY, PRIORITY_ORDER } from "@/constants/priority";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { qk } from "@/constants/query-keys";
import { meApi, type TaskQuery } from "@/features/dashboard/services/me.api";
import type { Priority } from "@/types/api";
import { cn } from "@/utils/cn";
import { TaskRow } from "../components/TaskRow";

const STATUS = [
  { value: "open", label: "Open" },
  { value: "done", label: "Done" },
  { value: "all", label: "All" },
] as const;
const DUE = [
  { value: "any", label: "Any due date" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due today" },
  { value: "week", label: "Next 7 days" },
  { value: "none", label: "No due date" },
];
const SORT = [
  { value: "due", label: "Due date" },
  { value: "priority", label: "Priority" },
  { value: "updated", label: "Recently updated" },
  { value: "created", label: "Newest" },
];

/** Filters live in the address, so a filtered list can be bookmarked or shared. */
export default function MyTasksPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const q: TaskQuery = {
    status: (params.get("status") as TaskQuery["status"]) || "open",
    due: (params.get("due") as TaskQuery["due"]) || "any",
    priority: (params.get("priority") as Priority) || undefined,
    boardId: params.get("board") || undefined,
    search: params.get("q") || undefined,
    sort: (params.get("sort") as TaskQuery["sort"]) || "due",
    page: Number(params.get("page")) || 1,
    pageSize: 20,
  };
  const set = (key: string, value: string | undefined) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (value) n.set(key, value);
        else n.delete(key);
        if (key !== "page") n.delete("page");
        return n;
      },
      { replace: true },
    );

  useDocumentTitle("My tasks");
  // Search as you type, a moment after the last key.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== search.trim()) set("q", search.trim() || undefined);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data, isLoading, isFetching, error, refetch } = useQuery({ queryKey: qk.tasks(q), queryFn: () => meApi.tasks(q), placeholderData: keepPreviousData });
  const filtered = q.due !== "any" || q.priority || q.boardId || q.search || q.status !== "open";

  return (
    <>
      <div data-tour="page-header">
        <PageHeader title="My tasks" description="Every card assigned to you, on every board. Open one to work on it in its board." />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2" data-tour="filters">
        <div className="flex rounded-lg border bg-card p-0.5" role="group" aria-label="Status">
          {STATUS.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={q.status === s.value}
              onClick={() => set("status", s.value === "open" ? undefined : s.value)}
              className={cn("h-8 rounded-md px-3 text-sm", q.status === s.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {s.label}
            </button>
          ))}
        </div>
        <label className="relative min-w-48 flex-1 sm:max-w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Title or WEB-12" aria-label="Search my tasks" className="h-9 w-full rounded-lg border bg-card pr-3 pl-9 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-ring/30" />
        </label>
        <Select aria-label="Due date" className="h-9 w-40" value={q.due} onChange={(v) => set("due", v === "any" ? undefined : v)} options={DUE} />
        <Select
          aria-label="Priority"
          className="h-9 w-36"
          value={q.priority ?? ""}
          onChange={(v) => set("priority", v || undefined)}
          options={[{ value: "", label: "Any priority" }, ...PRIORITY_ORDER.map((p) => ({ value: p, label: PRIORITY[p].label }))]}
        />
        <Select aria-label="Board" className="h-9 w-44" value={q.boardId ?? ""} onChange={(v) => set("board", v || undefined)} options={[{ value: "", label: "All boards" }, ...(data?.boards ?? []).map((b) => ({ value: b.id, label: b.name }))]} />
        <Select aria-label="Sort by" className="h-9 w-40" value={q.sort} onChange={(v) => set("sort", v === "due" ? undefined : v)} options={SORT} />
      </div>
      <ErrorAlert error={error} onRetry={() => void refetch()} />
      <Card className={cn("overflow-hidden transition-opacity", isFetching && !isLoading && "opacity-70")} data-tour="list">
        {isLoading && <Skeleton className="m-4 h-64" />}
        {data && data.items.length === 0 && (
          <div className="p-4">
            <EmptyState
              icon={ListChecks}
              title={filtered ? "Nothing matches these filters" : "Nothing assigned to you"}
              description={filtered ? "Try another filter, or show done cards too." : "Cards you are assigned to on any board show up here."}
            />
          </div>
        )}
        <div className="divide-y">
          {data?.items.map((t) => (
            <TaskRow key={t.id} task={t} />
          ))}
        </div>
        {data && <Pagination page={q.page} pageSize={q.pageSize} total={data.total} onPage={(p) => set("page", String(p))} />}
      </Card>
    </>
  );
}
