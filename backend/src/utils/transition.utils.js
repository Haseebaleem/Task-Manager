// Compares two BoardColumn rows by their `order` field to classify a card move.
// Same-column reorders are neither forward nor backward.
function isBackwardMove(fromColumn, toColumn) {
  if (!fromColumn || !toColumn) return false;
  if (fromColumn.id === toColumn.id) return false;
  return toColumn.order < fromColumn.order;
}

function isForwardMove(fromColumn, toColumn) {
  if (!fromColumn || !toColumn) return false;
  if (fromColumn.id === toColumn.id) return false;
  return toColumn.order > fromColumn.order;
}

module.exports = { isBackwardMove, isForwardMove };
