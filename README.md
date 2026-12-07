# Task-Manager

> Real-time Kanban boards for small teams. When one person drags a card, everyone on the board sees it move. Assign people, set due dates and priorities, keep a checklist, talk on the card with replies and @mentions, and see what moved and why: a card sent back to an earlier column needs a reason. Built with React 19, TypeScript, Socket.io, Express 5, PostgreSQL and Prisma 7.

[![Tests](https://img.shields.io/badge/Tests-57_passing-brightgreen?style=flat-square)]()
[![Node.js](https://img.shields.io/badge/Node.js-22.12+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Socket.io](https://img.shields.io/badge/Socket.io-4.8-010101?logo=socketdotio&logoColor=white)](https://socket.io/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 🔗 Live demo

**https://task-manager-web-gray.vercel.app**

The sign-in page has one-click demo buttons. **Team member** fills in Alice; press it again for Bob, Carol and Dan. **Admin** fills in the admin.

| Who | Email | Password |
|---|---|---|
| Team members | `alice@demo.local`, `bob@demo.local`, `carol@demo.local`, `dan@demo.local` | `Demo12345!` |
| Admin | `admin@demo.local` | `Admin12345!` |

To see the real-time part, sign in as Alice in one window and as Bob in a private window, open the same board and move a card. The three demo boards (Website relaunch, Mobile app v2, Spring campaign) reset once a day. You can also create your own free account: it starts with a welcome board. Every page opens with a short guided tour; the **?** button in the top bar replays it.

The API runs on Render's free plan, so the first request after a quiet spell can take up to a minute while it wakes up.

---

## ✨ Features

### Boards
- **Live for everyone**: card changes, moves, comments and board settings arrive over Socket.io; nothing is polled
- **Presence**: avatars of the teammates on the board, and a ring on the card each of them has open
- **Drag and drop** within and between columns with a mouse, touch (press and hold) or the keyboard, with an optimistic move that the server confirms
- **Moving back needs a reason** (quick picks or your own words); it goes into the card's history and to the people on the card
- Columns with **work-in-progress limits** and a **done column** (cards dropped there count as completed)
- **Filters**: search by title or card number (`WEB-12`), people, unassigned, labels, priority, overdue / this week / no date, plus "My cards"
- **Board or list view** (remembered per board), an **activity** feed, **archived** cards with restore
- Keyboard: `n` new card, `/` search, `Esc` closes the card panel
- Templates for new boards: simple, software sprint, content calendar, blank

### Cards
- A number per board (`WEB-12`), title, description, priority, due date, assignees, labels
- Checklist with progress, rename and delete
- Comments with **replies** and **@mentions** (a menu of board members as you type), edit and delete
- Per-card history and a shareable link (`?card=` in the address)

### People and roles
- Per board: **owner** (members, settings, delete), **editor** (cards, columns, labels), **viewer** (read only)
- Invite by email, change roles, remove people or leave a board; the last owner cannot leave
- **Notifications** for assignments, mentions, replies, comments on your cards, cards sent back and boards you were added to: live in the bell, with a full page and "mark all read"
- **Home dashboard**: your open, overdue, due-this-week and finished cards, team throughput over 14 days, your cards by priority, what is coming up and the latest activity
- **My tasks**: every card assigned to you across all boards, with filters kept in the address

### Admin
- Overview: people, weekly actives, boards, cards, sign-ups and actions per day
- People: search, suspend (open tabs are disconnected at once) and restore, make or remove admins; demo accounts are protected
- Inbox: messages from the public contact page
- Admins manage accounts, not content: they cannot open boards they are not members of

### Public site and account
- Home, about, contact, privacy and terms pages, and a 404 page
- Sign up, sign in, my account (name, avatar colour, password) and **delete my account** (boards pass to an editor; cards stay, shown as created by "Deleted user")
- Light and dark theme, phone layouts for every page, guided tours

---

## 💡 Design decisions

- **Ordering with fractional positions.** Each card has a float `position`; a drop takes the midpoint of its new neighbours, so a move is one row update. When two neighbours get too close the column is renumbered in the same transaction. The browser uses the same rule for its optimistic move, so the card does not jump when the server answers.
- **The server decides, the browser predicts.** A drag moves the card at once; the answer (or the socket echo) confirms it, and a refusal puts the board back.
- **Rooms by membership.** A socket joins `board:<id>` only after the server checks membership; removing someone from a board makes their sockets leave the room straight away. Notifications go to a per-user room.
- **Access errors say less to outsiders.** Non-members get 404 for a board (it might as well not exist); members without the role get 403.
- **The cache is safe to lose.** Dashboard and admin answers are cached in Redis (or in memory without Redis) and dropped on every write.
- **Due dates are calendar days**, stored as midnight UTC and read by their date, so a card due on the 24th shows the 24th in every time zone.

---

## 🛠️ Tech stack

| Layer | |
|---|---|
| Front end | React 19, TypeScript, Vite 7, Tailwind CSS 4, Base UI, TanStack Query, Zustand, React Hook Form + Zod, dnd-kit, Recharts, socket.io-client |
| Back end | Node.js 22, Express 5, TypeScript, Prisma 7 (`@prisma/adapter-pg`), Zod 4, Socket.io 4.8, ioredis, winston, helmet, express-rate-limit |
| Database | PostgreSQL |
| Tests | Vitest + Supertest + socket.io-client (back end), Vitest (front end), a Playwright end-to-end run |
| Hosting | Vercel (web), Render (API + Socket.io), Neon (PostgreSQL) |

---

## 🚀 Getting started

**Needs:** Node.js 22.12+ and PostgreSQL 14+ (Redis is optional).

```bash
git clone https://github.com/Haseebaleem/Task-Manager.git
cd Task-Manager

# API
cd backend
cp .env.example .env          # set DATABASE_URL, DATABASE_URL_TEST, JWT_SECRET (32+ characters), DEMO_MODE=true
npm install
npx prisma migrate deploy
npm run seed                  # demo accounts and boards
npm run dev                   # http://localhost:5000

# Web (second terminal)
cd ../frontend
cp .env.example .env          # VITE_API_URL=http://localhost:5000
npm install
npm run dev                   # http://localhost:5173
```

### Scripts

| Where | Command | What |
|---|---|---|
| backend | `npm run dev` | API with reload |
| backend | `npm test` | 48 API and socket tests (uses `DATABASE_URL_TEST`, which they wipe) |
| backend | `npm run build`, `npm run start:prod` | compile; migrate + seed + start |
| frontend | `npm run dev`, `npm run build` | Vite dev server, production build |
| frontend | `npm test` | 9 unit tests (due dates, board cache, filters, board keys) |
| frontend | `npm run lint`, `npx tsc -b` | ESLint, type check |

---

## 📡 API

Base path `/api/v1`, JSON, `Authorization: Bearer <token>` except the auth and public routes.

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET/PATCH/DELETE /auth/me`, `POST /auth/password` |
| Boards | `GET/POST /boards`, `GET/PATCH/DELETE /boards/:id`, `GET /boards/:id/archived`, `GET /boards/:id/activity` |
| Members | `POST /boards/:id/members`, `PATCH/DELETE /boards/:id/members/:userId` |
| Columns | `POST /boards/:id/columns`, `PATCH/DELETE /columns/:id`, `POST /columns/:id/move` |
| Labels | `POST /boards/:id/labels`, `PATCH/DELETE /labels/:id` |
| Cards | `POST /boards/:id/cards`, `GET/PATCH/DELETE /cards/:id`, `POST /cards/:id/move` (a reason is needed when moving back), `POST /cards/:id/archive`, `POST /cards/:id/restore`, `GET /cards/:id/activity` |
| Checklist | `POST /cards/:id/checklist`, `PATCH/DELETE /checklist/:id` |
| Comments | `GET/POST /cards/:id/comments`, `PATCH/DELETE /comments/:id` |
| Me | `GET /me/dashboard`, `GET /me/tasks`, `GET /notifications`, `POST /notifications/read` |
| Admin | `GET /admin/overview`, `GET /admin/users`, `PATCH /admin/users/:id`, `GET /admin/inquiries`, `PATCH/DELETE /admin/inquiries/:id` |
| Public | `POST /public/contact`, `GET /public/demo-accounts`, `GET /health` |

Socket events from the server: `card:upsert`, `card:remove`, `card:detail`, `board:changed`, `board:deleted`, `board:removed`, `presence`, `notification:new`, `demo:reset`. From the browser: `board:join`, `board:leave`, `card:viewing`.

---

## 📁 Project structure

```
backend/
  prisma/                 schema and migrations
  src/
    config/               env (validated), logger, prisma, redis
    middleware/           auth, validation, rate limits, errors
    validators/           Zod schemas per area
    routes/ controllers/  thin HTTP layer
    services/             access, board, card, activity, notification, me, auth, admin, demo…
    socket/               connection auth, rooms, presence, event helpers
  tests/                  auth, boards, cards, me, admin, socket
frontend/src/
  app/                    providers, router, guards
  layouts/                public site, sign-in, app shell
  features/
    boards/               board page, canvas, card panel, dialogs, hooks, cache helpers
    dashboard/ tasks/ notifications/ admin/ auth/ site/ tour/
  components/             ui (Base UI wrappers), common, charts, layout
  styles/                 design tokens (violet to magenta), utilities
```

---

## 🔐 Security

- Passwords hashed with bcrypt; 10+ characters with upper case, lower case and a digit
- Every request validated with Zod; board roles checked on the server for every route and socket event
- Rate limits on sign-in, sign-up and the contact form, and a honeypot field on the contact form
- Suspended accounts are refused on their next request and their open sockets are closed
- Helmet headers, CORS limited to the web origin, sign-in tokens that expire after 7 days

---

## 📄 License

MIT, see [LICENSE](LICENSE).

## 👤 Author

**Haseeb Aleem**, Senior Full Stack Developer & Team Lead
[LinkedIn](https://www.linkedin.com/in/haseeb-aleem-dev/) · [GitHub](https://github.com/Haseebaleem)
