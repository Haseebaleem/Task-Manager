import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

export default function Card({ card, onClick }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: 'card', card },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={[
        'bg-white rounded-md shadow-sm border border-gray-200 px-3 py-2.5 cursor-grab active:cursor-grabbing',
        'hover:shadow-md hover:border-gray-300 transition',
        isDragging ? 'opacity-40 ring-2 ring-indigo-400' : '',
      ].join(' ')}
    >
      <p className="text-sm font-medium text-gray-900 leading-snug whitespace-pre-wrap break-words">
        {card.title}
      </p>
      {card.description && (
        <p className="text-xs text-gray-500 mt-1.5 line-clamp-2 whitespace-pre-wrap break-words">
          {card.description}
        </p>
      )}
      {card.createdBy && (
        <div className="flex items-center gap-1.5 mt-2">
          <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 text-white text-[10px] font-semibold flex items-center justify-center">
            {card.createdBy.name?.[0]?.toUpperCase() || '?'}
          </div>
          <span className="text-[10px] text-gray-400 truncate">{card.createdBy.name}</span>
        </div>
      )}
    </div>
  );
}
