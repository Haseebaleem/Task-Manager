// Idempotent demo data: two demo users and the shared demo board.
// Runs on every start; recreates the board only when it is missing.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const PASSWORD = process.env.DEMO_PASSWORD || 'Demo12345';

const USERS = [
  { email: 'alice@demo.local', name: 'Alice Demo' },
  { email: 'bob@demo.local', name: 'Bob Demo' },
];

const COLUMNS = ['To Do', 'In Progress', 'Done'];
const CARDS = [
  // [column, title, description, author index]
  [0, 'Write release notes', 'Summarise the new features for the changelog.', 0],
  [0, 'Design the onboarding email', null, 1],
  [0, 'Add keyboard shortcuts', 'N for new card, / to search.', 0],
  [1, 'Real-time presence avatars', 'Show who is looking at the board right now.', 1],
  [1, 'Fix drag-and-drop on touch screens', null, 0],
  [2, 'Set up CI pipeline', 'Lint, build and test on every push.', 1],
  [2, 'Socket.io board rooms', 'Clients join board:<id> and receive card events.', 0],
];

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const users = [];
  for (const u of USERS) {
    users.push(
      await prisma.user.upsert({
        where: { email: u.email },
        update: {},
        create: { ...u, password: hash },
      })
    );
  }

  const existing = await prisma.board.findFirst({ where: { isDemo: true } });
  if (existing) {
    console.log('[seed] demo board exists');
    return;
  }

  const board = await prisma.board.create({
    data: {
      name: 'Shared demo board',
      isDemo: true,
      ownerId: users[0].id,
      columns: { create: COLUMNS.map((name, order) => ({ name, order })) },
    },
    include: { columns: { orderBy: { order: 'asc' } } },
  });

  const orderInColumn = [0, 0, 0];
  for (const [col, title, description, author] of CARDS) {
    const card = await prisma.card.create({
      data: {
        title,
        description,
        order: orderInColumn[col]++,
        columnId: board.columns[col].id,
        boardId: board.id,
        createdById: users[author].id,
      },
    });
    await prisma.activity.create({
      data: { type: 'CARD_CREATED', cardId: card.id, userId: users[author].id, metadata: { title, columnName: COLUMNS[col] } },
    });
    if (title === 'Real-time presence avatars') {
      await prisma.comment.create({
        data: { text: 'Open this board in a second browser as Bob to see it live.', cardId: card.id, authorId: users[0].id },
      });
    }
  }
  console.log('[seed] demo board created');
}

main()
  .catch((e) => {
    console.error('[seed] failed', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
