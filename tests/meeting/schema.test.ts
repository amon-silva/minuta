import { describe, expect, it } from "vitest";
import { emptyMeeting, parseStoredMeeting } from "@/features/meeting/model/schema";

describe("parseStoredMeeting", () => {
  it("accepts a well-formed meeting", () => {
    const meeting = emptyMeeting();
    expect(parseStoredMeeting(meeting)).toEqual(meeting);
  });

  it("rejects a meeting missing required fields", () => {
    expect(parseStoredMeeting({ meta: { subject: "x" } })).toBeNull();
  });

  it("rejects values of the wrong shape", () => {
    expect(parseStoredMeeting(null)).toBeNull();
    expect(parseStoredMeeting("draft")).toBeNull();
    expect(parseStoredMeeting({ ...emptyMeeting(), agenda: "nope" })).toBeNull();
  });

  it("rejects an agenda item with non-numeric minutes", () => {
    const broken = emptyMeeting();
    const corrupted = {
      ...broken,
      agenda: [{ id: "a", title: "", owner: "", minutes: "ten", note: "" }],
    };
    expect(parseStoredMeeting(corrupted)).toBeNull();
  });
});
