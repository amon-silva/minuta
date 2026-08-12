import { describe, expect, it } from "vitest";
import { appName } from "@/lib/smoke";

describe("scaffold", () => {
  it("resolves modules through the @/ alias", () => {
    expect(appName()).toBe("ata-reuniao");
  });
});
