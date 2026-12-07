import type { NextFunction, Request, Response } from "express";
import { ZodError, z } from "zod";
import { logger } from "../config/logger.js";
import { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../utils/errors.js";

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction) =>
  next(AppError.notFound(`No route for ${req.method} ${req.path}`));

/** Prisma 7 + driver adapter: meta.driverAdapterError.cause.constraint.index = "User_email_key". */
function duplicateField(meta: Record<string, unknown> | undefined) {
  const cause = (meta?.driverAdapterError as { cause?: { constraint?: { index?: string; fields?: string[] }; table?: string } } | undefined)?.cause;
  const target = meta?.target as string[] | string | undefined;
  let fields: string[] = Array.isArray(target) ? target : target ? [target] : (cause?.constraint?.fields ?? []);
  if (!fields.length && cause?.constraint?.index) {
    fields = [cause.constraint.index.replace(new RegExp(`^${cause.table ?? "[^_]+"}_`), "").replace(/_key$/, "")];
  }
  return fields.map((f) => FIELD_NAMES[f.replaceAll('"', "")] ?? f).join(", ") || "value";
}

const FIELD_NAMES: Record<string, string> = { email: "email", name: "name", boardId_name: "label name" };

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const field = first?.path.join(".");
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: first ? `${field ? `${field}: ` : ""}${first.message}` : "Invalid request",
        details: z.flattenError(err),
      },
    });
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({ error: { code: "DUPLICATE", message: `That ${duplicateField(err.meta)} is already in use` } });
      return;
    }
    if (err.code === "P2025") {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Record not found" } });
      return;
    }
  }
  // Malformed JSON bodies.
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: { code: "BAD_JSON", message: "The request body is not valid JSON" } });
    return;
  }
  logger.error(`${req.method} ${req.originalUrl}: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } });
}
