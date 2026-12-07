import { daysUntil, dueLabel, dueState } from "@/utils/format";

// A fixed local "now": Wednesday 9 December 2026, mid-morning.
const now = new Date(2026, 11, 9, 10, 30);

describe("due dates", () => {
  it("counts whole calendar days from today", () => {
    expect(daysUntil("2026-12-09T00:00:00.000Z", now)).toBe(0);
    expect(daysUntil("2026-12-10T00:00:00.000Z", now)).toBe(1);
    expect(daysUntil("2026-12-08T00:00:00.000Z", now)).toBe(-1);
    expect(daysUntil("2027-01-01T00:00:00.000Z", now)).toBe(23);
  });

  it("labels near days in words and far days as dates", () => {
    expect(dueLabel("2026-12-09T00:00:00.000Z", now)).toBe("Today");
    expect(dueLabel("2026-12-10T00:00:00.000Z", now)).toBe("Tomorrow");
    expect(dueLabel("2026-12-08T00:00:00.000Z", now)).toBe("Yesterday");
    expect(dueLabel("2026-12-06T00:00:00.000Z", now)).toBe("3 days ago");
    expect(dueLabel("2026-12-24T00:00:00.000Z", now)).toBe("Thu 24 Dec");
    expect(dueLabel("2027-01-05T00:00:00.000Z", now)).toMatch(/2027/);
  });

  it("colours by closeness, done wins", () => {
    expect(dueState("2026-12-01T00:00:00.000Z", false, now)).toBe("overdue");
    expect(dueState("2026-12-09T00:00:00.000Z", false, now)).toBe("today");
    expect(dueState("2026-12-11T00:00:00.000Z", false, now)).toBe("soon");
    expect(dueState("2026-12-20T00:00:00.000Z", false, now)).toBe("later");
    expect(dueState("2026-12-01T00:00:00.000Z", true, now)).toBe("done");
  });
});
