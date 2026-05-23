require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth.routes');
const boardRoutes = require('./routes/board.routes');
const cardRoutes = require('./routes/card.routes');
const activityRoutes = require('./routes/activity.routes');
const commentRoutes = require('./routes/comment.routes');
const { notFound, errorHandler } = require('./middleware/error.middleware');
const { initSocket } = require('./socket/socketHandler');

const PORT = parseInt(process.env.PORT || '5000', 10);
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

const app = express();

app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

app.use('/api/auth', authRoutes);
app.use('/api/boards', boardRoutes);
app.use('/api/cards', cardRoutes);
app.use('/api', activityRoutes);
app.use('/api', commentRoutes);

app.use(notFound);
app.use(errorHandler);

const server = http.createServer(app);
initSocket(server, { frontendUrl: FRONTEND_URL });

server.listen(PORT, () => {
  console.log(`[realtime-task-manager] HTTP + Socket.io listening on http://localhost:${PORT}`);
  console.log(`[realtime-task-manager] CORS origin: ${FRONTEND_URL}`);
});

function shutdown(signal) {
  console.log(`[realtime-task-manager] ${signal} received, shutting down`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
