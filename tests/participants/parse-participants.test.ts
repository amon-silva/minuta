import { describe, expect, it } from "vitest";
import {
  containsSeparator,
  isDuplicate,
  normalizeName,
  parseParticipants,
  parseToken,
} from "@/features/participants/parse-participants";
import type { Participant } from "@/features/meeting/model/types";

const person = (name: string, email?: string): Participant => ({
  id: crypto.randomUUID(),
  name,
  ...(email ? { email } : {}),
});

describe("normalizeName", () => {
  it("strips case, accents, and surrounding space", () => {
    expect(normalizeName("  José  ")).toBe("jose");
    expect(normalizeName("ANA SOUZA")).toBe("ana souza");
    expect(normalizeName("Conceição")).toBe("conceicao");
  });
});

describe("parseToken", () => {
  it("reads a bare name, attaching no email", () => {
    const parsed = parseToken("Ana Souza")!;
    expect(parsed.name).toBe("Ana Souza");
    expect(parsed.email).toBeUndefined();
  });

  it("reads a name with an angle-bracketed address", () => {
    expect(parseToken("Ana Souza <ana@x.com>")).toMatchObject({
      name: "Ana Souza",
      email: "ana@x.com",
    });
  });

  it("uses a bare address as both name and email", () => {
    expect(parseToken("ana@x.com")).toMatchObject({ name: "ana@x.com", email: "ana@x.com" });
  });

  it("falls back to the address when the display name is empty", () => {
    expect(parseToken("<ana@x.com>")).toMatchObject({ name: "ana@x.com", email: "ana@x.com" });
  });

  it("trims surrounding whitespace", () => {
    expect(parseToken("   Bruno   ")).toMatchObject({ name: "Bruno" });
  });

  it("rejects empty and whitespace-only tokens", () => {
    expect(parseToken("")).toBeNull();
    expect(parseToken("    ")).toBeNull();
  });

  it("assigns a distinct id to each participant", () => {
    expect(parseToken("Ana")!.id).not.toBe(parseToken("Ana")!.id);
  });
});

describe("isDuplicate", () => {
  it("matches on the normalized name", () => {
    expect(isDuplicate(person("jose"), [person("José")])).toBe(true);
  });

  it("matches on email even when the display names differ", () => {
    expect(isDuplicate(person("A. Souza", "ana@x.com"), [person("Ana", "ANA@x.com")])).toBe(true);
  });

  it("does not match distinct people", () => {
    expect(isDuplicate(person("Bruno"), [person("Ana")])).toBe(false);
  });
});

describe("parseParticipants", () => {
  it("splits on commas, semicolons, newlines, and tabs", () => {
    const parsed = parseParticipants("Ana, Bruno; Carla\nDiego\tElena", []);
    expect(parsed.map((p) => p.name)).toEqual(["Ana", "Bruno", "Carla", "Diego", "Elena"]);
  });

  it("drops empty segments from doubled separators", () => {
    expect(parseParticipants("Ana,,;  ;Bruno", []).map((p) => p.name)).toEqual(["Ana", "Bruno"]);
  });

  it("excludes people already present", () => {
    expect(parseParticipants("Ana, Bruno", [person("ana")]).map((p) => p.name)).toEqual(["Bruno"]);
  });

  it("deduplicates within the pasted text itself", () => {
    expect(parseParticipants("Ana, ANA, Ana", []).map((p) => p.name)).toEqual(["Ana"]);
  });

  it("returns an empty array for text with no usable tokens", () => {
    expect(parseParticipants("  ,; ", [])).toEqual([]);
  });
});

describe("containsSeparator", () => {
  it("detects pasted text that should split into several chips", () => {
    expect(containsSeparator("Ana, Bruno")).toBe(true);
    expect(containsSeparator("Ana Souza")).toBe(false);
  });
});
