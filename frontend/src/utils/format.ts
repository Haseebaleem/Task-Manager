/** Dates and numbers, formatted the same way everywhere. */

export const formatNumber = (n: number | string, digits = 0) =>
  Number(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const formatDate = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const formatDateTime = (d: string | Date) =>
  new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** "just now", "5 min ago", "3 h ago", "2 d ago", else the date. */
export function timeAgo(d: string | Date) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return formatDate(d);
}

/** YYYY-MM-DD of a local date (date inputs). */
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Due dates are calendar days stored as midnight UTC: read their UTC parts, so a card due on
 * the 24th shows the 24th in every time zone.
 */
export const dueDay = (iso: string) => iso.slice(0, 10);

/** Whole days from today (local calendar) to a due day: 0 today, -1 yesterday. */
export function daysUntil(iso: string, now = new Date()) {
  const [y, m, d] = dueDay(iso).split("-").map(Number) as [number, number, number];
  const due = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86_400_000);
}

export type DueState = "overdue" | "today" | "soon" | "later" | "done";

export function dueState(iso: string, completed = false, now = new Date()): DueState {
  if (completed) return "done";
  const n = daysUntil(iso, now);
  return n < 0 ? "overdue" : n === 0 ? "today" : n <= 2 ? "soon" : "later";
}

/** "Today", "Tomorrow", "Yesterday", "3 days ago", "Fri 24 Dec". */
export function dueLabel(iso: string, now = new Date()) {
  const n = daysUntil(iso, now);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  if (n < 0 && n > -7) return `${-n} days ago`;
  const [y, m, d] = dueDay(iso).split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC", ...(y !== now.getFullYear() ? { year: "numeric" } : {}) });
}

/** A day label for charts: "7 Dec". */
export const shortDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
};
