import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import Modal from '../UI/Modal';
import Button from '../UI/Button';

export default function BackwardTransitionModal({ open, fromColumn, toColumn, cardTitle, onCancel, onSubmit }) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setReason('');
      setSubmitting(false);
    }
  }, [open]);

  const canSubmit = reason.trim().length >= 3 && !submitting;

  const submit = async (e) => {
    e?.preventDefault?.();
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await onSubmit(reason.trim());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title="Why are you moving this back?"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!canSubmit}>
            {submitting ? 'Submitting…' : 'Submit & Move'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-gray-700 bg-red-50 border border-red-100 rounded-md px-3 py-2">
          <ArrowLeft size={16} className="text-red-600 flex-shrink-0" />
          <span>
            {cardTitle ? <>&ldquo;{cardTitle}&rdquo; is moving from </> : 'Moving from '}
            <span className="font-medium">{fromColumn?.name}</span> to{' '}
            <span className="font-medium">{toColumn?.name}</span>.
          </span>
        </div>
        <p className="text-sm text-gray-600">
          Please provide a short reason for the team so this regression is visible in the activity log.
        </p>
        <form onSubmit={submit}>
          <label htmlFor="reason" className="block text-sm font-medium text-gray-700 mb-1">
            Reason
          </label>
          <textarea
            id="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            minLength={3}
            maxLength={500}
            autoFocus
            placeholder="e.g. Bug found in production, needs rework"
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
          />
          <p className="text-xs text-gray-500 mt-1">{reason.trim().length}/500 — minimum 3 characters</p>
        </form>
      </div>
    </Modal>
  );
}
