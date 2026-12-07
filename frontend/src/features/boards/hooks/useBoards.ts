import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { qk } from "@/constants/query-keys";
import { ApiError, errorMessage } from "@/services/api-client";
import type { BoardData, BoardRole } from "@/types/api";
import { boardsApi, cardsApi, type CardPatch, type Template } from "../services/boards.api";
import { positionAt, upsertCard } from "../utils/board-cache";

export const useBoardList = () => useQuery({ queryKey: qk.boards, queryFn: async () => (await boardsApi.list()).boards });

export const useBoard = (id: string | undefined) =>
  useQuery({ queryKey: qk.board(id ?? ""), queryFn: () => boardsApi.get(id!), enabled: Boolean(id) });

export function useCreateBoard() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (body: { name: string; description?: string; color: string; key?: string; template: Template }) => boardsApi.create(body),
    onSuccess: (data) => {
      qc.setQueryData(qk.board(data.board.id), data);
      void qc.invalidateQueries({ queryKey: qk.boards });
      toast.success(`${data.board.name} is ready`);
      navigate(`/app/boards/${data.board.id}`);
    },
  });
}

/** Everything that changes a board's settings, members, columns or labels. */
export function useBoardSettings(boardId: string) {
  const qc = useQueryClient();
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: qk.board(boardId) }), qc.invalidateQueries({ queryKey: qk.boards })]);
  const onError = (e: unknown) => toast.error(errorMessage(e));
  const m = <A,>(fn: (a: A) => Promise<unknown>, done?: string) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useMutation({ mutationFn: fn, onSuccess: async () => { await refresh(); if (done) toast.success(done); }, onError });
  return {
    update: m((b: { name?: string; description?: string | null; color?: string }) => boardsApi.update(boardId, b), "Board saved"),
    addMember: m((v: { email: string; role: "EDITOR" | "VIEWER" }) => boardsApi.addMember(boardId, v.email, v.role), "Member added"),
    memberRole: m((v: { userId: string; role: BoardRole }) => boardsApi.memberRole(boardId, v.userId, v.role), "Role changed"),
    removeMember: m((userId: string) => boardsApi.removeMember(boardId, userId)),
    createColumn: m((v: { name: string; wipLimit?: number | null; isDone?: boolean }) => boardsApi.createColumn(boardId, v)),
    updateColumn: m((v: { id: string; name?: string; wipLimit?: number | null; isDone?: boolean }) => boardsApi.updateColumn(v.id, { name: v.name, wipLimit: v.wipLimit, isDone: v.isDone })),
    moveColumn: m((v: { id: string; index: number }) => boardsApi.moveColumn(v.id, v.index)),
    deleteColumn: m((v: { id: string; moveCardsTo?: string }) => boardsApi.deleteColumn(v.id, v.moveCardsTo), "Column deleted"),
    createLabel: m((v: { name: string; color: string }) => boardsApi.createLabel(boardId, v)),
    updateLabel: m((v: { id: string; name?: string; color?: string }) => boardsApi.updateLabel(v.id, { name: v.name, color: v.color })),
    deleteLabel: m((id: string) => boardsApi.deleteLabel(id)),
  };
}

export function useDeleteBoard() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (id: string) => boardsApi.remove(id),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: qk.board(id) });
      void qc.invalidateQueries({ queryKey: qk.boards });
      toast.success("Board deleted");
      navigate("/app/boards", { replace: true });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}

export function useCreateCard(boardId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { columnId: string; title: string; top?: boolean } & CardPatch) => cardsApi.create(boardId, body),
    onSuccess: ({ card }) => upsertCard(qc, card),
    onError: (e) => toast.error(errorMessage(e)),
  });
}

/**
 * Drag and drop: the card moves on screen at once; the server's answer (or the socket echo)
 * confirms it. A refusal puts the board back.
 */
export function useMoveCard(boardId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { cardId: string; columnId: string; index: number; reason?: string }) => cardsApi.move(v.cardId, { columnId: v.columnId, index: v.index, reason: v.reason }),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: qk.board(boardId) });
      const prev = qc.getQueryData<BoardData>(qk.board(boardId));
      if (prev) {
        const position = positionAt(prev, v.columnId, v.index, v.cardId);
        qc.setQueryData<BoardData>(qk.board(boardId), { ...prev, cards: prev.cards.map((c) => (c.id === v.cardId ? { ...c, columnId: v.columnId, position } : c)) });
      }
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.board(boardId), ctx.prev);
      if (!(e instanceof ApiError && e.code === "REASON_REQUIRED")) toast.error(errorMessage(e));
    },
    onSuccess: ({ card }) => {
      upsertCard(qc, card);
      void qc.invalidateQueries({ queryKey: qk.cardActivity(card.id) });
    },
  });
}
