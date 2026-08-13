"use client";

import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { useMeetingStore } from "../model/store";
import { ActionRow } from "./ActionRow";

export function ActionList() {
  const t = useTranslations("actions");
  const actions = useMeetingStore((s) => s.actions);
  const addAction = useMeetingStore((s) => s.addAction);

  return (
    <section className="mt-9">
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em]">
          {t("heading")}
        </h2>
        <span className="h-px flex-1 bg-line" />
      </div>

      {actions.length > 0 ? (
        <Card>
          {actions.map((action, index) => (
            <ActionRow key={action.id} action={action} index={index} />
          ))}
        </Card>
      ) : null}

      <button
        type="button"
        onClick={addAction}
        data-print-hidden
        className="mt-3.5 w-full cursor-pointer rounded-card border-[1.5px] border-dashed border-line bg-card p-3 font-mono text-xs uppercase tracking-[0.1em] text-petrol hover:border-petrol hover:bg-petrol-soft focus-visible:outline-2 focus-visible:outline-petrol"
      >
        {t("add")}
      </button>
    </section>
  );
}
