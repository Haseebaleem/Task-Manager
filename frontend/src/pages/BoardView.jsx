import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { boardApi } from '../api/board.api';
import { cardApi } from '../api/card.api';
import { useBoardStore } from '../stores/board.store';
import { useBoardSocket } from '../hooks/useSocket';
import Navbar from '../components/Layout/Navbar';
import Board from '../components/Board/Board';
import Modal from '../components/UI/Modal';
import Button from '../components/UI/Button';
import Input from '../components/UI/Input';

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

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [openCard, setOpenCard] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [saving, setSaving] = useState(false);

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

  useBoardSocket(boardId, {
    onPresence: (p) => setPresence({ count: p.count, users: p.users || [] }),
    onCardCreated: ({ card }) => upsertCard(card),
    onCardUpdated: ({ card }) => upsertCard(card),
    onCardMoved: ({ cardId, newColumnId, newOrder, card }) =>
      moveCard({ cardId, newColumnId, newOrder, card }),
    onCardDeleted: ({ cardId }) => removeCard(cardId),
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

  const onCardMove = async ({ cardId, sourceColumnId, targetColumnId, targetIndex }) => {
    const prev = board;
    moveCard({
      cardId,
      newColumnId: targetColumnId,
      newOrder: targetIndex,
      card: (() => {
        const src = prev.columns.find((c) => c.id === sourceColumnId);
        const found = src?.cards.find((c) => c.id === cardId);
        if (!found) return null;
        return { ...found, columnId: targetColumnId, order: targetIndex };
      })(),
    });
    try {
      await cardApi.update(cardId, { columnId: targetColumnId, order: targetIndex });
    } catch (err) {
      toast.error('Could not move card — reloading');
      const fresh = await boardApi.get(boardId).catch(() => null);
      if (fresh) setBoard(fresh);
    }
  };

  const openEdit = (card) => {
    setOpenCard(card);
    setEditTitle(card.title);
    setEditDesc(card.description || '');
  };

  const saveEdit = async () => {
    if (!openCard || !editTitle.trim()) return;
    setSaving(true);
    try {
      const updated = await cardApi.update(openCard.id, {
        title: editTitle.trim(),
        description: editDesc.trim() || null,
      });
      upsertCard(updated);
      toast.success('Card saved');
      setOpenCard(null);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not save card');
    } finally {
      setSaving(false);
    }
  };

  const deleteCard = async () => {
    if (!openCard) return;
    if (!window.confirm('Delete this card?')) return;
    try {
      await cardApi.delete(openCard.id);
      removeCard(openCard.id);
      setOpenCard(null);
      toast.success('Card deleted');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not delete card');
    }
  };

  return (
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
            onOpenCard={openEdit}
            onCardMove={onCardMove}
          />

          <Modal
            open={Boolean(openCard)}
            onClose={() => setOpenCard(null)}
            title="Edit card"
            size="lg"
            footer={
              <>
                <Button variant="danger" onClick={deleteCard}>
                  Delete
                </Button>
                <div className="flex-1" />
                <Button variant="secondary" onClick={() => setOpenCard(null)}>
                  Cancel
                </Button>
                <Button onClick={saveEdit} disabled={saving || !editTitle.trim()}>
                  {saving ? 'Saving…' : 'Save'}
                </Button>
              </>
            }
          >
            <div className="space-y-4">
              <Input
                label="Title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={200}
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={6}
                  maxLength={2000}
                  placeholder="Add a more detailed description…"
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              {openCard?.createdBy && (
                <p className="text-xs text-gray-500">
                  Created by <span className="font-medium">{openCard.createdBy.name}</span>
                </p>
              )}
            </div>
          </Modal>
        </>
      ) : null}
    </div>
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
