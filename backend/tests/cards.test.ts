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

const newCard = (token: string, body: Record<string, unknown>) => api().post(`${V}/boards/${b.boardId}/cards`).set(bearer(token)).send({ columnId: b.todo, ...body });
const column = async (columnId: string) =>
  (await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.owner))).body.cards
    .filter((c: { columnId: string }) => c.columnId === columnId)
    .sort((x: { position: number }, y: { position: number }) => x.position - y.position)
    .map((c: { title: string }) => c.title);

describe("cards", () => {
  it("numbers cards per board, also when created at the same moment", async () => {
    const res = await Promise.all(Array.from({ length: 6 }, (_, i) => newCard(t.editor, { title: `Card ${i}` })));
    const numbers = res.map((r) => r.body.card.number).sort((x, y) => x - y);
    expect(numbers).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("validates assignees (members only), labels (this board only) and the due date", async () => {
    expect((await newCard(t.editor, { title: "X", assigneeIds: [users.outsider.id] })).status).toBe(400);
    const other = await api().post(`${V}/boards`).set(bearer(t.outsider)).send({ name: "Elsewhere" });
    expect((await newCard(t.editor, { title: "X", labelIds: [other.body.labels[0].id] })).status).toBe(400);
    expect((await newCard(t.editor, { title: "X", dueDate: "2026-02-31" })).status).toBe(422);
    const ok = await newCard(t.editor, { title: "Write tests", priority: "HIGH", dueDate: "2027-01-15", assigneeIds: [users.viewer.id], labelIds: [b.labels[0]!.id] });
    expect(ok.status).toBe(201);
    expect(ok.body.card).toMatchObject({ priority: "HIGH", dueDate: "2027-01-15T00:00:00.000Z", assigneeIds: [users.viewer.id], labelIds: [b.labels[0]!.id] });
    // The assignee is told.
    expect(await prisma.notification.count({ where: { userId: users.viewer.id, type: "ASSIGNED" } })).toBe(1);
  });

  it("moves a card inside a column and across columns to an exact index", async () => {
    await prisma.card.deleteMany({ where: { boardId: b.boardId } });
    const ids: string[] = [];
    for (const title of ["A", "B", "C", "D"]) ids.push((await newCard(t.editor, { title })).body.card.id);
    await api().post(`${V}/cards/${ids[3]}/move`).set(bearer(t.editor)).send({ columnId: b.todo, index: 0 });
    expect(await column(b.todo)).toEqual(["D", "A", "B", "C"]);
    await api().post(`${V}/cards/${ids[0]}/move`).set(bearer(t.editor)).send({ columnId: b.doing, index: 0 });
    await api().post(`${V}/cards/${ids[2]}/move`).set(bearer(t.editor)).send({ columnId: b.doing, index: 0 });
    await api().post(`${V}/cards/${ids[1]}/move`).set(bearer(t.editor)).send({ columnId: b.doing, index: 1 });
    expect(await column(b.todo)).toEqual(["D"]);
    expect(await column(b.doing)).toEqual(["C", "B", "A"]);
  });

  it("keeps the order after many moves into the same gap", async () => {
    const x = (await newCard(t.editor, { title: "X" })).body.card.id;
    const y = (await newCard(t.editor, { title: "Y" })).body.card.id;
    await api().post(`${V}/cards/${x}/move`).set(bearer(t.editor)).send({ columnId: b.doing, index: 0 });
    await api().post(`${V}/cards/${y}/move`).set(bearer(t.editor)).send({ columnId: b.doing, index: 1 });
    // Squeeze 45 moves between the first two cards: positions get renumbered when they run out.
    for (let i = 0; i < 45; i++) {
      const id = i % 2 ? x : y;
      await api().post(`${V}/cards/${id}/move`).set(bearer(t.editor)).send({ columnId: b.doing, index: 1 });
    }
    const order = await column(b.doing);
    expect(order).toHaveLength(5);
    expect(new Set(order).size).toBe(5);
  });

  it("asks for a reason when a card goes back, and tells the people on it", async () => {
    const card = (await newCard(t.owner, { title: "Ship it", assigneeIds: [users.editor.id] })).body.card;
    await api().post(`${V}/cards/${card.id}/move`).set(bearer(t.owner)).send({ columnId: b.done, index: 0 });
    const back = await api().post(`${V}/cards/${card.id}/move`).set(bearer(t.owner)).send({ columnId: b.doing, index: 0 });
    expect(back.status).toBe(400);
    expect(back.body.error.code).toBe("REASON_REQUIRED");
    const ok = await api().post(`${V}/cards/${card.id}/move`).set(bearer(t.owner)).send({ columnId: b.doing, index: 0, reason: "Tests fail on staging" });
    expect(ok.status).toBe(200);
    const acts = await api().get(`${V}/cards/${card.id}/activity`).set(bearer(t.viewer));
    expect(acts.body.items[0]).toMatchObject({ type: "CARD_MOVED_BACK", metadata: { from: "Done", to: "In progress", reason: "Tests fail on staging" } });
    expect(acts.body.items.map((a: { type: string }) => a.type)).toContain("CARD_COMPLETED");
    const n = await prisma.notification.findFirstOrThrow({ where: { userId: users.editor.id, type: "MOVED_BACK" } });
    expect(n.text).toBe("Tests fail on staging");
  });

  it("marks cards completed in a done column and reopens them when they leave", async () => {
    const card = (await newCard(t.editor, { title: "Finish" })).body.card;
    const done = await api().post(`${V}/cards/${card.id}/move`).set(bearer(t.editor)).send({ columnId: b.done, index: 0 });
    expect(done.body.card.completedAt).toBeTruthy();
    const reopened = await api().post(`${V}/cards/${card.id}/move`).set(bearer(t.editor)).send({ columnId: b.doing, index: 0, reason: "Not finished" });
    expect(reopened.body.card.completedAt).toBeNull();
  });

  it("updates fields, logs what changed and notifies new assignees only", async () => {
    const card = (await newCard(t.editor, { title: "Draft", assigneeIds: [users.owner.id] })).body.card;
    const res = await api().patch(`${V}/cards/${card.id}`).set(bearer(t.editor)).send({ title: "Final", priority: "URGENT", assigneeIds: [users.owner.id, users.viewer.id], labelIds: [b.labels[1]!.id] });
    expect(res.body.card).toMatchObject({ title: "Final", priority: "URGENT", labelIds: [b.labels[1]!.id] });
    const act = await prisma.activity.findFirstOrThrow({ where: { cardId: card.id, type: "CARD_UPDATED" } });
    const fields = (act.metadata as { changes: { field: string }[] }).changes.map((c) => c.field);
    expect(fields).toEqual(["title", "priority", "assignees", "labels"]);
    expect(await prisma.notification.count({ where: { cardId: card.id, type: "ASSIGNED", userId: users.owner.id } })).toBe(1);
    expect(await prisma.notification.count({ where: { cardId: card.id, type: "ASSIGNED", userId: users.viewer.id } })).toBe(1);
    // Viewers cannot edit.
    expect((await api().patch(`${V}/cards/${card.id}`).set(bearer(t.viewer)).send({ title: "Hack" })).status).toBe(403);
  });

  it("runs a checklist and shows its progress on the card", async () => {
    const card = (await newCard(t.editor, { title: "Checklist" })).body.card;
    const a = await api().post(`${V}/cards/${card.id}/checklist`).set(bearer(t.editor)).send({ text: "Step one" });
    await api().post(`${V}/cards/${card.id}/checklist`).set(bearer(t.editor)).send({ text: "Step two" });
    await api().patch(`${V}/checklist/${a.body.item.id}`).set(bearer(t.editor)).send({ done: true });
    const detail = await api().get(`${V}/cards/${card.id}`).set(bearer(t.viewer));
    expect(detail.body.card.checklist.map((i: { text: string; done: boolean }) => [i.text, i.done])).toEqual([["Step one", true], ["Step two", false]]);
    const board = await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.owner));
    expect(board.body.cards.find((c: { id: string }) => c.id === card.id).checklist).toEqual({ done: 1, total: 2 });
  });

  it("threads comments one level deep, with mentions and replies notified once each", async () => {
    const card = (await newCard(t.owner, { title: "Discuss", assigneeIds: [users.editor.id] })).body.card;
    await prisma.notification.deleteMany();
    // A viewer comments and mentions the editor (who is also assigned: one notification, as a mention).
    const top = await api().post(`${V}/cards/${card.id}/comments`).set(bearer(t.viewer)).send({ body: "@Eddie can you look?", mentionIds: [users.editor.id, users.outsider.id] });
    expect(top.status).toBe(201);
    const types = await prisma.notification.findMany({ where: { cardId: card.id }, select: { userId: true, type: true } });
    expect(types).toEqual(expect.arrayContaining([{ userId: users.editor.id, type: "MENTIONED" }, { userId: users.owner.id, type: "COMMENTED" }]));
    expect(types).toHaveLength(2); // the outsider is not a member: no mention
    const reply = await api().post(`${V}/cards/${card.id}/comments`).set(bearer(t.editor)).send({ body: "On it", parentId: top.body.comment.id });
    const replyToReply = await api().post(`${V}/cards/${card.id}/comments`).set(bearer(t.owner)).send({ body: "Thanks", parentId: reply.body.comment.id });
    expect(replyToReply.body.comment.parentId).toBe(top.body.comment.id);
    // Two replies in the viewer's thread: two notifications.
    expect(await prisma.notification.count({ where: { userId: users.viewer.id, type: "REPLIED" } })).toBe(2);
    const list = await api().get(`${V}/cards/${card.id}/comments`).set(bearer(t.viewer));
    expect(list.body.comments).toHaveLength(1);
    expect(list.body.comments[0].replies.map((r: { body: string }) => r.body)).toEqual(["On it", "Thanks"]);
  });

  it("lets authors edit their comments and owners delete any", async () => {
    const card = (await newCard(t.owner, { title: "Edits" })).body.card;
    const c = await api().post(`${V}/cards/${card.id}/comments`).set(bearer(t.editor)).send({ body: "Typo here" });
    expect((await api().patch(`${V}/comments/${c.body.comment.id}`).set(bearer(t.owner)).send({ body: "Not mine" })).status).toBe(403);
    expect((await api().patch(`${V}/comments/${c.body.comment.id}`).set(bearer(t.editor)).send({ body: "Fixed" })).body.comment.editedAt).toBeTruthy();
    expect((await api().delete(`${V}/comments/${c.body.comment.id}`).set(bearer(t.viewer))).status).toBe(403);
    expect((await api().delete(`${V}/comments/${c.body.comment.id}`).set(bearer(t.owner))).status).toBe(204);
  });

  it("archives and restores; editors delete only their own cards", async () => {
    const mine = (await newCard(t.editor, { title: "Mine" })).body.card;
    const theirs = (await newCard(t.owner, { title: "Theirs" })).body.card;
    await api().post(`${V}/cards/${theirs.id}/archive`).set(bearer(t.editor));
    let board = await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.owner));
    expect(board.body.cards.some((c: { id: string }) => c.id === theirs.id)).toBe(false);
    expect(board.body.board.archivedCount).toBe(1);
    expect((await api().get(`${V}/boards/${b.boardId}/archived`).set(bearer(t.viewer))).body.cards[0].id).toBe(theirs.id);
    await api().post(`${V}/cards/${theirs.id}/restore`).set(bearer(t.editor));
    board = await api().get(`${V}/boards/${b.boardId}`).set(bearer(t.owner));
    expect(board.body.cards.some((c: { id: string }) => c.id === theirs.id)).toBe(true);
    expect((await api().delete(`${V}/cards/${theirs.id}`).set(bearer(t.editor))).status).toBe(403);
    expect((await api().delete(`${V}/cards/${mine.id}`).set(bearer(t.editor))).status).toBe(204);
    expect((await api().delete(`${V}/cards/${theirs.id}`).set(bearer(t.owner))).status).toBe(204);
    expect((await api().get(`${V}/cards/${theirs.id}`).set(bearer(t.owner))).status).toBe(404);
  });

  it("hides cards from non-members", async () => {
    const card = (await newCard(t.editor, { title: "Private" })).body.card;
    for (const path of [`/cards/${card.id}`, `/cards/${card.id}/comments`, `/cards/${card.id}/activity`]) {
      expect((await api().get(`${V}${path}`).set(bearer(t.outsider))).status, path).toBe(404);
    }
    expect((await api().post(`${V}/cards/${card.id}/comments`).set(bearer(t.outsider)).send({ body: "hi" })).status).toBe(404);
  });
});
