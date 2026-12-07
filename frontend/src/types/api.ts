/** Shapes the API returns (see backend/src/services). Dates are ISO strings. */

export type Role = "USER" | "ADMIN";
export type BoardRole = "OWNER" | "EDITOR" | "VIEWER";
export type Priority = "NONE" | "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface Person {
  id: string;
  name: string;
  avatarHue: number;
}
export interface Member extends Person {
  email: string;
  role: BoardRole;
  joinedAt?: string;
}

export interface BoardListItem {
  id: string;
  name: string;
  description: string | null;
  color: string;
  key: string;
  isDemo: boolean;
  role: BoardRole;
  updatedAt: string;
  cards: { total: number; completed: number; overdue: number };
  members: Member[];
}

export interface Column {
  id: string;
  name: string;
  position: number;
  wipLimit: number | null;
  isDone: boolean;
}
export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface CardSummary {
  id: string;
  boardId: string;
  number: number;
  title: string;
  columnId: string;
  position: number;
  priority: Priority;
  dueDate: string | null;
  completedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  hasDescription: boolean;
  assigneeIds: string[];
  labelIds: string[];
  checklist: { done: number; total: number };
  commentCount: number;
}

export interface BoardData {
  board: {
    id: string;
    name: string;
    description: string | null;
    color: string;
    key: string;
    isDemo: boolean;
    myRole: BoardRole;
    archivedCount: number;
    createdAt: string;
    updatedAt: string;
  };
  columns: Column[];
  labels: Label[];
  members: Member[];
  cards: CardSummary[];
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  position: number;
}

export interface CardDetail {
  id: string;
  boardId: string;
  number: number;
  title: string;
  description: string | null;
  priority: Priority;
  dueDate: string | null;
  completedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  column: { id: string; name: string; isDone: boolean };
  createdBy: Person;
  assignees: Person[];
  labels: Label[];
  checklist: ChecklistItem[];
  commentCount: number;
  myRole: BoardRole;
}

export interface Comment {
  id: string;
  cardId: string;
  parentId: string | null;
  body: string;
  editedAt: string | null;
  createdAt: string;
  author: Person;
  replies?: Comment[];
}

export type ActivityType =
  | "BOARD_CREATED"
  | "BOARD_UPDATED"
  | "MEMBER_ADDED"
  | "MEMBER_ROLE_CHANGED"
  | "MEMBER_REMOVED"
  | "COLUMN_CREATED"
  | "COLUMN_UPDATED"
  | "COLUMN_DELETED"
  | "CARD_CREATED"
  | "CARD_UPDATED"
  | "CARD_MOVED"
  | "CARD_MOVED_BACK"
  | "CARD_COMPLETED"
  | "CARD_ARCHIVED"
  | "CARD_RESTORED"
  | "CARD_DELETED"
  | "COMMENT_ADDED";

export interface Activity {
  id: string;
  type: ActivityType;
  metadata: Record<string, unknown>;
  createdAt: string;
  user: Person;
  card: { id: string; number: number; title: string } | null;
  board?: { id: string; name: string; key: string; color: string };
}

export type NotificationType = "ASSIGNED" | "MENTIONED" | "COMMENTED" | "REPLIED" | "ADDED_TO_BOARD" | "MOVED_BACK";
export interface Notification {
  id: string;
  type: NotificationType;
  text: string | null;
  readAt: string | null;
  createdAt: string;
  actor: Person;
  board: { id: string; name: string; key: string; color: string };
  card: { id: string; number: number; title: string } | null;
}

export interface Task {
  id: string;
  number: number;
  title: string;
  priority: Priority;
  dueDate: string | null;
  completedAt: string | null;
  updatedAt: string;
  createdAt: string;
  board: { id: string; name: string; key: string; color: string };
  column: { id: string; name: string; isDone: boolean };
  labels: Label[];
  checklist: { done: number; total: number };
  commentCount: number;
}

export interface Dashboard {
  counts: { assignedOpen: number; overdue: number; dueThisWeek: number; completedThisWeek: number; boards: number };
  byPriority: { priority: Priority; count: number }[];
  last14Days: { day: string; completed: number; created: number }[];
  upcoming: Task[];
  recentActivity: Activity[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export interface AdminOverview {
  counts: { users: number; newUsers: number; activeUsers: number; suspended: number; boards: number; cards: number; completed: number; unread: number };
  last14Days: { day: string; signups: number; actions: number }[];
}
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  avatarHue: number;
  role: Role;
  suspended: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  boards: number;
  assigned: number;
  isDemo: boolean;
}

export type InquiryStatus = "NEW" | "READ" | "ARCHIVED";
export interface Inquiry {
  id: string;
  name: string;
  email: string;
  company: string | null;
  topic: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
}

export interface DemoAccount {
  email: string;
  password: string;
  name: string;
  role: Role;
  avatarHue: number;
}
