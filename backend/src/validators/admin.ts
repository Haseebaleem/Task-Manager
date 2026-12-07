import { z } from "zod";

export const usersQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(["all", "active", "suspended", "admins"]).default("all"),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export const updateUserSchema = z.object({ suspended: z.boolean().optional(), role: z.enum(["USER", "ADMIN"]).optional() });
export const inquiriesQuery = z.object({
  status: z.enum(["NEW", "READ", "ARCHIVED"]).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export const inquiryStatusSchema = z.object({ status: z.enum(["NEW", "READ", "ARCHIVED"]) });
