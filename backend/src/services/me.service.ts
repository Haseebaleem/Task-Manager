import { prisma } from "../config/prisma.js";
import type { Prisma, Priority } from "../generated/prisma/client.js";
import { addDays, isoDay, startOfDayUTC } from "../utils/dates.js";
import { paged, skipTake } from "../utils/pagination.js";
import { activityInclude } from "./activity.service.js";

const PRIORITY_RANK: Priority[] = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"];

const taskSelect = {
  id: true,
  number: true,
  title: true,
  priority: true,
  dueDate: true,
  completedAt: true,
  updatedAt: true,
  createdAt: true,
  board: { select: { id: true, name: true, key: true, color: true } },
  column: { select: { id: true, name: true, isDone: true } },
  labels: { select: { label: { select: { id: true, name: true, color: true } } } },
  checklist: { select: { done: true } },
  _count: { select: { comments: true } },
} satisfies Prisma.CardSelect;

const toTask = ({ labels, checklist, _count, ...t }: Prisma.CardGetPayload<{ select: typeof taskSelect }>) => ({
  ...t,
  labels: labels.map((l) => l.label),
  checklist: { done: checklist.filter((i) => i.done).length, total: checklist.length },
  commentCount: _count.comments,
});

/** Everything on the home page, for the boards the user belongs to. */
export async function dashboard(userId: string) {
  const today = startOfDayUTC();
  const weekEnd = addDays(today, 7);
  const from = addDays(today, -13);
  const boardIds = (await prisma.boardMember.findMany({ where: { userId }, select: { boardId: true } })).map((m) => m.boardId);
  const mineOpen: Prisma.CardWhereInput = { archivedAt: null, completedAt: null, assignees: { some: { userId } }, boardId: { in: boardIds } };

  const [assignedOpen, overdue, dueThisWeek, completedThisWeek, byPriority, upcoming, completedRows, createdRows, recent] = await Promise.all([
    prisma.card.count({ where: mineOpen }),
    prisma.card.count({ where: { ...mineOpen, dueDate: { lt: today } } }),
    prisma.card.count({ where: { ...mineOpen, dueDate: { gte: today, lt: weekEnd } } }),
    prisma.card.count({ where: { archivedAt: null, assignees: { some: { userId } }, boardId: { in: boardIds }, completedAt: { gte: addDays(today, -6) } } }),
    prisma.card.groupBy({ by: ["priority"], where: mineOpen, _count: { _all: true } }),
    prisma.card.findMany({ where: { ...mineOpen, dueDate: { not: null } }, select: taskSelect, orderBy: [{ dueDate: "asc" }, { priority: "desc" }], take: 6 }),
    prisma.card.findMany({ where: { boardId: { in: boardIds }, archivedAt: null, completedAt: { gte: from } }, select: { completedAt: true } }),
    prisma.card.findMany({ where: { boardId: { in: boardIds }, createdAt: { gte: from } }, select: { createdAt: true } }),
    prisma.activity.findMany({
      where: { boardId: { in: boardIds } },
      include: { ...activityInclude, board: { select: { id: true, name: true, key: true, color: true } } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const days = Array.from({ length: 14 }, (_, i) => isoDay(addDays(from, i)));
  const tally = (dates: Date[]) => {
    const m = new Map<string, number>();
    for (const d of dates) m.set(isoDay(d), (m.get(isoDay(d)) ?? 0) + 1);
    return m;
  };
  const done = tally(completedRows.map((r) => r.completedAt!));
  const created = tally(createdRows.map((r) => r.createdAt));

  return {
    counts: { assignedOpen, overdue, dueThisWeek, completedThisWeek, boards: boardIds.length },
    byPriority: PRIORITY_RANK.map((p) => ({ priority: p, count: byPriority.find((b) => b.priority === p)?._count._all ?? 0 })),
    last14Days: days.map((day) => ({ day, completed: done.get(day) ?? 0, created: created.get(day) ?? 0 })),
    upcoming: upcoming.map(toTask),
    recentActivity: recent,
  };
}

/** Cards assigned to the user across their boards. */
export async function myTasks(
  userId: string,
  q: { status: "open" | "done" | "all"; due: "any" | "overdue" | "today" | "week" | "none"; priority?: Priority | undefined; boardId?: string | undefined; search?: string | undefined; sort: "due" | "priority" | "updated" | "created"; page: number; pageSize: number },
) {
  const today = startOfDayUTC();
  const where: Prisma.CardWhereInput = {
    archivedAt: null,
    assignees: { some: { userId } },
    board: { members: { some: { userId } } },
    ...(q.status === "open" ? { completedAt: null } : q.status === "done" ? { completedAt: { not: null } } : {}),
    ...(q.priority ? { priority: q.priority } : {}),
    ...(q.boardId ? { boardId: q.boardId } : {}),
  };
  if (q.due === "overdue") where.dueDate = { lt: today };
  if (q.due === "today") where.dueDate = { gte: today, lt: addDays(today, 1) };
  if (q.due === "week") where.dueDate = { gte: today, lt: addDays(today, 7) };
  if (q.due === "none") where.dueDate = null;
  if (q.search) {
    const n = Number(q.search.replace(/^[A-Z0-9]+-/i, ""));
    where.OR = [{ title: { contains: q.search, mode: "insensitive" } }, ...(Number.isInteger(n) && n > 0 ? [{ number: n }] : [])];
  }
  const orderBy: Prisma.CardOrderByWithRelationInput[] =
    q.sort === "due"
      ? [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "desc" }]
      : q.sort === "priority"
        ? [{ priority: "desc" }, { dueDate: { sort: "asc", nulls: "last" } }]
        : q.sort === "created"
          ? [{ createdAt: "desc" }]
          : [{ updatedAt: "desc" }];

  const [items, total, boards] = await Promise.all([
    prisma.card.findMany({ where, select: taskSelect, orderBy, ...skipTake(q.page, q.pageSize) }),
    prisma.card.count({ where }),
    prisma.board.findMany({ where: { members: { some: { userId } } }, select: { id: true, name: true, key: true, color: true }, orderBy: { name: "asc" } }),
  ]);
  return { ...paged(items.map(toTask), total, q.page, q.pageSize), boards };
}
