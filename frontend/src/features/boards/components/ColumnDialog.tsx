import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Field } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { BoardData } from "@/types/api";
import { useBoardSettings } from "../hooks/useBoards";

/** Add a column, or rename / limit / delete one. `columnId` null = new column. */
export function ColumnDialog({ open, columnId, data, onClose }: { open: boolean; columnId: string | null; data: BoardData; onClose: () => void }) {
  const s = useBoardSettings(data.board.id);
  const column = data.columns.find((c) => c.id === columnId) ?? null;
  const [name, setName] = useState("");
  const [wip, setWip] = useState("");
  const [isDone, setIsDone] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const others = data.columns.filter((c) => c.id !== columnId);
  const [moveTo, setMoveTo] = useState("");
  const cardCount = data.cards.filter((c) => c.columnId === columnId).length;

  useEffect(() => {
    if (!open) return;
    setName(column?.name ?? "");
    setWip(column?.wipLimit ? String(column.wipLimit) : "");
    setIsDone(column?.isDone ?? false);
    setDeleting(false);
    setMoveTo(data.columns.find((c) => c.id !== columnId)?.id ?? "");
    // Only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, columnId]);

  const wipNumber = wip.trim() ? Number(wip) : null;
  const wipError = wipNumber !== null && (!Number.isInteger(wipNumber) || wipNumber < 1 || wipNumber > 99) ? "A whole number from 1 to 99, or empty for no limit" : undefined;
  const nameError = name.trim().length === 0 ? undefined : name.trim().length > 40 ? "At most 40 characters" : undefined;
  const valid = name.trim().length > 0 && !wipError && !nameError;
  const busy = s.createColumn.isPending || s.updateColumn.isPending || s.deleteColumn.isPending;

  const save = () => {
    if (!valid) return;
    const body = { name: name.trim(), wipLimit: wipNumber, isDone };
    if (column) s.updateColumn.mutate({ id: column.id, ...body }, { onSuccess: onClose });
    else s.createColumn.mutate(body, { onSuccess: onClose });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        title={column ? `Edit “${column.name}”` : "Add a column"}
        description={column ? "Rename it, set a work-in-progress limit, or mark it as the done column." : "Columns are the steps a card goes through, left to right."}
        footer={
          deleting ? (
            <>
              <Button variant="outline" onClick={() => setDeleting(false)}>
                Back
              </Button>
              <Button variant="danger" loading={s.deleteColumn.isPending} disabled={others.length === 0} onClick={() => column && s.deleteColumn.mutate({ id: column.id, moveCardsTo: moveTo || undefined }, { onSuccess: onClose })}>
                Delete column
              </Button>
            </>
          ) : (
            <>
              {column && (
                <Button variant="ghost" className="mr-auto text-danger hover:bg-danger/10" onClick={() => setDeleting(true)}>
                  <Trash2 /> Delete
                </Button>
              )}
              <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
              <Button onClick={save} disabled={!valid} loading={busy}>
                {column ? "Save" : "Add column"}
              </Button>
            </>
          )
        }
      >
        {deleting && column ? (
          <div className="space-y-3 text-sm">
            {others.length === 0 ? (
              <p>A board needs at least one column.</p>
            ) : (
              <>
                <p>
                  {cardCount > 0 ? `Its ${cardCount} card${cardCount === 1 ? "" : "s"} (and any archived ones) move to:` : "Any archived cards in it move to:"}
                </p>
                <Select aria-label="Move cards to" value={moveTo} onChange={setMoveTo} options={others.map((c) => ({ value: c.id, label: c.name }))} />
              </>
            )}
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <Field label="Name" error={nameError}>
              <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="In review" />
            </Field>
            <Field label="Work-in-progress limit" optional error={wipError} hint="The column turns red when it holds more cards than this.">
              <Input inputMode="numeric" value={wip} onChange={(e) => setWip(e.target.value.replace(/[^0-9]/g, ""))} placeholder="No limit" />
            </Field>
            <label className="flex items-start justify-between gap-4 rounded-xl border p-3">
              <span className="text-sm">
                <span className="font-medium">Done column</span>
                <span className="block text-xs text-muted-foreground">Cards dropped here count as completed.</span>
              </span>
              <Switch checked={isDone} onCheckedChange={setIsDone} aria-label="Done column" />
            </label>
            <button type="submit" hidden />
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
