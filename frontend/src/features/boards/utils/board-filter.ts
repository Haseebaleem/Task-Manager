import type { CardSummary, Priority } from "@/types/api";
import { daysUntil } from "@/utils/format";

export type DueFilter = "any" | "overdue" | "week" | "none";

export interface BoardFilters {
  q: string;
  /** Member ids; "none" = unassigned cards. */
  members: string[];
  labels: string[];
  priorities: Priority[];
  due: DueFilter;
}

export const NO_FILTERS: BoardFilters = { q: "", members: [], labels: [], priorities: [], due: "any" };

export const activeFilterCount = (f: BoardFilters) => (f.q.trim() ? 1 : 0) + (f.members.length ? 1 : 0) + (f.labels.length ? 1 : 0) + (f.priorities.length ? 1 : 0) + (f.due !== "any" ? 1 : 0);

/** Cards that pass every filter. "WEB-12" or "12" finds card number 12. */
export function filterCards(cards: CardSummary[], f: BoardFilters, key: string, now = new Date()): CardSummary[] {
  const q = f.q.trim().toLowerCase();
  const num = Number(q.replace(new RegExp(`^${key.toLowerCase()}-`), ""));
  return cards.filter((c) => {
    if (q && !c.title.toLowerCase().includes(q) && !(Number.isInteger(num) && num > 0 && c.number === num)) return false;
    if (f.members.length && !f.members.some((m) => (m === "none" ? c.assigneeIds.length === 0 : c.assigneeIds.includes(m)))) return false;
    if (f.labels.length && !f.labels.some((l) => c.labelIds.includes(l))) return false;
    if (f.priorities.length && !f.priorities.includes(c.priority)) return false;
    if (f.due !== "any") {
      if (f.due === "none") return c.dueDate === null;
      if (!c.dueDate) return false;
      const d = daysUntil(c.dueDate, now);
      if (f.due === "overdue") return d < 0 && !c.completedAt;
      if (f.due === "week") return d >= 0 && d < 7;
    }
    return true;
  });
}
