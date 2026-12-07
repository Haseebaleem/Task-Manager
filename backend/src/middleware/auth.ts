import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import type { Role } from "../generated/prisma/client.js";
import { AppError } from "../utils/errors.js";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const signToken = (user: { id: string }) =>
  jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions);

/** The user id inside a valid token, or null. Also used by the socket handshake. */
export const verifyToken = (token: string): string | null => {
  try {
    const { sub } = jwt.verify(token, env.JWT_SECRET) as { sub?: unknown };
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
};

/** Bearer JWT; the user is read again on every request, so a suspension takes effect at once. */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(AppError.unauthorized());
  const sub = verifyToken(header.slice(7));
  if (!sub) return next(AppError.unauthorized("Your session has expired. Please sign in again."));
  const user = await prisma.user.findUnique({ where: { id: sub }, select: { id: true, email: true, name: true, role: true, suspended: true } });
  if (!user) return next(AppError.unauthorized());
  if (user.suspended) return next(AppError.forbidden("This account is suspended"));
  req.user = { id: user.id, email: user.email, name: user.name, role: user.role };
  next();
}

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) return next(AppError.unauthorized());
  if (req.user.role !== "ADMIN") return next(AppError.forbidden());
  next();
};

/** The signed-in user; only call behind `authenticate`. */
export const currentUser = (req: Request): AuthUser => {
  if (!req.user) throw AppError.unauthorized();
  return req.user;
};
