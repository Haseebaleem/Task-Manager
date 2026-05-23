# Realtime Task Manager

A Trello-style kanban board where multiple users collaborate on the same board in real time. When one user moves, adds, edits, or deletes a card, every other user connected to the board sees the change instantly over WebSockets — no refresh required.

Built as a portfolio reference for a production-grade real-time stack: Express + Socket.io + Prisma on the backend, React + dnd-kit + Zustand on the frontend.

---

## ✨ Features

- ⚡ **Real-time collaboration** — card create / update / move / delete events broadcast to every client in the board's Socket.io room
- 🎯 **Drag-and-drop kanban interface** — powered by `@dnd-kit`, with cross-column and within-column reordering
- 📜 **Per-card activity log** — every meaningful action (create, rename, move, comment, delete) is recorded and visible as a real-time timeline on each card
- ⬅️ **Smart backward-transition reasons** — moving a card to an earlier column (e.g. Done → In Progress) requires a written reason that gets stored in the activity log and broadcast to the whole team
- 💬 **Real-time comments** — each card has a comment thread that syncs instantly across all connected clients via WebSockets
- 👥 **Multi-user board sharing** — any authenticated user can join any board by ID (public-by-link, like a Trello invite link)
- 🔐 **JWT authentication** — protects every REST endpoint and Socket.io connection
- 🟢 **Live online presence** — each board view shows "N users online" updated on join/leave/disconnect
- 🔔 **Smart toast notifications** — get notified when teammates comment on cards or regress a card with a reason (skipping your own actions)
- 🗃️ **PostgreSQL persistence** — Prisma-managed schema with cascade deletes and per-column ordering constraints
- ✅ **Server-side validation** — Zod schemas on every write, generic auth error messages, bcrypt-hashed passwords

---

## 🛠️ Tech Stack

### Backend

| Layer            | Choice                              |
| ---------------- | ----------------------------------- |
| Runtime          | Node.js 18+                         |
| HTTP framework   | Express 4                           |
| Realtime         | Socket.io 4                         |
| Database         | PostgreSQL 13+                      |
| ORM              | Prisma 6 (v7 intentionally avoided) |
| Auth             | `jsonwebtoken` + `bcryptjs`         |
| Validation       | Zod                                 |
| Process / config | `dotenv`, `cors`, `nodemon`         |

### Frontend

| Layer             | Choice                                  |
| ----------------- | --------------------------------------- |
| Framework         | React 18                                |
| Build tool        | Vite                                    |
| Styling           | Tailwind CSS 3                          |
| Drag-and-drop     | `@dnd-kit/core` + `@dnd-kit/sortable`   |
| Realtime client   | `socket.io-client`                      |
| HTTP client       | Axios (with auth interceptor)           |
| Routing           | React Router v6                         |
| State management  | Zustand (with `persist` for auth)       |
| Toasts / feedback | `react-hot-toast`                       |
| Icons             | `lucide-react`                          |

---

## 🏗️ Architecture

```
┌──────────────────────┐     REST (axios)     ┌───────────────────────────┐     ┌──────────────┐
│                      │ ───────────────────► │                           │     │              │
│  React + Vite        │                      │  Express + Socket.io      │ ──► │ PostgreSQL   │
│  (Tailwind, dnd-kit, │ ◄─────────────────── │  (Prisma, JWT, Zod)       │     │ (Prisma)     │
│   Zustand, Router)   │   WebSocket events   │                           │     │              │
│                      │ ◄──────────────────► │  board:{id} rooms         │     │              │
└──────────────────────┘                      └───────────────────────────┘     └──────────────┘
        ▲                                                  │
        │              broadcast to room                   │
        └──────────────────────────────────────────────────┘
```

**Flow:** A client makes a REST mutation (e.g. `PATCH /api/cards/:id`) → the server updates Postgres → the server broadcasts the corresponding Socket.io event (e.g. `card:moved`) to every other client in the board's room → those clients update their Zustand store, and React re-renders.

---

## 📋 Prerequisites

- **Node.js** 18 or newer
- **PostgreSQL** 13 or newer (running locally or reachable via `DATABASE_URL`)
- **npm** 9+

---

## 🚀 Getting Started

### Backend Setup

```bash
cd backend
npm install
cp .env.example .env             # edit credentials if needed
createdb realtime_task_manager   # or: psql -c "CREATE DATABASE realtime_task_manager;"
npx prisma migrate dev           # applies the schema
npm run dev                      # http://localhost:5000
```

