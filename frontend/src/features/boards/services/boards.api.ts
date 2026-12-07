import { api } from "@/services/api-client";
import type { Activity, BoardData, BoardListItem, BoardRole, CardDetail, CardSummary, ChecklistItem, Column, Comment, Label, Member, Paged, Priority } from "@/types/api";

export type Template = "basic" | "software" | "content" | "empty";

export interface CardPatch {
  title?: string;
  description?: string | null;
  priority?: Priority;
  dueDate?: string | null;
  assigneeIds?: string[];
  labelIds?: string[];
}

export const boardsApi = {
  list: () => api.get<{ boards: BoardListItem[] }>("/boards"),
  create: (body: { name: string; description?: string; color: string; key?: string; template: Template }) => api.post<BoardData>("/boards", body),
  get: (id: string) => api.get<BoardData>(`/boards/${id}`),
  update: (id: string, body: { name?: string; description?: string | null; color?: string }) => api.patch<BoardData>(`/boards/${id}`, body),
  remove: (id: string) => api.delete(`/boards/${id}`),
  archived: (id: string) => api.get<{ cards: CardSummary[] }>(`/boards/${id}/archived`),
  activity: (id: string, page: number) => api.get<Paged<Activity>>(`/boards/${id}/activity`, { page, pageSize: 25 }),

  addMember: (id: string, email: string, role: "EDITOR" | "VIEWER") => api.post<{ member: Member }>(`/boards/${id}/members`, { email, role }),
  memberRole: (id: string, userId: string, role: BoardRole) => api.patch<{ ok: true }>(`/boards/${id}/members/${userId}`, { role }),
  removeMember: (id: string, userId: string) => api.delete(`/boards/${id}/members/${userId}`),

  createColumn: (id: string, body: { name: string; wipLimit?: number | null; isDone?: boolean }) => api.post<{ column: Column }>(`/boards/${id}/columns`, body),
  updateColumn: (columnId: string, body: { name?: string; wipLimit?: number | null; isDone?: boolean }) => api.patch<{ column: Column }>(`/columns/${columnId}`, body),
  moveColumn: (columnId: string, index: number) => api.post<{ ok: true }>(`/columns/${columnId}/move`, { index }),
  deleteColumn: (columnId: string, moveCardsTo?: string) => api.delete(`/columns/${columnId}`, moveCardsTo ? { moveCardsTo } : {}),

  createLabel: (id: string, body: { name: string; color: string }) => api.post<{ label: Label }>(`/boards/${id}/labels`, body),
  updateLabel: (labelId: string, body: { name?: string; color?: string }) => api.patch<{ label: Label }>(`/labels/${labelId}`, body),
  deleteLabel: (labelId: string) => api.delete(`/labels/${labelId}`),
};

export const cardsApi = {
  create: (boardId: string, body: { columnId: string; title: string; top?: boolean } & CardPatch) => api.post<{ card: CardSummary }>(`/boards/${boardId}/cards`, body),
  get: (id: string) => api.get<{ card: CardDetail }>(`/cards/${id}`),
  update: (id: string, body: CardPatch) => api.patch<{ card: CardSummary }>(`/cards/${id}`, body),
  move: (id: string, body: { columnId: string; index: number; reason?: string }) => api.post<{ card: CardSummary }>(`/cards/${id}/move`, body),
  archive: (id: string) => api.post<{ card: CardSummary }>(`/cards/${id}/archive`),
  restore: (id: string) => api.post<{ card: CardSummary }>(`/cards/${id}/restore`),
  remove: (id: string) => api.delete(`/cards/${id}`),
  activity: (id: string) => api.get<{ items: Activity[] }>(`/cards/${id}/activity`),

  addItem: (id: string, text: string) => api.post<{ item: ChecklistItem }>(`/cards/${id}/checklist`, { text }),
  updateItem: (itemId: string, body: { text?: string; done?: boolean }) => api.patch<{ item: ChecklistItem }>(`/checklist/${itemId}`, body),
  deleteItem: (itemId: string) => api.delete(`/checklist/${itemId}`),

  comments: (id: string) => api.get<{ comments: Comment[] }>(`/cards/${id}/comments`),
  addComment: (id: string, body: { body: string; parentId?: string; mentionIds?: string[] }) => api.post<{ comment: Comment }>(`/cards/${id}/comments`, body),
  editComment: (commentId: string, body: string) => api.patch<{ comment: Comment }>(`/comments/${commentId}`, { body }),
  deleteComment: (commentId: string) => api.delete(`/comments/${commentId}`),
};
