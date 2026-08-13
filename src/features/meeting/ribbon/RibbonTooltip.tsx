"use client";

import type { Segment } from "./ribbon-math";

export function RibbonTooltip({ segment, left }: { segment: Segment; left: string }) {
  return (
    <div
      role="tooltip"
      style={{ left }}
      className="pointer-events-none absolute top-[calc(100%+12px)] z-20 max-w-[260px] -translate-x-1/2 rounded-[9px] bg-dock px-3 py-2.5 text-dock-fg"
    >
      <div className="font-mono text-[10.5px] tracking-[0.09em] text-dock-accent">
        {segment.start} – {segment.end}
      </div>
      <div className="my-[3px] break-words text-[13.5px] font-semibold leading-tight">
        {segment.label}
      </div>
      <div className="font-mono text-[11px] text-dock-muted">
        {segment.minutes} min{segment.owner ? ` · ${segment.owner}` : ""}
      </div>
    </div>
  );
}
