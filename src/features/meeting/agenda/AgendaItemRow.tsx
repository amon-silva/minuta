"use client";

import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useMeetingStore } from "../model/store";
import { minutesToHHMM } from "../model/time";
import type { AgendaItem } from "../model/types";
import { MinutesStepper } from "./MinutesStepper";

const inputClass =
  "w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none";
const labelClass =
  "mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted";

export function AgendaItemRow({
  item,
  index,
  startsAt,
  handle,
}: {
  item: AgendaItem;
  index: number;
  startsAt: number;
  handle?: ReactNode;
}) {
  const t = useTranslations("agenda");
  const titleId = useId();
  const ownerId = useId();

  const update = useMeetingStore((s) => s.updateAgendaItem);
  const adjust = useMeetingStore((s) => s.adjustMinutes);
  const remove = useMeetingStore((s) => s.removeAgendaItem);

  return (
    <div className="relative grid grid-cols-[52px_1fr] border-b border-line last:border-b-0 sm:grid-cols-[64px_1fr]">
      <div className="flex flex-col items-center gap-[3px] border-r border-line px-1.5 py-3 text-center font-mono text-[13px] text-petrol">
        {handle}
        <span>{minutesToHHMM(startsAt)}</span>
        <span className="text-[10.5px] text-muted">{t("minutes", { count: item.minutes })}</span>
      </div>

      <div className="grid gap-2.5 px-4 py-3.5">
        <div className="grid gap-3.5 pr-7 sm:grid-cols-[1fr_150px]">
          <div>
            <label htmlFor={titleId} className={labelClass}>
              {t("itemLabel", { number: index + 1 })}
            </label>
            <input
              id={titleId}
              value={item.title}
              placeholder={t("itemPlaceholder")}
              onChange={(e) => update(item.id, { title: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={ownerId} className={labelClass}>
              {t("owner")}
            </label>
            <input
              id={ownerId}
              value={item.owner}
              placeholder={t("ownerPlaceholder")}
              onChange={(e) => update(item.id, { owner: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>

        <MinutesStepper minutes={item.minutes} onAdjust={(delta) => adjust(item.id, delta)} />

        <textarea
          rows={2}
          value={item.note}
          placeholder={t("notePlaceholder")}
          onChange={(e) => update(item.id, { note: e.target.value })}
          className="w-full resize-y rounded-lg border-[1.5px] border-line bg-transparent px-2.5 py-2 text-ink focus:border-petrol focus:outline-none"
        />
      </div>

      <button
        type="button"
        aria-label={t("remove", { number: index + 1 })}
        onClick={() => remove(item.id)}
        data-print-hidden
        className="absolute right-2 top-2 z-[2] flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-md border-0 bg-transparent font-mono text-[15px] leading-none text-muted hover:bg-alert hover:text-white focus-visible:outline-2 focus-visible:outline-petrol"
      >
        ×
      </button>
    </div>
  );
}
