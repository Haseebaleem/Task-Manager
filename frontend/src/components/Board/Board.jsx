import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from '@dnd-kit/core';
import Column from './Column';
import Card from './Card';

// Drag-and-drop coordinator for the whole board. When a card is dropped, computes the
// target column + index and delegates to onCardMove. Local state isn't mutated here;
// the parent component issues an optimistic update and a REST call, and the server
// broadcasts the change to all clients.
export default function Board({ board, onAddCard, onOpenCard, onCardMove }) {
  const [activeCard, setActiveCard] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const findContainer = (id) => {
    if (!board) return null;
    const column = board.columns.find((c) => c.id === id);
    if (column) return column;
    return board.columns.find((c) => c.cards.some((card) => card.id === id));
  };

  const handleDragStart = (event) => {
    const card = event.active.data.current?.card;
    if (card) setActiveCard(card);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    setActiveCard(null);
    if (!over || active.id === over.id) return;

    const sourceColumn = findContainer(active.id);
    const targetColumn = findContainer(over.id);
    if (!sourceColumn || !targetColumn) return;

    const card = sourceColumn.cards.find((c) => c.id === active.id);
    if (!card) return;

    let targetIndex;
    if (over.data.current?.type === 'column') {
      targetIndex = targetColumn.cards.length;
    } else {
      targetIndex = targetColumn.cards.findIndex((c) => c.id === over.id);
      if (targetIndex === -1) targetIndex = targetColumn.cards.length;
    }

    if (sourceColumn.id === targetColumn.id) {
      const sourceIndex = sourceColumn.cards.findIndex((c) => c.id === active.id);
      if (sourceIndex === targetIndex) return;
    }

    onCardMove({
      cardId: card.id,
      sourceColumnId: sourceColumn.id,
      targetColumnId: targetColumn.id,
      targetIndex,
    });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveCard(null)}
    >
      <div className="flex gap-4 overflow-x-auto pb-4 px-6">
        {board.columns.map((column) => (
          <Column
            key={column.id}
            column={column}
            onAddCard={onAddCard}
            onOpenCard={onOpenCard}
          />
        ))}
      </div>
      <DragOverlay>
        {activeCard ? (
          <div className="w-72 rotate-2">
            <Card card={activeCard} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
