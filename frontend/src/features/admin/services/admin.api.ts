import { api } from "@/services/api-client";
import type { AdminOverview, AdminUser, Inquiry, InquiryStatus, Paged, Role } from "@/types/api";

export const adminApi = {
  overview: () => api.get<AdminOverview>("/admin/overview"),
  users: (q: { search?: string; status: "all" | "active" | "suspended" | "admins"; page: number }) => api.get<Paged<AdminUser>>("/admin/users", { ...q, pageSize: 20 }),
  updateUser: (id: string, body: { suspended?: boolean; role?: Role }) => api.patch<{ user: { id: string; suspended: boolean; role: Role } }>(`/admin/users/${id}`, body),
};

export const inboxApi = {
  list: (q: { status?: InquiryStatus; page?: number }) => api.get<Paged<Inquiry> & { unread: number }>("/admin/inquiries", { ...q }),
  setStatus: (id: string, status: InquiryStatus) => api.patch<{ inquiry: Inquiry }>(`/admin/inquiries/${id}`, { status }),
  remove: (id: string) => api.delete(`/admin/inquiries/${id}`),
  send: (body: { name: string; email: string; company?: string; topic: string; message: string; website?: string }) => api.post<{ ok: true }>("/public/contact", body),
};
