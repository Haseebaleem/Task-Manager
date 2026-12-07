import { BellOff, CheckCheck } from "lucide-react";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useState } from "react";
import { useNavigate } from "react-router";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Notification } from "@/types/api";
import { cn } from "@/utils/cn";
import { NotificationRow } from "../components/NotificationBell";
import { notificationLink, useMarkRead, useNotifications } from "../hooks/useNotifications";

export default function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useNotifications({ unread: unreadOnly, page });
  const markRead = useMarkRead();
  const navigate = useNavigate();
  useDocumentTitle("Notifications");
  const open = (n: Notification) => {
    if (!n.readAt) markRead.mutate([n.id]);
    navigate(notificationLink(n));
  };
  return (
    <>
      <div data-tour="page-header">
        <PageHeader
          title="Notifications"
          description="When someone assigns you, mentions you, replies to you or sends your card back."
          actions={
            <Button variant="outline" onClick={() => markRead.mutate(undefined)} disabled={!data?.unread} loading={markRead.isPending && !markRead.variables}>
              <CheckCheck /> Mark all read
            </Button>
          }
        />
      </div>
      <div className="mb-4 flex rounded-lg border bg-card p-0.5 w-fit" role="group" aria-label="Show" data-tour="filters">
        {[
          [false, "All"],
          [true, `Unread${data?.unread ? ` (${data.unread})` : ""}`],
        ].map(([v, label]) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={unreadOnly === v}
            onClick={() => {
              setUnreadOnly(v as boolean);
              setPage(1);
            }}
            className={cn("h-8 rounded-md px-3 text-sm", unreadOnly === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {label as string}
          </button>
        ))}
      </div>
      <ErrorAlert error={error} onRetry={() => void refetch()} />
      <Card className="overflow-hidden" data-tour="list">
        {isLoading && <Skeleton className="m-4 h-60" />}
        {data && data.items.length === 0 && (
          <div className="p-4">
            <EmptyState icon={BellOff} title={unreadOnly ? "No unread notifications" : "No notifications yet"} description="Ask a teammate to @mention you in a comment to see one arrive live." />
          </div>
        )}
        <div className="divide-y">{data?.items.map((n) => <NotificationRow key={n.id} n={n} onOpen={open} />)}</div>
        {data && <Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </Card>
    </>
  );
}
