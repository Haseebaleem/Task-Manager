/**
 * Page tours. Each step points at an element (a CSS selector, usually a data-tour attribute)
 * or, with no target, shows in the middle of the screen. Steps whose element is not on the
 * screen right now (an empty list, the phone layout) are skipped.
 */
export interface TourStep {
  target?: string | string[];
  title: string;
  body: string;
}

export interface Tour {
  id: string;
  /** Route pattern; ":id" matches one path segment. */
  path: string;
  steps: TourStep[];
}

const tag = (name: string) => `[data-tour="${name}"]`;

const help: TourStep = {
  target: tag("help"),
  title: "Replay this tour anytime",
  body: "Every page has its own short tour. Press the ? button to see it again.",
};

const nav: TourStep = {
  target: [tag("sidebar"), tag("menu-button")],
  title: "Everything is one click away",
  body: "Home, your tasks, every board and your notifications. On a phone the menu opens from this button.",
};

const bell: TourStep = {
  target: tag("bell"),
  title: "Notifications arrive live",
  body: "When someone assigns you, @mentions you, replies to you or sends your card back, the bell lights up the same second.",
};

export const TOURS: Tour[] = [
  {
    id: "dashboard",
    path: "/app/dashboard",
    steps: [
      { title: "Welcome to Task-Manager", body: "Your home page: what is on your plate across every board and what the team got done. It refreshes every minute." },
      { target: tag("kpis"), title: "Your week at a glance", body: "Open cards assigned to you, what is overdue, what is due in the next 7 days and what you finished." },
      { target: tag("chart"), title: "Team throughput", body: "Cards created and completed per day on your boards. Hover a day for the numbers." },
      { target: tag("priority"), title: "By priority", body: "Your open cards from urgent to none: work from the top." },
      { target: tag("upcoming"), title: "Coming up", body: "Your dated cards, soonest first. Click one to open it on its board." },
      { target: tag("recent"), title: "What everyone is doing", body: "The latest moves, edits and comments across your boards." },
      bell,
      nav,
      help,
    ],
  },
  {
    id: "boards",
    path: "/app/boards",
    steps: [
      { title: "Your boards", body: "Every board you are a member of, with its progress, overdue cards and members." },
      { target: tag("new-board"), title: "Start a board", body: "Pick a template (simple, software sprint, content calendar) or start blank. You can change columns and labels later." },
      { target: tag("list"), title: "Open one", body: "Your role on each board is shown on its card: owners manage it, editors work on it, viewers read." },
      { target: tag("sidebar-boards"), title: "Quick switch", body: "Your boards are also in the menu, one click from any page." },
      help,
    ],
  },
  {
    id: "board",
    path: "/app/boards/:id",
    steps: [
      { title: "A live board", body: "Everything here updates for everyone at once. Try it: sign in as another demo teammate in a second window and move a card." },
      { target: tag("board"), title: "Drag cards across", body: "Drag a card to another column or another spot. On a phone, press and hold a card first. Click a card to open it." },
      { target: tag("column"), title: "Columns", body: "The number shows how many cards a column holds; it turns red above its work-in-progress limit. The menu renames, limits or moves a column." },
      { target: tag("add-column"), title: "Shape your process", body: "Add columns for each step. Mark one as the done column: cards dropped there count as completed." },
      { target: tag("filters"), title: "Find cards fast", body: "Search by title or number (press / from anywhere), or filter by person, label, priority and due date. Press n to add a card." },
      { target: tag("presence"), title: "Who is here", body: "Live shows the connection; avatars are the teammates looking at this board right now." },
      { target: tag("view-toggle"), title: "Columns or list", body: "The list view groups the same cards by column: handy on a phone." },
      { target: tag("board-actions"), title: "History, archive, settings", body: "Every change on the board, archived cards you can restore, and settings for members, labels and the board itself." },
      help,
    ],
  },
  {
    id: "tasks",
    path: "/app/tasks",
    steps: [
      { title: "Everything assigned to you", body: "One list across every board, so nothing hides on a board you rarely open." },
      { target: tag("filters"), title: "Narrow it down", body: "Open, done or all; due today or this week; a priority or one board. The filters stay in the address, so you can bookmark a view." },
      { target: tag("list"), title: "Jump to the card", body: "Click a task to open it on its board, with its comments and checklist." },
      help,
    ],
  },
  {
    id: "notifications",
    path: "/app/notifications",
    steps: [
      { title: "Your notifications", body: "Assignments, @mentions, replies, comments on your cards, cards sent back and boards you were added to." },
      { target: tag("filters"), title: "Unread first", body: "Show only what you have not opened yet. Opening one marks it read." },
      { target: tag("list"), title: "Straight to the card", body: "Click one to open the card it is about." },
      bell,
      help,
    ],
  },
  {
    id: "admin",
    path: "/app/admin",
    steps: [
      { title: "Admin overview", body: "How the app is used. Admins manage accounts; they cannot read boards they are not members of." },
      { target: tag("kpis"), title: "The numbers", body: "People, who was active this week, boards, cards and cards completed." },
      { target: tag("chart"), title: "Last 14 days", body: "New sign-ups and actions (moves, edits, comments) per day." },
      { target: tag("shortcuts"), title: "Shortcuts", body: "People, suspended accounts and the contact inbox." },
      help,
    ],
  },
  {
    id: "admin-users",
    path: "/app/admin/users",
    steps: [
      { target: tag("filters"), title: "Find anyone", body: "Search by name or email, or show only suspended people or admins." },
      { target: tag("list"), title: "Manage accounts", body: "Suspend misuse (they are signed out at once), allow them back, or make someone an admin. Demo accounts stay as they are." },
      help,
    ],
  },
  {
    id: "admin-inbox",
    path: "/app/admin/inbox",
    steps: [
      { target: tag("filters"), title: "The inbox", body: "Messages from the public contact page. New ones are counted in the menu." },
      { target: tag("list"), title: "Read and reply", body: "Open a message to read it, reply by email, archive it or delete it." },
      help,
    ],
  },
  {
    id: "account",
    path: "/app/account",
    steps: [
      { target: tag("profile"), title: "Your name", body: "Shown on cards, comments and in @mentions." },
      { target: tag("avatar-colour"), title: "Your colour", body: "Pick the colour of your avatar so teammates spot you on cards." },
      { target: tag("password"), title: "Your password", body: "At least 10 characters with upper case, lower case and a digit." },
      { target: tag("delete-account"), title: "Leave for good", body: "Deleting your account hands your boards to an editor and removes your personal data." },
      help,
    ],
  },
];

const matches = (pattern: string, path: string) => {
  const a = pattern.split("/").filter(Boolean);
  const b = path.split("/").filter(Boolean);
  return a.length === b.length && a.every((seg, i) => seg.startsWith(":") ? b[i] !== "new" : seg === b[i]);
};

export const findTour = (pathname: string) => TOURS.find((t) => matches(t.path, pathname));
