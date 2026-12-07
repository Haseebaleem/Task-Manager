import { Activity, CheckCircle2, Inbox, KanbanSquare, UserCheck, UserPlus, Users, UserX } from "lucide-react";
import { Link } from "react-router";
import { Legend, TwoSeriesChart } from "@/components/charts/Charts";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { formatNumber } from "@/utils/format";
import { useAdminOverview } from "../hooks/useAdmin";

const SIGNUPS = "var(--chart-2)";
const ACTIONS = "var(--chart-1)";

export default function AdminOverviewPage() {
  useDocumentTitle("Admin");
  const { data, isLoading, error, refetch } = useAdminOverview();
  const c = data?.counts;
  const n = (v: number | undefined) => (v === undefined ? "–" : formatNumber(v));
  return (
    <>
      <div data-tour="page-header">
        <PageHeader eyebrow="Admin" title="Workspace overview" description="Who uses the app and how much. Board contents stay private to their members." />
      </div>
      <ErrorAlert error={error} onRetry={() => void refetch()} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-tour="kpis">
        <StatCard label="People" value={n(c?.users)} icon={Users} tone="primary" loading={isLoading} hint={c ? `${c.newUsers} joined this week` : undefined} />
        <StatCard label="Active this week" value={n(c?.activeUsers)} icon={UserCheck} tone="success" loading={isLoading} hint="signed in in the last 7 days" />
        <StatCard label="Boards" value={n(c?.boards)} icon={KanbanSquare} tone="brand" loading={isLoading} hint={c ? `${formatNumber(c.cards)} cards` : undefined} />
        <StatCard label="Cards done" value={n(c?.completed)} icon={CheckCircle2} tone="success" loading={isLoading} hint="all time" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" data-tour="chart">
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Last 14 days</CardTitle>
              <CardDescription>New accounts and actions (card moves, edits, comments) per day.</CardDescription>
            </div>
            <Legend items={[["Actions", ACTIONS], ["Sign-ups", SIGNUPS]]} />
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-60" /> : <TwoSeriesChart data={data?.last14Days ?? []} a={{ key: "signups", name: "Sign-ups", color: SIGNUPS }} b={{ key: "actions", name: "Actions", color: ACTIONS }} label="Sign-ups and actions per day" />}
          </CardContent>
        </Card>
        <div className="grid content-start gap-3" data-tour="shortcuts">
          {[
            { to: "/app/admin/users", icon: UserPlus, title: "People", text: "Search accounts, suspend misuse, make admins." },
            { to: "/app/admin/users?status=suspended", icon: UserX, title: `Suspended (${c?.suspended ?? 0})`, text: "Accounts that cannot sign in." },
            { to: "/app/admin/inbox", icon: Inbox, title: `Inbox${c?.unread ? ` (${c.unread} new)` : ""}`, text: "Messages from the contact page." },
            { to: "/app/dashboard", icon: Activity, title: "My work", text: "Admins are regular members on their own boards." },
          ].map((s) => (
            <Link key={s.to} to={s.to} className="flex items-start gap-3 rounded-2xl border bg-card p-4 shadow-card transition-colors hover:border-primary/40">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <s.icon className="size-4" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{s.title}</span>
                <span className="block text-xs text-muted-foreground">{s.text}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
