import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { boardApi } from '../api/board.api';
import { cardApi } from '../api/card.api';
import { useBoardStore } from '../stores/board.store';
import { useAuthStore } from '../stores/auth.store';
import { useBoardSocket, BoardSocketContext } from '../hooks/useSocket';
import { isBackwardMove } from '../utils/transition.utils';
import Navbar from '../components/Layout/Navbar';
import Board from '../components/Board/Board';
import CardModal from '../components/Board/CardModal/CardModal';
import BackwardTransitionModal from '../components/Board/BackwardTransitionModal';
import Button from '../components/UI/Button';

export default function BoardView() {
  const { id: boardId } = useParams();
  const board = useBoardStore((s) => s.board);
  const presence = useBoardStore((s) => s.presence);
  const setBoard = useBoardStore((s) => s.setBoard);
  const reset = useBoardStore((s) => s.reset);
  const setPresence = useBoardStore((s) => s.setPresence);
  const upsertCard = useBoardStore((s) => s.upsertCard);
  const removeCard = useBoardStore((s) => s.removeCard);
  const moveCard = useBoardStore((s) => s.moveCard);
  const me = useAuthStore((s) => s.user);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [openCard, setOpenCard] = useState(null);
  const [pendingBackward, setPendingBackward] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError(null);
    boardApi
      .get(boardId)
      .then((data) => {
        if (alive) setBoard(data);
      })
      .catch((err) => {
        if (!alive) return;
        setLoadError(err.response?.data?.error || 'Could not load board');
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
      reset();
    };
  }, [boardId, setBoard, reset]);

  // Sync upstream card updates back into any open modal.
  useEffect(() => {
    if (!openCard || !board) return;
    for (const col of board.columns) {
      const fresh = col.cards.find((c) => c.id === openCard.id);
      if (fresh && fresh !== openCard) setOpenCard(fresh);
    }
  }, [board, openCard]);

  const handleCardUpdated = useCallback(
    ({ card }) => {
      upsertCard(card);
    },
    [upsertCard]
  );

  const handleCardMoved = useCallback(
    ({ cardId, newColumnId, newOrder, card }) => {
      moveCard({ cardId, newColumnId, newOrder, card });
    },
    [moveCard]
  );

  const handleActivityCreated = useCallback(
    ({ activity }) => {
      // Toast for remote backward moves so other users notice the regression even
      // without the card's modal open. Skip your own actions.
      if (!me || activity.user?.id === me.id) return;
      if (activity.type === 'CARD_MOVED_BACKWARDS') {
        const m = activity.metadata || {};
        toast(
          `⬅️ ${activity.user?.name} moved a card back: ${m.reason || ''}`,
          { icon: '⬅️', duration: 5000 }
        );
      }
    },
    [me]
  );

  const handleCommentCreated = useCallback(
    ({ comment, cardTitle }) => {
      if (!me || comment.authorId === me.id) return;
      toast(`💬 ${comment.author?.name || 'Someone'} commented on "${cardTitle || 'a card'}"`, {
        icon: '💬',
      });
    },
    [me]
  );

  const socket = useBoardSocket(boardId, {
    onPresence: (p) => setPresence({ count: p.count, users: p.users || [] }),
    onCardCreated: ({ card }) => upsertCard(card),
    onCardUpdated: handleCardUpdated,
    onCardMoved: handleCardMoved,
    onCardDeleted: ({ cardId }) => removeCard(cardId),
    onActivityCreated: handleActivityCreated,
    onCommentCreated: handleCommentCreated,
    onError: (err) => toast.error(`Socket: ${err.message}`),
  });

  const onAddCard = async (columnId, title) => {
    try {
      const created = await cardApi.create(boardId, { title, columnId });
      upsertCard(created);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not add card');
    }
  };

  const performMove = async ({ cardId, sourceColumnId, targetColumnId, targetIndex, reason }) => {
    const prev = useBoardStore.getState().board;
    const src = prev.columns.find((c) => c.id === sourceColumnId);
    const moving = src?.cards.find((c) => c.id === cardId);

    moveCard({
      cardId,
      newColumnId: targetColumnId,
      newOrder: targetIndex,
      card: moving ? { ...moving, columnId: targetColumnId, order: targetIndex } : null,
    });

    try {
      await cardApi.update(cardId, {
        columnId: targetColumnId,
        order: targetIndex,
        ...(reason ? { reason } : {}),
      });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not move card — reloading');
      const fresh = await boardApi.get(boardId).catch(() => null);
      if (fresh) setBoard(fresh);
      throw err;
    }
  };

  const onCardMove = (move) => {
    const current = useBoardStore.getState().board;
    if (!current) return;
    const sourceColumn = current.columns.find((c) => c.id === move.sourceColumnId);
    const targetColumn = current.columns.find((c) => c.id === move.targetColumnId);
    if (!sourceColumn || !targetColumn) return;

    if (isBackwardMove(sourceColumn, targetColumn)) {
      const card = sourceColumn.cards.find((c) => c.id === move.cardId);
      setPendingBackward({
        move,
        sourceColumn,
        targetColumn,
        cardTitle: card?.title,
      });
      return;
    }

    performMove(move).catch(() => {
      /* error toast + reload already handled */
    });
  };

  const submitBackwardReason = async (reason) => {
    if (!pendingBackward) return;
    try {
      await performMove({ ...pendingBackward.move, reason });
      setPendingBackward(null);
    } catch (_) {
      setPendingBackward(null);
    }
  };

  return (
    <BoardSocketContext.Provider value={socket}>
      <div className="min-h-full">
        <Navbar />
        {loading ? (
          <div className="text-center text-gray-500 py-16">Loading board…</div>
        ) : loadError ? (
          <div className="max-w-md mx-auto mt-16 bg-white border border-gray-200 rounded-lg p-6 text-center">
            <p className="text-gray-900 font-semibold mb-1">Board unavailable</p>
            <p className="text-sm text-gray-600 mb-4">{loadError}</p>
            <Link to="/dashboard" className="text-indigo-600 hover:text-indigo-700 text-sm font-medium">
              ← Back to dashboard
            </Link>
          </div>
        ) : board ? (
          <>
            <div className="px-6 py-4 flex items-center justify-between flex-wrap gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-0.5">
                  <Link to="/dashboard" className="hover:text-indigo-600">
                    Dashboard
                  </Link>
                  <span>/</span>
                  <span className="truncate">{board.name}</span>
                </div>
                <h1 className="text-xl font-bold text-gray-900 truncate">{board.name}</h1>
              </div>
              <div className="flex items-center gap-3">
                <PresenceBadge count={presence.count} users={presence.users} />
                <ShareButton />
              </div>
            </div>
            <Board
              board={board}
              onAddCard={onAddCard}
              onOpenCard={setOpenCard}
              onCardMove={onCardMove}
            />

            <CardModal
              card={openCard}
              onClose={() => setOpenCard(null)}
              onSaved={(card) => {
                upsertCard(card);
                setOpenCard(card);
              }}
              onDeleted={(cardId) => {
                removeCard(cardId);
                setOpenCard(null);
              }}
            />

            <BackwardTransitionModal
              open={Boolean(pendingBackward)}
              fromColumn={pendingBackward?.sourceColumn}
              toColumn={pendingBackward?.targetColumn}
              cardTitle={pendingBackward?.cardTitle}
              onCancel={() => setPendingBackward(null)}
              onSubmit={submitBackwardReason}
            />
          </>
        ) : null}
      </div>
    </BoardSocketContext.Provider>
  );
}

function PresenceBadge({ count, users }) {
  return (
    <div
      className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-full px-3 py-1.5 shadow-sm"
      title={users.map((u) => u.email).join(', ')}
    >
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
      </span>
      <span className="text-sm text-gray-700">
        <span className="font-semibold">{count}</span> user{count === 1 ? '' : 's'} online
      </span>
    </div>
  );
}

function ShareButton() {
  const copy = () => {
    navigator.clipboard
      .writeText(window.location.href)
      .then(() => toast.success('Board link copied'))
      .catch(() => toast.error('Could not copy'));
  };
  return (
    <Button variant="secondary" size="sm" onClick={copy}>
      Copy board link
    </Button>
  );
}
