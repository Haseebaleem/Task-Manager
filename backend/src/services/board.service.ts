import { prisma } from "../config/prisma.js";
import type { BoardRole, Prisma } from "../generated/prisma/client.js";
import { emitBoardChanged, emitBoardDeleted, kickFromBoard } from "../socket/events.js";
import { AppError } from "../utils/errors.js";
import { STEP, between } from "../utils/position.js";
import type { TEMPLATES } from "../validators/boards.js";
import { logActivity } from "./activity.service.js";
import { requireBoardRole } from "./access.service.js";
import { cardSummarySelect, toSummary } from "./card.service.js";
import { notify } from "./notification.service.js";

type Template = (typeof TEMPLATES)[number];

/** Columns ([name, wipLimit, isDone]) and labels each template starts with. */
const TEMPLATE_DATA: Record<Template, { columns: [string, number | null, boolean][]; labels: [string, string][] }> = {
  basic: {
    columns: [["To do", null, false], ["In progress", null, false], ["Done", null, true]],
    labels: [["Bug", "red"], ["Feature", "blue"], ["Improvement", "teal"]],
  },
  software: {
    columns: [["Backlog", null, false], ["To do", null, false], ["In progress", 3, false], ["Review", 3, false], ["Done", null, true]],
    labels: [["Frontend", "sky"], ["Backend", "green"], ["Bug", "red"], ["Design", "pink"], ["Chore", "slate"]],
  },
  content: {
    columns: [["Ideas", null, false], ["Writing", 4, false], ["Editing", null, false], ["Scheduled", null, false], ["Published", null, true]],
    labels: [["Blog", "violet"], ["Social", "pink"], ["Video", "orange"], ["Email", "amber"]],
  },
  empty: { columns: [], labels: [] },
};

/** "Website relaunch" -> "WR", "Marketing" -> "MAR". */
export function keyFromName(name: string) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  let key = words.length > 1 ? words.map((w) => w[0]).join("").slice(0, 4) : (words[0] ?? "").slice(0, 3);
  if (!/^[A-Z]/.test(key)) key = `T${key}`;
  return key.length >= 2 ? key : "TASK";
}

const memberSelect = { id: true, name: true, email: true, avatarHue: true } as const;

/** Boards the user belongs to, with progress for the board cards. */
export async function listBoards(userId: string) {
  const memberships = await prisma.boardMember.findMany({
    where: { userId },
    include: {
      board: {
        include: {
          members: { include: { user: { select: memberSelect } }, orderBy: { joinedAt: "asc" } },
          columns: { select: { id: true, isDone: true } },
        },
      },
    },
  });
  const boardIds = memberships.map((m) => m.boardId);
  const today = new Date(new Date().toISOString().slice(0, 10));
  const [counts, overdue] = await Promise.all([
    prisma.card.groupBy({ by: ["boardId", "columnId"], where: { boardId: { in: boardIds }, archivedAt: null }, _count: { _all: true } }),
    prisma.card.groupBy({ by: ["boardId"], where: { boardId: { in: boardIds }, archivedAt: null, completedAt: null, dueDate: { lt: today } }, _count: { _all: true } }),
  ]);
  return memberships
    .map(({ board, role }) => {
      const done = new Set(board.columns.filter((c) => c.isDone).map((c) => c.id));
      let total = 0;
      let completed = 0;
      for (const c of counts) {
        if (c.boardId !== board.id) continue;
        total += c._count._all;
        if (done.has(c.columnId)) completed += c._count._all;
      }
      return {
        id: board.id,
        name: board.name,
        description: board.description,
        color: board.color,
        key: board.key,
        isDemo: board.isDemo,
        role,
        updatedAt: board.updatedAt,
        cards: { total, completed, overdue: overdue.find((o) => o.boardId === board.id)?._count._all ?? 0 },
        members: board.members.map((m) => ({ ...m.user, role: m.role })),
      };
    })
    .sort((a, b) => +b.updatedAt - +a.updatedAt);
}

