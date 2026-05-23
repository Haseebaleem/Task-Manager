// Minimal relative time formatter. Avoids a date library for ~10 lines of code.
const UNITS = [
  { limit: 60, divisor: 1, label: 's' },
  { limit: 3600, divisor: 60, label: 'm' },
  { limit: 86400, divisor: 3600, label: 'h' },
  { limit: 2592000, divisor: 86400, label: 'd' },
  { limit: 31536000, divisor: 2592000, label: 'mo' },
];

export function relativeTime(iso) {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 5) return 'just now';
  for (const u of UNITS) {
    if (seconds < u.limit) {
      const v = Math.floor(seconds / u.divisor);
      return `${v}${u.label} ago`;
    }
  }
  const years = Math.floor(seconds / 31536000);
  return `${years}y ago`;
}
