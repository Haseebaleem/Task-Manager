import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { Role } from "../generated/prisma/client.js";
import { addDays } from "../utils/dates.js";
import { buildBoard, type BoardSpec } from "./board-builder.js";

/** Sign-in details shown on the login page; each click there fills the next account of a role. */
export const DEMO_ACCOUNTS = [
  { email: "alice@demo.local", password: "Demo12345!", name: "Alice Johnson", avatarHue: 275, role: Role.USER },
  { email: "bob@demo.local", password: "Demo12345!", name: "Bob Smith", avatarHue: 210, role: Role.USER },
  { email: "carol@demo.local", password: "Demo12345!", name: "Carol Diaz", avatarHue: 335, role: Role.USER },
  { email: "dan@demo.local", password: "Demo12345!", name: "Dan Wright", avatarHue: 150, role: Role.USER },
  { email: "admin@demo.local", password: "Admin12345!", name: "Sam Admin", avatarHue: 30, role: Role.ADMIN },
] as const;

export const isDemoAccount = (email: string) => DEMO_ACCOUNTS.some((a) => a.email === email);

/** Demo accounts exist with their known password and details. */
async function ensureAccounts(resetPasswords: boolean) {
  const users = [];
  for (const a of DEMO_ACCOUNTS) {
    const existing = await prisma.user.findUnique({ where: { email: a.email } });
    if (!existing) {
      users.push(await prisma.user.create({ data: { email: a.email, name: a.name, avatarHue: a.avatarHue, role: a.role, password: await bcrypt.hash(a.password, env.BCRYPT_ROUNDS) } }));
    } else {
      users.push(
        await prisma.user.update({
          where: { id: existing.id },
          data: { suspended: false, role: a.role, name: a.name, avatarHue: a.avatarHue, ...(resetPasswords ? { password: await bcrypt.hash(a.password, env.BCRYPT_ROUNDS) } : {}) },
        }),
      );
    }
  }
  return users;
}

const A = 0, B = 1, C = 2, D = 3;