export async function createBoard(
  userId: string,
  input: { name: string; description?: string | undefined; color: string; key?: string | undefined; template: Template },
) {
  const t = TEMPLATE_DATA[input.template];
  const board = await prisma.$transaction(async (tx) => {
    const b = await tx.board.create({
      data: {
        name: input.name,
        description: input.description || null,
        color: input.color,
        key: input.key ?? keyFromName(input.name),
        createdById: userId,
        members: { create: { userId, role: "OWNER" } },
        columns: { create: t.columns.map(([name, wipLimit, isDone], i) => ({ name, wipLimit, isDone, position: STEP * (i + 1) })) },
        labels: { create: t.labels.map(([name, color]) => ({ name, color })) },
      },
    });
    await logActivity(tx, { boardId: b.id, userId, type: "BOARD_CREATED", metadata: { name: b.name, template: input.template } });
    return b;
  });
  return getBoard(userId, board.id);
}

/** Everything the board page needs in one read: columns, open cards, labels, members. */
export async function getBoard(userId: string, boardId: string) {
  const me = await requireBoardRole(userId, boardId);
  const board = await prisma.board.findUniqueOrThrow({
    where: { id: boardId },
    include: {
      columns: { orderBy: { position: "asc" } },
      labels: { orderBy: { name: "asc" } },
      members: { include: { user: { select: memberSelect } }, orderBy: { joinedAt: "asc" } },
    },
  });
  const [cards, archived] = await Promise.all([
    prisma.card.findMany({ where: { boardId, archivedAt: null }, select: cardSummarySelect, orderBy: { position: "asc" } }),
    prisma.card.count({ where: { boardId, archivedAt: { not: null } } }),
  ]);
  const { columns, labels, members, ...rest } = board;
  return {
    board: { ...rest, myRole: me.role, archivedCount: archived },
    columns: columns.map(({ boardId: _b, ...c }) => c),
    labels: labels.map(({ boardId: _b, ...l }) => l),
    members: members.map((m) => ({ ...m.user, role: m.role, joinedAt: m.joinedAt })),
    cards: cards.map(toSummary),
  };
}

export async function archivedCards(userId: string, boardId: string) {
  await requireBoardRole(userId, boardId);
  const cards = await prisma.card.findMany({ where: { boardId, archivedAt: { not: null } }, select: cardSummarySelect, orderBy: { archivedAt: "desc" } });
  return cards.map(toSummary);
}

export async function updateBoard(userId: string, boardId: string, data: { name?: string | undefined; description?: string | null | undefined; color?: string | undefined }) {
  await requireBoardRole(userId, boardId, "OWNER");
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) as Prisma.BoardUpdateInput;
  await prisma.$transaction(async (tx) => {
    await tx.board.update({ where: { id: boardId }, data: clean });
    await logActivity(tx, { boardId, userId, type: "BOARD_UPDATED", metadata: { fields: Object.keys(clean) } });
  });
  emitBoardChanged(boardId, userId, "board");
  return getBoard(userId, boardId);
}

export async function deleteBoard(userId: string, boardId: string) {
  await requireBoardRole(userId, boardId, "OWNER");
  const board = await prisma.board.findUniqueOrThrow({ where: { id: boardId } });
  if (board.isDemo) throw AppError.forbidden("The demo boards stay so every visitor can try them");
  await prisma.board.delete({ where: { id: boardId } });
  emitBoardDeleted(boardId, userId);
}

/* ---------- members ---------- */

