import { describe, expect, it } from "vitest";
import ptBR from "@/i18n/messages/pt-BR.json";
import enUS from "@/i18n/messages/en-US.json";

function keyPaths(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("message catalogues", () => {
  it("define exactly the same keys in both locales", () => {
    expect(keyPaths(enUS).sort()).toEqual(keyPaths(ptBR).sort());
  });

  it("leave no message empty", () => {
    for (const catalogue of [ptBR, enUS]) {
      const empties = keyPaths(catalogue).filter((path) => {
        const value = path
          .split(".")
          .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], catalogue);
        return typeof value === "string" && value.trim() === "";
      });
      expect(empties).toEqual([]);
    }
  });
});
