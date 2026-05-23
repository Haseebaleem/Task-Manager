import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { commentApi } from '../../../api/comment.api';
import { useBoardSocketInstance } from '../../../hooks/useSocket';
import { useAuthStore } from '../../../stores/auth.store';
import { relativeTime } from '../../../utils/time.utils';

const AVATAR_COLORS = [
  'bg-rose-500',
  'bg-orange-500',
  'bg-amber-500',
  'bg-lime-500',
  'bg-emerald-500',
  'bg-teal-500',
  'bg-sky-500',
  'bg-indigo-500',
  'bg-violet-500',
  'bg-fuchsia-500',
  'bg-pink-500',
];

function colorForUser(userId) {
  if (!userId) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < userId.length; i++) hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export default function CommentsTab({ card }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const socket = useBoardSocketInstance();
  const me = useAuthStore((s) => s.user);
  const scrollRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    commentApi
      .listForCard(card.id)
      .then((data) => alive && setComments(data))
      .catch(() => alive && setComments([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [card.id]);

  // Live updates — we DON'T add optimistically after POST. The socket round-trip
  // is the single source of truth, so our own comment lands the same way other
  // users' comments do. Eliminates duplicate-render races.
  useEffect(() => {
    if (!socket) return undefined;
    const onCreated = ({ comment }) => {
      if (comment.cardId !== card.id) return;
      setComments((prev) => (prev.some((c) => c.id === comment.id) ? prev : [...prev, comment]));
    };
    const onDeleted = ({ commentId, cardId }) => {
      if (cardId !== card.id) return;
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    };
    socket.on('comment:created', onCreated);
    socket.on('comment:deleted', onDeleted);
    return () => {
      socket.off('comment:created', onCreated);
      socket.off('comment:deleted', onDeleted);
    };
  }, [socket, card.id]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [comments.length]);

  const submit = async (e) => {
    e?.preventDefault?.();
    const trimmed = text.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await commentApi.create(card.id, trimmed);
      setText('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not post comment');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteOwn = async (id) => {
    try {
      await commentApi.delete(id);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not delete comment');
    }
  };

  return (
    <div className="flex flex-col h-[440px]">
      <div ref={scrollRef} className="flex-1 overflow-y-auto pr-1">
        {loading ? (
          <p className="text-sm text-gray-500 py-6 text-center">Loading comments…</p>
        ) : comments.length === 0 ? (
          <p className="text-sm text-gray-500 py-6 text-center">No comments yet. Start the conversation.</p>
        ) : (
          <ul className="space-y-3">
            {comments.map((c) => {
              const mine = me && c.authorId === me.id;
              return (
                <li key={c.id} className="flex items-start gap-3">
                  <div
                    className={`flex-shrink-0 w-8 h-8 rounded-full text-white text-xs font-semibold flex items-center justify-center ${colorForUser(c.authorId)}`}
                  >
                    {c.author?.name?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-medium text-gray-900">{c.author?.name}</span>
                      <span
                        className="text-xs text-gray-400"
                        title={new Date(c.createdAt).toLocaleString()}
                      >
                        {relativeTime(c.createdAt)}
                      </span>
                      {mine && (
                        <button
                          onClick={() => deleteOwn(c.id)}
                          className="ml-auto text-gray-300 hover:text-red-600"
                          aria-label="Delete comment"
                          title="Delete comment"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-gray-800 mt-0.5 whitespace-pre-wrap break-words">
                      {c.text}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <form onSubmit={submit} className="border-t border-gray-200 pt-3 mt-3 flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          maxLength={2000}
          placeholder="Write a comment… (Enter to send, Shift+Enter for newline)"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
        />
        <button
          type="submit"
          disabled={!text.trim() || submitting}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-md disabled:opacity-50 disabled:cursor-not-allowed self-stretch"
        >
          {submitting ? '…' : 'Comment'}
        </button>
      </form>
    </div>
  );
}
