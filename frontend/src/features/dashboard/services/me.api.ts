import { api } from "@/services/api-client";
import type { Dashboard, Notification, Paged, Priority, Task } from "@/types/api";

export interface TaskQuery {
  status: "open" | "done" | "all";
  due: "any" | "overdue" | "today" | "week" | "none";
  priority?: Priority;
  boardId?: string;
  search?: string;
  sort: "due" | "priority" | "updated" | "created";
  page: number;
  pageSize: number;
}

export const meApi = {
  dashboard: () => api.get<Dashboard>("/me/dashboard"),
  tasks: (q: TaskQuery) => api.get<Paged<Task> & { boards: { id: string; name: string; key: string; color: string }[] }>("/me/tasks", { ...q }),
  notifications: (q: { unread?: boolean; page: number; pageSize?: number }) =>
    api.get<Paged<Notification> & { unread: number }>("/notifications", { page: q.page, pageSize: q.pageSize ?? 20, ...(q.unread ? { unread: "true" } : {}) }),
  markRead: (ids?: string[]) => api.post<{ updated: number }>("/notifications/read", ids ? { ids } : {}),
};
