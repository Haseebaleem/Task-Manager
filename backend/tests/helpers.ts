import bcrypt from "bcryptjs";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";

export const app = createApp();
export const api = () => request(app);
export const V = "/api/v1";

export async function resetDb() {
  await prisma.$executeRawUnsafe(
    `TRUNCATE "Notification", "Activity", "Comment", "ChecklistItem", "CardLabel", "CardAssignee", "Card", "Label", "Column", "BoardMember", "Board", "Inquiry", "AppSetting", "User" RESTART IDENTITY CASCADE`,
  );
}

export const PASSWORD = "TestPass12345";

/** Five people: owner, editor, viewer, outsider (no board) and a platform admin. */
export async function seedUsers() {
  const hash = await bcrypt.hash(PASSWORD, 4);
  const make = (email: string, name: string, role: "USER" | "ADMIN" = "USER") => prisma.user.create({ data: { email, name, password: hash, role } });
  return {
    owner: await make("owner@test.local", "Olivia Owner"),
    editor: await make("editor@test.local", "Eddie Editor"),
    viewer: await make("viewer@test.local", "Vera Viewer"),
    outsider: await make("outsider@test.local", "Oscar Outsider"),
    admin: await make("admin@test.local", "Ada Admin", "ADMIN"),
  };
}

export async function login(email: string, password = PASSWORD) {
  const res = await api().post(`${V}/auth/login`).send({ email, password });
  if (res.status !== 200) throw new Error(`login ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token as string;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** The owner creates a "basic" board (To do / In progress / Done) and adds the editor and viewer. */
export async function seedBoard(tokens: { owner: string }) {
  const res = await api().post(`${V}/boards`).set(bearer(tokens.owner)).send({ name: "Launch plan", template: "basic" });
  if (res.status !== 201) throw new Error(`board: ${res.status} ${JSON.stringify(res.body)}`);
  const boardId = res.body.board.id as string;
  await api().post(`${V}/boards/${boardId}/members`).set(bearer(tokens.owner)).send({ email: "editor@test.local", role: "EDITOR" });
  await api().post(`${V}/boards/${boardId}/members`).set(bearer(tokens.owner)).send({ email: "viewer@test.local", role: "VIEWER" });
  const [todo, doing, done] = res.body.columns as { id: string; name: string }[];
  return { boardId, todo: todo!.id, doing: doing!.id, done: done!.id, labels: res.body.labels as { id: string; name: string }[] };
}

export async function tokensFor() {
  return {
    owner: await login("owner@test.local"),
    editor: await login("editor@test.local"),
    viewer: await login("viewer@test.local"),
    outsider: await login("outsider@test.local"),
    admin: await login("admin@test.local"),
  };
}
