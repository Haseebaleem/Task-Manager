import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { signToken } from "../middleware/auth.js";
import { AppError } from "../utils/errors.js";
import { isDemoAccount } from "./demo.service.js";
import { createWelcomeBoard } from "./welcome.service.js";

export const userSelect = { id: true, email: true, name: true, avatarHue: true, role: true, lastLoginAt: true, createdAt: true } as const;

// A real hash, so a wrong email costs the same time as a wrong password.
const DUMMY_HASH = bcrypt.hashSync("timing-equaliser", 10);

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  if (!user || !ok) throw AppError.unauthorized("Wrong email or password");
  if (user.suspended) throw AppError.forbidden("This account is suspended");
  const updated = await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() }, select: userSelect });
  return { token: signToken(user), user: updated };
}

/** New accounts start with a short "Getting started" board that explains the app. */
export async function register(input: { name: string; email: string; password: string }) {
  const exists = await prisma.user.findUnique({ where: { email: input.email } });
  if (exists) throw AppError.conflict("That email already has an account. Sign in instead.");
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      password: await bcrypt.hash(input.password, env.BCRYPT_ROUNDS),
      avatarHue: Math.floor(Math.random() * 360),
      lastLoginAt: new Date(),
    },
    select: userSelect,
  });
  await createWelcomeBoard(user.id);
  return { token: signToken(user), user };
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userSelect });
  if (!user) throw AppError.unauthorized();
  return user;
}

export async function updateMe(userId: string, data: { name?: string | undefined; avatarHue?: number | undefined }) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (data.name && env.DEMO_MODE && isDemoAccount(user.email) && data.name !== user.name) {
    throw AppError.forbidden("Demo accounts keep their names so the demo boards make sense");
  }
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  return prisma.user.update({ where: { id: userId }, data: clean, select: userSelect });
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (env.DEMO_MODE && isDemoAccount(user.email)) throw AppError.forbidden("Demo accounts keep their password so everyone can sign in");
  if (!(await bcrypt.compare(currentPassword, user.password))) throw AppError.badRequest("The current password is wrong");
  await prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS) } });
}

/** Removes the account; boards where the user was the only owner go with it. */
export async function deleteMe(userId: string, password: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (env.DEMO_MODE && isDemoAccount(user.email)) throw AppError.forbidden("Demo accounts cannot be deleted");
  if (!(await bcrypt.compare(password, user.password))) throw AppError.badRequest("The password is wrong");
  const owned = await prisma.boardMember.findMany({ where: { userId, role: "OWNER" }, select: { boardId: true } });
  await prisma.$transaction(async (tx) => {
    for (const { boardId } of owned) {
      const owners = await tx.boardMember.count({ where: { boardId, role: "OWNER" } });
      if (owners > 1) continue;
      // Hand the board to the longest-standing editor; with nobody left, it goes.
      const heir = await tx.boardMember.findFirst({ where: { boardId, userId: { not: userId }, role: "EDITOR" }, orderBy: { joinedAt: "asc" } });
      if (heir) await tx.boardMember.update({ where: { boardId_userId: { boardId, userId: heir.userId } }, data: { role: "OWNER" } });
      else await tx.board.delete({ where: { id: boardId } });
    }
    // Cards and boards keep their history under a placeholder author.
    const ghost = await tx.user.upsert({
      where: { email: "deleted-user@task-manager.invalid" },
      update: {},
      create: { email: "deleted-user@task-manager.invalid", name: "Deleted user", password: "!", avatarHue: 0, suspended: true },
    });
    await tx.card.updateMany({ where: { createdById: userId }, data: { createdById: ghost.id } });
    await tx.board.updateMany({ where: { createdById: userId }, data: { createdById: ghost.id } });
    await tx.user.delete({ where: { id: userId } });
  });
}
