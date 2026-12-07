import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

const body = (message: string) => ({ error: { code: "RATE_LIMITED", message } });

/** Separate counters per route group, so one cannot lock the other out. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : env.RATE_LIMIT_AUTH_MAX,
  // Successful sign-ins do not count: a team behind one office IP is not locked out.
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: body("Too many sign-in attempts. Try again in 15 minutes."),
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 1000 : 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: body("Too many new accounts from this network. Try again in an hour."),
});

export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 1000 : 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: body("Too many messages. Please try again later."),
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.isTest ? 100_000 : env.RATE_LIMIT_API_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: body("Too many requests. Slow down a little."),
});
