import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import type { Prisma, Role } from "../generated/prisma/client.js";
import { addDays, isoDay, startOfDayUTC } from "../utils/dates.js";
import { AppError } from "../utils/errors.js";
import { paged, skipTake } from "../utils/pagination.js";
import { disconnectUser } from "../socket/events.js";
import { isDemoAccount } from "./demo.service.js";

const GHOST = "deleted-user@task-manager.invalid";

/** Platform numbers for the admin home. */
export async function overview() {
  const today = startOfDayUTC();
  const from = addDays(today, -13);
  const week = addDays(today, -6);
  const people: Prisma.UserWhereInput = { email: { not: GHOST } };
  const [users, newUsers, activeUsers, suspended, boards, cards, completed, unread, signups, activity] = await Promise.all([
    prisma.user.count({ where: people }),
    prisma.user.count({ where: { ...people, createdAt: { gte: week } } }),
    prisma.user.count({ where: { ...people, lastLoginAt: { gte: week } } }),
    prisma.user.count({ where: { ...people, suspended: true } }),
    prisma.board.count(),
    prisma.card.count({ where: { archivedAt: null } }),
    prisma.card.count({ where: { completedAt: { gte: week } } }),
    prisma.inquiry.count({ where: { status: "NEW" } }),
    prisma.user.findMany({ where: { ...people, createdAt: { gte: from } }, select: { createdAt: true } }),
    prisma.activity.findMany({ where: { createdAt: { gte: from } }, select: { createdAt: true } }),
  ]);
  const days = Array.from({ length: 14 }, (_, i) => isoDay(addDays(from, i)));
  const count = (rows: { createdAt: Date }[], day: string) => rows.filter((r) => isoDay(r.createdAt) === day).length;
  return {
    counts: { users, newUsers, activeUsers, suspended, boards, cards, completed, unread },
    last14Days: days.map((day) => ({ day, signups: count(signups, day), actions: count(activity, day) })),
  };
}

export async function listUsers(q: { search?: string | undefined; status: "all" | "active" | "suspended" | "admins"; page: number; pageSize: number }) {
  const where: Prisma.UserWhereInput = { email: { not: GHOST } };
  if (q.search) where.OR = [{ name: { contains: q.search, mode: "insensitive" } }, { email: { contains: q.search, mode: "insensitive" } }];
  if (q.status === "active") where.suspended = false;
  if (q.status === "suspended") where.suspended = true;
  if (q.status === "admins") where.role = "ADMIN";
  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: { id: true, email: true, name: true, avatarHue: true, role: true, suspended: true, lastLoginAt: true, createdAt: true, _count: { select: { memberships: true, assignments: true } } },
      orderBy: { createdAt: "desc" },
      ...skipTake(q.page, q.pageSize),
    }),
    prisma.user.count({ where }),
  ]);
  const items = rows.map(({ _count, ...u }) => ({ ...u, boards: _count.memberships, assigned: _count.assignments, isDemo: env.DEMO_MODE && isDemoAccount(u.email) }));
  return paged(items, total, q.page, q.pageSize);
}

export async function updateUser(adminId: string, id: string, data: { suspended?: boolean | undefined; role?: Role | undefined }) {
  if (id === adminId) throw AppError.badRequest("You cannot change your own account here");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || user.email === GHOST) throw AppError.notFound("User not found");
  if (env.DEMO_MODE && isDemoAccount(user.email)) throw AppError.forbidden("Demo accounts stay as they are so everyone can sign in");
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  const updated = await prisma.user.update({ where: { id }, data: clean, select: { id: true, suspended: true, role: true } });
  if (updated.suspended) disconnectUser(id);
  return updated;
}
