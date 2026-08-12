import { describe, expect, it } from "vitest";
import {
  hhmmToMinutes,
  minutesToHHMM,
  scheduleFor,
  totalMinutes,
} from "@/features/meeting/model/time";
import type { AgendaItem } from "@/features/meeting/model/types";

const item = (minutes: number): AgendaItem => ({
  id: crypto.randomUUID(),
  title: "",
  owner: "",
  minutes,
  note: "",
});

describe("minutesToHHMM", () => {
  it("pads hours and minutes", () => {
    expect(minutesToHHMM(9 * 60)).toBe("09:00");
    expect(minutesToHHMM(9 * 60 + 5)).toBe("09:05");
  });

  it("wraps past midnight", () => {
    expect(minutesToHHMM(1440)).toBe("00:00");
    expect(minutesToHHMM(1440 + 90)).toBe("01:30");
  });

  it("wraps negative values", () => {
    expect(minutesToHHMM(-30)).toBe("23:30");
  });
});

describe("hhmmToMinutes", () => {
  it("parses a valid time", () => {
    expect(hhmmToMinutes("14:45")).toBe(14 * 60 + 45);
  });

  it("falls back to 09:00 for unparseable input", () => {
    expect(hhmmToMinutes("")).toBe(540);
    expect(hhmmToMinutes("nonsense")).toBe(540);
    expect(hhmmToMinutes("25:00")).toBe(540);
    expect(hhmmToMinutes("10:75")).toBe(540);
  });
});

describe("totalMinutes", () => {
  it("sums item minutes", () => {
    expect(totalMinutes([item(10), item(15), item(5)])).toBe(30);
  });

  it("treats negative and NaN minutes as zero", () => {
    expect(totalMinutes([item(10), item(-5), item(Number.NaN)])).toBe(10);
  });

  it("is zero for an empty agenda", () => {
    expect(totalMinutes([])).toBe(0);
  });
});

describe("scheduleFor", () => {
  it("chains start and end times from the meeting start", () => {
    expect(scheduleFor([item(10), item(15)], "09:00")).toEqual([
      { start: 540, end: 550 },
      { start: 550, end: 565 },
    ]);
  });

  it("gives zero-minute items an empty span rather than skipping them", () => {
    expect(scheduleFor([item(0), item(10)], "09:00")).toEqual([
      { start: 540, end: 540 },
      { start: 540, end: 550 },
    ]);
  });
});
