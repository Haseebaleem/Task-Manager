import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuthStore } from '../stores/auth.store';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

// Manages a single socket connection per boardId for the lifetime of the BoardView.
// The connection is established with the current JWT from auth store, joins the board
// room on connect, and rebinds event listeners on every render so handlers stay fresh.
export function useBoardSocket(boardId, handlers) {
  const socketRef = useRef(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!boardId || !token) return undefined;

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
    });
    socketRef.current = socket;

    const safeCall = (key, payload) => {
      const fn = handlersRef.current?.[key];
      if (typeof fn === 'function') fn(payload);
    };

    socket.on('connect', () => {
      socket.emit('board:join', { boardId });
      safeCall('onConnect', null);
    });
    socket.on('connect_error', (err) => safeCall('onError', err));
    socket.on('disconnect', () => safeCall('onDisconnect', null));
    socket.on('board:presence', (p) => safeCall('onPresence', p));
    socket.on('card:created', (p) => safeCall('onCardCreated', p));
    socket.on('card:updated', (p) => safeCall('onCardUpdated', p));
    socket.on('card:moved', (p) => safeCall('onCardMoved', p));
    socket.on('card:deleted', (p) => safeCall('onCardDeleted', p));

    return () => {
      socket.emit('board:leave', { boardId });
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [boardId, token]);

  return socketRef;
}
