import { useState, useRef, useEffect } from 'react';

export default function AddCardForm({ onAdd, onCancel }) {
  const [title, setTitle] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  const submit = (e) => {
    e?.preventDefault?.();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setTitle('');
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <textarea
        ref={ref}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Enter a title for this card…"
        maxLength={200}
        rows={2}
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
          if (e.key === 'Escape') onCancel?.();
        }}
      />
      <div className="flex items-center gap-2">
        <button
          type="submit"
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-3 py-1.5 rounded-md disabled:opacity-50"
          disabled={!title.trim()}
        >
          Add card
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="text-gray-500 hover:text-gray-700 text-sm px-2 py-1.5"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
