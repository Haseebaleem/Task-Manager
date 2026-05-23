const prisma = require('../config/prisma');
const { HttpError } = require('../middleware/error.middleware');
const { getIO } = require('../socket/socketHandler');
const { isBackwardMove } = require('../utils/transition.utils');
const { logActivity } = require('../utils/activity.utils');

const cardInclude = {
  createdBy: { select: { id: true, name: true, email: true } },
};

function emitToBoard(boardId, event, payload) {
  const io = getIO();
  if (io) io.to(`board:${boardId}`).emit(event, payload);
}

function broadcastActivities(boardId, activities) {
  for (const activity of activities) {
    emitToBoard(boardId, 'activity:created', { activity });
  }
}

async function createCard(req, res, next) {
  try {
    const boardId = req.params.id;
    const { title, description, columnId } = req.body;

    const column = await prisma.boardColumn.findUnique({ where: { id: columnId } });
    if (!column || column.boardId !== boardId) {
      throw new HttpError(404, 'Column not found on this board');
    }

    const last = await prisma.card.findFirst({
      where: { columnId },
      orderBy: { order: 'desc' },
      select: { order: true },
    });
    const nextOrder = last ? last.order + 1 : 0;

    const { card, activity } = await prisma.$transaction(async (tx) => {
      const created = await tx.card.create({
        data: {
          title,
          description: description || null,
          order: nextOrder,
          columnId,
          boardId,
          createdById: req.user.id,
        },
        include: cardInclude,
      });
      const act = await logActivity(tx, {
        type: 'CARD_CREATED',
        cardId: created.id,
        userId: req.user.id,
        metadata: { title: created.title, columnName: column.name },
      });
      return { card: created, activity: act };
    });

    emitToBoard(boardId, 'card:created', { card });
    broadcastActivities(boardId, [activity]);
    res.status(201).json({ card });
  } catch (err) {
    next(err);
  }
}

// Reorder helper: rebuild contiguous orders inside one or two columns using a transaction with
// a sentinel offset to avoid violating the @@unique([columnId, order]) constraint.
const SENTINEL = 100000;

async function moveCardTx(tx, card, targetColumnId, targetOrder) {
  const sourceColumnId = card.columnId;
  const sameColumn = sourceColumnId === targetColumnId;

  await tx.card.update({
    where: { id: card.id },
    data: { order: -SENTINEL - card.id.charCodeAt(0) },
  });

  if (sameColumn) {
    const siblings = await tx.card.findMany({
      where: { columnId: sourceColumnId, NOT: { id: card.id } },
      orderBy: { order: 'asc' },
      select: { id: true },
    });
    for (let i = 0; i < siblings.length; i++) {
      await tx.card.update({ where: { id: siblings[i].id }, data: { order: SENTINEL + i } });
    }
    const clamped = Math.max(0, Math.min(targetOrder, siblings.length));
    siblings.splice(clamped, 0, { id: card.id });
    for (let i = 0; i < siblings.length; i++) {
      if (siblings[i].id === card.id) continue;
      await tx.card.update({ where: { id: siblings[i].id }, data: { order: i } });
    }
    await tx.card.update({ where: { id: card.id }, data: { order: clamped, columnId: targetColumnId } });
  } else {
    const sourceSiblings = await tx.card.findMany({
      where: { columnId: sourceColumnId, NOT: { id: card.id } },
      orderBy: { order: 'asc' },
      select: { id: true },
    });
    const targetSiblings = await tx.card.findMany({
      where: { columnId: targetColumnId },
      orderBy: { order: 'asc' },
      select: { id: true },
    });
    for (let i = 0; i < sourceSiblings.length; i++) {
      await tx.card.update({ where: { id: sourceSiblings[i].id }, data: { order: SENTINEL + i } });
    }
    for (let i = 0; i < targetSiblings.length; i++) {
      await tx.card.update({ where: { id: targetSiblings[i].id }, data: { order: SENTINEL + sourceSiblings.length + i } });
    }
    for (let i = 0; i < sourceSiblings.length; i++) {
      await tx.card.update({ where: { id: sourceSiblings[i].id }, data: { order: i } });
    }
    const clampedTarget = Math.max(0, Math.min(targetOrder, targetSiblings.length));
    targetSiblings.splice(clampedTarget, 0, { id: card.id });
    for (let i = 0; i < targetSiblings.length; i++) {
      if (targetSiblings[i].id === card.id) continue;
      await tx.card.update({ where: { id: targetSiblings[i].id }, data: { order: i } });
    }
    await tx.card.update({ where: { id: card.id }, data: { order: clampedTarget, columnId: targetColumnId } });
  }
}

