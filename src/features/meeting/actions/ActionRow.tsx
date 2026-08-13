"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { useMeetingStore } from "../model/store";
import type { ActionItem } from "../model/types";

const inputClass =
  "w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none";
const labelClass =
  "mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted";

export function ActionRow({ action, index }: { action: ActionItem; index: number }) {
  const t = useTranslations("actions");
  const ids = { description: useId(), owner: useId(), due: useId() };
  const update = useMeetingStore((s) => s.updateAction);
  const remove = useMeetingStore((s) => s.removeAction);

  return (
    <div className="grid grid-cols-2 items-end gap-3 border-b border-line px-4 py-3.5 last:border-b-0 sm:grid-cols-[1fr_170px_130px_40px]">
      <div className="col-span-2 sm:col-span-1">
        <label htmlFor={ids.description} className={labelClass}>
          {t("action")}
        </label>
        <input
          id={ids.description}
          value={action.description}
          placeholder={t("actionPlaceholder")}
          onChange={(e) => update(action.id, { description: e.target.value })}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={ids.owner} className={labelClass}>
          {t("owner")}
        </label>
        <input
          id={ids.owner}
          value={action.owner}
          onChange={(e) => update(action.id, { owner: e.target.value })}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={ids.due} className={labelClass}>
          {t("due")}
        </label>
        <input
          id={ids.due}
          type="date"
          value={action.dueDate}
          onChange={(e) => update(action.id, { dueDate: e.target.value })}
          className={`${inputClass} font-mono`}
        />
      </div>
      <button
        type="button"
        aria-label={t("remove", { number: index + 1 })}
        onClick={() => remove(action.id)}
        data-print-hidden
        className="flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-md border-0 bg-transparent font-mono text-[15px] leading-none text-muted hover:bg-alert hover:text-white focus-visible:outline-2 focus-visible:outline-petrol"
      >
        ×
      </button>
    </div>
  );
}
