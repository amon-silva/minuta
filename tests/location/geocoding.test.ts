import { afterEach, describe, expect, it, vi } from "vitest";
import {
  mapsEmbedUrl,
  mapsSearchUrl,
  photonSource,
  toSuggestion,
} from "@/features/location/geocoding";

afterEach(() => vi.unstubAllGlobals());

describe("toSuggestion", () => {
  it("combines the name with the street and number", () => {
    expect(
      toSuggestion({
        name: "Padaria",
        street: "Rua Augusta",
        housenumber: "100",
        city: "São Paulo",
        state: "SP",
      }),
    ).toEqual({ primary: "Padaria — Rua Augusta, 100", secondary: "São Paulo · SP" });
  });

  it("falls back to the street when there is no name", () => {
    expect(toSuggestion({ street: "Rua Augusta", city: "São Paulo" })).toEqual({
      primary: "Rua Augusta",
      secondary: "São Paulo",
    });
  });

  it("promotes the region when nothing more specific exists", () => {
    expect(toSuggestion({ city: "Recife", country: "Brasil" })).toEqual({
      primary: "Recife",
      secondary: "Recife · Brasil",
    });
  });

  it("rejects a feature with nothing usable", () => {
    expect(toSuggestion({})).toBeNull();
  });
});

describe("photonSource", () => {
  it("maps the API response into suggestions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ features: [{ properties: { street: "Rua A", city: "SP" } }] }),
      }),
    );
    const found = await photonSource.search("rua a", new AbortController().signal);
    expect(found).toEqual([{ primary: "Rua A", secondary: "SP" }]);
  });

  it("returns nothing when the service is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(photonSource.search("rua a", new AbortController().signal)).resolves.toEqual([]);
  });

  it("returns nothing on a non-OK response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await expect(photonSource.search("rua a", new AbortController().signal)).resolves.toEqual([]);
  });
});

describe("map URLs", () => {
  it("encodes the query for search and embed", () => {
    expect(mapsSearchUrl("Rua A, 10")).toContain("query=Rua%20A%2C%2010");
    expect(mapsEmbedUrl("Rua A, 10")).toContain("output=embed");
  });
});
