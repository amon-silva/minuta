"use client";

import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { useMeetingStore } from "../model/store";
import { scheduleFor } from "../model/time";
import { AgendaItemRow } from "./AgendaItemRow";

export function AgendaList() {
  const t = useTranslations("agenda");
  const agenda = useMeetingStore((s) => s.agenda);
  const startTime = useMeetingStore((s) => s.meta.startTime);
  const addAgendaItem = useMeetingStore((s) => s.addAgendaItem);
  const schedule = scheduleFor(agenda, startTime);

  return (
    <section>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em]">
          {t("heading")}
        </h2>
        <span className="h-px flex-1 bg-line" />
        <span className="font-mono text-[11.5px] text-muted">
          {t("count", { count: agenda.length })}
        </span>
      </div>

      <Card>
        {agenda.map((item, index) => (
          <AgendaItemRow
            key={item.id}
            item={item}
            index={index}
            startsAt={schedule[index].start}
          />
        ))}
      </Card>

      <button
        type="button"
        onClick={addAgendaItem}
        data-print-hidden
        className="mt-3.5 w-full cursor-pointer rounded-card border-[1.5px] border-dashed border-line bg-card p-3 font-mono text-xs uppercase tracking-[0.1em] text-petrol hover:border-petrol hover:bg-petrol-soft focus-visible:outline-2 focus-visible:outline-petrol"
      >
        {t("add")}
      </button>
    </section>
  );
}
