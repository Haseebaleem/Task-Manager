import { prisma } from "../config/prisma.js";
import type { ActivityType, BoardRole, Priority, Prisma } from "../generated/prisma/client.js";
import { addDays, startOfDayUTC } from "../utils/dates.js";
import { STEP } from "../utils/position.js";

/** A board written as data: used for the demo boards and every new user's welcome board. */
export interface CardSpec {
  col: number;
  title: string;
  desc?: string;
  priority?: Priority;
  /** Days from today (negative = overdue). */
  due?: number;
  /** Indexes into `users` (must be members). */
  assignees?: number[];
  labels?: string[];
  checklist?: [string, boolean][];
  /** Who created it, and how many days ago (fractions = hours). */
  by: number;
  ago: number;
  /** For cards in a done column: completed this many days ago. */
  doneAgo?: number;
  /** It went back once: [who, reason]. */
  movedBack?: [number, string];
  comments?: { by: number; text: string; ago: number; replies?: { by: number; text: string; ago: number }[] }[];
}

export interface BoardSpec {
  name: string;
  description?: string;
  color: string;
  key: string;
  isDemo?: boolean;
  columns: { name: string; wipLimit?: number; isDone?: boolean }[];
  labels: [string, string][];
  /** Everyone the cards refer to by index. */
  users: string[];
  /** Members: [index into users, role]; the first one created the board. */
  people: [number, BoardRole][];
  cards: CardSpec[];
  /** Days ago the board was created. */
  ago: number;
}

const at = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000);

export async function buildBoard(spec: BoardSpec) {
  const today = startOfDayUTC();
  const userOf = (i: number) => spec.users[i]!;
  const ownerId = userOf(spec.people[0]![0]);
  return prisma.$transaction(
    async (tx) => {
      const board = await tx.board.create({
        data: {
          name: spec.name,
          description: spec.description ?? null,
          color: spec.color,
          key: spec.key,
          isDemo: spec.isDemo ?? false,
          createdById: ownerId,
          createdAt: at(spec.ago),
          nextNumber: spec.cards.length + 1,
          members: { create: spec.people.map(([u, role], i) => ({ userId: userOf(u), role, joinedAt: at(spec.ago - i * 0.01) })) },
          columns: { create: spec.columns.map((c, i) => ({ name: c.name, wipLimit: c.wipLimit ?? null, isDone: c.isDone ?? false, position: STEP * (i + 1) })) },
          labels: { create: spec.labels.map(([name, color]) => ({ name, color })) },
        },
        include: { columns: { orderBy: { position: "asc" } }, labels: true },
      });
      const activities: Prisma.ActivityCreateManyInput[] = [
        { boardId: board.id, userId: ownerId, type: "BOARD_CREATED", metadata: { name: board.name }, createdAt: at(spec.ago) },
      ];
      const add = (type: ActivityType, userId: string, ago: number, cardId: string | null, metadata: Prisma.InputJsonValue) =>
        activities.push({ boardId: board.id, cardId, userId, type, metadata, createdAt: at(ago) });
      const perColumn = new Map<number, number>();
      for (const [n, c] of spec.cards.entries()) {
        const column = board.columns[c.col]!;
        const first = board.columns[0]!;
        const pos = (perColumn.get(c.col) ?? 0) + 1;
        perColumn.set(c.col, pos);
        const completedAt = column.isDone ? at(c.doneAgo ?? Math.max(0, c.ago - 1)) : null;
        const card = await tx.card.create({
          data: {
            boardId: board.id,
            columnId: column.id,
            number: n + 1,
            title: c.title,
            description: c.desc ?? null,
            priority: c.priority ?? "NONE",
            dueDate: c.due === undefined ? null : addDays(today, c.due),
            position: STEP * pos,
            createdById: userOf(c.by),
            createdAt: at(c.ago),
            completedAt,
            assignees: { create: (c.assignees ?? []).map((i) => ({ userId: userOf(i), assignedAt: at(c.ago) })) },
            labels: { create: (c.labels ?? []).map((name) => ({ labelId: board.labels.find((l) => l.name === name)!.id })) },
            checklist: { create: (c.checklist ?? []).map(([text, done], p) => ({ text, done, position: p, createdAt: at(c.ago) })) },
          },
        });
        add("CARD_CREATED", userOf(c.by), c.ago, card.id, { title: c.title, column: first.name });
        if (c.movedBack) {
          const ahead = board.columns[Math.min(c.col + 1, board.columns.length - 1)]!;
          add("CARD_MOVED", userOf(c.by), c.ago * 0.6, card.id, { from: first.name, to: ahead.name });
          add("CARD_MOVED_BACK", userOf(c.movedBack[0]), c.ago * 0.4, card.id, { from: ahead.name, to: column.name, reason: c.movedBack[1] });
        } else if (c.col > 0) {
          const moved = completedAt ? (c.doneAgo ?? c.ago - 1) : c.ago * 0.5;
          add(column.isDone ? "CARD_COMPLETED" : "CARD_MOVED", userOf(c.assignees?.[0] ?? c.by), moved, card.id, { from: board.columns[Math.max(0, c.col - 1)]!.name, to: column.name });
        }
        for (const cm of c.comments ?? []) {
          const top = await tx.comment.create({ data: { cardId: card.id, authorId: userOf(cm.by), body: cm.text, createdAt: at(cm.ago) } });
          add("COMMENT_ADDED", userOf(cm.by), cm.ago, card.id, { excerpt: cm.text.slice(0, 120), reply: false });
          for (const r of cm.replies ?? []) {
            await tx.comment.create({ data: { cardId: card.id, authorId: userOf(r.by), parentId: top.id, body: r.text, createdAt: at(r.ago) } });
            add("COMMENT_ADDED", userOf(r.by), r.ago, card.id, { excerpt: r.text.slice(0, 120), reply: true });
          }
        }
      }
      await tx.activity.createMany({ data: activities });
      // The board shows as recently active.
      await tx.board.update({ where: { id: board.id }, data: { updatedAt: at(Math.min(...spec.cards.map((c) => c.ago), spec.ago) * 0.2) } });
      return board;
    },
    { timeout: 30_000 },
  );
}
