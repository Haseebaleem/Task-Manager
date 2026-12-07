import { CheckSquare, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import type { ChecklistItem } from "@/types/api";
import { cn } from "@/utils/cn";

interface Props {
  items: ChecklistItem[];
  canEdit: boolean;
  onAdd: (text: string) => Promise<unknown>;
  onToggle: (id: string, done: boolean) => void;
  onRename: (id: string, text: string) => void;
  onDelete: (id: string) => void;
}

export function CardChecklist({ items, canEdit, onAdd, onToggle, onRename, onDelete }: Props) {
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const done = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  if (!items.length && !canEdit) return null;

  const add = async () => {
    const t = text.trim();
    if (!t) return;
    await onAdd(t);
    setText("");
  };

  return (
    <section className="space-y-2.5" data-tour="card-checklist">
      <div className="flex items-center gap-2">
        <CheckSquare className="size-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Checklist</h3>
        {items.length > 0 && (
          <span className="num ml-auto text-xs text-muted-foreground">
            {done}/{items.length}
          </span>
        )}
      </div>
      {items.length > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist progress">
          <div className={cn("h-full rounded-full transition-all", pct === 100 ? "bg-success" : "bg-primary")} style={{ width: `${pct}%` }} />
        </div>
      )}
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li key={item.id} className="group flex items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-accent/60">
            <Checkbox checked={item.done} onCheckedChange={(v) => canEdit && onToggle(item.id, v)} aria-label={item.text} className={cn(!canEdit && "pointer-events-none")} />
            {editing === item.id ? (
              <input
                autoFocus
                defaultValue={item.text}
                maxLength={200}
                aria-label="Edit item"
                className="h-7 flex-1 rounded-md border bg-card px-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && v !== item.text) onRename(item.id, v);
                  setEditing(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                  if (e.key === "Escape") setEditing(null);
                }}
              />
            ) : (
              <button type="button" disabled={!canEdit} onClick={() => setEditing(item.id)} className={cn("flex-1 text-left text-sm [overflow-wrap:anywhere]", item.done && "text-muted-foreground line-through")}>
                {item.text}
              </button>
            )}
            {canEdit && (
              <button type="button" onClick={() => onDelete(item.id)} className="grid size-6 place-items-center rounded text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-danger focus:opacity-100" aria-label={`Delete ${item.text}`}>
                <Trash2 className="size-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="flex items-center gap-2">
          <Plus className="ml-1.5 size-4 text-muted-foreground" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void add();
            }}
            maxLength={200}
            placeholder="Add an item, Enter to save"
            aria-label="New checklist item"
            className="h-8 flex-1 rounded-md bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground focus:bg-card focus:ring-2 focus:ring-ring/30"
          />
        </div>
      )}
    </section>
  );
}
