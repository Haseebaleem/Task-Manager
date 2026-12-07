import { prisma } from "../config/prisma.js";
import type { Prisma, Priority } from "../generated/prisma/client.js";
import { emitCardDetail, emitCardRemove, emitCardUpsert } from "../socket/events.js";
import { parseDay } from "../utils/dates.js";
import { AppError } from "../utils/errors.js";
import { STEP, between, tooClose } from "../utils/position.js";
import { cardActivity, logActivity } from "./activity.service.js";
import { atLeast, cardAccess, requireBoardRole } from "./access.service.js";
import { notify } from "./notification.service.js";

/* ---------- the card as the board shows it ---------- */

export const cardSummarySelect = {
  id: true,
  boardId: true,
  number: true,
  title: true,
  columnId: true,
  position: true,
  priority: true,
  dueDate: true,
  completedAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  description: true,
  assignees: { select: { userId: true }, orderBy: { assignedAt: "asc" } },
  labels: { select: { labelId: true } },
  checklist: { select: { done: true } },
  _count: { select: { comments: true } },
} satisfies Prisma.CardSelect;

type SummaryRow = Prisma.CardGetPayload<{ select: typeof cardSummarySelect }>;

export const toSummary = ({ description, assignees, labels, checklist, _count, ...c }: SummaryRow) => ({
  ...c,
  hasDescription: Boolean(description),
  assigneeIds: assignees.map((a) => a.userId),
  labelIds: labels.map((l) => l.labelId),
  checklist: { done: checklist.filter((i) => i.done).length, total: checklist.length },
  commentCount: _count.comments,
});
export type CardSummary = ReturnType<typeof toSummary>;

async function summaryOf(cardId: string) {
  return toSummary(await prisma.card.findUniqueOrThrow({ where: { id: cardId }, select: cardSummarySelect }));
}

/** Push the card's new state to everyone on the board. */
async function broadcast(boardId: string, actorId: string, cardId: string) {
  const summary = await summaryOf(cardId);
  emitCardUpsert(boardId, actorId, summary);
  return summary;
}

/** Assignees must be members; labels must belong to the board. */
async function checkRefs(boardId: string, assigneeIds?: string[], labelIds?: string[]) {
  if (assigneeIds?.length) {
    const n = await prisma.boardMember.count({ where: { boardId, userId: { in: assigneeIds } } });
    if (n !== new Set(assigneeIds).size) throw AppError.badRequest("Only board members can be assigned");
  }
  if (labelIds?.length) {
    const n = await prisma.label.count({ where: { boardId, id: { in: labelIds } } });
    if (n !== new Set(labelIds).size) throw AppError.badRequest("Unknown label for this board");
  }
}

/* ---------- create, read, update ---------- */

export async function createCard(
  userId: string,
  boardId: string,
  input: { columnId: string; title: string; description?: string | undefined; priority: Priority; dueDate?: string | null | undefined; assigneeIds: string[]; labelIds: string[]; top: boolean },
) {
  await requireBoardRole(userId, boardId, "EDITOR");
  const column = await prisma.column.findUnique({ where: { id: input.columnId } });
  if (!column || column.boardId !== boardId) throw AppError.badRequest("That column is not on this board");
  await checkRefs(boardId, input.assigneeIds, input.labelIds);

  const card = await prisma.$transaction(async (tx) => {
    // Row lock on the board: two cards created at once still get different numbers.
    const { nextNumber } = await tx.board.update({ where: { id: boardId }, data: { nextNumber: { increment: 1 } }, select: { nextNumber: true } });
    const edge = await tx.card.findFirst({ where: { columnId: column.id, archivedAt: null }, orderBy: { position: input.top ? "asc" : "desc" }, select: { position: true } });
    const position = input.top ? between(undefined, edge?.position ?? STEP * 2) : between(edge?.position, undefined);
    const c = await tx.card.create({
      data: {
        boardId,
        columnId: column.id,
        number: nextNumber - 1,
        title: input.title,
        description: input.description || null,
        priority: input.priority,
        dueDate: input.dueDate ? parseDay(input.dueDate) : null,
        position,
        createdById: userId,
        completedAt: column.isDone ? new Date() : null,
        assignees: { create: [...new Set(input.assigneeIds)].map((id) => ({ userId: id })) },
        labels: { create: [...new Set(input.labelIds)].map((id) => ({ labelId: id })) },
      },
    });
    await logActivity(tx, { boardId, cardId: c.id, userId, type: "CARD_CREATED", metadata: { title: c.title, column: column.name } });
    return c;
  });
  await notify(input.assigneeIds, { actorId: userId, type: "ASSIGNED", boardId, cardId: card.id });
  return broadcast(boardId, userId, card.id);
}

