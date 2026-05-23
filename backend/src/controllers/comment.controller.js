const prisma = require('../config/prisma');
const { HttpError } = require('../middleware/error.middleware');
const { getIO } = require('../socket/socketHandler');
const { logActivity } = require('../utils/activity.utils');

const commentInclude = {
  author: { select: { id: true, name: true, email: true } },
};

function emitToBoard(boardId, event, payload) {
  const io = getIO();
  if (io) io.to(`board:${boardId}`).emit(event, payload);
}

async function listCardComments(req, res, next) {
  try {
    const card = await prisma.card.findUnique({ where: { id: req.params.id } });
    if (!card) throw new HttpError(404, 'Card not found');

    const comments = await prisma.comment.findMany({
      where: { cardId: card.id },
      orderBy: { createdAt: 'asc' },
      include: commentInclude,
    });
    res.json({ comments });
  } catch (err) {
    next(err);
  }
}

async function createComment(req, res, next) {
  try {
    const card = await prisma.card.findUnique({ where: { id: req.params.id } });
    if (!card) throw new HttpError(404, 'Card not found');

    const { text } = req.body;
    const trimmed = text.trim();

    const { comment, activity } = await prisma.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: { text: trimmed, cardId: card.id, authorId: req.user.id },
        include: commentInclude,
      });
      const act = await logActivity(tx, {
        type: 'COMMENT_ADDED',
        cardId: card.id,
        userId: req.user.id,
        metadata: {
          commentId: created.id,
          cardTitle: card.title,
          preview: trimmed.length > 50 ? `${trimmed.slice(0, 50)}…` : trimmed,
        },
      });
      return { comment: created, activity: act };
    });

    emitToBoard(card.boardId, 'comment:created', { comment, cardTitle: card.title });
    emitToBoard(card.boardId, 'activity:created', { activity });
    res.status(201).json({ comment });
  } catch (err) {
    next(err);
  }
}

async function deleteComment(req, res, next) {
  try {
    const comment = await prisma.comment.findUnique({
      where: { id: req.params.id },
      include: { card: { select: { id: true, boardId: true, title: true } } },
    });
    if (!comment) throw new HttpError(404, 'Comment not found');
    if (comment.authorId !== req.user.id) {
      throw new HttpError(403, 'Only the author can delete this comment');
    }

    const activity = await prisma.$transaction(async (tx) => {
      await tx.comment.delete({ where: { id: comment.id } });
      return logActivity(tx, {
        type: 'COMMENT_DELETED',
        cardId: comment.cardId,
        userId: req.user.id,
        metadata: { commentId: comment.id, cardTitle: comment.card.title },
      });
    });

    emitToBoard(comment.card.boardId, 'comment:deleted', {
      commentId: comment.id,
      cardId: comment.cardId,
    });
    emitToBoard(comment.card.boardId, 'activity:created', { activity });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

module.exports = { listCardComments, createComment, deleteComment };
