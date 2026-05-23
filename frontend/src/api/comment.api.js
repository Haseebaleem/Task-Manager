import api from './axios';

export const commentApi = {
  listForCard: (cardId) =>
    api.get(`/api/cards/${cardId}/comments`).then((r) => r.data.comments),
  create: (cardId, text) =>
    api.post(`/api/cards/${cardId}/comments`, { text }).then((r) => r.data.comment),
  delete: (commentId) => api.delete(`/api/comments/${commentId}`).then((r) => r.data),
};
