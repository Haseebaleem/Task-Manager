import { z } from "zod";
import { uuid } from "./common.js";

export const BOARD_COLORS = ["violet", "indigo", "sky", "teal", "lime", "amber", "orange", "rose", "pink", "slate"] as const;
export const LABEL_COLORS = ["red", "orange", "amber", "lime", "green", "teal", "sky", "blue", "violet", "pink", "slate"] as const;
export const TEMPLATES = ["basic", "software", "content", "empty"] as const;

const boardKey = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{1,5}$/, "2-6 letters or digits, starting with a letter");

export const createBoardSchema = z.object({
  name: z.string().trim().min(2, "Name the board").max(60),
  description: z.string().trim().max(300).optional(),
  color: z.enum(BOARD_COLORS).default("violet"),
  key: boardKey.optional(),
  template: z.enum(TEMPLATES).default("basic"),
});

export const updateBoardSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  color: z.enum(BOARD_COLORS).optional(),
});

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  role: z.enum(["EDITOR", "VIEWER"]).default("EDITOR"),
});
export const memberRoleSchema = z.object({ role: z.enum(["OWNER", "EDITOR", "VIEWER"]) });

export const createColumnSchema = z.object({
  name: z.string().trim().min(1, "Name the column").max(40),
  wipLimit: z.coerce.number().int().min(1).max(99).nullable().optional(),
  isDone: z.boolean().optional(),
});
export const updateColumnSchema = createColumnSchema.partial();
export const moveColumnSchema = z.object({ index: z.number().int().min(0) });
export const deleteColumnSchema = z.object({ moveCardsTo: uuid.optional() });

export const labelSchema = z.object({
  name: z.string().trim().min(1, "Name the label").max(24),
  color: z.enum(LABEL_COLORS),
});
export const updateLabelSchema = labelSchema.partial();

export const activityQuery = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(50).default(20),
});
