import { useEffect, useRef, useState, createContext, useContext } from 'react';
import { io } from 'socket.io-client';
import { useAuthStore } from '../stores/auth.store';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

// Manages a single socket connection per boardId for the lifetime of the BoardView.
// Returns the live socket via state so consumers (and the BoardSocketContext) re-run
// their effects once the socket exists and again when it reconnects.
export function useBoardSocket(boardId, handlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const [socket, setSocket] = useState(null);
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!boardId || !token) return undefined;

    const sock = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
    });

    const safeCall = (key, payload) => {
      const fn = handlersRef.current?.[key];
      if (typeof fn === 'function') fn(payload);
    };

    sock.on('connect', () => {
      sock.emit('board:join', { boardId });
      safeCall('onConnect', null);
    });
    sock.on('connect_error', (err) => safeCall('onError', err));
    sock.on('disconnect', () => safeCall('onDisconnect', null));
    sock.on('board:presence', (p) => safeCall('onPresence', p));
    sock.on('card:created', (p) => safeCall('onCardCreated', p));
    sock.on('card:updated', (p) => safeCall('onCardUpdated', p));
    sock.on('card:moved', (p) => safeCall('onCardMoved', p));
    sock.on('card:deleted', (p) => safeCall('onCardDeleted', p));
    sock.on('activity:created', (p) => safeCall('onActivityCreated', p));
    sock.on('comment:created', (p) => safeCall('onCommentCreated', p));
    sock.on('comment:deleted', (p) => safeCall('onCommentDeleted', p));

    setSocket(sock);

    return () => {
      sock.emit('board:leave', { boardId });
      sock.removeAllListeners();
      sock.disconnect();
      setSocket(null);
    };
  }, [boardId, token]);

  return socket;
}

export const BoardSocketContext = createContext(null);

export function useBoardSocketInstance() {
  return useContext(BoardSocketContext);
}
