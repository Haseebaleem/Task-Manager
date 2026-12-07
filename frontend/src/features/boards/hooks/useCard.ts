import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { qk } from "@/constants/query-keys";
import { errorMessage } from "@/services/api-client";
import type { CardDetail } from "@/types/api";
import { cardsApi, type CardPatch } from "../services/boards.api";
import { removeCard, upsertCard } from "../utils/board-cache";

export const useCard = (id: string | null) => useQuery({ queryKey: qk.card(id ?? ""), queryFn: async () => (await cardsApi.get(id!)).card, enabled: Boolean(id) });
export const useCardComments = (id: string | null) =>
  useQuery({ queryKey: qk.cardComments(id ?? ""), queryFn: async () => (await cardsApi.comments(id!)).comments, enabled: Boolean(id) });
export const useCardActivity = (id: string | null) =>
  useQuery({ queryKey: qk.cardActivity(id ?? ""), queryFn: async () => (await cardsApi.activity(id!)).items, enabled: Boolean(id) });

/** Edits to one card: the board updates from the answer, the open panel reloads its details. */
export function useCardActions(cardId: string, boardId: string) {
  const qc = useQueryClient();
  const reload = () => Promise.all([qc.invalidateQueries({ queryKey: qk.card(cardId) }), qc.invalidateQueries({ queryKey: qk.cardActivity(cardId) })]);
  const onError = (e: unknown) => toast.error(errorMessage(e));

  const update = useMutation({
    mutationFn: (patch: CardPatch) => cardsApi.update(cardId, patch),
    // The panel shows the change at once.
    onMutate: (patch) => {
      const prev = qc.getQueryData<CardDetail>(qk.card(cardId));
      if (prev && (patch.title !== undefined || patch.description !== undefined || patch.priority || patch.dueDate !== undefined)) {
        qc.setQueryData<CardDetail>(qk.card(cardId), {
          ...prev,
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(patch.description !== undefined ? { description: patch.description } : {}),
          ...(patch.priority ? { priority: patch.priority } : {}),
          ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate ? `${patch.dueDate}T00:00:00.000Z` : null } : {}),
        });
      }
      return { prev };
    },
    onError: (e, _p, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.card(cardId), ctx.prev);
      onError(e);
    },
    onSuccess: async ({ card }) => {
      upsertCard(qc, card);
      await reload();
    },
  });

  const afterChecklist = async () => {
    await reload();
    await qc.invalidateQueries({ queryKey: qk.board(boardId) });
  };
  const addItem = useMutation({ mutationFn: (text: string) => cardsApi.addItem(cardId, text), onSuccess: afterChecklist, onError });
  const toggleItem = useMutation({
    mutationFn: (v: { id: string; done: boolean }) => cardsApi.updateItem(v.id, { done: v.done }),
    onMutate: (v) => {
      qc.setQueryData<CardDetail>(qk.card(cardId), (old) => (old ? { ...old, checklist: old.checklist.map((i) => (i.id === v.id ? { ...i, done: v.done } : i)) } : old));
    },
    onSuccess: afterChecklist,
    onError,
  });
  const renameItem = useMutation({ mutationFn: (v: { id: string; text: string }) => cardsApi.updateItem(v.id, { text: v.text }), onSuccess: afterChecklist, onError });
  const deleteItem = useMutation({ mutationFn: (id: string) => cardsApi.deleteItem(id), onSuccess: afterChecklist, onError });

  const afterComment = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: qk.cardComments(cardId) }), reload(), qc.invalidateQueries({ queryKey: qk.board(boardId) })]);
  };
  const addComment = useMutation({ mutationFn: (v: { body: string; parentId?: string; mentionIds?: string[] }) => cardsApi.addComment(cardId, v), onSuccess: afterComment, onError });
  const editComment = useMutation({ mutationFn: (v: { id: string; body: string }) => cardsApi.editComment(v.id, v.body), onSuccess: afterComment, onError });
  const deleteComment = useMutation({ mutationFn: (id: string) => cardsApi.deleteComment(id), onSuccess: afterComment, onError });

  const archive = useMutation({
    mutationFn: () => cardsApi.archive(cardId),
    onSuccess: async ({ card }) => {
      removeCard(qc, boardId, cardId);
      qc.setQueryData<CardDetail>(qk.card(cardId), (old) => (old ? { ...old, archivedAt: card.archivedAt } : old));
      await qc.invalidateQueries({ queryKey: qk.archived(boardId) });
      toast.success("Card archived", { description: "Find it under Archived on the board." });
    },
    onError,
  });
  const restore = useMutation({
    mutationFn: () => cardsApi.restore(cardId),
    onSuccess: async ({ card }) => {
      upsertCard(qc, card);
      await Promise.all([reload(), qc.invalidateQueries({ queryKey: qk.archived(boardId) })]);
      toast.success("Card restored");
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: () => cardsApi.remove(cardId),
    onSuccess: async () => {
      // The panel closes next; its queries go inactive and expire (removing them now would refetch a 404).
      removeCard(qc, boardId, cardId);
      await qc.invalidateQueries({ queryKey: qk.archived(boardId) });
      toast.success("Card deleted");
    },
    onError,
  });

  return { update, addItem, toggleItem, renameItem, deleteItem, addComment, editComment, deleteComment, archive, restore, remove };
}
