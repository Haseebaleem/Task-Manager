import { create } from 'zustand';

// Board state for the currently-open board view. Mutated by both API responses and
// Socket.io events. Mutations are immutable to keep React renders predictable.
export const useBoardStore = create((set, get) => ({
  board: null,
  presence: { count: 0, users: [] },

  setBoard: (board) => set({ board }),
  reset: () => set({ board: null, presence: { count: 0, users: [] } }),
  setPresence: (presence) => set({ presence }),

  upsertCard: (card) =>
    set((state) => {
      if (!state.board) return {};
      const columns = state.board.columns.map((col) => {
        if (col.id !== card.columnId) {
          return { ...col, cards: col.cards.filter((c) => c.id !== card.id) };
        }
        const existing = col.cards.find((c) => c.id === card.id);
        const cards = existing
          ? col.cards.map((c) => (c.id === card.id ? card : c))
          : [...col.cards, card];
        cards.sort((a, b) => a.order - b.order);
        return { ...col, cards };
      });
      return { board: { ...state.board, columns } };
    }),

  removeCard: (cardId) =>
    set((state) => {
      if (!state.board) return {};
      const columns = state.board.columns.map((col) => {
        const filtered = col.cards.filter((c) => c.id !== cardId);
        if (filtered.length === col.cards.length) return col;
        const recompacted = filtered
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((c, i) => ({ ...c, order: i }));
        return { ...col, cards: recompacted };
      });
      return { board: { ...state.board, columns } };
    }),

  moveCard: ({ cardId, newColumnId, newOrder, card }) => {
    if (card) {
      get().upsertCard(card);
      return;
    }
    set((state) => {
      if (!state.board) return {};
      let moving;
      let columns = state.board.columns.map((col) => {
        const idx = col.cards.findIndex((c) => c.id === cardId);
        if (idx === -1) return col;
        moving = col.cards[idx];
        return { ...col, cards: col.cards.filter((c) => c.id !== cardId) };
      });
      if (!moving) return {};
      columns = columns.map((col) => {
        if (col.id !== newColumnId) return col;
        const updated = { ...moving, columnId: newColumnId, order: newOrder };
        const cards = [...col.cards, updated].sort((a, b) => a.order - b.order);
        return { ...col, cards };
      });
      return { board: { ...state.board, columns } };
    });
  },
}));