/** The three shared boards, with two weeks of history. Dates are relative to today. */
function demoBoards(users: string[]): BoardSpec[] {
  return [
    {
      name: "Website relaunch",
      description: "New marketing site and docs: design, build and launch by the end of the month.",
      color: "violet",
      key: "WEB",
      isDemo: true,
      ago: 20,
      columns: [{ name: "Backlog" }, { name: "To do" }, { name: "In progress", wipLimit: 3 }, { name: "Review", wipLimit: 2 }, { name: "Done", isDone: true }],
      labels: [["Frontend", "sky"], ["Backend", "green"], ["Design", "pink"], ["Bug", "red"], ["Content", "amber"]],
      users,
      people: [[A, "OWNER"], [B, "EDITOR"], [C, "EDITOR"], [D, "VIEWER"]],
      cards: [
        { col: 0, by: A, ago: 12, title: "Dark mode for the docs", labels: ["Frontend", "Design"], priority: "LOW", desc: "Follow the system setting, with a toggle in the header." },
        { col: 0, by: C, ago: 9, title: "Customer logos section", labels: ["Design", "Content"], comments: [{ by: A, ago: 8, text: "We need permission from each customer first. Carol, can you ask sales?", replies: [{ by: C, ago: 7.5, text: "Asked. Five have said yes so far." }] }] },
        { col: 0, by: B, ago: 6, title: "Search across docs pages", labels: ["Frontend", "Backend"], priority: "MEDIUM" },
        { col: 1, by: A, ago: 10, title: "Pricing page copy", labels: ["Content"], priority: "HIGH", due: 2, assignees: [C], desc: "Three plans, a comparison table and an FAQ. Keep it short.", checklist: [["First draft", true], ["Review with Alice", false], ["Final numbers from finance", false]] },
        { col: 1, by: B, ago: 7, title: "Contact form spam protection", labels: ["Backend"], priority: "MEDIUM", due: 5, assignees: [B] },
        { col: 1, by: A, ago: 4, title: "Fix broken links in the footer", labels: ["Bug"], priority: "URGENT", due: -1, assignees: [B], comments: [{ by: D, ago: 3, text: "The Careers and Status links both 404." }] },
        { col: 2, by: A, ago: 11, title: "Hero section with product video", labels: ["Frontend", "Design"], priority: "HIGH", due: 1, assignees: [A, C], checklist: [["Record the video", true], ["Compress to under 4 MB", true], ["Poster image for slow connections", false]], comments: [{ by: C, ago: 2, text: "Video is uploaded. The autoplay version has no sound, as agreed." }] },
        { col: 2, by: B, ago: 8, title: "Move docs to the new framework", labels: ["Frontend"], priority: "MEDIUM", due: 4, assignees: [B], movedBack: [A, "Search broke on the staging site; back to In progress until it works again."] },
        { col: 3, by: C, ago: 9, title: "New illustrations for features", labels: ["Design"], priority: "MEDIUM", due: 0, assignees: [C], comments: [{ by: A, ago: 1, text: "These look great. One note: the second one is a bit dark in light mode.", replies: [{ by: C, ago: 0.8, text: "Lightened it. Updated files are attached in Figma." }] }] },
        { col: 3, by: B, ago: 5, title: "Sitemap and robots.txt", labels: ["Backend"], priority: "LOW", assignees: [B] },
        { col: 4, by: A, ago: 19, doneAgo: 13, title: "Agree on the site map", labels: ["Content"], assignees: [A] },
        { col: 4, by: C, ago: 18, doneAgo: 11, title: "Design system: colours and type", labels: ["Design"], assignees: [C] },
        { col: 4, by: B, ago: 16, doneAgo: 9, title: "Set up hosting and preview deploys", labels: ["Backend"], assignees: [B] },
        { col: 4, by: A, ago: 14, doneAgo: 6, title: "Navigation and footer", labels: ["Frontend"], assignees: [B, C] },
        { col: 4, by: B, ago: 10, doneAgo: 3, title: "Analytics without cookies", labels: ["Backend"], assignees: [B] },
        { col: 4, by: C, ago: 6, doneAgo: 1, title: "About page", labels: ["Content", "Frontend"], assignees: [C] },
      ],
    },
    {
      name: "Mobile app v2",
      description: "Offline mode, a faster start and the new onboarding.",
      color: "sky",
      key: "APP",
      isDemo: true,
      ago: 16,
      columns: [{ name: "To do" }, { name: "In progress", wipLimit: 3 }, { name: "QA" }, { name: "Shipped", isDone: true }],
      labels: [["iOS", "slate"], ["Android", "green"], ["API", "violet"], ["Bug", "red"], ["UX", "pink"]],
      users,
      people: [[B, "OWNER"], [A, "EDITOR"], [D, "EDITOR"]],
      cards: [
        { col: 0, by: B, ago: 7, title: "Push notification settings screen", labels: ["UX"], priority: "MEDIUM", due: 6, assignees: [D] },
        { col: 0, by: D, ago: 5, title: "Crash on Android 12 when rotating", labels: ["Android", "Bug"], priority: "HIGH", due: 1, assignees: [D], comments: [{ by: A, ago: 4, text: "Can you reproduce it on the emulator? I only see it on a real Pixel 5." }] },
        { col: 0, by: A, ago: 3, title: "Accessibility pass on forms", labels: ["UX"], priority: "LOW" },
        { col: 1, by: B, ago: 9, title: "Offline mode: queue writes", labels: ["API"], priority: "URGENT", due: 3, assignees: [B, A], checklist: [["Local queue", true], ["Retry with backoff", true], ["Conflict screen", false], ["Tests", false]] },
        { col: 1, by: A, ago: 6, title: "Faster cold start", labels: ["iOS", "Android"], priority: "HIGH", due: 7, assignees: [A], desc: "Goal: under 1.5 s on a mid-range phone. Lazy-load the charts." },
        { col: 2, by: D, ago: 8, title: "New onboarding flow", labels: ["UX"], priority: "MEDIUM", due: -2, assignees: [D, B], movedBack: [B, "The skip button overlaps the text on small phones."] },
        { col: 2, by: B, ago: 6, title: "Sign in with passkeys", labels: ["iOS", "API"], priority: "HIGH", due: 2, assignees: [B] },
        { col: 3, by: B, ago: 15, doneAgo: 12, title: "Upgrade to the new navigation library", labels: ["iOS", "Android"], assignees: [B] },
        { col: 3, by: A, ago: 13, doneAgo: 8, title: "Image cache", labels: ["API"], assignees: [A] },
        { col: 3, by: D, ago: 11, doneAgo: 5, title: "Fix login on slow networks", labels: ["Bug"], assignees: [D] },
        { col: 3, by: B, ago: 7, doneAgo: 2, title: "App icon refresh", labels: ["UX"], assignees: [A] },
        { col: 3, by: D, ago: 4, doneAgo: 0.5, title: "Release notes for 2.0 beta", assignees: [D] },
      ],
    },
    {
      name: "Spring campaign",
      description: "Blog, social and email for the spring launch.",
      color: "rose",
      key: "MKT",
      isDemo: true,
      ago: 14,
      columns: [{ name: "Ideas" }, { name: "Writing", wipLimit: 3 }, { name: "Editing" }, { name: "Scheduled" }, { name: "Published", isDone: true }],
      labels: [["Blog", "violet"], ["Social", "pink"], ["Video", "orange"], ["Email", "amber"]],
      users,
      people: [[C, "OWNER"], [A, "EDITOR"], [B, "EDITOR"], [D, "VIEWER"]],
      cards: [
        { col: 0, by: A, ago: 6, title: "Customer story: a team of five", labels: ["Blog"] },
        { col: 0, by: A, ago: 4, title: "Behind the scenes video", labels: ["Video"], priority: "LOW" },
        { col: 1, by: A, ago: 8, title: "Launch blog post", labels: ["Blog"], priority: "HIGH", due: 3, assignees: [A, B], checklist: [["Outline", true], ["Draft", true], ["Screenshots", false]] },
        { col: 1, by: A, ago: 5, title: "Email to existing customers", labels: ["Email"], priority: "MEDIUM", due: 4, assignees: [B] },
        { col: 2, by: B, ago: 7, title: "Social posts for launch week", labels: ["Social"], priority: "MEDIUM", due: 1, assignees: [A], comments: [{ by: C, ago: 1, text: "Looks good. Can we add one post for LinkedIn?", replies: [{ by: A, ago: 0.5, text: "Added it as the last one in the doc." }] }] },
        { col: 3, by: A, ago: 9, title: "Teaser video", labels: ["Video", "Social"], due: 2, assignees: [A] },
        { col: 4, by: A, ago: 13, doneAgo: 10, title: "Campaign plan and dates", assignees: [A] },
        { col: 4, by: B, ago: 12, doneAgo: 7, title: "Landing page draft", labels: ["Blog"], assignees: [B] },
        { col: 4, by: A, ago: 9, doneAgo: 4, title: "Newsletter: what is coming", labels: ["Email"], assignees: [A] },
        { col: 4, by: B, ago: 5, doneAgo: 1.5, title: "Poll on social: favourite feature", labels: ["Social"], assignees: [B] },
      ],
    },
  ];
}

