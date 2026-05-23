const { Server } = require('socket.io');
const { verifyAccessToken } = require('../utils/jwt.utils');

let ioInstance = null;

function roomName(boardId) {
  return `board:${boardId}`;
}

async function broadcastPresence(io, boardId) {
  const sockets = await io.in(roomName(boardId)).fetchSockets();
  const users = new Map();
  for (const s of sockets) {
    const u = s.data.user;
    if (u) users.set(u.id, { id: u.id, email: u.email });
  }
  io.to(roomName(boardId)).emit('board:presence', {
    boardId,
    count: users.size,
    users: Array.from(users.values()),
  });
}

function initSocket(httpServer, { frontendUrl }) {
  const io = new Server(httpServer, {
    cors: { origin: frontendUrl, credentials: true },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const payload = verifyAccessToken(token);
      socket.data.user = { id: payload.sub, email: payload.email };
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('board:join', async ({ boardId } = {}) => {
      if (!boardId || typeof boardId !== 'string') return;
      socket.join(roomName(boardId));
      socket.data.activeBoards = socket.data.activeBoards || new Set();
      socket.data.activeBoards.add(boardId);
      await broadcastPresence(io, boardId);
    });

    socket.on('board:leave', async ({ boardId } = {}) => {
      if (!boardId || typeof boardId !== 'string') return;
      socket.leave(roomName(boardId));
      if (socket.data.activeBoards) socket.data.activeBoards.delete(boardId);
      await broadcastPresence(io, boardId);
    });

    socket.on('disconnecting', async () => {
      const boards = socket.data.activeBoards ? Array.from(socket.data.activeBoards) : [];
      // After disconnect, fetchSockets will exclude this one; re-broadcast presence for each.
      setImmediate(async () => {
        for (const boardId of boards) {
          try {
            await broadcastPresence(io, boardId);
          } catch (_) {
            /* noop */
          }
        }
      });
    });
  });

  ioInstance = io;
  return io;
}

function getIO() {
  return ioInstance;
}

module.exports = { initSocket, getIO };
