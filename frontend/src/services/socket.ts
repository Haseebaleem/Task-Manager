import { io, type Socket } from "socket.io-client";
import { API_URL } from "@/config/env";
import { useAuthStore } from "@/store/auth.store";

/**
 * One Socket.io connection per signed-in tab. It follows the auth store: a new token reconnects,
 * signing out disconnects. Boards join their room through `joinBoard`.
 */
let socket: Socket | null = null;
let socketToken: string | null = null;

export function getSocket(): Socket | null {
  const token = useAuthStore.getState().token;
  if (!token) {
    closeSocket();
    return null;
  }
  if (socket && socketToken === token) return socket;
  closeSocket();
  socketToken = token;
  socket = io(API_URL, {
    auth: { token },
    // Free hosting can be slow to wake up: keep trying in the background.
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
    transports: ["websocket", "polling"],
  });
  return socket;
}

export function closeSocket() {
  socket?.disconnect();
  socket = null;
  socketToken = null;
}

useAuthStore.subscribe((s, prev) => {
  if (s.token !== prev.token && !s.token) closeSocket();
});
