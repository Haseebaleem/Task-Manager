import api from './axios';

export const activityApi = {
  listForCard: (cardId) =>
    api.get(`/api/cards/${cardId}/activities`).then((r) => r.data),
};
