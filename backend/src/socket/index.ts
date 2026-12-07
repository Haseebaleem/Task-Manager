import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { verifyToken } from "../middleware/auth.js";
import { boardRoom, setIO, userRoom } from "./events.js";

interface SocketUser {
  id: string;
  name: string;
  avatarHue: number;
}
interface SocketData {
  user: SocketUser;
  /** Card panel open per board, for "who is looking at this card". */
  viewing: Map<string, string | null>;
}
type AppSocket = Socket<Record<string, never>, Record<string, never>, Record<string, never>, SocketData>;

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

/** Everyone on a board right now (one entry per user, with the card they have open). */
async function broadcastPresence(io: Server, boardId: string) {
  const sockets = await io.in(boardRoom(boardId)).fetchSockets();
  const users = new Map<string, SocketUser & { cardId: string | null }>();
  for (const s of sockets) {
    const data = s.data as SocketData;
    const cardId = data.viewing?.get(boardId) ?? null;
    const prev = users.get(data.user.id);
    users.set(data.user.id, { ...data.user, cardId: cardId ?? prev?.cardId ?? null });
  }
  io.to(boardRoom(boardId)).emit("presence", { boardId, users: [...users.values()] });
}

export function initSocket(server: HttpServer) {
  const io = new Server(server, {
    cors: { origin: env.clientOrigins, credentials: false },
    // Render's proxy closes idle connections after a while; pings keep them open.
    pingInterval: 20_000,
    pingTimeout: 25_000,
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    const id = typeof token === "string" ? verifyToken(token) : null;
    if (!id) return next(new Error("UNAUTHORIZED"));
    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, avatarHue: true, suspended: true } }).catch(() => null);
    if (!user || user.suspended) return next(new Error("UNAUTHORIZED"));
    socket.data.user = { id: user.id, name: user.name, avatarHue: user.avatarHue };
    socket.data.viewing = new Map();
    next();
  });

  io.on("connection", (raw) => {
    const socket = raw as unknown as AppSocket;
    const me = socket.data.user;
    void socket.join(userRoom(me.id));

    socket.on("board:join" as never, async (payload: { boardId?: unknown }, ack?: (ok: boolean) => void) => {
      const boardId = payload?.boardId;
      if (!isUuid(boardId)) return ack?.(false);
      // Only members hear a board's events.
      const member = await prisma.boardMember.findUnique({ where: { boardId_userId: { boardId, userId: me.id } } }).catch(() => null);
      if (!member) return ack?.(false);
      await socket.join(boardRoom(boardId));
      socket.data.viewing.set(boardId, null);
      ack?.(true);
      await broadcastPresence(io, boardId);
    });

    socket.on("board:leave" as never, async (payload: { boardId?: unknown }) => {
      const boardId = payload?.boardId;
      if (!isUuid(boardId)) return;
      await socket.leave(boardRoom(boardId));
      socket.data.viewing.delete(boardId);
      await broadcastPresence(io, boardId);
    });

    socket.on("card:viewing" as never, async (payload: { boardId?: unknown; cardId?: unknown }) => {
      const { boardId, cardId } = payload ?? {};
      if (!isUuid(boardId) || !socket.rooms.has(boardRoom(boardId))) return;
      socket.data.viewing.set(boardId, isUuid(cardId) ? cardId : null);
      await broadcastPresence(io, boardId);
    });

    socket.on("disconnecting", () => {
      const boards = [...socket.data.viewing.keys()];
      // After the disconnect completes, the socket is no longer counted.
      setImmediate(() => {
        for (const b of boards) broadcastPresence(io, b).catch((e) => logger.warn(`presence: ${(e as Error).message}`));
      });
    });
  });

  setIO(io);
  return io;
}
