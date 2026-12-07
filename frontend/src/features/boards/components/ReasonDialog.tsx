import { Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

const QUICK = ["Found a bug", "Needs more work", "Requirements changed", "Blocked by another task"];

/** Moving a card back to an earlier column asks why; the reason goes into its history. */
export function ReasonDialog({ open, from, to, title, loading, onCancel, onConfirm }: { open: boolean; from: string; to: string; title: string; loading?: boolean; onCancel: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (open) setReason("");
  }, [open]);
  const ok = reason.trim().length >= 3;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent
        size="sm"
        title={
          <span className="flex items-center gap-2">
            <Undo2 className="size-4 text-warning" /> Why is it going back?
          </span>
        }
        description={
          <>
            <span className="font-medium text-foreground">{title}</span> moves from {from} back to {to}. The people on the card will see your reason.
          </>
        }
        footer={
          <>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button onClick={() => onConfirm(reason.trim())} disabled={!ok} loading={loading} data-reason-confirm>
              Move back
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK.map((q) => (
              <button key={q} type="button" onClick={() => setReason(q)} className="rounded-full border px-2.5 py-1 text-xs hover:border-primary/50 hover:bg-accent">
                {q}
              </button>
            ))}
          </div>
          <Textarea
            autoFocus
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="For example: the login button fails on Safari"
            aria-label="Reason"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && ok) onConfirm(reason.trim());
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
