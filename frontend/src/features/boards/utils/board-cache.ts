import type { QueryClient } from "@tanstack/react-query";
import { qk } from "@/constants/query-keys";
import type { BoardData, CardSummary } from "@/types/api";

/** Cards of one column in board order. */
export const cardsIn = (data: BoardData, columnId: string) =>
  data.cards.filter((c) => c.columnId === columnId).sort((a, b) => a.position - b.position);

/** Put a card's new state into the cached board (from a socket event or a mutation answer). */
export function upsertCard(qc: QueryClient, card: CardSummary) {
  qc.setQueryData<BoardData>(qk.board(card.boardId), (old) => {
    if (!old) return old;
    if (card.archivedAt) return { ...old, cards: old.cards.filter((c) => c.id !== card.id) };
    const exists = old.cards.some((c) => c.id === card.id);
    return { ...old, cards: exists ? old.cards.map((c) => (c.id === card.id ? card : c)) : [...old.cards, card] };
  });
}

export function removeCard(qc: QueryClient, boardId: string, cardId: string) {
  qc.setQueryData<BoardData>(qk.board(boardId), (old) => (old ? { ...old, cards: old.cards.filter((c) => c.id !== cardId) } : old));
}

/**
 * Where a card lands when dropped at `index` of a column: the same midpoint the server uses,
 * so the optimistic board matches the answer.
 */
export function positionAt(data: BoardData, columnId: string, index: number, movingId: string) {
  const others = cardsIn(data, columnId).filter((c) => c.id !== movingId);
  const before = others[index - 1]?.position;
  const after = others[index]?.position;
  if (before === undefined && after === undefined) return 1024;
  if (before === undefined) return after! / 2;
  if (after === undefined) return before + 1024;
  return (before + after) / 2;
}