export async function getCard(userId: string, cardId: string) {
  const { member } = await cardAccess(userId, cardId);
  const card = await prisma.card.findUniqueOrThrow({
    where: { id: cardId },
    include: {
      column: { select: { id: true, name: true, isDone: true } },
      createdBy: { select: { id: true, name: true, avatarHue: true } },
      assignees: { include: { user: { select: { id: true, name: true, avatarHue: true } } }, orderBy: { assignedAt: "asc" } },
      labels: { include: { label: true } },
      checklist: { orderBy: { position: "asc" } },
      _count: { select: { comments: true } },
    },
  });
  const { assignees, labels, _count, ...rest } = card;
  return {
    ...rest,
    assignees: assignees.map((a) => a.user),
    labels: labels.map((l) => l.label),
    commentCount: _count.comments,
    myRole: member.role,
  };
}

const PRIORITY_NAME: Record<Priority, string> = { NONE: "None", LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" };
const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

export async function updateCard(
  userId: string,
  cardId: string,
  input: {
    title?: string | undefined;
    description?: string | null | undefined;
    priority?: Priority | undefined;
    dueDate?: string | null | undefined;
    assigneeIds?: string[] | undefined;
    labelIds?: string[] | undefined;
  },
) {
  const { card } = await cardAccess(userId, cardId, "EDITOR");
  await checkRefs(card.boardId, input.assigneeIds, input.labelIds);
  const current = await prisma.card.findUniqueOrThrow({
    where: { id: cardId },
    include: { assignees: { include: { user: { select: { id: true, name: true } } } }, labels: { include: { label: { select: { id: true, name: true } } } } },
  });

  const changes: { field: string; from?: string | null; to?: string | null; added?: string[]; removed?: string[] }[] = [];
  const data: Prisma.CardUpdateInput = {};
  if (input.title !== undefined && input.title !== card.title) {
    data.title = input.title;
    changes.push({ field: "title", from: card.title, to: input.title });
  }
  if (input.description !== undefined && (input.description || null) !== card.description) {
    data.description = input.description || null;
    changes.push({ field: "description" });
  }
  if (input.priority !== undefined && input.priority !== card.priority) {
    data.priority = input.priority;
    changes.push({ field: "priority", from: PRIORITY_NAME[card.priority], to: PRIORITY_NAME[input.priority] });
  }
  if (input.dueDate !== undefined && input.dueDate !== dayOf(card.dueDate)) {
    data.dueDate = input.dueDate ? parseDay(input.dueDate) : null;
    changes.push({ field: "dueDate", from: dayOf(card.dueDate), to: input.dueDate });
  }

  let newAssignees: string[] = [];
  if (input.assigneeIds) {
    const before = new Set(current.assignees.map((a) => a.userId));
    const after = new Set(input.assigneeIds);
    newAssignees = [...after].filter((id) => !before.has(id));
    const gone = [...before].filter((id) => !after.has(id));
    if (newAssignees.length || gone.length) {
      const names = await prisma.user.findMany({ where: { id: { in: [...newAssignees, ...gone] } }, select: { id: true, name: true } });
      const nameOf = (id: string) => names.find((n) => n.id === id)?.name ?? "someone";
      changes.push({ field: "assignees", added: newAssignees.map(nameOf), removed: gone.map(nameOf) });
    }
  }
  let labelsChanged = false;
  if (input.labelIds) {
    const before = new Set(current.labels.map((l) => l.labelId));
    const after = new Set(input.labelIds);
    const added = [...after].filter((id) => !before.has(id));
    const gone = [...before].filter((id) => !after.has(id));
    if (added.length || gone.length) {
      labelsChanged = true;
      const names = await prisma.label.findMany({ where: { id: { in: [...added, ...gone] } }, select: { id: true, name: true } });
      const nameOf = (id: string) => names.find((n) => n.id === id)?.name ?? "label";
      changes.push({ field: "labels", added: added.map(nameOf), removed: gone.map(nameOf) });
    }
  }

  if (!changes.length) return summaryOf(cardId);

  await prisma.$transaction(async (tx) => {
    if (Object.keys(data).length) await tx.card.update({ where: { id: cardId }, data });
    else await tx.card.update({ where: { id: cardId }, data: { updatedAt: new Date() } });
    if (input.assigneeIds) {
      await tx.cardAssignee.deleteMany({ where: { cardId, userId: { notIn: input.assigneeIds } } });
      if (newAssignees.length) await tx.cardAssignee.createMany({ data: newAssignees.map((id) => ({ cardId, userId: id })) });
    }
    if (input.labelIds && labelsChanged) {
      await tx.cardLabel.deleteMany({ where: { cardId } });
      await tx.cardLabel.createMany({ data: [...new Set(input.labelIds)].map((id) => ({ cardId, labelId: id })) });
    }
    await logActivity(tx, { boardId: card.boardId, cardId, userId, type: "CARD_UPDATED", metadata: { changes } });
  });
  await notify(newAssignees, { actorId: userId, type: "ASSIGNED", boardId: card.boardId, cardId });
  emitCardDetail(card.boardId, userId, cardId);
  return broadcast(card.boardId, userId, cardId);
}

/* ---------- move ---------- */

export async function moveCard(userId: string, cardId: string, input: { columnId: string; index: number; reason?: string | undefined }) {
  const { card } = await cardAccess(userId, cardId, "EDITOR");
  if (card.archivedAt) throw AppError.badRequest("Restore the card before moving it");
  const [source, target] = await Promise.all([
    prisma.column.findUniqueOrThrow({ where: { id: card.columnId } }),
    prisma.column.findUnique({ where: { id: input.columnId } }),
  ]);
  if (!target || target.boardId !== card.boardId) throw AppError.badRequest("That column is not on this board");

  const changingColumn = source.id !== target.id;
  const backward = changingColumn && target.position < source.position;
  const reason = input.reason?.trim();
  if (backward && (!reason || reason.length < 3)) {
    throw new AppError(400, "REASON_REQUIRED", `Say why ${card.title} goes back to ${target.name} (3+ characters)`);
  }

  await prisma.$transaction(async (tx) => {
    let siblings = await tx.card.findMany({ where: { columnId: target.id, archivedAt: null, NOT: { id: cardId } }, orderBy: { position: "asc" }, select: { id: true, position: true } });
    const i = Math.min(input.index, siblings.length);
    if (tooClose(siblings[i - 1]?.position, siblings[i]?.position)) {
      for (const [n, s] of siblings.entries()) await tx.card.update({ where: { id: s.id }, data: { position: STEP * (n + 1) } });
      siblings = siblings.map((s, n) => ({ ...s, position: STEP * (n + 1) }));
    }
    const position = between(siblings[i - 1]?.position, siblings[i]?.position);
    const completedAt = target.isDone ? (source.isDone ? card.completedAt : new Date()) : null;
    await tx.card.update({ where: { id: cardId }, data: { columnId: target.id, position, completedAt } });

    if (changingColumn) {
      const type = backward ? "CARD_MOVED_BACK" : target.isDone && !source.isDone ? "CARD_COMPLETED" : "CARD_MOVED";
      await logActivity(tx, { boardId: card.boardId, cardId, userId, type, metadata: { from: source.name, to: target.name, ...(backward ? { reason } : {}) } });
    }
  });

  if (backward) {
    const assignees = await prisma.cardAssignee.findMany({ where: { cardId }, select: { userId: true } });
    await notify([card.createdById, ...assignees.map((a) => a.userId)], { actorId: userId, type: "MOVED_BACK", boardId: card.boardId, cardId, text: reason ?? null });
  }
  if (changingColumn) emitCardDetail(card.boardId, userId, cardId);
  return broadcast(card.boardId, userId, cardId);
}

/* ---------- archive, restore, delete ---------- */

export async function archiveCard(userId: string, cardId: string) {
  const { card } = await cardAccess(userId, cardId, "EDITOR");
  if (card.archivedAt) return summaryOf(cardId);
  await prisma.$transaction(async (tx) => {
    await tx.card.update({ where: { id: cardId }, data: { archivedAt: new Date() } });
    await logActivity(tx, { boardId: card.boardId, cardId, userId, type: "CARD_ARCHIVED", metadata: { title: card.title } });
  });
  emitCardRemove(card.boardId, userId, cardId);
  return summaryOf(cardId);
}

export async function restoreCard(userId: string, cardId: string) {
  const { card } = await cardAccess(userId, cardId, "EDITOR");
  if (!card.archivedAt) return summaryOf(cardId);
  await prisma.$transaction(async (tx) => {
    const last = await tx.card.findFirst({ where: { columnId: card.columnId, archivedAt: null }, orderBy: { position: "desc" } });
    await tx.card.update({ where: { id: cardId }, data: { archivedAt: null, position: between(last?.position, undefined) } });
    await logActivity(tx, { boardId: card.boardId, cardId, userId, type: "CARD_RESTORED", metadata: { title: card.title } });
  });
  return broadcast(card.boardId, userId, cardId);
}

/** Board owners delete any card; editors only their own. */
export async function deleteCard(userId: string, cardId: string) {
  const { card, member } = await cardAccess(userId, cardId, "EDITOR");
  if (!atLeast(member.role, "OWNER") && card.createdById !== userId) {
    throw AppError.forbidden("Editors can delete only cards they created. Archive it instead.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.card.delete({ where: { id: cardId } });
    await logActivity(tx, { boardId: card.boardId, userId, type: "CARD_DELETED", metadata: { number: card.number, title: card.title } });
  });
  emitCardRemove(card.boardId, userId, cardId);
}

export async function activityOf(userId: string, cardId: string) {
  await cardAccess(userId, cardId);
  return cardActivity(cardId);
}

/* ---------- checklist ---------- */

async function itemOf(userId: string, itemId: string) {
  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } });
  if (!item) throw AppError.notFound("Checklist item not found");
  const { card } = await cardAccess(userId, item.cardId, "EDITOR");
  return { item, card };
}