export async function addMember(userId: string, boardId: string, email: string, role: BoardRole) {
  await requireBoardRole(userId, boardId, "OWNER");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.suspended) throw AppError.notFound("No account uses that email. Ask them to sign up first.");
  const exists = await prisma.boardMember.findUnique({ where: { boardId_userId: { boardId, userId: user.id } } });
  if (exists) throw AppError.conflict(`${user.name} is already on this board`);
  await prisma.$transaction(async (tx) => {
    await tx.boardMember.create({ data: { boardId, userId: user.id, role } });
    await logActivity(tx, { boardId, userId, type: "MEMBER_ADDED", metadata: { memberId: user.id, name: user.name, role } });
  });
  await notify([user.id], { actorId: userId, type: "ADDED_TO_BOARD", boardId, text: role === "VIEWER" ? "as a viewer" : "as an editor" });
  emitBoardChanged(boardId, userId, "members");
  return { id: user.id, name: user.name, email: user.email, avatarHue: user.avatarHue, role };
}

async function ownerCount(boardId: string) {
  return prisma.boardMember.count({ where: { boardId, role: "OWNER" } });
}

export async function changeMemberRole(userId: string, boardId: string, memberId: string, role: BoardRole) {
  await requireBoardRole(userId, boardId, "OWNER");
  const target = await prisma.boardMember.findUnique({ where: { boardId_userId: { boardId, userId: memberId } }, include: { user: true } });
  if (!target) throw AppError.notFound("Member not found");
  if (target.role === "OWNER" && role !== "OWNER" && (await ownerCount(boardId)) === 1) {
    throw AppError.badRequest("A board needs at least one owner. Make someone else owner first.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.boardMember.update({ where: { boardId_userId: { boardId, userId: memberId } }, data: { role } });
    await logActivity(tx, { boardId, userId, type: "MEMBER_ROLE_CHANGED", metadata: { memberId, name: target.user.name, from: target.role, to: role } });
  });
  emitBoardChanged(boardId, userId, "members");
}

/** Owners remove anyone; every member can leave. The last owner cannot go. */
export async function removeMember(userId: string, boardId: string, memberId: string) {
  const me = await requireBoardRole(userId, boardId);
  if (memberId !== userId && me.role !== "OWNER") throw AppError.forbidden("Only a board owner can remove members");
  const target = await prisma.boardMember.findUnique({ where: { boardId_userId: { boardId, userId: memberId } }, include: { user: true } });
  if (!target) throw AppError.notFound("Member not found");
  if (target.role === "OWNER" && (await ownerCount(boardId)) === 1) {
    throw AppError.badRequest("The last owner cannot leave. Make someone else owner or delete the board.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.cardAssignee.deleteMany({ where: { userId: memberId, card: { boardId } } });
    await tx.boardMember.delete({ where: { boardId_userId: { boardId, userId: memberId } } });
    await logActivity(tx, { boardId, userId, type: "MEMBER_REMOVED", metadata: { memberId, name: target.user.name, left: memberId === userId } });
  });
  await kickFromBoard(boardId, memberId);
  emitBoardChanged(boardId, userId, "members");
}

/* ---------- columns ---------- */

async function columnOf(userId: string, columnId: string) {
  const column = await prisma.column.findUnique({ where: { id: columnId } });
  if (!column) throw AppError.notFound("Column not found");
  await requireBoardRole(userId, column.boardId, "EDITOR").catch((e: AppError) => {
    throw e.status === 404 ? AppError.notFound("Column not found") : e;
  });
  return column;
}

export async function createColumn(userId: string, boardId: string, data: { name: string; wipLimit?: number | null | undefined; isDone?: boolean | undefined }) {
  await requireBoardRole(userId, boardId, "EDITOR");
  const last = await prisma.column.findFirst({ where: { boardId }, orderBy: { position: "desc" } });
  const column = await prisma.$transaction(async (tx) => {
    const c = await tx.column.create({ data: { boardId, name: data.name, wipLimit: data.wipLimit ?? null, isDone: data.isDone ?? false, position: between(last?.position, undefined) } });
    await logActivity(tx, { boardId, userId, type: "COLUMN_CREATED", metadata: { name: c.name } });
    return c;
  });
  emitBoardChanged(boardId, userId, "columns");
  return column;
}

