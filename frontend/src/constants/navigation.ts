import { Bell, Gauge, Home, Inbox, KanbanSquare, ListChecks, UserCircle, Users, type LucideIcon } from "lucide-react";
import type { Role } from "@/types/api";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  /** data-tour name, so tours can point at the link. */
  tour?: string;
  /** Badge: unread notifications or new inbox messages. */
  count?: "notifications" | "inbox";
}
export interface NavSection {
  heading: string;
  items: NavItem[];
}

const ALL: Role[] = ["USER", "ADMIN"];

export const NAV: NavSection[] = [
  {
    heading: "Work",
    items: [
      { to: "/app/dashboard", label: "Home", icon: Home, roles: ALL },
      { to: "/app/tasks", label: "My tasks", icon: ListChecks, roles: ALL, tour: "nav-tasks" },
      { to: "/app/boards", label: "Boards", icon: KanbanSquare, roles: ALL, tour: "nav-boards" },
      { to: "/app/notifications", label: "Notifications", icon: Bell, roles: ALL, count: "notifications" },
    ],
  },
  {
    heading: "Admin",
    items: [
      { to: "/app/admin", label: "Overview", icon: Gauge, roles: ["ADMIN"], tour: "nav-admin" },
      { to: "/app/admin/users", label: "People", icon: Users, roles: ["ADMIN"] },
      { to: "/app/admin/inbox", label: "Inbox", icon: Inbox, roles: ["ADMIN"], count: "inbox" },
    ],
  },
  {
    heading: "You",
    items: [{ to: "/app/account", label: "My account", icon: UserCircle, roles: ALL }],
  },
];

export const navFor = (role: Role) => NAV.map((s) => ({ ...s, items: s.items.filter((i) => i.roles.includes(role)) })).filter((s) => s.items.length > 0);
