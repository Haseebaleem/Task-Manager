import { prisma } from "../config/prisma.js";
import type { NotificationType } from "../generated/prisma/client.js";
import { emitNotification } from "../socket/events.js";
import { paged, skipTake } from "../utils/pagination.js";

export const notificationInclude = {
  actor: { select: { id: true, name: true, avatarHue: true } },
  board: { select: { id: true, name: true, key: true, color: true } },
  card: { select: { id: true, number: true, title: true } },
} as const;

/** One notification per recipient (never the actor), pushed live to their open tabs. */
export async function notify(
  recipients: Iterable<string>,
  n: { actorId: string; type: NotificationType; boardId: string; cardId?: string | null; text?: string | null },
) {
  const ids = [...new Set(recipients)].filter((id) => id !== n.actorId);
  for (const userId of ids) {
    const created = await prisma.notification.create({
      data: { userId, actorId: n.actorId, type: n.type, boardId: n.boardId, cardId: n.cardId ?? null, text: n.text ? n.text.slice(0, 200) : null },
      include: notificationInclude,
    });
    emitNotification(userId, created);
  }
}

export async function listNotifications(userId: string, q: { unread?: "true" | "false" | undefined; page: number; pageSize: number }) {
  const where = { userId, ...(q.unread === "true" ? { readAt: null } : {}) };
  const [items, total, unread] = await Promise.all([
    prisma.notification.findMany({ where, include: notificationInclude, orderBy: { createdAt: "desc" }, ...skipTake(q.page, q.pageSize) }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { ...paged(items, total, q.page, q.pageSize), unread };
}

export async function markRead(userId: string, ids?: string[]) {
  const r = await prisma.notification.updateMany({
    where: { userId, readAt: null, ...(ids?.length ? { id: { in: ids } } : {}) },
    data: { readAt: new Date() },
  });
  return { updated: r.count };
}
