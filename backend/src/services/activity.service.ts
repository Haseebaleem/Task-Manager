import { prisma } from "../config/prisma.js";
import type { ActivityType, Prisma } from "../generated/prisma/client.js";
import { paged, skipTake } from "../utils/pagination.js";

type Db = Prisma.TransactionClient | typeof prisma;

export const logActivity = (
  db: Db,
  a: { boardId: string; cardId?: string | null; userId: string; type: ActivityType; metadata?: Prisma.InputJsonValue },
) => db.activity.create({ data: { boardId: a.boardId, cardId: a.cardId ?? null, userId: a.userId, type: a.type, metadata: a.metadata ?? {} } });

export const activityInclude = {
  user: { select: { id: true, name: true, avatarHue: true } },
  card: { select: { id: true, number: true, title: true } },
} as const;

export async function boardActivity(boardId: string, page: number, pageSize: number) {
  const where = { boardId };
  const [items, total] = await Promise.all([
    prisma.activity.findMany({ where, include: activityInclude, orderBy: { createdAt: "desc" }, ...skipTake(page, pageSize) }),
    prisma.activity.count({ where }),
  ]);
  return paged(items, total, page, pageSize);
}

export const cardActivity = (cardId: string) =>
  prisma.activity.findMany({ where: { cardId }, include: activityInclude, orderBy: { createdAt: "desc" }, take: 100 });
