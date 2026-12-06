require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const authRoutes = require('./routes/auth.routes');
const boardRoutes = require('./routes/board.routes');
const cardRoutes = require('./routes/card.routes');
const activityRoutes = require('./routes/activity.routes');
const commentRoutes = require('./routes/comment.routes');
const { notFound, errorHandler } = require('./middleware/error.middleware');
const { initSocket } = require('./socket/socketHandler');

if (process.env.NODE_ENV === 'production' && (process.env.JWT_ACCESS_SECRET || '').length < 32) {
  throw new Error('JWT_ACCESS_SECRET must be set (32+ characters) in production');
}

const PORT = parseInt(process.env.PORT || '5000', 10);
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

const app = express();

// Behind Render's proxy: req.ip is the client, so the rate limit is per visitor.
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT) || 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts, please try again in 15 minutes' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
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
