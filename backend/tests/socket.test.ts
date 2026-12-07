import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/config/prisma.js";
import { initSocket } from "../src/socket/index.js";
import { setIO } from "../src/socket/events.js";
import { app, bearer, api, resetDb, seedBoard, seedUsers, tokensFor, V } from "./helpers.js";

let t: Awaited<ReturnType<typeof tokensFor>>;
let b: Awaited<ReturnType<typeof seedBoard>>;
let server: HttpServer;
let url: string;
const sockets: Socket[] = [];

beforeAll(async () => {
  await resetDb();
  await seedUsers();
  t = await tokensFor();
  b = await seedBoard(t);
  server = createServer(app);
  initSocket(server);
  await new Promise<void>((r) => server.listen(0, r));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  sockets.forEach((s) => s.disconnect());
  setIO(null);
  await new Promise((r) => server.close(r));
  await prisma.$disconnect();
});

const open = (token: string) =>
  new Promise<Socket>((resolve, reject) => {
    const s = connect(url, { auth: { token }, transports: ["websocket"], reconnection: false });
    sockets.push(s);
    s.on("connect", () => resolve(s));
    s.on("connect_error", (e) => reject(e));
  });
const join = (s: Socket, boardId: string) => new Promise<boolean>((r) => s.emit("board:join", { boardId }, r));
const next = <T>(s: Socket, event: string) => new Promise<T>((r) => s.once(event, r));

describe("realtime", () => {
  it("refuses a socket without a valid token", async () => {
    await expect(open("not-a-token")).rejects.toThrow("UNAUTHORIZED");
  });

  it("lets only members join a board room", async () => {
    expect(await join(await open(t.viewer), b.boardId)).toBe(true);
    expect(await join(await open(t.outsider), b.boardId)).toBe(false);
  });

  it("pushes a new card and a move to everyone on the board, and presence with the open card", async () => {
    const watcher = await open(t.viewer);
    const presence = next<{ users: { name: string; cardId: string | null }[] }>(watcher, "presence");
    await join(watcher, b.boardId);
    expect((await presence).users.map((u) => u.name)).toContain("Vera Viewer");

    const created = next<{ card: { title: string; number: number } }>(watcher, "card:upsert");
    const res = await api().post(`${V}/boards/${b.boardId}/cards`).set(bearer(t.editor)).send({ columnId: b.todo, title: "Live card" });
    expect((await created).card).toMatchObject({ title: "Live card", number: res.body.card.number });

    const moved = next<{ card: { columnId: string } }>(watcher, "card:upsert");
    await api().post(`${V}/cards/${res.body.card.id}/move`).set(bearer(t.editor)).send({ columnId: b.doing, index: 0 });
    expect((await moved).card.columnId).toBe(b.doing);

    const editor = await open(t.editor);
    await join(editor, b.boardId);
    const looking = new Promise<{ users: { name: string; cardId: string | null }[] }>((resolve) => {
      watcher.on("presence", (p: { users: { name: string; cardId: string | null }[] }) => {
        if (p.users.some((u) => u.cardId === res.body.card.id)) resolve(p);
      });
    });
    editor.emit("card:viewing", { boardId: b.boardId, cardId: res.body.card.id });
    expect((await looking).users.find((u) => u.cardId)?.name).toBe("Eddie Editor");
  });

  it("delivers notifications to the user's own room", async () => {
    const viewer = await open(t.viewer);
    const got = next<{ type: string; actor: { name: string } }>(viewer, "notification:new");
    await api().post(`${V}/boards/${b.boardId}/cards`).set(bearer(t.owner)).send({ columnId: b.todo, title: "For Vera", assigneeIds: [(await prisma.user.findUniqueOrThrow({ where: { email: "viewer@test.local" } })).id] });
    expect(await got).toMatchObject({ type: "ASSIGNED", actor: { name: "Olivia Owner" } });
  });

  it("closes a suspended user's open sockets", async () => {
    const outsider = await open(t.outsider);
    const closed = next<string>(outsider, "disconnect");
    const id = (await prisma.user.findUniqueOrThrow({ where: { email: "outsider@test.local" } })).id;
    const res = await api().patch(`${V}/admin/users/${id}`).set(bearer(t.admin)).send({ suspended: true });
    expect(res.status).toBe(200);
    expect(await closed).toBe("io server disconnect");
  });
});
