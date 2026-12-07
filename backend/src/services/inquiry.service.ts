import { prisma } from "../config/prisma.js";
import type { InquiryStatus, Prisma } from "../generated/prisma/client.js";
import { AppError } from "../utils/errors.js";
import { paged, skipTake } from "../utils/pagination.js";

export async function createInquiry(input: { name: string; email: string; company?: string | undefined; topic: string; message: string }, ip?: string) {
  const inquiry = await prisma.inquiry.create({ data: { ...input, company: input.company || null, ipAddress: ip ?? null } });
  return { id: inquiry.id };
}

export async function listInquiries(q: { status?: InquiryStatus | undefined; page: number; pageSize: number }) {
  // Without a filter: everything except archived.
  const where: Prisma.InquiryWhereInput = q.status ? { status: q.status } : { status: { not: "ARCHIVED" } };
  const [items, total, unread] = await Promise.all([
    prisma.inquiry.findMany({ where, orderBy: { createdAt: "desc" }, ...skipTake(q.page, q.pageSize) }),
    prisma.inquiry.count({ where }),
    prisma.inquiry.count({ where: { status: "NEW" } }),
  ]);
  return { ...paged(items, total, q.page, q.pageSize), unread };
}

export async function setInquiryStatus(id: string, status: InquiryStatus) {
  const found = await prisma.inquiry.findUnique({ where: { id } });
  if (!found) throw AppError.notFound("Message not found");
  return prisma.inquiry.update({ where: { id }, data: { status } });
}

export async function deleteInquiry(id: string) {
  const found = await prisma.inquiry.findUnique({ where: { id } });
  if (!found) throw AppError.notFound("Message not found");
  await prisma.inquiry.delete({ where: { id } });
}
