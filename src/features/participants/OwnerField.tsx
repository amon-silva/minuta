"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { SuggestionList } from "@/components/ui/SuggestionList";
import { useSuggestions } from "@/components/ui/useSuggestions";
import type { Participant } from "@/features/meeting/model/types";
import { useParticipantSource } from "./useParticipantSource";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

/** Owner input that suggests from the meeting's participants. */
export function OwnerField({ label, value, onChange, placeholder }: Props) {
  const t = useTranslations("participants");
  const inputId = useId();
  const listboxId = useId();
  const source = useParticipantSource();

  // Gated on focus: without this every row would open its list on mount.
  const [focused, setFocused] = useState(false);
  const { items, highlighted, setHighlighted, moveHighlight, close, open } = useSuggestions(
    source,
    value,
    { minChars: 0, debounceMs: 0, enabled: focused },
  );

  function pick(person: Participant) {
    onChange(person.name);
    close(person.name);
  }

  return (
    <div className="relative">
      <label
        htmlFor={inputId}
        className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted"
      >
        {label}
      </label>
      <input
        id={inputId}
        value={value}
        role="combobox"
        aria-expanded={items.length > 0}
        aria-controls={listboxId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          setFocused(true);
          open();
        }}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            moveHighlight(1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            moveHighlight(-1);
          } else if (e.key === "Enter" && highlighted >= 0 && items[highlighted]) {
            e.preventDefault();
            pick(items[highlighted]);
          } else if (e.key === "Escape") {
            close();
          }
        }}
        className="w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none"
      />

      <SuggestionList
        id={listboxId}
        items={items}
        highlighted={highlighted}
        label={label}
        footer={t("fromMeeting")}
        onHover={setHighlighted}
        onPick={pick}
        renderItem={(person) => person.name}
      />
    </div>
  );
}
