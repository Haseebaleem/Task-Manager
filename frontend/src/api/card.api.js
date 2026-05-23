import api from './axios';

export const cardApi = {
  create: (boardId, payload) =>
    api.post(`/api/boards/${boardId}/cards`, payload).then((r) => r.data.card),
  update: (cardId, payload) => api.patch(`/api/cards/${cardId}`, payload).then((r) => r.data.card),
  delete: (cardId) => api.delete(`/api/cards/${cardId}`).then((r) => r.data),
};
