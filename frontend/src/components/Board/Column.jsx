import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import Card from './Card';
import AddCardForm from './AddCardForm';

const HEADER_STYLE = {
  'To Do': 'bg-blue-100 text-blue-800 border-blue-200',
  'In Progress': 'bg-yellow-100 text-yellow-800 border-yellow-200',
  Done: 'bg-green-100 text-green-800 border-green-200',
};

const DOT_STYLE = {
  'To Do': 'bg-blue-500',
  'In Progress': 'bg-yellow-500',
  Done: 'bg-green-500',
};

export default function Column({ column, onAddCard, onOpenCard }) {
  const [adding, setAdding] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { type: 'column', column },
  });

  const cardIds = column.cards.map((c) => c.id);

  return (
    <div className="w-72 flex-shrink-0 flex flex-col bg-gray-50 rounded-lg border border-gray-200 max-h-[calc(100vh-9rem)]">
      <div
        className={`px-3 py-2.5 rounded-t-lg border-b flex items-center justify-between ${
          HEADER_STYLE[column.name] || 'bg-gray-100 text-gray-800 border-gray-200'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full ${DOT_STYLE[column.name] || 'bg-gray-500'}`} />
          <h3 className="font-semibold text-sm uppercase tracking-wide truncate">{column.name}</h3>
        </div>
        <span className="text-xs font-medium bg-white/60 px-2 py-0.5 rounded-full">
          {column.cards.length}
        </span>
      </div>

      <div
        ref={setNodeRef}
        className={`flex-1 p-2 overflow-y-auto space-y-2 transition-colors ${
          isOver ? 'bg-indigo-50' : ''
        }`}
      >
        <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
          {column.cards.map((card) => (
            <Card key={card.id} card={card} onClick={() => onOpenCard(card)} />
          ))}
        </SortableContext>
        {column.cards.length === 0 && !adding && (
          <div className="text-xs text-gray-400 text-center py-6 select-none">No cards yet</div>
        )}
      </div>

      <div className="p-2 border-t border-gray-200">
        {adding ? (
          <AddCardForm
            onAdd={(title) => {
              onAddCard(column.id, title);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="w-full text-left text-sm text-gray-600 hover:bg-gray-200 hover:text-gray-900 rounded-md px-2 py-1.5 transition-colors"
          >
            + Add a card
          </button>
        )}
      </div>
    </div>
  );
}
