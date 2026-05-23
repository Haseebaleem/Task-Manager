import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { cardApi } from '../../../api/card.api';
import Button from '../../UI/Button';
import Input from '../../UI/Input';

export default function DetailsTab({ card, onSaved, onDeleted, onClose }) {
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description || '');
  const [saving, setSaving] = useState(false);

  // Keep local form in sync if upstream card changes (e.g. another user renames it).
  useEffect(() => {
    setTitle(card.title);
    setDescription(card.description || '');
  }, [card.id, card.title, card.description]);

  const isDirty = title !== card.title || (description || '') !== (card.description || '');
  const canSave = title.trim().length > 0 && isDirty;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const updated = await cardApi.update(card.id, {
        title: title.trim(),
        description: description.trim() || null,
      });
      toast.success('Card saved');
      onSaved?.(updated);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this card?')) return;
    try {
      await cardApi.delete(card.id);
      toast.success('Card deleted');
      onDeleted?.(card.id);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not delete');
    }
  };

  return (
    <div className="space-y-4">
      <Input
        label="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={200}
      />
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={6}
          maxLength={2000}
          placeholder="Add a more detailed description…"
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
        />
      </div>
      {card.createdBy && (
        <p className="text-xs text-gray-500">
          Created by <span className="font-medium">{card.createdBy.name}</span>
        </p>
      )}

      <div className="flex items-center pt-3 border-t border-gray-100">
        <Button variant="danger" onClick={remove}>
          Delete
        </Button>
        <div className="flex-1" />
        <Button variant="secondary" onClick={onClose} className="mr-2">
          Close
        </Button>
        <Button onClick={save} disabled={saving || !canSave}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </div>
  );
}
