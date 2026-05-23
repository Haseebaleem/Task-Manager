const prisma = require('../config/prisma');
const { HttpError } = require('../middleware/error.middleware');
const { getIO } = require('../socket/socketHandler');

const cardInclude = {
  createdBy: { select: { id: true, name: true, email: true } },
};

function emitToBoard(boardId, event, payload) {
  const io = getIO();
  if (io) io.to(`board:${boardId}`).emit(event, payload);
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

    const card = await prisma.card.create({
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

    emitToBoard(boardId, 'card:created', { card });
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

  // Park the moving card out of the way.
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
    // Park siblings before reassigning to avoid transient collisions.
    for (let i = 0; i < siblings.length; i++) {
      await tx.card.update({ where: { id: siblings[i].id }, data: { order: SENTINEL + i } });
    }
    siblings.splice(targetOrder, 0, { id: card.id });
    for (let i = 0; i < siblings.length; i++) {
      if (siblings[i].id === card.id) continue;
      await tx.card.update({ where: { id: siblings[i].id }, data: { order: i } });
    }
    await tx.card.update({ where: { id: card.id }, data: { order: targetOrder, columnId: targetColumnId } });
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

    const { title, description, columnId, order } = req.body;
    const wantsMove = columnId !== undefined || order !== undefined;

    if (wantsMove) {
      const targetColumnId = columnId ?? card.columnId;
      let targetOrder = order ?? card.order;

      if (columnId && columnId !== card.columnId) {
        const targetColumn = await prisma.boardColumn.findUnique({ where: { id: targetColumnId } });
        if (!targetColumn || targetColumn.boardId !== card.boardId) {
          throw new HttpError(400, 'Target column does not belong to this board');
        }
      }

      await prisma.$transaction(async (tx) => {
        if (title !== undefined || description !== undefined) {
          await tx.card.update({
            where: { id: card.id },
            data: {
              ...(title !== undefined ? { title } : {}),
              ...(description !== undefined ? { description } : {}),
            },
          });
        }
        await moveCardTx(tx, card, targetColumnId, targetOrder);
      });

      const updated = await prisma.card.findUnique({ where: { id: card.id }, include: cardInclude });
      emitToBoard(card.boardId, 'card:moved', {
        cardId: updated.id,
        newColumnId: updated.columnId,
        newOrder: updated.order,
        card: updated,
      });
      if (title !== undefined || description !== undefined) {
        emitToBoard(card.boardId, 'card:updated', { card: updated });
      }
      return res.json({ card: updated });
    }

    const updated = await prisma.card.update({
      where: { id: card.id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(description !== undefined ? { description } : {}),
      },
      include: cardInclude,
    });
    emitToBoard(updated.boardId, 'card:updated', { card: updated });
    res.json({ card: updated });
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

    emitToBoard(card.boardId, 'card:deleted', { cardId: card.id, columnId: card.columnId });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

module.exports = { createCard, updateCard, deleteCard };
