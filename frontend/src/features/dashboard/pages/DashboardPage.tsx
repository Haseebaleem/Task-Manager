import { useQuery } from "@tanstack/react-query";
import { AlarmClock, CalendarClock, CheckCircle2, CircleDot, KanbanSquare } from "lucide-react";
import { Link } from "react-router";
import { ActivityItem } from "@/components/activity/ActivityItem";
import { Legend, ShareBars, TwoSeriesChart } from "@/components/charts/Charts";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { PRIORITY } from "@/constants/priority";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { qk } from "@/constants/query-keys";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuthStore } from "@/store/auth.store";
import { TaskRow } from "@/features/tasks/components/TaskRow";
import { meApi } from "../services/me.api";

const DONE = "var(--chart-3)";
const CREATED = "var(--chart-1)";
const PRIORITY_COLOR = { URGENT: "var(--danger)", HIGH: "var(--tag-orange)", MEDIUM: "var(--warning)", LOW: "var(--info)", NONE: "var(--chart-6)" } as const;

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)!;
  const { data, isLoading, error, refetch } = useQuery({ queryKey: qk.dashboard, queryFn: meApi.dashboard, refetchInterval: 60_000 });
  useDocumentTitle("Home");
  const c = data?.counts;
  const total14 = data?.last14Days.reduce((s, d) => s + d.completed, 0) ?? 0;

  return (
    <>
      <div data-tour="page-header">
        <PageHeader title={`Hi ${user.name.split(" ")[0]}, here is your week`} description="Cards assigned to you across every board, what is due and what the team got done." />
      </div>
      <ErrorAlert error={error} onRetry={() => void refetch()} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-tour="kpis">
        <StatCard label="Open and mine" value={c?.assignedOpen ?? "–"} icon={CircleDot} tone="primary" loading={isLoading} hint={c ? `across ${c.boards} board${c.boards === 1 ? "" : "s"}` : undefined} />
        <StatCard label="Overdue" value={c?.overdue ?? "–"} icon={AlarmClock} tone={c?.overdue ? "danger" : "neutral"} loading={isLoading} hint="past their due date" />
        <StatCard label="Due in 7 days" value={c?.dueThisWeek ?? "–"} icon={CalendarClock} tone="warning" loading={isLoading} hint="from today" />
        <StatCard label="I finished" value={c?.completedThisWeek ?? "–"} icon={CheckCircle2} tone="success" loading={isLoading} hint="in the last 7 days" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" data-tour="chart">
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Team throughput</CardTitle>
              <CardDescription>Cards created and completed per day on your boards, last 14 days ({total14} completed).</CardDescription>
            </div>
            <Legend items={[["Completed", DONE], ["Created", CREATED]]} />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-60" />
            ) : (
              <TwoSeriesChart data={data?.last14Days ?? []} a={{ key: "completed", name: "Completed", color: DONE }} b={{ key: "created", name: "Created", color: CREATED }} label="Cards created and completed per day" />
            )}
          </CardContent>
        </Card>
        <Card data-tour="priority">
          <CardHeader>
            <CardTitle>My open cards by priority</CardTitle>
            <CardDescription>Work on the top rows first.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-48" />
            ) : (
              <ShareBars
                empty="Nothing open is assigned to you."
                rows={(data?.byPriority ?? []).map((p) => {
                  const P = PRIORITY[p.priority];
                  return {
                    key: p.priority,
                    value: p.count,
                    color: PRIORITY_COLOR[p.priority],
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <P.icon className={`size-3.5 ${P.className}`} /> {P.label}
                      </span>
                    ),
                  };
                })}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card data-tour="upcoming">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Coming up</CardTitle>
              <CardDescription>My open cards with a due date, soonest first.</CardDescription>
            </div>
            <Link to="/app/tasks" className="text-sm font-medium text-primary hover:underline">
              All my tasks
            </Link>
          </CardHeader>
          <div className="divide-y border-t">
            {isLoading && <Skeleton className="m-4 h-40" />}
            {data?.upcoming.map((t) => <TaskRow key={t.id} task={t} compact />)}
            {data && data.upcoming.length === 0 && (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No dated cards assigned to you. <Link to="/app/boards" className="text-primary hover:underline">Open a board</Link> to pick some up.
              </p>
            )}
          </div>
        </Card>
        <Card data-tour="recent">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Latest on your boards</CardTitle>
              <CardDescription>What everyone has been doing.</CardDescription>
            </div>
            <Link to="/app/boards" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              <KanbanSquare className="size-4" /> Boards
            </Link>
          </CardHeader>
          <CardContent>
            {isLoading && <Skeleton className="h-40" />}
            <ul className="space-y-4">
              {data?.recentActivity.map((a) => (
                <li key={a.id}>
                  <ActivityItem activity={a} boardLink />
                </li>
              ))}
            </ul>
            {data && data.recentActivity.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nothing yet.</p>}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
