import { useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  AlignLeft,
  ArrowRight,
  ArrowLeft,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { activityApi } from '../../../api/activity.api';
import { useBoardSocketInstance } from '../../../hooks/useSocket';
import { relativeTime } from '../../../utils/time.utils';

function describeActivity(activity) {
  const m = activity.metadata || {};
  switch (activity.type) {
    case 'CARD_CREATED':
      return { icon: Plus, text: 'created this card', tone: 'green' };
    case 'CARD_TITLE_UPDATED':
      return {
        icon: Pencil,
        text: (
          <>
            renamed from <span className="font-medium">&ldquo;{m.oldTitle}&rdquo;</span> to{' '}
            <span className="font-medium">&ldquo;{m.newTitle}&rdquo;</span>
          </>
        ),
        tone: 'gray',
      };
    case 'CARD_DESCRIPTION_UPDATED':
      return { icon: AlignLeft, text: 'updated the description', tone: 'gray' };
    case 'CARD_MOVED':
      return {
        icon: ArrowRight,
        text: (
          <>
            moved from <span className="font-medium">{m.fromColumn}</span> to{' '}
            <span className="font-medium">{m.toColumn}</span>
          </>
        ),
        tone: 'blue',
      };
    case 'CARD_MOVED_BACKWARDS':
      return {
        icon: ArrowLeft,
        text: (
          <>
            moved back from <span className="font-medium">{m.fromColumn}</span> to{' '}
            <span className="font-medium">{m.toColumn}</span>
            {m.reason ? (
              <>
                {' '}
                — Reason: <em className="text-gray-700">&ldquo;{m.reason}&rdquo;</em>
              </>
            ) : null}
          </>
        ),
        tone: 'red',
      };
    case 'COMMENT_ADDED':
      return {
        icon: MessageSquare,
        text: (
          <>
            commented: <span className="italic text-gray-700">&ldquo;{m.preview}&rdquo;</span>
          </>
        ),
        tone: 'purple',
      };
    case 'COMMENT_DELETED':
      return { icon: Trash2, text: 'deleted a comment', tone: 'gray' };
    default:
      return { icon: Pencil, text: activity.type, tone: 'gray' };
  }
}

const TONE_BG = {
  green: 'bg-green-100 text-green-700',
  gray: 'bg-gray-100 text-gray-600',
  blue: 'bg-blue-100 text-blue-700',
  red: 'bg-red-100 text-red-700',
  purple: 'bg-purple-100 text-purple-700',
};

export default function ActivityTab({ card }) {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [truncated, setTruncated] = useState(false);
  const socket = useBoardSocketInstance();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    activityApi
      .listForCard(card.id)
      .then((data) => {
        if (!alive) return;
        setActivities(data.activities);
        setTruncated(data.truncated);
      })
      .catch(() => alive && setActivities([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [card.id]);

  useEffect(() => {
    if (!socket) return undefined;
    const onActivity = ({ activity }) => {
      if (activity.cardId !== card.id) return;
      setActivities((prev) => {
        if (prev.some((a) => a.id === activity.id)) return prev;
        return [activity, ...prev];
      });
    };
    socket.on('activity:created', onActivity);
    return () => socket.off('activity:created', onActivity);
  }, [socket, card.id]);

  if (loading) {
    return <div className="text-sm text-gray-500 py-6 text-center">Loading activity…</div>;
  }
  if (activities.length === 0) {
    return <div className="text-sm text-gray-500 py-6 text-center">No activity yet</div>;
  }

  return (
    <div>
      {truncated && (
        <p className="text-xs text-gray-500 mb-3">Showing the latest 50 activities.</p>
      )}
      <ul className="space-y-3">
        {activities.map((a) => {
          const { icon: Icon, text, tone } = describeActivity(a);
          return (
            <li key={a.id} className="flex items-start gap-3">
              <span
                className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${TONE_BG[tone]}`}
                aria-hidden="true"
              >
                <Icon size={14} />
              </span>
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-sm text-gray-800 leading-snug">
                  <span className="font-medium text-gray-900">{a.user?.name || 'Someone'}</span>{' '}
                  {text}
                </p>
                <p className="text-xs text-gray-400 mt-0.5" title={new Date(a.createdAt).toLocaleString()}>
                  {relativeTime(a.createdAt)}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
