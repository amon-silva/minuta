"use client";

import { useTranslations } from "next-intl";
import { mapsEmbedUrl } from "./geocoding";

export function MapPreview({ query }: { query: string }) {
  const t = useTranslations("location");

  return (
    <div className="mt-2.5 overflow-hidden rounded-lg border border-line bg-[#EDEFEA]">
      <iframe
        title={t("mapTitle")}
        src={mapsEmbedUrl(query)}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="block h-[220px] w-full border-0"
      />
      <p className="border-t border-line p-2.5 font-mono text-[11px] leading-normal text-muted">
        {t("mapHint")}
      </p>
    </div>
  );
}
