const prisma = require('../config/prisma');
const { HttpError } = require('../middleware/error.middleware');

const DEFAULT_COLUMNS = [
  { name: 'To Do', order: 0 },
  { name: 'In Progress', order: 1 },
  { name: 'Done', order: 2 },
];

async function createBoard(req, res, next) {
  try {
    const { name } = req.body;
    const board = await prisma.board.create({
      data: {
        name,
        ownerId: req.user.id,
        columns: { create: DEFAULT_COLUMNS },
      },
      include: {
        columns: { orderBy: { order: 'asc' } },
        owner: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(201).json({ board });
  } catch (err) {
    next(err);
  }
}

async function listBoards(req, res, next) {
  try {
    const boards = await prisma.board.findMany({
      where: { OR: [{ ownerId: req.user.id }, { isDemo: true }] },
      orderBy: [{ isDemo: 'desc' }, { updatedAt: 'desc' }],
      include: {
        _count: { select: { cards: true } },
        owner: { select: { id: true, name: true, email: true } },
      },
    });
    res.json({ boards });
  } catch (err) {
    next(err);
  }
}

async function getBoard(req, res, next) {
  try {
    const board = await prisma.board.findUnique({
      where: { id: req.params.id },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        columns: {
          orderBy: { order: 'asc' },
          include: {
            cards: {
              orderBy: { order: 'asc' },
              include: { createdBy: { select: { id: true, name: true, email: true } } },
            },
          },
        },
      },
    });
    if (!board) throw new HttpError(404, 'Board not found');
    res.json({ board });
  } catch (err) {
    next(err);
  }
}

async function deleteBoard(req, res, next) {
  try {
    const board = await prisma.board.findUnique({ where: { id: req.params.id } });
    if (!board) throw new HttpError(404, 'Board not found');
    if (board.isDemo) {
      throw new HttpError(403, 'The shared demo board cannot be deleted');
    }
    if (board.ownerId !== req.user.id) {
      throw new HttpError(403, 'Only the board owner can delete this board');
    }
    await prisma.board.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

module.exports = { createBoard, listBoards, getBoard, deleteBoard };
