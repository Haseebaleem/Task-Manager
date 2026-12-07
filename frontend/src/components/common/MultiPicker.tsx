import { Check, Search } from "lucide-react";
import { useMemo, useState, type ReactElement, type ReactNode } from "react";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/utils/cn";

export interface PickerOption {
  value: string;
  label: string;
  /** Avatar, colour dot… shown before the label. */
  icon?: ReactNode;
  hint?: string;
}

/** Choose several things (assignees, labels) from a searchable list; each click saves. */
export function MultiPicker({
  trigger,
  options,
  value,
  onChange,
  placeholder = "Search…",
  empty = "Nothing matches",
  footer,
}: {
  trigger: ReactElement;
  options: PickerOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  empty?: string;
  footer?: ReactNode;
}) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())), [options, q]);
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <Popover onOpenChange={(open) => !open && setQ("")}>
      <PopoverContent trigger={trigger}>
        <div className="flex items-center gap-2 border-b px-2.5 pb-1.5 pt-1">
          <Search className="size-3.5 text-muted-foreground" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="h-7 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        </div>
        <ul className="max-h-64 overflow-y-auto py-1 scroll-thin" role="listbox" aria-multiselectable>
          {shown.length === 0 && <li className="px-3 py-4 text-center text-xs text-muted-foreground">{empty}</li>}
          {shown.map((o) => {
            const on = value.includes(o.value);
            return (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => toggle(o.value)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-accent"
                >
                  <span className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                    {on && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  {o.icon}
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="text-[11px] text-muted-foreground">{o.hint}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {footer && <div className="border-t p-1">{footer}</div>}
      </PopoverContent>
    </Popover>
  );
}
