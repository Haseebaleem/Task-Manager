import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../UI/Modal';
import DetailsTab from './DetailsTab';
import ActivityTab from './ActivityTab';
import CommentsTab from './CommentsTab';
import { useBoardSocketInstance } from '../../../hooks/useSocket';
import { useAuthStore } from '../../../stores/auth.store';

const TABS = [
  { key: 'details', label: 'Details' },
  { key: 'activity', label: 'Activity' },
  { key: 'comments', label: 'Comments' },
];

export default function CardModal({ card, onClose, onSaved, onDeleted }) {
  const [activeTab, setActiveTab] = useState('details');
  const socket = useBoardSocketInstance();
  const me = useAuthStore((s) => s.user);

  // Reset to Details whenever the open card changes.
  useEffect(() => {
    if (card) setActiveTab('details');
  }, [card?.id]);

  // If someone else deletes the card while this modal is open, close + toast.
  useEffect(() => {
    if (!socket || !card) return undefined;
    const onDeleted = ({ cardId, deletedBy, title }) => {
      if (cardId !== card.id) return;
      const byMe = deletedBy && me && deletedBy.id === me.id;
      if (!byMe) {
        toast(`🗑️ ${deletedBy?.email || 'Someone'} deleted "${title || 'this card'}"`, {
          icon: '🗑️',
        });
      }
      onClose?.();
    };
    socket.on('card:deleted', onDeleted);
    return () => socket.off('card:deleted', onDeleted);
  }, [socket, card?.id, me, onClose]);

  if (!card) return null;

  return (
    <Modal open={Boolean(card)} onClose={onClose} title={card.title} size="lg">
      <div className="border-b border-gray-200 -mt-2 mb-4 flex gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={[
              'px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
              activeTab === t.key
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'details' && (
        <DetailsTab card={card} onSaved={onSaved} onDeleted={onDeleted} onClose={onClose} />
      )}
      {activeTab === 'activity' && <ActivityTab card={card} />}
      {activeTab === 'comments' && <CommentsTab card={card} />}
    </Modal>
  );
}
