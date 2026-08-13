"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { OwnerField } from "@/features/participants/OwnerField";
import { useMeetingStore } from "../model/store";
import { minutesToHHMM } from "../model/time";
import type { AgendaItem } from "../model/types";
import { RIBBON_COLORS } from "../ribbon/ribbon-math";
import { MinutesStepper } from "./MinutesStepper";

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

  const update = useMeetingStore((s) => s.updateAgendaItem);
  const adjust = useMeetingStore((s) => s.adjustMinutes);
  const remove = useMeetingStore((s) => s.removeAgendaItem);

  // The rail carries this item's colour from the ribbon above, so a row and its
  // stripe read as the same thing. Untimed items get no stripe there, so none here.
  const timed = item.minutes > 0;
  const accent = timed ? RIBBON_COLORS[index % RIBBON_COLORS.length] : undefined;

  return (
    // The accent is the card's left border rather than an absolutely positioned
    // bar: a border follows the rounded corners and needs no overflow-hidden,
    // which would clip the owner field's suggestion list.
    <div
      className="agenda-rail grid grid-cols-[55px_1fr] rounded-card border border-l-[3px] border-line bg-card transition-colors focus-within:border-petrol sm:grid-cols-[65px_1fr]"
      style={timed ? ({ "--rail": accent } as CSSProperties) : undefined}
    >
      <div className="flex flex-col items-center gap-1 border-r border-line py-3.5 pr-1">
        {handle}
        <span className="font-mono text-[13px] leading-none text-ink">
          {minutesToHHMM(startsAt)}
        </span>
        <span className="font-mono text-[10.5px] leading-none text-muted">
          {t("minutes", { count: item.minutes })}
        </span>
      </div>

      <div className="grid gap-3 p-4">
        <div className="flex items-start gap-2">
          <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_170px]">
            <div>
              <label htmlFor={titleId} className={labelClass}>
                {t("itemLabel", { number: index + 1 })}
              </label>
              <input
                id={titleId}
                value={item.title}
                placeholder={t("itemPlaceholder")}
                onChange={(e) => update(item.id, { title: e.target.value })}
                className="w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none"
              />
            </div>

            <OwnerField
              label={t("owner")}
              value={item.owner}
              placeholder={t("ownerPlaceholder")}
              onChange={(value) => update(item.id, { owner: value })}
            />
          </div>

          <button
            type="button"
            aria-label={t("remove", { number: index + 1 })}
            onClick={() => remove(item.id)}
            data-print-hidden
            className="-mr-1 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent font-mono text-[15px] leading-none text-muted transition-colors hover:bg-alert hover:text-white focus-visible:outline-2 focus-visible:outline-petrol"
          >
            ×
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <MinutesStepper minutes={item.minutes} onAdjust={(delta) => adjust(item.id, delta)} />
          <span className="font-mono text-[11px] text-muted">
            {t("endsAt", { time: minutesToHHMM(startsAt + Math.max(0, item.minutes)) })}
          </span>
        </div>

        <textarea
          rows={2}
          value={item.note}
          placeholder={t("notePlaceholder")}
          onChange={(e) => update(item.id, { note: e.target.value })}
          className="w-full resize-y rounded-lg border border-line bg-paper px-3 py-2 text-ink placeholder:text-muted focus:border-petrol focus:outline-none"
        />
      </div>
    </div>
  );
}