async function checklistChanged(boardId: string, userId: string, cardId: string) {
  await prisma.card.update({ where: { id: cardId }, data: { updatedAt: new Date() } });
  emitCardDetail(boardId, userId, cardId);
  return broadcast(boardId, userId, cardId);
}

export async function addChecklistItem(userId: string, cardId: string, text: string) {
  const { card } = await cardAccess(userId, cardId, "EDITOR");
  const count = await prisma.checklistItem.count({ where: { cardId } });
  if (count >= 50) throw AppError.badRequest("A checklist holds up to 50 items");
  const last = await prisma.checklistItem.findFirst({ where: { cardId }, orderBy: { position: "desc" } });
  const item = await prisma.checklistItem.create({ data: { cardId, text, position: (last?.position ?? -1) + 1 } });
  await checklistChanged(card.boardId, userId, cardId);
  return item;
}

export async function updateChecklistItem(userId: string, itemId: string, data: { text?: string | undefined; done?: boolean | undefined }) {
  const { card } = await itemOf(userId, itemId);
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  const item = await prisma.checklistItem.update({ where: { id: itemId }, data: clean });
  await checklistChanged(card.boardId, userId, card.id);
  return item;
}

export async function deleteChecklistItem(userId: string, itemId: string) {
  const { card } = await itemOf(userId, itemId);
  await prisma.checklistItem.delete({ where: { id: itemId } });
  await checklistChanged(card.boardId, userId, card.id);
}

