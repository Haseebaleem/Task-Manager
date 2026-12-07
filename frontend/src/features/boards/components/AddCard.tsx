import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/** "Add a card" at the bottom of a column: Enter adds and keeps the box open for the next one. */
export function AddCard({ onAdd, autoOpen, onClosed }: { onAdd: (title: string) => Promise<unknown>; autoOpen?: number; onClosed?: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoOpen) setOpen(true);
  }, [autoOpen]);
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    setTitle("");
    onClosed?.();
  };
  const submit = async () => {
    const t = title.trim();
    if (!t) return close();
    setBusy(true);
    try {
      await onAdd(t);
      setTitle("");
      ref.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-card hover:text-foreground" data-add-card>
        <Plus className="size-4" /> Add a card
      </button>
    );
  return (
    <div className="space-y-2">
      <textarea
        ref={ref}
        rows={2}
        value={title}
        maxLength={200}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void submit();
          }
          if (e.key === "Escape") close();
        }}
        placeholder="What needs doing?"
        aria-label="New card title"
        className="w-full resize-none rounded-xl border bg-card p-2.5 text-sm shadow-card outline-none focus:border-primary/50 focus:ring-2 focus:ring-ring/30"
      />
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={() => void submit()} loading={busy}>
          Add card
        </Button>
        <Button size="sm" variant="ghost" onClick={close}>
          Cancel
        </Button>
        <span className="ml-auto hidden text-[11px] text-muted-foreground sm:block">Enter to add</span>
      </div>
    </div>
  );
}
