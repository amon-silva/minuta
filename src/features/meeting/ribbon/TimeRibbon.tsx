"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMeetingStore } from "../model/store";
import { buildRibbon } from "./ribbon-math";
import { RibbonTooltip } from "./RibbonTooltip";

export function TimeRibbon() {
  const t = useTranslations("ribbon");
  const agenda = useMeetingStore((s) => s.agenda);
  const startTime = useMeetingStore((s) => s.meta.startTime);
  const targetMinutes = useMeetingStore((s) => s.meta.targetMinutes);
  const [hovered, setHovered] = useState<number | null>(null);

  const model = buildRibbon(agenda, {
    startTime,
    targetMinutes,
    fallbackLabel: (index) => `${index + 1}`,
  });

  const balance =
    model.slack === 0
      ? t("onTarget")
      : model.slack > 0
        ? t("slack", { count: model.slack })
        : t("over", { count: Math.abs(model.slack) });

  // Centre of the hovered segment, as a percentage of the ribbon width.
  const tooltipLeft = (() => {
    if (hovered === null) return "0%";
    const before = model.segments
      .slice(0, hovered)
      .reduce((sum, segment) => sum + segment.ratio, 0);
    return `${(before + model.segments[hovered].ratio / 2) * 100}%`;
  })();

  return (
    <div
      data-print-hidden
      className="sticky top-0 z-[15] mb-4 border-b border-line bg-paper py-2.5"
    >
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          {t("title")}
        </span>
        <span className={`font-mono text-[12.5px] ${model.slack < 0 ? "text-alert" : "text-ink"}`}>
          {t("summary", { total: model.total, end: model.end, balance })}
        </span>
      </div>

      <div className="relative">
        <ul
          role="list"
          className="relative m-0 flex h-[34px] list-none overflow-hidden rounded-md border border-line p-0"
        >
          {model.segments.length === 0 ? (
            <li className="flex w-full items-center pl-2.5 font-mono text-[11px] text-muted">
              {t("empty")}
            </li>
          ) : (
            model.segments.map((segment, index) => (
              <li
                key={segment.id}
                aria-label={t("segment", {
                  label: segment.label,
                  start: segment.start,
                  end: segment.end,
                  minutes: segment.minutes,
                })}
                onMouseEnter={() => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
                style={{
                  flex: `0 0 ${segment.ratio * 100}%`,
                  background: segment.overTarget ? undefined : segment.color,
                }}
                className={`ribbon-seg flex min-w-[2px] items-center justify-center overflow-hidden whitespace-nowrap font-mono text-[10.5px] text-white ${
                  segment.overTarget ? "bg-alert" : ""
                }`}
              >
                {segment.ratio > 0.1 ? segment.minutes : ""}
              </li>
            ))
          )}

          {model.targetRatio !== null ? (
            <span
              style={{ left: `${model.targetRatio * 100}%` }}
              className="absolute inset-y-0 w-0.5 bg-ink opacity-55"
            >
              <span className="absolute -top-4 left-[3px] font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink">
                {t("target")}
              </span>
            </span>
          ) : null}
        </ul>

        {hovered !== null && model.segments[hovered] ? (
          <RibbonTooltip segment={model.segments[hovered]} left={tooltipLeft} />
        ) : null}
      </div>
    </div>
  );
}
