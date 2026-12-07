import type { CSSProperties } from "react";

export const BOARD_COLORS = ["violet", "indigo", "sky", "teal", "lime", "amber", "orange", "rose", "pink", "slate"] as const;
export const LABEL_COLORS = ["red", "orange", "amber", "lime", "green", "teal", "sky", "blue", "violet", "pink", "slate"] as const;

/** Inline style for the `tag` / `tag-solid` utilities. */
export const tagStyle = (color: string): CSSProperties => ({ ["--tc" as string]: `var(--tag-${color}, var(--tag-slate))` });
