import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PARTICIPANT_HISTORY_KEY,
  localHistorySource,
  readHistory,
  rememberParticipants,
} from "@/features/participants/participant-source";

const person = (name: string, email?: string) => ({
  id: crypto.randomUUID(),
  name,
  ...(email ? { email } : {}),
});

const never = new AbortController().signal;

beforeEach(() => localStorage.clear());

describe("rememberParticipants / readHistory", () => {
  it("stores and reads back participants", () => {
    rememberParticipants([person("Ana"), person("Bruno")]);
    expect(readHistory().map((p) => p.name)).toEqual(["Bruno", "Ana"]);
  });

  it("puts the most recently used first", () => {
    rememberParticipants([person("Ana")]);
    rememberParticipants([person("Bruno")]);
    expect(readHistory().map((p) => p.name)).toEqual(["Bruno", "Ana"]);
  });

  it("does not store the same person twice", () => {
    rememberParticipants([person("Ana")]);
    rememberParticipants([person("ANA")]);
    expect(readHistory()).toHaveLength(1);
  });

  it("caps the history at 200 entries", () => {
    rememberParticipants(Array.from({ length: 250 }, (_, i) => person(`P${i}`)));
    expect(readHistory()).toHaveLength(200);
  });

  it("returns an empty history when the stored value is corrupt", () => {
    localStorage.setItem(PARTICIPANT_HISTORY_KEY, "{not json");
    expect(readHistory()).toEqual([]);
  });

  it("returns an empty history when storage throws", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(readHistory()).toEqual([]);
    spy.mockRestore();
  });

  it("swallows write failures", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(() => rememberParticipants([person("Ana")])).not.toThrow();
    spy.mockRestore();
  });
});

describe("localHistorySource", () => {
  it("matches on any part of the name, case- and accent-insensitively", async () => {
    rememberParticipants([person("José Souza"), person("Ana Lima")]);
    expect((await localHistorySource.search("jose", never)).map((p) => p.name)).toEqual([
      "José Souza",
    ]);
    expect((await localHistorySource.search("lima", never)).map((p) => p.name)).toEqual([
      "Ana Lima",
    ]);
  });

  it("matches on the email too", async () => {
    rememberParticipants([person("Ana", "ana@empresa.com")]);
    expect(await localHistorySource.search("empresa", never)).toHaveLength(1);
  });

  it("returns at most six matches", async () => {
    rememberParticipants(Array.from({ length: 10 }, (_, i) => person(`Ana ${i}`)));
    expect(await localHistorySource.search("ana", never)).toHaveLength(6);
  });

  it("returns nothing for an unmatched query", async () => {
    rememberParticipants([person("Ana")]);
    expect(await localHistorySource.search("zzz", never)).toEqual([]);
  });
});
