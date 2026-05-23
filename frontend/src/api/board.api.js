import api from './axios';

export const boardApi = {
  list: () => api.get('/api/boards').then((r) => r.data.boards),
  create: (payload) => api.post('/api/boards', payload).then((r) => r.data.board),
  get: (id) => api.get(`/api/boards/${id}`).then((r) => r.data.board),
  delete: (id) => api.delete(`/api/boards/${id}`).then((r) => r.data),
};
