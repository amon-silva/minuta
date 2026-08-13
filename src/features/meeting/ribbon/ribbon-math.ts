import { hhmmToMinutes, minutesToHHMM, totalMinutes } from "../model/time";
import type { AgendaItem } from "../model/types";

export const RIBBON_COLORS = [
  "#124E4A",
  "#1D6B63",
  "#2E8A7C",
  "#4FA294",
  "#7CBBAE",
  "#A8D2C8",
] as const;

export type Segment = {
  id: string;
  label: string;
  owner: string;
  minutes: number;
  /** Share of the ribbon width, 0..1. */
  ratio: number;
  start: string;
  end: string;
  overTarget: boolean;
  color: string;
};

export type RibbonModel = {
  segments: Segment[];
  total: number;
  scale: number;
  /** Position of the target marker, or null when the agenda fits the target. */
  targetRatio: number | null;
  /** Minutes remaining against the target; negative when overrunning. */
  slack: number;
  end: string;
};

type Options = {
  startTime: string;
  targetMinutes: number;
  fallbackLabel: (index: number) => string;
};

export function buildRibbon(agenda: AgendaItem[], options: Options): RibbonModel {
  const target = Math.max(1, options.targetMinutes || 0);
  const total = totalMinutes(agenda);
  const scale = Math.max(total, target);
  const startMinutes = hhmmToMinutes(options.startTime);

  const segments: Segment[] = [];
  let elapsed = 0;

  agenda.forEach((item, index) => {
    const minutes = Number.isFinite(item.minutes) ? item.minutes : 0;
    if (minutes <= 0) return;
    segments.push({
      id: item.id,
      label: item.title.trim() || options.fallbackLabel(index),
      owner: item.owner,
      minutes,
      ratio: minutes / scale,
      start: minutesToHHMM(startMinutes + elapsed),
      end: minutesToHHMM(startMinutes + elapsed + minutes),
      overTarget: elapsed >= target,
      color: RIBBON_COLORS[index % RIBBON_COLORS.length],
    });
    elapsed += minutes;
  });

  return {
    segments,
    total,
    scale,
    targetRatio: target < total ? target / scale : null,
    slack: target - total,
    end: minutesToHHMM(startMinutes + total),
  };
}
