"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslations } from "next-intl";
import type { AgendaItem } from "../model/types";
import { AgendaItemRow } from "./AgendaItemRow";

export function SortableAgendaRow({
  item,
  index,
  startsAt,
}: {
  item: AgendaItem;
  index: number;
  startsAt: number;
}) {
  const t = useTranslations("agenda");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "relative z-10 opacity-40" : ""}
    >
      <AgendaItemRow
        item={item}
        index={index}
        startsAt={startsAt}
        handle={
          <button
            type="button"
            aria-label={t("reorder", { number: index + 1 })}
            data-print-hidden
            {...attributes}
            {...listeners}
            className="mb-0.5 flex h-[22px] w-7 cursor-grab items-center justify-center rounded border-0 bg-transparent text-sm leading-none text-muted hover:bg-petrol-soft hover:text-petrol focus-visible:outline-2 focus-visible:outline-petrol"
          >
            ⠿
          </button>
        }
      />
    </div>
  );
}
