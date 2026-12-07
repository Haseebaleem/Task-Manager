import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { qk } from "@/constants/query-keys";
import { meApi } from "@/features/dashboard/services/me.api";
import { getSocket } from "@/services/socket";
import type { Notification } from "@/types/api";

export const useNotifications = (q: { unread?: boolean; page: number; pageSize?: number }, enabled = true) =>
  useQuery({ queryKey: qk.notifications(q), queryFn: () => meApi.notifications(q), enabled, refetchInterval: 120_000 });

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => meApi.markRead(ids),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notificationsAll }),
  });
}

/** New notifications arrive over the socket: refresh the bell and show a toast. */
export function useLiveNotifications() {
  const qc = useQueryClient();
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onNew = (n: Notification) => {
      void qc.invalidateQueries({ queryKey: qk.notificationsAll });
      void qc.invalidateQueries({ queryKey: qk.dashboard });
      void qc.invalidateQueries({ queryKey: qk.tasksAll });
      toast(n.actor.name, { description: notificationText(n) });
    };
    socket.on("notification:new", onNew);
    return () => {
      socket.off("notification:new", onNew);
    };
  }, [qc]);
}

export function notificationText(n: Notification): string {
  const card = n.card ? `“${n.card.title}”` : "a card";
  switch (n.type) {
    case "ASSIGNED":
      return `assigned you to ${card}`;
    case "MENTIONED":
      return `mentioned you on ${card}`;
    case "COMMENTED":
      return `commented on ${card}`;
    case "REPLIED":
      return `replied to your comment on ${card}`;
    case "ADDED_TO_BOARD":
      return `added you to the board ${n.board.name}`;
    case "MOVED_BACK":
      return `moved ${card} back`;
    default:
      return "did something";
  }
}

export const notificationLink = (n: Notification) => (n.card ? `/app/boards/${n.board.id}?card=${n.card.id}` : `/app/boards/${n.board.id}`);