async function updateCard(req, res, next) {
  try {
    const card = await prisma.card.findUnique({ where: { id: req.params.id } });
    if (!card) throw new HttpError(404, 'Card not found');

    const { title, description, columnId, order, reason } = req.body;
    const wantsMove = columnId !== undefined || order !== undefined;
    const changingColumn = columnId !== undefined && columnId !== card.columnId;

    // Look up source + target columns when we may be moving across columns.
    let sourceColumn = null;
    let targetColumn = null;
    if (changingColumn) {
      [sourceColumn, targetColumn] = await Promise.all([
        prisma.boardColumn.findUnique({ where: { id: card.columnId } }),
        prisma.boardColumn.findUnique({ where: { id: columnId } }),
      ]);
      if (!targetColumn || targetColumn.boardId !== card.boardId) {
        throw new HttpError(400, 'Target column does not belong to this board');
      }
    }

    const backward = changingColumn && isBackwardMove(sourceColumn, targetColumn);
    if (backward && (!reason || reason.trim().length < 3)) {
      throw new HttpError(400, 'Reason required for backward transitions', 'REASON_REQUIRED');
    }

    const titleChanged = title !== undefined && title !== card.title;
    const descriptionChanged =
      description !== undefined && (description ?? null) !== (card.description ?? null);

    if (wantsMove || titleChanged || descriptionChanged) {
      const targetColumnId = columnId ?? card.columnId;
      const targetOrder = order ?? card.order;

      const result = await prisma.$transaction(async (tx) => {
        const activities = [];

        if (titleChanged) {
          await tx.card.update({ where: { id: card.id }, data: { title } });
          activities.push(
            await logActivity(tx, {
              type: 'CARD_TITLE_UPDATED',
              cardId: card.id,
              userId: req.user.id,
              metadata: { oldTitle: card.title, newTitle: title },
            })
          );
        }

        if (descriptionChanged) {
          await tx.card.update({ where: { id: card.id }, data: { description } });
          activities.push(
            await logActivity(tx, {
              type: 'CARD_DESCRIPTION_UPDATED',
              cardId: card.id,
              userId: req.user.id,
              metadata: {
                oldDescription: card.description,
                newDescription: description,
              },
            })
          );
        }

        if (wantsMove) {
          await moveCardTx(tx, card, targetColumnId, targetOrder);

          if (changingColumn) {
            const activityType = backward ? 'CARD_MOVED_BACKWARDS' : 'CARD_MOVED';
            const metadata = {
              fromColumnId: sourceColumn.id,
              fromColumn: sourceColumn.name,
              toColumnId: targetColumn.id,
              toColumn: targetColumn.name,
              ...(backward ? { reason: reason.trim() } : {}),
            };
            activities.push(
              await logActivity(tx, {
                type: activityType,
                cardId: card.id,
                userId: req.user.id,
                metadata,
              })
            );
          }
        }

        return { activities };
      });

      const updated = await prisma.card.findUnique({
        where: { id: card.id },
        include: cardInclude,
      });

      if (wantsMove) {
        emitToBoard(card.boardId, 'card:moved', {
          cardId: updated.id,
          newColumnId: updated.columnId,
          newOrder: updated.order,
          card: updated,
        });
      }
      if (titleChanged || descriptionChanged) {
        emitToBoard(card.boardId, 'card:updated', { card: updated });
      }
      broadcastActivities(card.boardId, result.activities);

      return res.json({ card: updated });
    }

    // No-op PATCH (caller sent same values). Return current state.
    const fresh = await prisma.card.findUnique({ where: { id: card.id }, include: cardInclude });
    return res.json({ card: fresh });
  } catch (err) {
    next(err);
  }
}

async function deleteCard(req, res, next) {
  try {
    const card = await prisma.card.findUnique({ where: { id: req.params.id } });
    if (!card) throw new HttpError(404, 'Card not found');

    await prisma.$transaction(async (tx) => {
      await tx.card.delete({ where: { id: card.id } });
      const siblings = await tx.card.findMany({
        where: { columnId: card.columnId },
        orderBy: { order: 'asc' },
        select: { id: true },
      });
      for (let i = 0; i < siblings.length; i++) {
        await tx.card.update({ where: { id: siblings[i].id }, data: { order: SENTINEL + i } });
      }
      for (let i = 0; i < siblings.length; i++) {
        await tx.card.update({ where: { id: siblings[i].id }, data: { order: i } });
      }
    });

    emitToBoard(card.boardId, 'card:deleted', {
      cardId: card.id,
      columnId: card.columnId,
      deletedBy: { id: req.user.id, email: req.user.email },
      title: card.title,
    });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

module.exports = { createCard, updateCard, deleteCard };
