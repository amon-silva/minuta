import { describe, expect, it } from "vitest";
import { buildCalendarLink, type CalendarStrings } from "@/features/export/calendar-link";
import type { Meeting } from "@/features/meeting/model/types";

const strings: CalendarStrings = {
  agendaHeading: "Pauta",
  untitledItem: (n) => `Item ${n}`,
  linkLabel: "Link",
  fallbackTitle: "Reunião",
};

const meeting: Meeting = {
  meta: {
    subject: "Alinhamento",
    date: "2026-08-12",
    startTime: "09:00",
    targetMinutes: 30,
    location: "Sala 4",
    link: "https://meet.google.com/abc",
  },
  participants: [],
  agenda: [
    { id: "a1", title: "Orçamento", owner: "Ana", minutes: 10, note: "" },
    { id: "a2", title: "", owner: "", minutes: 20, note: "" },
  ],
  actions: [],
};

const build = (m: Meeting = meeting) =>
  buildCalendarLink(m, { timeZone: "America/Sao_Paulo", strings });

const urlOf = (m?: Meeting) => {
  const result = build(m);
  if (!result.ok) throw new Error(`expected a url, got ${result.reason}`);
  return new URL(result.url);
};

describe("buildCalendarLink", () => {
  it("refuses without a date", () => {
    expect(build({ ...meeting, meta: { ...meeting.meta, date: "" } })).toEqual({
      ok: false,
      reason: "no-date",
    });
  });

  it("refuses when the agenda has no minutes", () => {
    expect(build({ ...meeting, agenda: [] })).toEqual({ ok: false, reason: "no-duration" });
  });

  it("spans the meeting start to its computed end", () => {
    expect(urlOf().searchParams.get("dates")).toBe("20260812T090000/20260812T093000");
  });

  it("carries the subject, location, and time zone", () => {
    const url = urlOf();
    expect(url.searchParams.get("text")).toBe("Alinhamento");
    expect(url.searchParams.get("location")).toBe("Sala 4");
    expect(url.searchParams.get("ctz")).toBe("America/Sao_Paulo");
  });

  it("falls back to a generic title when the subject is blank", () => {
    const url = urlOf({ ...meeting, meta: { ...meeting.meta, subject: "" } });
    expect(url.searchParams.get("text")).toBe("Reunião");
  });

  it("falls back to the meeting link when there is no location", () => {
    const url = urlOf({ ...meeting, meta: { ...meeting.meta, location: "" } });
    expect(url.searchParams.get("location")).toBe("https://meet.google.com/abc");
  });

  it("writes the agenda into the description with clock times", () => {
    const details = urlOf().searchParams.get("details") ?? "";
    expect(details).toContain("Pauta (30 min)");
    expect(details).toContain("09:00 · Orçamento (10 min) — Ana");
    expect(details).toContain("09:10 · Item 2 (20 min)");
    expect(details).toContain("Link: https://meet.google.com/abc");
  });
});
