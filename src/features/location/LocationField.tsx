"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { SuggestionList } from "@/components/ui/SuggestionList";
import { useSuggestions } from "@/components/ui/useSuggestions";
import { useToastStore } from "@/components/ui/toast-store";
import { useMeetingStore } from "@/features/meeting/model/store";
import { mapsSearchUrl, photonSource, type PlaceSuggestion } from "./geocoding";
import { MapPreview } from "./MapPreview";

export function LocationField() {
  const t = useTranslations("location");
  const app = useTranslations("app");
  const meta = useTranslations("meta");
  const inputId = useId();
  const listboxId = useId();

  const location = useMeetingStore((s) => s.meta.location);
  const setMeta = useMeetingStore((s) => s.setMeta);
  const showToast = useToastStore((s) => s.show);
  const [mapOpen, setMapOpen] = useState(false);

  const { items, highlighted, setHighlighted, moveHighlight, close } = useSuggestions(
    photonSource,
    location,
    { minChars: 3, debounceMs: 400 },
  );

  function choose(suggestion: PlaceSuggestion) {
    const chosen = [suggestion.primary, suggestion.secondary].filter(Boolean).join(", ");
    setMeta("location", chosen);
    close(chosen);
    setMapOpen(false);
  }

  return (
    <Field
      label={meta("location")}
      htmlFor={inputId}
      optional={app("optional")}
      className="col-span-full"
    >
      <div className="relative">
        <input
          id={inputId}
          value={location}
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          placeholder={meta("locationPlaceholder")}
          onChange={(e) => {
            setMeta("location", e.target.value);
            setMapOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              moveHighlight(1);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              moveHighlight(-1);
            } else if (e.key === "Enter" && highlighted >= 0 && items[highlighted]) {
              e.preventDefault();
              choose(items[highlighted]);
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
          label={meta("location")}
          footer={t("source")}
          onHover={setHighlighted}
          onPick={choose}
          renderItem={(place) => (
            <>
              {place.primary}
              {place.secondary ? (
                <span className="block font-mono text-[10.5px] text-muted">{place.secondary}</span>
              ) : null}
            </>
          )}
        />
      </div>

      <div className="mt-1.5 flex flex-wrap gap-1" data-print-hidden>
        <Button
          variant="ghost"
          onClick={() => {
            if (!location.trim()) return showToast(t("needLocation"));
            window.open(mapsSearchUrl(location.trim()), "_blank");
          }}
        >
          {t("openMaps")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            if (!location.trim()) return showToast(t("needLocationMap"));
            setMapOpen((open) => !open);
          }}
        >
          {mapOpen ? t("hideMap") : t("showMap")}
        </Button>
      </div>

      {mapOpen && location.trim() ? <MapPreview query={location.trim()} /> : null}
    </Field>
  );
}