The backend serves both REST (`/api/*`) and the Socket.io endpoint on port **5000** by default.

### Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev                      # http://localhost:5173
```

Then open http://localhost:5173 in two browsers (regular + incognito), register two users, create a board with one, copy the URL, paste it in the other browser, and watch real-time updates fly.

---

## 📡 API Endpoints

All endpoints under `/api/*` are JSON. Authenticated endpoints require an `Authorization: Bearer <jwt>` header.

| Method   | Endpoint                  | Description                                    | Auth |
| -------- | ------------------------- | ---------------------------------------------- | :--: |
| `POST`   | `/api/auth/register`      | Register a new user, returns `{ user, token }` |  ❌  |
| `POST`   | `/api/auth/login`         | Log in, returns `{ user, token }`              |  ❌  |
| `GET`    | `/api/auth/me`            | Get the current authenticated user             |  ✅  |
| `POST`   | `/api/boards`             | Create a new board (auto-creates 3 columns)    |  ✅  |
| `GET`    | `/api/boards`             | List the current user's owned boards           |  ✅  |
| `GET`    | `/api/boards/:id`         | Get a board with all columns + cards           |  ✅  |
| `DELETE` | `/api/boards/:id`         | Delete a board (owner only)                    |  ✅  |
| `POST`   | `/api/boards/:id/cards`   | Create a card in a column                      |  ✅  |
| `PATCH`  | `/api/cards/:id`          | Update title, description, column, and/or order. Backward column moves require a `reason` (3–500 chars); missing reason returns `400` with `code: "REASON_REQUIRED"`. |  ✅  |
| `DELETE` | `/api/cards/:id`          | Delete a card                                  |  ✅  |
| `GET`    | `/api/cards/:id/activities` | Latest 50 activity entries for a card (newest first) |  ✅  |
| `GET`    | `/api/cards/:id/comments` | All comments on a card (chronological)         |  ✅  |
| `POST`   | `/api/cards/:id/comments` | Add a comment (any authenticated user)         |  ✅  |
| `DELETE` | `/api/comments/:id`       | Delete a comment (author only, returns `403` otherwise) |  ✅  |
| `GET`    | `/health`                 | Health check (returns `{ status, uptime }`)    |  ❌  |

---

## 🔌 Socket Events

The Socket.io connection requires a JWT in the `auth` handshake object:

```js
const socket = io(SOCKET_URL, { auth: { token } });
```

Each board has its own Socket.io room named `board:{boardId}`. Clients join via `board:join` and the server broadcasts mutations to the room.

### Client → Server

| Event          | Payload          | Description                       |
| -------------- | ---------------- | --------------------------------- |
| `board:join`   | `{ boardId }`    | Join a board's room               |
| `board:leave`  | `{ boardId }`    | Leave a board's room              |

### Server → Client (broadcast to room)

| Event             | Payload                                                  | Description                                        |
| ----------------- | -------------------------------------------------------- | -------------------------------------------------- |
| `board:presence`  | `{ boardId, count, users: [{id, email}] }`               | Sent on join/leave/disconnect                      |
| `card:created`    | `{ card }`                                               | Card added                                         |
| `card:updated`    | `{ card }`                                               | Card title or description changed                  |
| `card:moved`      | `{ cardId, newColumnId, newOrder, card }`                | Card moved across columns or reordered             |
| `card:deleted`    | `{ cardId, columnId, deletedBy, title }`                 | Card removed (payload lets viewers reacting to a card show "X deleted Y") |
| `activity:created`| `{ activity }`                                           | Any new activity entry — card create, rename, description change, move, backward move (with reason), comment add or delete |
| `comment:created` | `{ comment, cardTitle }`                                 | New comment posted on a card                       |
| `comment:deleted` | `{ commentId, cardId }`                                  | Comment removed by its author                      |

---

## 🎬 Demo

> 📹 Demo GIF coming soon.

In the meantime, the easiest way to see real-time in action:

1. `npm run dev` in `backend/`, `npm run dev` in `frontend/`
2. Open http://localhost:5173 in your main browser, register **User A**
3. Open http://localhost:5173 in an incognito window, register **User B**
4. User A creates a board → copies the URL → pastes into User B's address bar
5. Drag a card across columns from User A → User B sees it move instantly. The header on both tabs shows `2 users online`.
6. **Try the new collaboration features:**
   - User A drags a card from **Done → In Progress** — a modal asks for a reason ("Bug found, needs rework"). On submit, User B gets a toast: `⬅️ Alice moved a card back: Bug found, needs rework`.
   - User B opens the same card → switches to the **Activity** tab — sees the move with the reason highlighted in red, plus every prior change as a timeline.
   - User B switches to the **Comments** tab and posts "I can help with this". User A's open modal updates in real time, and the Activity tab gains a new `COMMENT_ADDED` entry. If User A's modal is closed, they get a `💬 Bob commented on …` toast instead.

---

## 🔐 Security Practices

- **Password hashing** — `bcryptjs` with 10 salt rounds, never returned in responses
- **JWT verification** — verified on every protected REST request and on every Socket.io handshake (sockets without a valid token are rejected during the handshake middleware)
- **Input validation** — every write endpoint runs through a Zod schema (`req.body` / `req.params` / `req.query`)
- **Generic auth errors** — login failures return `"Invalid email or password"` without revealing whether the email exists
- **CORS** — restricted to the configured `FRONTEND_URL`
- **Centralized error handler** — internal errors are logged server-side but never leaked to the client (500s return a generic message)
- **Cascade deletes** — deleting a board removes its columns and cards atomically via Prisma `onDelete: Cascade`
- **Unique ordering constraints** — `@@unique([columnId, order])` on cards (and `@@unique([boardId, order])` on columns) prevents duplicate positions; reorders are wrapped in transactions that use a sentinel offset to satisfy the constraint mid-flight
- **Transactional activity logging** — every card mutation and the activities it generates are written inside a single `prisma.$transaction`. If the mutation rolls back, the activity rows roll back too — there is never a logged event for work that didn't happen
- **Backward-transition gating** — moving a card to an earlier column requires a `reason` (3–500 chars). The check uses the source column's `order` from the DB, not user-supplied state, so a malicious client can't bypass it by lying about the source column

> **Permissions note:** any authenticated user can currently join and edit any board by ID — this is intentional for the realtime demo to work over a shared link. Proper per-board ACLs are on the roadmap.

---

## 🗺️ Roadmap

- [x] Per-card activity log
- [x] Real-time comments
- [x] Required reason on backward column transitions
- [ ] Card assignments to users
- [ ] Due dates and reminders
- [ ] File attachments
- [ ] @mentions in comments + notifications
- [ ] Activity pagination beyond the latest 50
- [ ] Board-level activity log (across cards)
- [ ] Proper board sharing / per-board permissions
- [ ] Mobile-responsive design
- [ ] Custom columns (add / rename / reorder)

---

## 📁 Project Structure

```
Task-Manager/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   ├── config/         # Prisma client
│   │   ├── controllers/    # auth / board / card
│   │   ├── middleware/     # auth, validate, error
│   │   ├── routes/         # express routers
│   │   ├── socket/         # socket.io handler with JWT + rooms
│   │   ├── utils/          # password + jwt helpers
│   │   ├── validators/     # Zod schemas
│   │   └── index.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/            # axios instance + per-resource clients
│   │   ├── components/
│   │   │   ├── Board/
│   │   │   │   ├── Board.jsx, Column.jsx, Card.jsx, AddCardForm.jsx
│   │   │   │   ├── BackwardTransitionModal.jsx   # reason prompt on regressive drops
│   │   │   │   └── CardModal/                    # tabbed card modal
│   │   │   │       ├── CardModal.jsx
│   │   │   │       ├── DetailsTab.jsx
│   │   │   │       ├── ActivityTab.jsx
│   │   │   │       └── CommentsTab.jsx
│   │   │   ├── Layout/     # Navbar, ProtectedRoute
│   │   │   └── UI/         # Button, Input, Modal
│   │   ├── hooks/          # useBoardSocket + BoardSocketContext
│   │   ├── pages/          # Login, Register, Dashboard, BoardView
│   │   ├── stores/         # zustand auth + board stores
│   │   ├── utils/          # transition + relative-time helpers
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
├── .gitignore
├── LICENSE
└── README.md
```

---

## 📄 License

[MIT](./LICENSE) © 2026 Haseeb Aleem

---

## 👤 Author

**Haseeb Aleem** — Senior Full Stack Developer & Team Lead

- 🌐 LinkedIn: [linkedin.com/in/haseeb-aleem-dev](https://www.linkedin.com/in/haseeb-aleem-dev/)
- 💻 GitHub: [github.com/Haseebaleem](https://github.com/Haseebaleem)
- 📧 Email: [haseebaleem2802@gmail.com](mailto:haseebaleem2802@gmail.com)
- 📦 Repo: [github.com/Haseebaleem/Task-Manager](https://github.com/Haseebaleem/Task-Manager)