/* ---------- comments ---------- */

const commentInclude = { author: { select: { id: true, name: true, avatarHue: true } } } as const;

/** Top-level comments (oldest first), each with its replies. */
export async function listComments(userId: string, cardId: string) {
  await cardAccess(userId, cardId);
  const all = await prisma.comment.findMany({ where: { cardId }, include: commentInclude, orderBy: { createdAt: "asc" } });
  const top = all.filter((c) => !c.parentId);
  return top.map((c) => ({ ...c, replies: all.filter((r) => r.parentId === c.id) }));
}

/** Viewers may comment too: that is how they take part. */
export async function addComment(userId: string, cardId: string, input: { body: string; parentId?: string | undefined; mentionIds: string[] }) {
  const { card } = await cardAccess(userId, cardId);
  let parent: { id: string; authorId: string } | null = null;
  if (input.parentId) {
    const p = await prisma.comment.findUnique({ where: { id: input.parentId } });
    if (!p || p.cardId !== cardId) throw AppError.badRequest("You can reply only to a comment on this card");
    // Replies stay one level deep: a reply to a reply joins the same thread.
    parent = p.parentId ? await prisma.comment.findUniqueOrThrow({ where: { id: p.parentId } }) : p;
  }
  const mentioned = input.mentionIds.length
    ? (await prisma.boardMember.findMany({ where: { boardId: card.boardId, userId: { in: input.mentionIds } }, select: { userId: true } })).map((m) => m.userId)
    : [];

  const comment = await prisma.$transaction(async (tx) => {
    const c = await tx.comment.create({ data: { cardId, authorId: userId, parentId: parent?.id ?? null, body: input.body }, include: commentInclude });
    await tx.card.update({ where: { id: cardId }, data: { updatedAt: new Date() } });
    await logActivity(tx, { boardId: card.boardId, cardId, userId, type: "COMMENT_ADDED", metadata: { excerpt: input.body.slice(0, 120), reply: Boolean(parent) } });
    return c;
  });

  const told = new Set<string>([userId]);
  const send = async (ids: string[], type: "MENTIONED" | "REPLIED" | "COMMENTED") => {
    const fresh = ids.filter((id) => !told.has(id));
    fresh.forEach((id) => told.add(id));
    await notify(fresh, { actorId: userId, type, boardId: card.boardId, cardId, text: input.body });
  };
  await send(mentioned, "MENTIONED");
  if (parent) await send([parent.authorId], "REPLIED");
  const watchers = await prisma.cardAssignee.findMany({ where: { cardId }, select: { userId: true } });
  await send([card.createdById, ...watchers.map((w) => w.userId)], "COMMENTED");

  emitCardDetail(card.boardId, userId, cardId);
  await broadcast(card.boardId, userId, cardId);
  return comment;
}

async function commentOf(userId: string, commentId: string) {
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment) throw AppError.notFound("Comment not found");
  const { card, member } = await cardAccess(userId, comment.cardId);
  return { comment, card, member };
}

export async function editComment(userId: string, commentId: string, body: string) {
  const { comment, card } = await commentOf(userId, commentId);
  if (comment.authorId !== userId) throw AppError.forbidden("You can edit only your own comments");
  const updated = await prisma.comment.update({ where: { id: commentId }, data: { body, editedAt: new Date() }, include: commentInclude });
  emitCardDetail(card.boardId, userId, card.id);
  return updated;
}

export async function deleteComment(userId: string, commentId: string) {
  const { comment, card, member } = await commentOf(userId, commentId);
  if (comment.authorId !== userId && member.role !== "OWNER") throw AppError.forbidden("You can delete only your own comments");
  await prisma.comment.delete({ where: { id: commentId } });
  emitCardDetail(card.boardId, userId, card.id);
  await broadcast(card.boardId, userId, card.id);
}
