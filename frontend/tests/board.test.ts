import { QueryClient } from "@tanstack/react-query";
import { qk } from "@/constants/query-keys";
import { cardsIn, positionAt, removeCard, upsertCard } from "@/features/boards/utils/board-cache";
import { activeFilterCount, filterCards, NO_FILTERS } from "@/features/boards/utils/board-filter";
import { keyFromName } from "@/features/boards/utils/board-key";
import type { BoardData, CardSummary } from "@/types/api";

const card = (id: string, columnId: string, position: number, extra: Partial<CardSummary> = {}): CardSummary => ({
  id,
  boardId: "b1",
  number: Number(id.slice(1)),
  title: `Card ${id}`,
  columnId,
  position,
  priority: "NONE",
  dueDate: null,
  completedAt: null,
  archivedAt: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  hasDescription: false,
  assigneeIds: [],
  labelIds: [],
  checklist: { done: 0, total: 0 },
  commentCount: 0,
  ...extra,
});

const board = (): BoardData => ({
  board: { id: "b1", name: "Web", description: null, color: "violet", key: "WEB", isDemo: false, myRole: "OWNER", archivedCount: 0, createdAt: "", updatedAt: "" },
  columns: [
    { id: "todo", name: "To do", position: 1024, wipLimit: null, isDone: false },
    { id: "done", name: "Done", position: 2048, wipLimit: null, isDone: true },
  ],
  labels: [{ id: "bug", name: "Bug", color: "red" }],
  members: [],
  cards: [card("c2", "todo", 2048), card("c1", "todo", 1024), card("c3", "todo", 3072), card("c4", "done", 1024)],
});

describe("board cache", () => {
  it("lists a column in position order", () => {
    expect(cardsIn(board(), "todo").map((c) => c.id)).toEqual(["c1", "c2", "c3"]);
  });

  it("places a dropped card between its new neighbours, like the server", () => {
    const b = board();
    expect(positionAt(b, "todo", 1, "c3")).toBe(1536); // between c1 and c2
    expect(positionAt(b, "todo", 0, "c4")).toBeLessThan(1024); // before the first
    expect(positionAt(b, "todo", 3, "c4")).toBeGreaterThan(3072); // after the last
    expect(positionAt(b, "done", 0, "c1")).toBeLessThan(1024);
  });

  it("applies socket upserts and removals to the cached board", () => {
    const qc = new QueryClient();
    qc.setQueryData(qk.board("b1"), board());
    upsertCard(qc, card("c9", "done", 9000));
    upsertCard(qc, card("c1", "done", 500));
    let b = qc.getQueryData<BoardData>(qk.board("b1"))!;
    expect(b.cards).toHaveLength(5);
    expect(cardsIn(b, "done").map((c) => c.id)).toEqual(["c1", "c4", "c9"]);
    // Archived cards leave the board.
    upsertCard(qc, card("c2", "todo", 2048, { archivedAt: "2026-12-02T00:00:00.000Z" }));
    removeCard(qc, "b1", "c3");
    b = qc.getQueryData<BoardData>(qk.board("b1"))!;
    expect(b.cards.map((c) => c.id).sort()).toEqual(["c1", "c4", "c9"]);
  });
});

describe("board filters", () => {
  const now = new Date(2026, 11, 9, 12);
  const cards = [
    card("c1", "todo", 1, { title: "Fix login", assigneeIds: ["u1"], labelIds: ["bug"], priority: "HIGH", dueDate: "2026-12-05T00:00:00.000Z" }),
    card("c2", "todo", 2, { title: "Pricing copy", dueDate: "2026-12-12T00:00:00.000Z" }),
    card("c12", "todo", 3, { title: "Logo", assigneeIds: ["u2"] }),
  ];
  const ids = (f: Partial<typeof NO_FILTERS>) => filterCards(cards, { ...NO_FILTERS, ...f }, "WEB", now).map((c) => c.id);

  it("finds by title or card number", () => {
    expect(ids({ q: "LOG" })).toEqual(["c1", "c12"]);
    expect(ids({ q: "web-12" })).toEqual(["c12"]);
    expect(ids({ q: "2" })).toEqual(["c2"]);
  });

  it("filters by person, unassigned, label, priority and due date", () => {
    expect(ids({ members: ["u1"] })).toEqual(["c1"]);
    expect(ids({ members: ["none"] })).toEqual(["c2"]);
    expect(ids({ labels: ["bug"] })).toEqual(["c1"]);
    expect(ids({ priorities: ["HIGH"] })).toEqual(["c1"]);
    expect(ids({ due: "overdue" })).toEqual(["c1"]);
    expect(ids({ due: "week" })).toEqual(["c2"]);
    expect(ids({ due: "none" })).toEqual(["c12"]);
    expect(activeFilterCount({ ...NO_FILTERS, q: " x ", due: "week" })).toBe(2);
  });
});

describe("board keys", () => {
  it("matches the server rule", () => {
    expect(keyFromName("Website relaunch")).toBe("WR");
    expect(keyFromName("Marketing")).toBe("MAR");
    expect(keyFromName("2027 plan")).toBe("T2P");
    expect(keyFromName("!")).toBe("TASK");
  });
});
