import { describe, expect, it } from "vitest";
import { buildRibbon } from "@/features/meeting/ribbon/ribbon-math";
import type { AgendaItem } from "@/features/meeting/model/types";

const item = (id: string, minutes: number, title = ""): AgendaItem => ({
  id,
  title,
  owner: "",
  minutes,
  note: "",
});

const options = {
  startTime: "09:00",
  targetMinutes: 30,
  fallbackLabel: (index: number) => `Item ${index + 1}`,
};

describe("buildRibbon", () => {
  it("sizes segments against the total when the total fills the target", () => {
    const model = buildRibbon([item("a", 10), item("b", 20)], options);
    expect(model.total).toBe(30);
    expect(model.scale).toBe(30);
    expect(model.segments.map((s) => s.ratio)).toEqual([1 / 3, 2 / 3]);
  });

  it("scales against the target when the agenda is shorter than it", () => {
    const model = buildRibbon([item("a", 10)], options);
    expect(model.scale).toBe(30);
    expect(model.segments[0].ratio).toBeCloseTo(1 / 3);
    expect(model.slack).toBe(20);
  });

  it("omits items with zero or negative minutes", () => {
    const model = buildRibbon([item("a", 0), item("b", 10), item("c", -5)], options);
    expect(model.segments.map((s) => s.id)).toEqual(["b"]);
  });

  it("marks segments that begin at or past the target as over", () => {
    const model = buildRibbon([item("a", 30), item("b", 10)], options);
    expect(model.segments.map((s) => s.overTarget)).toEqual([false, true]);
  });

  it("positions the target line only when the agenda overruns", () => {
    expect(buildRibbon([item("a", 10)], options).targetRatio).toBeNull();
    const over = buildRibbon([item("a", 60)], options);
    expect(over.targetRatio).toBeCloseTo(0.5);
    expect(over.slack).toBe(-30);
  });

  it("computes clock times for each segment", () => {
    const model = buildRibbon([item("a", 10), item("b", 20)], options);
    expect(model.segments[0]).toMatchObject({ start: "09:00", end: "09:10" });
    expect(model.segments[1]).toMatchObject({ start: "09:10", end: "09:30" });
  });

  it("labels untitled items with the supplied fallback and keeps titles otherwise", () => {
    const model = buildRibbon([item("a", 5), item("b", 5, "Orçamento")], options);
    expect(model.segments.map((s) => s.label)).toEqual(["Item 1", "Orçamento"]);
  });

  it("returns an empty model for an empty agenda", () => {
    const model = buildRibbon([], options);
    expect(model.segments).toEqual([]);
    expect(model.total).toBe(0);
    expect(model.scale).toBe(30);
  });

  it("assigns colours cyclically by agenda position", () => {
    const many = Array.from({ length: 8 }, (_, i) => item(`i${i}`, 5));
    const model = buildRibbon(many, options);
    expect(model.segments[0].color).toBe(model.segments[6].color);
  });
});
