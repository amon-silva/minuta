"use client";

import { useTranslations } from "next-intl";
import { MINUTES_STEP } from "../model/store";

export function MinutesStepper({
  minutes,
  onAdjust,
}: {
  minutes: number;
  onAdjust: (delta: number) => void;
}) {
  const t = useTranslations("agenda");

  return (
    <div
      data-print-hidden
      className="inline-flex w-fit shrink-0 items-center gap-0.5 rounded-full border-[1.5px] border-line p-0.5"
    >
      <button
        type="button"
        aria-label={t("decrease")}
        onClick={() => onAdjust(-MINUTES_STEP)}
        className="h-[26px] w-[26px] cursor-pointer rounded-full border-0 bg-transparent font-mono text-base leading-none text-petrol hover:bg-petrol-soft focus-visible:outline-2 focus-visible:outline-petrol"
      >
        −
      </button>
      <span className="min-w-[56px] text-center font-mono text-[13px] tabular-nums">
        {t("minutes", { count: minutes })}
      </span>
      <button
        type="button"
        aria-label={t("increase")}
        onClick={() => onAdjust(MINUTES_STEP)}
        className="h-[26px] w-[26px] cursor-pointer rounded-full border-0 bg-transparent font-mono text-base leading-none text-petrol hover:bg-petrol-soft focus-visible:outline-2 focus-visible:outline-petrol"
      >
        +
      </button>
    </div>
  );
}
