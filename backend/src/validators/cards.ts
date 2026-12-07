import { z } from "zod";
import { uuid } from "./common.js";

export const PRIORITIES = ["NONE", "LOW", "MEDIUM", "HIGH", "URGENT"] as const;

/** "2026-12-24" (a calendar day, stored as midnight UTC) or null to clear. */
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Not a real date");

export const createCardSchema = z.object({
  columnId: uuid,
  title: z.string().trim().min(1, "Give the card a title").max(200),
  description: z.string().trim().max(5000).optional(),
  priority: z.enum(PRIORITIES).default("NONE"),
  dueDate: day.nullable().optional(),
  assigneeIds: z.array(uuid).max(10).default([]),
  labelIds: z.array(uuid).max(10).default([]),
  /** Add at the top of the column instead of the bottom. */
  top: z.boolean().default(false),
});

export const updateCardSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate: day.nullable().optional(),
  assigneeIds: z.array(uuid).max(10).optional(),
  labelIds: z.array(uuid).max(10).optional(),
});

export const moveCardSchema = z.object({
  columnId: uuid,
  /** Index among the target column's cards (without the moved card). */
  index: z.number().int().min(0),
  /** Required when the card goes back to an earlier column. */
  reason: z.string().trim().max(500).optional(),
});

export const checklistAddSchema = z.object({ text: z.string().trim().min(1).max(200) });
export const checklistUpdateSchema = z.object({ text: z.string().trim().min(1).max(200).optional(), done: z.boolean().optional() });

export const commentSchema = z.object({
  body: z.string().trim().min(1, "Write something").max(4000),
  parentId: uuid.optional(),
  /** Members picked in the @ menu. */
  mentionIds: z.array(uuid).max(20).default([]),
});
export const editCommentSchema = z.object({ body: z.string().trim().min(1).max(4000) });

export const myTasksQuery = z.object({
  status: z.enum(["open", "done", "all"]).default("open"),
  due: z.enum(["any", "overdue", "today", "week", "none"]).default("any"),
  priority: z.enum(PRIORITIES).optional(),
  boardId: uuid.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(["due", "priority", "updated", "created"]).default("due"),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(25),
});

export const notificationsQuery = z.object({
  unread: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(50).default(20),
});
export const markReadSchema = z.object({ ids: z.array(uuid).max(200).optional() });
