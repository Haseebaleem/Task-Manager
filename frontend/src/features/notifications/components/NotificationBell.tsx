import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Avatar } from "@/components/common/Avatar";
import { BoardDot } from "@/components/common/LabelChip";
import { Popover, PopoverContent } from "@/components/ui/popover";
import type { Notification } from "@/types/api";
import { cn } from "@/utils/cn";
import { timeAgo } from "@/utils/format";
import { notificationLink, notificationText, useMarkRead, useNotifications } from "../hooks/useNotifications";

export function NotificationRow({ n, onOpen }: { n: Notification; onOpen: (n: Notification) => void }) {
  const unread = !n.readAt;
  return (
    <button type="button" onClick={() => onOpen(n)} className={cn("flex w-full gap-3 px-3 py-2.5 text-left transition-colors hover:bg-accent/60", unread && "bg-primary/5")}>
      <Avatar person={n.actor} size="sm" />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block leading-snug [overflow-wrap:anywhere]">
          <span className="font-medium">{n.actor.name}</span> <span className="text-muted-foreground">{notificationText(n)}</span>
        </span>
        {n.text && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">“{n.text}”</span>}
        <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <BoardDot color={n.board.color} /> {n.board.name} · {timeAgo(n.createdAt)}
        </span>
      </span>
      {unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
    </button>
  );
}

/** Top-bar bell: the latest few, unread count, mark all read. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { data } = useNotifications({ page: 1, pageSize: 8 });
  const markRead = useMarkRead();
  const navigate = useNavigate();
  const unread = data?.unread ?? 0;
  const openOne = (n: Notification) => {
    if (!n.readAt) markRead.mutate([n.id]);
    setOpen(false);
    navigate(notificationLink(n));
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverContent
        align="end"
        className="w-[min(24rem,calc(100vw-1.5rem))] p-0"
        trigger={
          <button type="button" className="relative grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} data-tour="bell">
            <Bell className="size-[18px]" />
            {unread > 0 && <span className="num absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand-gradient px-1 text-[10px] font-semibold text-white">{unread > 9 ? "9+" : unread}</span>}
          </button>
        }
      >
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <button type="button" className="inline-flex items-center gap-1 text-xs text-primary hover:underline" onClick={() => markRead.mutate(undefined)}>
              <CheckCheck className="size-3.5" /> Mark all read
            </button>
          )}
        </div>
        <div className="max-h-[60vh] divide-y overflow-y-auto">
          {data?.items.map((n) => <NotificationRow key={n.id} n={n} onOpen={openOne} />)}
          {data && data.items.length === 0 && <p className="px-3 py-10 text-center text-sm text-muted-foreground">You are all caught up.</p>}
        </div>
        <Link to="/app/notifications" onClick={() => setOpen(false)} className="block border-t px-3 py-2.5 text-center text-sm font-medium text-primary hover:bg-accent/60">
          See all
        </Link>
      </PopoverContent>
    </Popover>
  );
}