/** Idempotent: demo accounts and boards (boards only when missing). Run on every start. */
export async function seedDemo() {
  const users = await ensureAccounts(false);
  const people = users.filter((u) => u.role === Role.USER).map((u) => u.id);
  const existing = await prisma.board.count({ where: { isDemo: true } });
  if (existing) return { created: 0 };
  for (const spec of demoBoards(people)) await buildBoard(spec);
  await prisma.appSetting.upsert({ where: { key: "demo.lastRefresh" }, update: { value: new Date().toISOString() }, create: { key: "demo.lastRefresh", value: new Date().toISOString() } });
  return { created: 3 };
}

/**
 * Nightly on the public demo: demo sign-ins work again, the demo boards are rebuilt with dates
 * relative to today, and visitors' leftovers are cleared.
 */
export async function refreshDemo() {
  const users = await ensureAccounts(true);
  const people = users.filter((u) => u.role === Role.USER).map((u) => u.id);
  await prisma.board.deleteMany({ where: { isDemo: true } });
  for (const spec of demoBoards(people)) await buildBoard(spec);

  // Visitors who have not signed in for two weeks, and what only they used.
  const demoEmails = DEMO_ACCOUNTS.map((a) => a.email);
  const stale = await prisma.user.findMany({
    where: { email: { notIn: [...demoEmails, "deleted-user@task-manager.invalid"] }, role: Role.USER, OR: [{ lastLoginAt: { lt: addDays(new Date(), -14) } }, { lastLoginAt: null, createdAt: { lt: addDays(new Date(), -14) } }] },
    select: { id: true },
  });
  const staleIds = stale.map((u) => u.id);
  if (staleIds.length) {
    await prisma.board.deleteMany({ where: { isDemo: false, members: { every: { userId: { in: staleIds } } } } });
    await prisma.card.deleteMany({ where: { createdById: { in: staleIds } } });
    await prisma.board.deleteMany({ where: { createdById: { in: staleIds } } });
    await prisma.user.deleteMany({ where: { id: { in: staleIds } } });
  }
  // Demo users' notifications from deleted boards are gone with them; old read ones go too.
  await prisma.notification.deleteMany({ where: { readAt: { lt: addDays(new Date(), -7) } } });
  await prisma.inquiry.deleteMany({ where: { createdAt: { lt: addDays(new Date(), -30) } } });
  await prisma.appSetting.upsert({ where: { key: "demo.lastRefresh" }, update: { value: new Date().toISOString() }, create: { key: "demo.lastRefresh", value: new Date().toISOString() } });
  logger.info(`Demo refreshed (${staleIds.length} stale visitor accounts removed)`);
  return { removedUsers: staleIds.length };
}

/** The server runs this every hour: one refresh per UTC day, also after the free host wakes up. */
export async function refreshDemoIfDue() {
  if (!env.DEMO_MODE) return false;
  const row = await prisma.appSetting.findUnique({ where: { key: "demo.lastRefresh" } });
  const last = typeof row?.value === "string" ? row.value.slice(0, 10) : "";
  if (last === new Date().toISOString().slice(0, 10)) return false;
  await refreshDemo();
  return true;
}
