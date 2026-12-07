import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/config/prisma.js";
import { api, bearer, resetDb, seedBoard, seedUsers, tokensFor, V } from "./helpers.js";

let users: Awaited<ReturnType<typeof seedUsers>>;
let t: Awaited<ReturnType<typeof tokensFor>>;
let b: Awaited<ReturnType<typeof seedBoard>>;
beforeAll(async () => {
  await resetDb();
  users = await seedUsers();
  t = await tokensFor();
  b = await seedBoard(t);
});
afterAll(() => prisma.$disconnect());

describe("boards", () => {
  it("creates a board from a template with a key, columns, labels and the creator as owner", async () => {
    const res = await api().post(`${V}/boards`).set(bearer(t.owner)).send({ name: "Website relaunch", template: "software", color: "sky" });
    expect(res.status).toBe(201);
    expect(res.body.board).toMatchObject({ key: "WR", color: "sky", myRole: "OWNER" });
    expect(res.body.columns.map((c: { name: string }) => c.name)).toEqual(["Backlog", "To do", "In progress", "Review", "Done"]);
    expect(res.body.columns.at(-1).isDone).toBe(true);
    expect(res.body.labels).toHaveLength(5);
  });

  it("lists only the boards the user belongs to", async () => {
    const mine = await api().get(`${V}/boards`).set(bearer(t.viewer));
    expect(mine.body.boards.map((x: { id: string }) => x.id)).toEqual([b.boardId]);
    expect(mine.body.boards[0].role).toBe("VIEWER");
    expect((await api().get(`${V}/boards`).set(bearer(t.outsider))).body.boards).toHaveLength(0);
  });

  it("hides a board from non-members (404) and keeps viewers read-only (403)", async () => {
    expect((await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.outsider))).status).toBe(404);
    expect((await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.viewer))).status).toBe(200);
    expect((await api().post(`${V}/boards/${b.boardId}/cards`).set(bearer(t.viewer)).send({ columnId: b.todo, title: "Nope" })).status).toBe(403);
    expect((await api().post(`${V}/boards/${b.boardId}/cards`).set(bearer(t.outsider)).send({ columnId: b.todo, title: "Nope" })).status).toBe(404);
    expect((await api().patch(`${V}/boards/${b.boardId}`).set(bearer(t.editor)).send({ name: "Renamed" })).status).toBe(403);
    // Platform admins are not board members either.
    expect((await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.admin))).status).toBe(404);
  });

  it("adds members by email only for accounts that exist, once", async () => {
    expect((await api().post(`${V}/boards/${b.boardId}/members`).set(bearer(t.owner)).send({ email: "nobody@test.local" })).status).toBe(404);
    expect((await api().post(`${V}/boards/${b.boardId}/members`).set(bearer(t.owner)).send({ email: "editor@test.local" })).status).toBe(409);
    expect((await api().post(`${V}/boards/${b.boardId}/members`).set(bearer(t.editor)).send({ email: "outsider@test.local" })).status).toBe(403);
    const n = await prisma.notification.findFirst({ where: { userId: users.editor.id, type: "ADDED_TO_BOARD" } });
    expect(n?.actorId).toBe(users.owner.id);
  });

  it("never leaves a board without an owner", async () => {
    const demote = await api().patch(`${V}/boards/${b.boardId}/members/${users.owner.id}`).set(bearer(t.owner)).send({ role: "EDITOR" });
    expect(demote.status).toBe(400);
    expect((await api().delete(`${V}/boards/${b.boardId}/members/${users.owner.id}`).set(bearer(t.owner))).status).toBe(400);
  });

  it("lets a member leave and unassigns them from the board's cards", async () => {
    const extra = await api().post(`${V}/boards`).set(bearer(t.owner)).send({ name: "Side project" });
    const id = extra.body.board.id;
    await api().post(`${V}/boards/${id}/members`).set(bearer(t.owner)).send({ email: "outsider@test.local" });
    const card = await api().post(`${V}/boards/${id}/cards`).set(bearer(t.owner)).send({ columnId: extra.body.columns[0].id, title: "Shared task", assigneeIds: [users.outsider.id] });
    expect(card.body.card.assigneeIds).toEqual([users.outsider.id]);
    expect((await api().delete(`${V}/boards/${id}/members/${users.outsider.id}`).set(bearer(t.outsider))).status).toBe(204);
    expect(await prisma.cardAssignee.count({ where: { cardId: card.body.card.id } })).toBe(0);
    expect((await api().get(`${V}/boards/${id}`).set(bearer(t.outsider))).status).toBe(404);
  });

  it("manages columns: add, rename, set a WIP limit, reorder, delete only with a target for its cards", async () => {
    const col = await api().post(`${V}/boards/${b.boardId}/columns`).set(bearer(t.editor)).send({ name: "Review", wipLimit: 2 });
    expect(col.status).toBe(201);
    await api().post(`${V}/columns/${col.body.column.id}/move`).set(bearer(t.editor)).send({ index: 2 });
    let board = await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.owner));
    expect(board.body.columns.map((c: { name: string }) => c.name)).toEqual(["To do", "In progress", "Review", "Done"]);
    await api().post(`${V}/boards/${b.boardId}/cards`).set(bearer(t.editor)).send({ columnId: col.body.column.id, title: "In review" });
    expect((await api().delete(`${V}/columns/${col.body.column.id}`).set(bearer(t.editor))).status).toBe(400);
    expect((await api().delete(`${V}/columns/${col.body.column.id}`).set(bearer(t.editor)).send({ moveCardsTo: b.doing })).status).toBe(204);
    board = await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.owner));
    expect(board.body.cards.find((c: { title: string }) => c.title === "In review").columnId).toBe(b.doing);
  });

  it("manages labels; names are unique per board", async () => {
    const l = await api().post(`${V}/boards/${b.boardId}/labels`).set(bearer(t.editor)).send({ name: "Urgent fix", color: "red" });
    expect(l.status).toBe(201);
    expect((await api().post(`${V}/boards/${b.boardId}/labels`).set(bearer(t.editor)).send({ name: "Urgent fix", color: "blue" })).status).toBe(409);
    expect((await api().patch(`${V}/labels/${l.body.label.id}`).set(bearer(t.editor)).send({ color: "orange" })).body.label.color).toBe("orange");
    expect((await api().delete(`${V}/labels/${l.body.label.id}`).set(bearer(t.viewer))).status).toBe(403);
  });

  it("records board activity and lets only owners delete a board", async () => {
    const act = await api().get(`${V}/boards/${b.boardId}/activity`).set(bearer(t.viewer));
    expect(act.body.items.map((a: { type: string }) => a.type)).toContain("MEMBER_ADDED");
    expect((await api().delete(`${V}/boards/${b.boardId}`).set(bearer(t.editor))).status).toBe(403);
    const gone = await api().post(`${V}/boards`).set(bearer(t.owner)).send({ name: "Temporary" });
    expect((await api().delete(`${V}/boards/${gone.body.board.id}`).set(bearer(t.owner))).status).toBe(204);
  });

  it("refuses to delete a demo board", async () => {
    const demo = await api().post(`${V}/boards`).set(bearer(t.owner)).send({ name: "Demo" });
    await prisma.board.update({ where: { id: demo.body.board.id }, data: { isDemo: true } });
    expect((await api().delete(`${V}/boards/${demo.body.board.id}`).set(bearer(t.owner))).status).toBe(403);
  });
});
