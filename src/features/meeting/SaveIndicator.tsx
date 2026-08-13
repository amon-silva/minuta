"use client";

import { useTranslations } from "next-intl";
import { useMeetingStore } from "./model/store";

export function SaveIndicator() {
  const t = useTranslations("chrome");
  const hydrated = useMeetingStore((s) => s.hydrated);
  if (!hydrated) return null;

  return <p className="font-mono text-[10.5px] text-muted" data-print-hidden>{t("saved")}</p>;
}