export async function updateColumn(userId: string, columnId: string, data: { name?: string | undefined; wipLimit?: number | null | undefined; isDone?: boolean | undefined }) {
  const column = await columnOf(userId, columnId);
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  const updated = await prisma.$transaction(async (tx) => {
    const c = await tx.column.update({ where: { id: columnId }, data: clean });
    // Turning "done" on or off completes or reopens the cards already there.
    if (data.isDone !== undefined && data.isDone !== column.isDone) {
      await tx.card.updateMany({ where: { columnId, archivedAt: null }, data: { completedAt: data.isDone ? new Date() : null } });
    }
    await logActivity(tx, { boardId: column.boardId, userId, type: "COLUMN_UPDATED", metadata: { name: c.name, fields: Object.keys(clean) } });
    return c;
  });
  emitBoardChanged(column.boardId, userId, "columns");
  return updated;
}

export async function moveColumn(userId: string, columnId: string, index: number) {
  const column = await columnOf(userId, columnId);
  const others = await prisma.column.findMany({ where: { boardId: column.boardId, NOT: { id: columnId } }, orderBy: { position: "asc" } });
  const i = Math.min(index, others.length);
  // Few columns per board: renumber them all (keeps positions tidy).
  others.splice(i, 0, column);
  await prisma.$transaction(others.map((c, n) => prisma.column.update({ where: { id: c.id }, data: { position: STEP * (n + 1) } })));
  emitBoardChanged(column.boardId, userId, "columns");
}

export async function deleteColumn(userId: string, columnId: string, moveCardsTo?: string) {
  const column = await columnOf(userId, columnId);
  const cards = await prisma.card.findMany({ where: { columnId }, orderBy: { position: "asc" }, select: { id: true } });
  if (cards.length && !moveCardsTo) throw AppError.badRequest("This column has cards. Choose a column to move them to.");
  await prisma.$transaction(async (tx) => {
    if (cards.length && moveCardsTo) {
      const target = await tx.column.findUnique({ where: { id: moveCardsTo } });
      if (!target || target.boardId !== column.boardId || target.id === columnId) throw AppError.badRequest("Pick another column of this board");
      const last = await tx.card.findFirst({ where: { columnId: target.id }, orderBy: { position: "desc" } });
      let pos = last?.position ?? 0;
      for (const c of cards) {
        pos += STEP;
        await tx.card.update({ where: { id: c.id }, data: { columnId: target.id, position: pos, completedAt: target.isDone ? new Date() : null } });
      }
    }
    await tx.column.delete({ where: { id: columnId } });
    await logActivity(tx, { boardId: column.boardId, userId, type: "COLUMN_DELETED", metadata: { name: column.name, movedCards: cards.length } });
  });
  emitBoardChanged(column.boardId, userId, "columns");
}

/* ---------- labels ---------- */

export async function createLabel(userId: string, boardId: string, data: { name: string; color: string }) {
  await requireBoardRole(userId, boardId, "EDITOR");
  const label = await prisma.label.create({ data: { boardId, ...data } });
  emitBoardChanged(boardId, userId, "labels");
  return label;
}

async function labelOf(userId: string, labelId: string) {
  const label = await prisma.label.findUnique({ where: { id: labelId } });
  if (!label) throw AppError.notFound("Label not found");
  await requireBoardRole(userId, label.boardId, "EDITOR");
  return label;
}

export async function updateLabel(userId: string, labelId: string, data: { name?: string | undefined; color?: string | undefined }) {
  const label = await labelOf(userId, labelId);
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  const updated = await prisma.label.update({ where: { id: labelId }, data: clean });
  emitBoardChanged(label.boardId, userId, "labels");
  return updated;
}

export async function deleteLabel(userId: string, labelId: string) {
  const label = await labelOf(userId, labelId);
  await prisma.label.delete({ where: { id: labelId } });
  emitBoardChanged(label.boardId, userId, "labels");
}
