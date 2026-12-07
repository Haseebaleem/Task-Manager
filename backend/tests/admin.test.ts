import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { env } from "../src/config/env.js";
import { prisma } from "../src/config/prisma.js";
import { refreshDemo, seedDemo } from "../src/services/demo.service.js";
import { invalidateCache } from "../src/utils/cache.js";
import { api, bearer, login, resetDb, seedBoard, seedUsers, tokensFor, V } from "./helpers.js";

let users: Awaited<ReturnType<typeof seedUsers>>;
let t: Awaited<ReturnType<typeof tokensFor>>;
beforeAll(async () => {
  await resetDb();
  users = await seedUsers();
  t = await tokensFor();
});
afterAll(() => prisma.$disconnect());

describe("admin", () => {
  it("keeps normal users out", async () => {
    for (const path of ["/admin/overview", "/admin/users", "/admin/inquiries"]) {
      expect((await api().get(`${V}${path}`).set(bearer(t.owner))).status, path).toBe(403);
    }
  });

  it("shows platform numbers and the user list", async () => {
    const o = await api().get(`${V}/admin/overview`).set(bearer(t.admin));
    expect(o.body.counts.users).toBe(5);
    expect(o.body.last14Days).toHaveLength(14);
    const list = await api().get(`${V}/admin/users?search=vera`).set(bearer(t.admin));
    expect(list.body.items.map((u: { email: string }) => u.email)).toEqual(["viewer@test.local"]);
  });

  it("suspends a user (their token stops working) but never the admin themself", async () => {
    expect((await api().patch(`${V}/admin/users/${users.admin.id}`).set(bearer(t.admin)).send({ suspended: true })).status).toBe(400);
    await api().patch(`${V}/admin/users/${users.outsider.id}`).set(bearer(t.admin)).send({ suspended: true });
    expect((await api().get(`${V}/boards`).set(bearer(t.outsider))).status).toBe(403);
    await api().patch(`${V}/admin/users/${users.outsider.id}`).set(bearer(t.admin)).send({ suspended: false });
  });
});

describe("contact form and inbox", () => {
  it("stores a message for the admin inbox", async () => {
    expect((await api().post(`${V}/public/contact`).send({ name: "Hamza", email: "hamza@team.pk", topic: "teams", message: "Can our team of 20 use this?" })).status).toBe(201);
    const inbox = await api().get(`${V}/admin/inquiries`).set(bearer(t.admin));
    expect(inbox.body.unread).toBe(1);
    const id = inbox.body.items[0].id;
    await api().patch(`${V}/admin/inquiries/${id}`).set(bearer(t.admin)).send({ status: "ARCHIVED" });
    expect((await api().get(`${V}/admin/inquiries`).set(bearer(t.admin))).body.total).toBe(0);
  });

  it("validates, and rejects honeypot posts", async () => {
    expect((await api().post(`${V}/public/contact`).send({ name: "A", email: "bad", message: "short" })).status).toBe(422);
    expect((await api().post(`${V}/public/contact`).send({ name: "Bot", email: "bot@x.com", message: "Buy cheap things now!!", website: "spam" })).status).toBe(422);
    expect(await prisma.inquiry.count()).toBe(1);
  });

  it("shows demo accounts only in demo mode", async () => {
    expect((await api().get(`${V}/public/demo-accounts`)).body).toEqual({ enabled: false, accounts: [] });
    env.DEMO_MODE = true;
    expect((await api().get(`${V}/public/demo-accounts`)).body.accounts).toHaveLength(5);
    env.DEMO_MODE = false;
  });
});

describe("response cache", () => {
  it("serves a board from the cache until something on it changes, and only to members", async () => {
    const b = await seedBoard(t);
    env.CACHE_ENABLED = true;
    await invalidateCache();
    const first = await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.owner));
    const second = await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.viewer));
    expect([first.headers["x-cache"], second.headers["x-cache"]]).toEqual(["MISS", "HIT"]);
    expect((await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.outsider))).status).toBe(404);
    await api().post(`${V}/boards/${b.boardId}/cards`).set(bearer(t.editor)).send({ columnId: b.todo, title: "Fresh" });
    const third = await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.viewer));
    expect(third.headers["x-cache"]).toBe("MISS");
    expect(third.body.cards.map((c: { title: string }) => c.title)).toContain("Fresh");
    env.CACHE_ENABLED = false;
  });
});

describe("demo data", () => {
  it("seeds three demo boards once, and the nightly refresh rebuilds them and resets passwords", async () => {
    expect((await seedDemo()).created).toBe(3);
    expect((await seedDemo()).created).toBe(0);
    const alice = await login("alice@demo.local", "Demo12345!");
    const boards = (await api().get(`${V}/boards`).set(bearer(alice))).body.boards;
    expect(boards.map((x: { key: string }) => x.key).sort()).toEqual(["APP", "MKT", "WEB"]);
    const web = await api().get(`${V}/boards/${boards.find((x: { key: string }) => x.key === "WEB").id}`).set(bearer(alice));
    expect(web.body.cards.length).toBe(16);
    await prisma.user.update({ where: { email: "alice@demo.local" }, data: { password: "x", suspended: true } });
    await refreshDemo();
    await login("alice@demo.local", "Demo12345!");
    expect(await prisma.board.count({ where: { isDemo: true } })).toBe(3);
  });

  it("hides internal jobs without the cron secret", async () => {
    expect((await api().post(`${V}/internal/demo-refresh`)).status).toBe(404);
    expect((await api().post(`${V}/internal/demo-refresh`).set({ Authorization: "Bearer wrong-secret-same-len!!" })).status).toBe(404);
  });
});
