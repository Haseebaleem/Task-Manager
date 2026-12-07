/** Cards and columns are ordered by a float `position`: a move writes one row, not a whole column. */
export const STEP = 1024;
/** Below this gap the neighbours are renumbered first (floats run out after ~40 halvings). */
export const MIN_GAP = 1e-6;

/** A position between two neighbours (either may be missing). */
export function between(before: number | undefined, after: number | undefined): number {
  if (before === undefined && after === undefined) return STEP;
  if (before === undefined) return after! / 2;
  if (after === undefined) return before + STEP;
  return (before + after) / 2;
}

export const tooClose = (before: number | undefined, after: number | undefined) =>
  before !== undefined && after !== undefined && after - before < MIN_GAP * 2;
