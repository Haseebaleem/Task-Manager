# Task-Manager

> Real-time collaborative kanban board with multi-user authentication, activity timelines, threaded comments, and a complete audit trail. Built with React, Socket.io, Node.js, Express, PostgreSQL, and Prisma — designed for teams that need accountability alongside collaboration.

[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Socket.io](https://img.shields.io/badge/Socket.io-4-010101?logo=socketdotio&logoColor=white)](https://socket.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.x-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 🎯 About

Task-Manager is a real-time collaborative kanban application designed around three principles: every team action is visible to all members instantly, every change is captured in an audit trail for accountability, and backward transitions (moving a task to an earlier column) require an explicit reason so teams can analyze workflow friction over time. The codebase demonstrates production patterns for real-time collaboration including transactional ordering algorithms, optimistic UI mutations with server-side authority, threaded comments with WebSocket fan-out, and Socket.io room-based isolation for multi-board support.

This isn't a kanban clone — it's a kanban built with the discipline of a real product, including the kind of audit and accountability features that distinguish team tools from individual ones.

---

## 🎬 Live demo

**https://task-manager-web-gray.vercel.app**

| Account | Email | Password |
|---|---|---|
| Alice | `alice@demo.local` | `Demo12345` |
| Bob | `bob@demo.local` | `Demo12345` |

Log in as Alice in one window and Bob in another (or a private window), open the **Shared demo board** in both and move, add or comment on a card: the other window updates instantly over Socket.io, and the presence badge shows who is online. The login page has one-click buttons for both accounts. The shared demo board is listed for every user and cannot be deleted.

The API runs on a free Render instance that sleeps when idle, so the first request can take up to a minute; the login page shows a notice while it wakes up.

**Hosting:** frontend on Vercel (static, SPA fallback), API + Socket.io on Render (`render.yaml`, Node web service: `npm run start:prod` applies migrations and the idempotent demo seed, then starts the server), PostgreSQL on Neon. Env: `DATABASE_URL` (direct URL), `JWT_ACCESS_SECRET` (32+ chars), `FRONTEND_URL` (CORS for HTTP and WebSocket); frontend `VITE_API_URL` and `VITE_SOCKET_URL`.

---

## ✨ Features

### Real-Time Collaboration
- ⚡ Live card updates across all connected clients (Socket.io rooms)
- 👥 Multi-user board membership with role-based permissions
- 🔔 Instant notifications for assignments, comments, and status changes
- 🟢 Presence indicators showing who's currently viewing a board

### Task Management
- 📋 Drag-and-drop card movement between columns
- 🏷️ Labels, priorities, due dates, and assignees per card
- 📎 Card detail view with description, checklists, and attachments
- 🔄 Backward transition modal — moving a card to an earlier column requires a documented reason

### Activity & Accountability
- 📜 Per-card activity timeline showing every change with actor + timestamp
- 💬 Threaded comments with real-time updates and edit history
- 🔍 Complete audit log capturing every mutation (created, updated, moved, deleted, commented)
- 📊 Board-level activity feed for team oversight

### Architecture
- 🔢 Sentinel-offset ordering algorithm — drag-and-drop reorders in O(1) per move without periodic renumbering
- 🔐 JWT authentication with role-based middleware
- 🗄️ PostgreSQL with Prisma ORM for type-safe queries
- 🧩 Transactional operations preventing race conditions during concurrent edits

---

## 💡 Design Decisions

### Why Socket.io over raw WebSockets

Raw WebSockets give you a bidirectional pipe and nothing else. For a real-time app you immediately need rooms (so a board update doesn't broadcast to every connected client), automatic reconnection (because mobile networks drop), backpressure handling, and a fallback transport for restrictive firewalls. Socket.io provides all of these as a library, with a well-documented API and a mature ecosystem. The slight overhead per message is worth the operational simplicity. Each board gets its own Socket.io room — clients join on board open, leave on close, and only receive events scoped to boards they have access to.

### Why sentinel-offset ordering instead of fractional indexing

The naive approach to ordering cards is `position: 1, 2, 3, 4...` — but then inserting between 2 and 3 requires renumbering everything below, which is expensive and races badly. Fractional indexing (use 2.5 between 2 and 3) avoids renumbering but accumulates floating-point precision loss after many inserts. The sentinel-offset approach used here uses large integer gaps (initial cards spaced 1024 apart) and rebalances only when consecutive cards have a gap of less than 2. Combined with a transactional `SELECT FOR UPDATE` on the affected column rows, concurrent drag operations produce deterministic outcomes without renumbering storms.

### Why backward transitions require a reason

Most kanban tools let you drag a card back to an earlier column silently. This loses critical workflow data — *why* did this revert happen? Was it a bug? Stakeholder feedback? Missing requirements? The backward-transition modal forces the user to type a reason (minimum length enforced) before the move completes. That reason becomes part of the audit log. Over months, teams can analyze backward-transition reasons to identify systemic workflow issues — maybe "missing acceptance criteria" appears in 30% of reverts, telling product managers exactly where to invest in better tickets.

### Why a full audit log, not just activity feed

Activity feeds are user-facing — they show "Haseeb moved Card X to Done." Audit logs are operations-facing — they capture *every* mutation including the previous and new values of each field, the actor's IP, the timestamp at microsecond precision, and the request ID. Activity feed entries are derived from audit log records but heavily filtered for display. The full audit log is what you query when investigating "what happened to this card on June 3rd at 2pm?" — and that question always comes up eventually in production.

### Why optimistic UI with server authority

Waiting for the server to confirm every drag operation feels sluggish — 200ms round-trip is perceptible. The frontend updates the UI immediately (optimistic mutation via TanStack Query), then waits for server confirmation. If the server rejects (e.g., another user moved the card concurrently), the UI rolls back to the previous state and shows a toast. Server is the source of truth, but the client doesn't wait for it for happy-path interactions. This is the same pattern Linear and Notion use.

### Why JWT instead of session cookies

Token-based auth scales horizontally without session affinity — any backend instance can validate any request. Sessions require sticky load balancing or a shared session store (Redis), adding operational complexity. For an API-first app with a React SPA, JWTs are the lower-friction choice. The trade-off is revocation difficulty, which is mitigated by short-lived access tokens (15m) and refresh token rotation.

---

## 🛠️ Tech Stack

### Backend
| Category | Technology |
|----------|------------|
| Runtime | Node.js 18+ |
| Framework | Express.js |
| Real-time | Socket.io 4 |
| Database | PostgreSQL 14+ |
| ORM | Prisma 6.x |
| Auth | JWT (jsonwebtoken) |
| Validation | Zod |
| Testing | Jest + supertest |

### Frontend
| Category | Technology |
|----------|------------|
| Framework | React 18 |
| Data Fetching | TanStack Query v5 |
| Real-time Client | socket.io-client |
| Drag & Drop | react-beautiful-dnd |
| Forms | React Hook Form + Zod |
| Notifications | react-hot-toast |

---

## 🏗️ Architecture

```
┌─────────────────┐         ┌─────────────────┐
│  React Client   │◄────────│  Express API    │
│  (Kanban UI +   │  REST   │  (port 5000)    │
│   Comments +    │────────►│  + JWT Auth     │
│   Activity)     │         │                 │
└────────┬────────┘         └────────┬────────┘
         │                           │
         │   WebSocket               │ Prisma
         │   (Socket.io)             ▼
         │                  ┌──────────────────┐
         └─────────────────►│   PostgreSQL     │
            Board rooms     │   8 models       │
            Card events     │   + indexes      │
            Comment events  └──────────────────┘
```

**Real-time event flow:**
1. User drags Card A from "In Progress" to "Done"
2. Frontend optimistically updates UI + sends mutation via REST
3. Backend opens transaction, applies sentinel-offset reordering, creates activity + audit log entries
4. Backend emits `card:moved` event to the Socket.io room for this board
5. All other connected clients in the room receive the event, update their UI
6. If the original user's mutation fails, frontend rolls back optimistic update

---

## 📋 Prerequisites

- **Node.js** 18 or higher
- **PostgreSQL** 14 or higher
- **npm** 9+

---

## 🚀 Getting Started

### Clone

```bash
git clone https://github.com/Haseebaleem/Task-Manager.git
cd Task-Manager
```

### Backend setup

```bash
cd backend
npm install

# Configure environment
cp .env.example .env
# Edit .env with PostgreSQL credentials and JWT secret

# Create database
psql -U postgres -c "CREATE DATABASE task_manager;"

# Run migrations
npx prisma migrate dev

# Start backend (port 5000)
npm run dev
```

### Frontend setup

In a new terminal:

```bash
cd frontend
npm install

# Configure environment
cp .env.example .env

# Start frontend (port 3000)
npm start
```

Open `http://localhost:3000` and register your first account. The first user gets a default workspace; create a board to start adding cards.

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Authenticate, returns JWT |
| GET | `/api/auth/me` | Current user profile |

### Boards
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/boards` | List user's boards |
| POST | `/api/boards` | Create board |
| GET | `/api/boards/:id` | Board with columns and cards |
| PATCH | `/api/boards/:id` | Update board |
| DELETE | `/api/boards/:id` | Delete board |

### Cards
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/boards/:id/cards` | Create card in column |
| PATCH | `/api/cards/:id` | Update card fields |
| POST | `/api/cards/:id/move` | Move card (includes reason if backward) |
| DELETE | `/api/cards/:id` | Delete card |

### Comments
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/cards/:id/comments` | List comments |
| POST | `/api/cards/:id/comments` | Add comment |
| PATCH | `/api/comments/:id` | Edit comment |
| DELETE | `/api/comments/:id` | Delete comment |

### Activity & Audit
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/cards/:id/activity` | Card-specific activity timeline |
| GET | `/api/boards/:id/audit` | Board audit log (admins only) |

### WebSocket Events
| Event | Direction | Payload |
|-------|-----------|---------|
| `board:join` | Client → Server | `{ boardId }` |
| `card:created` | Server → Clients | `{ card }` |
| `card:moved` | Server → Clients | `{ cardId, from, to, reason? }` |
| `card:updated` | Server → Clients | `{ card }` |
| `comment:added` | Server → Clients | `{ comment }` |

---

## 📁 Project Structure

```
Task-Manager/
├── backend/
│   ├── src/
│   │   ├── config/         # Prisma singleton, Socket.io setup
│   │   ├── controllers/    # Auth, boards, cards, comments, activity
│   │   ├── middleware/     # Auth, role, error, validation
│   │   ├── routes/
│   │   ├── services/       # Card ordering, audit logging
│   │   ├── sockets/        # Socket.io event handlers
│   │   ├── utils/
│   │   ├── validators/     # Zod schemas
│   │   └── index.js
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── tests/
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── board/      # BoardView, Column, Card
│   │   │   ├── card/       # CardModal with tabbed interface
│   │   │   ├── comments/   # CommentsTab
│   │   │   └── activity/   # ActivityTab
│   │   ├── hooks/          # useSocket, useBoard, useCards
│   │   ├── stores/         # Zustand stores
│   │   ├── pages/
│   │   └── App.js
│   └── package.json
├── .gitignore
├── LICENSE
└── README.md
```

---

## 🔐 Security Practices

- JWT tokens with strong secret (loaded from env, never committed)
- bcrypt password hashing (10 rounds) — never plain text
- Socket.io connections authenticated with JWT — connection rejected if token invalid
- Board membership verified before allowing room join (preventing unauthorized event subscription)
- Role-based card permissions (owner can delete, members can edit, viewers read-only)
- All mutations logged in audit table with actor ID and timestamp
- Comment edits preserve original (creates new version, doesn't overwrite)
- Prisma's parameterized queries prevent SQL injection
- CORS configured to frontend origin only
- `.env` gitignored, `.env.example` committed with placeholders

---

## 🧪 Testing

Integration tests cover authentication, board CRUD, card operations with concurrent ordering, comment lifecycle, audit log generation, and Socket.io event emission:

```bash
cd backend
npm test
```

**Coverage:** 38 test assertions across authentication flows, board management, card ordering with concurrent updates, comment threading, activity feed generation, and WebSocket event delivery.

---

## 🗺️ Roadmap

### Collaboration
- [ ] @mentions in comments with notifications
- [ ] Card watchers — get notified of changes to specific cards
- [ ] Card linking (depends-on, related-to)
- [ ] Subtask checklists with completion tracking

### Workflow
- [ ] Custom column workflows per board (not just default 3 columns)
- [ ] WIP limits per column with visual warnings
- [ ] Automation rules (auto-move on label, auto-assign on creation)
- [ ] Recurring cards for repeating tasks

### Analytics
- [ ] Cycle time and lead time charts
- [ ] Backward-transition reason analysis (what's blocking your team?)
- [ ] Burn-down charts for time-boxed work
- [ ] Per-member workload visibility

### Integrations
- [ ] Slack notifications on board events
- [ ] Email digest for daily activity
- [ ] Webhook system for external integrations
- [ ] iCal feed for cards with due dates

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file. Use it as a reference, starting point, or learning resource.

---

## 👤 Author

**Haseeb Aleem**
Senior Full Stack Developer & Team Lead

- 💼 **LinkedIn:** [linkedin.com/in/haseeb-aleem-dev](https://www.linkedin.com/in/haseeb-aleem-dev/)
- 💻 **GitHub:** [github.com/Haseebaleem](https://github.com/Haseebaleem)
- 📧 **Email:** haseebaleem2802@gmail.com
- 📍 **Location:** Riyadh, Saudi Arabia

---

⭐ If you found this project useful, consider giving it a star.
