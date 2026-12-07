import { tagStyle } from "@/constants/colors";
import type { Label } from "@/types/api";
import { cn } from "@/utils/cn";

export function LabelChip({ label, className }: { label: Pick<Label, "name" | "color">; className?: string }) {
  return (
    <span className={cn("tag inline-flex max-w-full items-center truncate rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-medium", className)} style={tagStyle(label.color)}>
      {label.name}
    </span>
  );
}

/** A small square of a board's colour. */
export function BoardDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("tag-solid inline-block size-2.5 shrink-0 rounded-[4px]", className)} style={tagStyle(color)} aria-hidden />;
}
