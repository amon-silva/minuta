import { describe, expect, it } from "vitest";
import { todayISO } from "@/features/meeting/model/time";

describe("todayISO", () => {
  it("formats the local calendar date", () => {
    expect(todayISO(new Date(2026, 7, 12, 10, 30))).toBe("2026-08-12");
  });

  it("pads single-digit months and days", () => {
    expect(todayISO(new Date(2026, 0, 5, 10, 0))).toBe("2026-01-05");
  });

  it("uses the local date late at night, not the UTC one", () => {
    // 21:00 local is already the next day in UTC for negative offsets, which is
    // how the original app dated meetings a day ahead in Brazil.
    expect(todayISO(new Date(2026, 7, 12, 21, 0))).toBe("2026-08-12");
  });
});
