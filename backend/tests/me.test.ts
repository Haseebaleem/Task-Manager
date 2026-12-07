import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/config/prisma.js";
import { addDays, isoDay, startOfDayUTC } from "../src/utils/dates.js";
import { api, bearer, resetDb, seedBoard, seedUsers, tokensFor, V } from "./helpers.js";

let users: Awaited<ReturnType<typeof seedUsers>>;
let t: Awaited<ReturnType<typeof tokensFor>>;
let b: Awaited<ReturnType<typeof seedBoard>>;
const day = (n: number) => isoDay(addDays(startOfDayUTC(), n));

beforeAll(async () => {
  await resetDb();
  users = await seedUsers();
  t = await tokensFor();
  b = await seedBoard(t);
  const add = (title: string, extra: Record<string, unknown>) =>
    api().post(`${V}/boards/${b.boardId}/cards`).set(bearer(t.owner)).send({ columnId: b.todo, title, assigneeIds: [users.editor.id], ...extra });
  await add("Late report", { dueDate: day(-2), priority: "HIGH" });
  await add("Due today", { dueDate: day(0), priority: "URGENT" });
  await add("Next week", { dueDate: day(10) });
  await add("Someday", {});
  const done = await add("Finished", {});
  await api().post(`${V}/cards/${done.body.card.id}/move`).set(bearer(t.owner)).send({ columnId: b.done, index: 0 });
  await api().post(`${V}/boards/${b.boardId}/cards`).set(bearer(t.owner)).send({ columnId: b.todo, title: "Not mine", dueDate: day(-1) });
});
afterAll(() => prisma.$disconnect());

describe("dashboard and my tasks", () => {
  it("counts the user's open, overdue, due-this-week and completed cards", async () => {
    const res = await api().get(`${V}/me/dashboard`).set(bearer(t.editor));
    expect(res.body.counts).toEqual({ assignedOpen: 4, overdue: 1, dueThisWeek: 1, completedThisWeek: 1, boards: 1 });
    expect(res.body.last14Days).toHaveLength(14);
    expect(res.body.last14Days.at(-1)).toMatchObject({ day: day(0), completed: 1, created: 6 });
    expect(res.body.upcoming.map((c: { title: string }) => c.title)).toEqual(["Late report", "Due today", "Next week"]);
    expect(res.body.byPriority.find((p: { priority: string }) => p.priority === "URGENT").count).toBe(1);
    expect(res.body.recentActivity.length).toBeGreaterThan(0);
  });

  it("filters my tasks by status, due window, priority and search", async () => {
    const q = (s: string) => api().get(`${V}/me/tasks?${s}`).set(bearer(t.editor));
    expect((await q("")).body.total).toBe(4);
    expect((await q("status=done")).body.items.map((c: { title: string }) => c.title)).toEqual(["Finished"]);
    expect((await q("due=overdue")).body.items.map((c: { title: string }) => c.title)).toEqual(["Late report"]);
    expect((await q("due=today")).body.items.map((c: { title: string }) => c.title)).toEqual(["Due today"]);
    expect((await q("due=none")).body.items.map((c: { title: string }) => c.title)).toEqual(["Someday"]);
    expect((await q("priority=URGENT")).body.total).toBe(1);
    expect((await q("search=report")).body.total).toBe(1);
    const sorted = (await q("sort=priority")).body.items.map((c: { title: string }) => c.title);
    expect(sorted.slice(0, 2)).toEqual(["Due today", "Late report"]);
    expect((await q("status=all")).body.boards).toHaveLength(1);
  });

  it("lists notifications and marks them read", async () => {
    const list = await api().get(`${V}/notifications`).set(bearer(t.editor));
    expect(list.body.unread).toBeGreaterThan(0);
    expect(list.body.items[0]).toHaveProperty("actor.name");
    await api().post(`${V}/notifications/read`).set(bearer(t.editor)).send({ ids: [list.body.items[0].id] });
    expect((await api().get(`${V}/notifications`).set(bearer(t.editor))).body.unread).toBe(list.body.unread - 1);
    await api().post(`${V}/notifications/read`).set(bearer(t.editor)).send({});
    expect((await api().get(`${V}/notifications?unread=true`).set(bearer(t.editor))).body.total).toBe(0);
  });
});
