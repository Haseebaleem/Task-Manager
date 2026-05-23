const prisma = require('../config/prisma');
const { HttpError } = require('../middleware/error.middleware');

const ACTIVITY_LIMIT = 50;

async function listCardActivities(req, res, next) {
  try {
    const card = await prisma.card.findUnique({ where: { id: req.params.id } });
    if (!card) throw new HttpError(404, 'Card not found');

    const activities = await prisma.activity.findMany({
      where: { cardId: card.id },
      orderBy: { createdAt: 'desc' },
      take: ACTIVITY_LIMIT,
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    res.json({ activities, limit: ACTIVITY_LIMIT, truncated: activities.length === ACTIVITY_LIMIT });
  } catch (err) {
    next(err);
  }
}

module.exports = { listCardActivities };
