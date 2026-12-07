import { prisma } from "../config/prisma.js";
import type { BoardRole } from "../generated/prisma/client.js";
import { AppError } from "../utils/errors.js";

const RANK: Record<BoardRole, number> = { VIEWER: 0, EDITOR: 1, OWNER: 2 };

const NEED: Record<BoardRole, string> = {
  VIEWER: "You are not a member of this board",
  EDITOR: "Viewers can look and comment, but not change the board",
  OWNER: "Only a board owner can do that",
};

/**
 * The caller's membership of a board, or an error. Non-members get a 404 (the board's existence
 * is not revealed); members below `min` get a 403.
 */
export async function requireBoardRole(userId: string, boardId: string, min: BoardRole = "VIEWER") {
  const m = await prisma.boardMember.findUnique({ where: { boardId_userId: { boardId, userId } } });
  if (!m) throw AppError.notFound("Board not found");
  if (RANK[m.role] < RANK[min]) throw AppError.forbidden(NEED[min]);
  return m;
}

export const atLeast = (role: BoardRole, min: BoardRole) => RANK[role] >= RANK[min];

/** Card plus the caller's role on its board. */
export async function cardAccess(userId: string, cardId: string, min: BoardRole = "VIEWER") {
  const card = await prisma.card.findUnique({ where: { id: cardId } });
  if (!card) throw AppError.notFound("Card not found");
  const member = await requireBoardRole(userId, card.boardId, min).catch((e: AppError) => {
    throw e.status === 404 ? AppError.notFound("Card not found") : e;
  });
  return { card, member };
}
