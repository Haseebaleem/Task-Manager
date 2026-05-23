// Logs an activity inside the caller's Prisma transaction. Returns the activity
// joined with the actor's public fields so callers can broadcast it as-is.
async function logActivity(tx, { type, cardId, userId, metadata }) {
  return tx.activity.create({
    data: { type, cardId, userId, metadata: metadata || {} },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
}

module.exports = { logActivity };
