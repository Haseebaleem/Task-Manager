import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/config/prisma.js";
import { env } from "../src/config/env.js";
import { api, bearer, login, PASSWORD, resetDb, seedUsers, V } from "./helpers.js";

let users: Awaited<ReturnType<typeof seedUsers>>;
beforeAll(async () => {
  await resetDb();
  users = await seedUsers();
});
afterAll(() => prisma.$disconnect());

describe("auth", () => {
  it("rejects a wrong password and an unknown email with the same message", async () => {
    const a = await api().post(`${V}/auth/login`).send({ email: "owner@test.local", password: "nope" });
    const b = await api().post(`${V}/auth/login`).send({ email: "ghost@test.local", password: "nope" });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error.message).toBe(b.body.error.message);
  });

  it("signs in (email is trimmed and lower-cased) and never returns the password hash", async () => {
    const res = await api().post(`${V}/auth/login`).send({ email: " OWNER@test.local", password: PASSWORD });
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain("password");
    const me = await api().get(`${V}/auth/me`).set(bearer(res.body.token));
    expect(me.body.user.email).toBe("owner@test.local");
    expect(me.body.user.lastLoginAt).toBeTruthy();
  });

  it("registers a new account with a welcome board, and refuses a taken email", async () => {
    const res = await api().post(`${V}/auth/register`).send({ name: "Nina New", email: "nina@test.local", password: "NinaPass12345" });
    expect(res.status).toBe(201);
    const boards = await api().get(`${V}/boards`).set(bearer(res.body.token));
    expect(boards.body.boards).toHaveLength(1);
    expect(boards.body.boards[0]).toMatchObject({ name: "Getting started", role: "OWNER" });
    expect(boards.body.boards[0].cards.total).toBe(5);
    const again = await api().post(`${V}/auth/register`).send({ name: "Nina Again", email: "NINA@test.local", password: "NinaPass12345" });
    expect(again.status).toBe(409);
  });

  it("asks for a strong password", async () => {
    const res = await api().post(`${V}/auth/register`).send({ name: "Weak", email: "weak@test.local", password: "password" });
    expect(res.status).toBe(422);
  });

  it("refuses a suspended user, also with a token issued before the suspension", async () => {
    const token = await login("outsider@test.local");
    await prisma.user.update({ where: { id: users.outsider.id }, data: { suspended: true } });
    expect((await api().get(`${V}/auth/me`).set(bearer(token))).status).toBe(403);
    expect((await api().post(`${V}/auth/login`).send({ email: "outsider@test.local", password: PASSWORD })).status).toBe(403);
    await prisma.user.update({ where: { id: users.outsider.id }, data: { suspended: false } });
  });

  it("rejects missing, malformed and forged tokens", async () => {
    expect((await api().get(`${V}/auth/me`)).status).toBe(401);
    expect((await api().get(`${V}/auth/me`).set({ Authorization: "Bearer abc" })).status).toBe(401);
    const forged = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl";
    expect((await api().get(`${V}/auth/me`).set(bearer(forged))).status).toBe(401);
  });

  it("updates the profile and changes the password only with the current one", async () => {
    const token = await login("editor@test.local");
    const upd = await api().patch(`${V}/auth/me`).set(bearer(token)).send({ name: "Eddie E.", avatarHue: 120 });
    expect(upd.body.user).toMatchObject({ name: "Eddie E.", avatarHue: 120 });
    expect((await api().post(`${V}/auth/password`).set(bearer(token)).send({ currentPassword: "Wrong12345A", newPassword: "BrandNew12345" })).status).toBe(400);
    expect((await api().post(`${V}/auth/password`).set(bearer(token)).send({ currentPassword: PASSWORD, newPassword: "BrandNew12345" })).status).toBe(200);
    await login("editor@test.local", "BrandNew12345");
  });

  it("protects demo accounts in demo mode", async () => {
    await prisma.user.create({ data: { email: "alice@demo.local", name: "Alice Johnson", password: (await prisma.user.findUniqueOrThrow({ where: { id: users.owner.id } })).password } });
    env.DEMO_MODE = true;
    const token = await login("alice@demo.local");
    expect((await api().post(`${V}/auth/password`).set(bearer(token)).send({ currentPassword: PASSWORD, newPassword: "BrandNew12345" })).status).toBe(403);
    expect((await api().delete(`${V}/auth/me`).set(bearer(token)).send({ password: PASSWORD })).status).toBe(403);
    expect((await api().patch(`${V}/auth/me`).set(bearer(token)).send({ name: "Mallory" })).status).toBe(403);
    env.DEMO_MODE = false;
  });

  it("deletes the own account after the password, handing shared boards to an editor", async () => {
    const res = await api().post(`${V}/auth/register`).send({ name: "Leo Leaving", email: "leo@test.local", password: "LeoPass123456" });
    const leo = res.body.token as string;
    const board = await api().post(`${V}/boards`).set(bearer(leo)).send({ name: "Shared board" });
    await api().post(`${V}/boards/${board.body.board.id}/members`).set(bearer(leo)).send({ email: "viewer@test.local", role: "EDITOR" });
    expect((await api().delete(`${V}/auth/me`).set(bearer(leo)).send({ password: "wrong" })).status).toBe(400);
    expect((await api().delete(`${V}/auth/me`).set(bearer(leo)).send({ password: "LeoPass123456" })).status).toBe(204);
    expect(await prisma.user.findUnique({ where: { email: "leo@test.local" } })).toBeNull();
    const m = await prisma.boardMember.findFirstOrThrow({ where: { boardId: board.body.board.id } });
    expect(m).toMatchObject({ userId: users.viewer.id, role: "OWNER" });
    // The welcome board had no one else: it is gone.
    expect(await prisma.board.count({ where: { name: "Getting started", members: { none: {} } } })).toBe(0);
  });
});
