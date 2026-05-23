// Same shape as the backend helper. Compares two columns by their `order` field.
// Same-column reorders are neither forward nor backward.
export function isBackwardMove(fromColumn, toColumn) {
  if (!fromColumn || !toColumn) return false;
  if (fromColumn.id === toColumn.id) return false;
  return toColumn.order < fromColumn.order;
}

export function isForwardMove(fromColumn, toColumn) {
  if (!fromColumn || !toColumn) return false;
  if (fromColumn.id === toColumn.id) return false;
  return toColumn.order > fromColumn.order;
}
