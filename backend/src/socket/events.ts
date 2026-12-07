import type { Server } from "socket.io";

/**
 * Everything the API tells connected browsers. Services call these after a write commits;
 * without a socket server (tests, scripts) they do nothing.
 */
let io: Server | null = null;
export const setIO = (server: Server | null) => {
  io = server;
};

export const boardRoom = (boardId: string) => `board:${boardId}`;
export const userRoom = (userId: string) => `user:${userId}`;

/** Something on the board changed that is not one card: columns, labels, members, settings. */
export const emitBoardChanged = (boardId: string, actorId: string, what: string) =>
  io?.to(boardRoom(boardId)).emit("board:changed", { boardId, actorId, what });

/** A card was created or changed (summary as in GET /boards/:id). */
export const emitCardUpsert = (boardId: string, actorId: string, card: unknown) =>
  io?.to(boardRoom(boardId)).emit("card:upsert", { boardId, actorId, card });

export const emitCardRemove = (boardId: string, actorId: string, cardId: string) =>
  io?.to(boardRoom(boardId)).emit("card:remove", { boardId, actorId, cardId });

/** Comments, checklist or activity of one card changed: open card panels reload them. */
export const emitCardDetail = (boardId: string, actorId: string, cardId: string) =>
  io?.to(boardRoom(boardId)).emit("card:detail", { boardId, actorId, cardId });

export const emitBoardDeleted = (boardId: string, actorId: string) =>
  io?.to(boardRoom(boardId)).emit("board:deleted", { boardId, actorId });

export const emitNotification = (userId: string, notification: unknown) =>
  io?.to(userRoom(userId)).emit("notification:new", notification);

/** The user lost access to a board (removed): their sockets leave the room. */
export const kickFromBoard = async (boardId: string, userId: string) => {
  if (!io) return;
  const sockets = await io.in(userRoom(userId)).fetchSockets();
  for (const s of sockets) {
    s.leave(boardRoom(boardId));
    s.emit("board:removed", { boardId });
  }
};

/** A suspended account: close its open tabs' sockets (their next request is refused too). */
export const disconnectUser = (userId: string) => {
  io?.in(userRoom(userId)).disconnectSockets(true);
};
