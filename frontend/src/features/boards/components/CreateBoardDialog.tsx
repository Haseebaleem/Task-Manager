import { useEffect, useState } from "react";
import { Field } from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BOARD_COLORS } from "@/constants/colors";
import { errorMessage } from "@/services/api-client";
import { cn } from "@/utils/cn";
import { useCreateBoard } from "../hooks/useBoards";
import type { Template } from "../services/boards.api";
import { keyFromName } from "../utils/board-key";
import { ColorPicker } from "./BoardSettingsDialog";

const TEMPLATES: { id: Template; name: string; columns: string[] }[] = [
  { id: "basic", name: "Simple", columns: ["To do", "In progress", "Done"] },
  { id: "software", name: "Software sprint", columns: ["Backlog", "To do", "In progress", "Review", "Done"] },
  { id: "content", name: "Content calendar", columns: ["Ideas", "Writing", "Editing", "Scheduled", "Published"] },
  { id: "empty", name: "Blank", columns: [] },
];

export function CreateBoardDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const create = useCreateBoard();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<string>("violet");
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [template, setTemplate] = useState<Template>("basic");

  useEffect(() => {
    if (open) {
      setName("");
      setDescription("");
      setColor(BOARD_COLORS[Math.floor(Math.random() * BOARD_COLORS.length)]!);
      setKey("");
      setKeyTouched(false);
      setTemplate("basic");
      create.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const shownKey = keyTouched ? key : name.trim() ? keyFromName(name) : "";
  const nameError = name.length > 0 && name.trim().length < 2 ? "At least 2 characters" : undefined;
  const keyError = shownKey && !/^[A-Z][A-Z0-9]{1,5}$/.test(shownKey) ? "2-6 letters or digits, starting with a letter" : undefined;
  const valid = name.trim().length >= 2 && !keyError;

  const submit = () => {
    if (!valid) return;
    create.mutate({ name: name.trim(), description: description.trim() || undefined, color, key: shownKey || undefined, template });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        title="Create a board"
        description="A board holds one project's work. You can change columns, labels and members later."
        footer={
          <>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <Button onClick={submit} disabled={!valid} loading={create.isPending} data-create-board>
              Create board
            </Button>
          </>
        }
      >
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {create.error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{errorMessage(create.error)}</p>}
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <Field label="Name" error={nameError}>
              <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Website relaunch" />
            </Field>
            <Field label="Card key" error={keyError} hint={shownKey ? `${shownKey}-1, ${shownKey}-2…` : undefined}>
              <Input
                value={shownKey}
                onChange={(e) => {
                  setKeyTouched(true);
                  setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
                }}
                placeholder="WR"
                className="num uppercase"
              />
            </Field>
          </div>
          <Field label="Description" optional>
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} placeholder="What is this board for?" />
          </Field>
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Colour</span>
            <ColorPicker colors={BOARD_COLORS} value={color} onChange={setColor} label="Board colour" />
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-medium">Start from</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {TEMPLATES.map((t) => (
                <label
                  key={t.id}
                  className={cn("cursor-pointer rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", template === t.id ? "border-primary bg-primary/5" : "hover:bg-accent/50")}
                >
                  <input type="radio" name="template" value={t.id} checked={template === t.id} onChange={() => setTemplate(t.id)} className="sr-only" />
                  <span className="text-sm font-medium">{t.name}</span>
                  <span className="mt-2 flex gap-1">
                    {t.columns.length ? (
                      t.columns.map((c) => (
                        <span key={c} className="min-w-0 flex-1 truncate rounded bg-muted px-1 py-0.5 text-center text-[10px] text-muted-foreground" title={c}>
                          {c}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-muted-foreground">No columns: build your own</span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" hidden />
        </form>
      </DialogContent>
    </Dialog>
  );
}
