"use client";

import { useTranslations } from "next-intl";
import type { CalendarStrings } from "./calendar-link";
import type { DocumentStrings } from "./minutes-document";

export function useDocumentStrings(): {
  document: DocumentStrings;
  calendar: CalendarStrings;
  fallbackFileName: string;
} {
  const t = useTranslations("document");

  const untitledItem = (number: number) => t("untitledItem", { number });

  return {
    document: {
      minutesTitle: t("minutesTitle"),
      agenda: t("agenda"),
      actions: t("actions"),
      attendees: t("attendees"),
      location: t("location"),
      link: t("link"),
      time: t("time"),
      item: t("item"),
      owner: t("owner"),
      duration: t("duration"),
      notes: t("notes"),
      action: t("action"),
      due: t("due"),
      total: t("total"),
      untitledItem,
    },
    calendar: {
      agendaHeading: t("agenda"),
      untitledItem,
      linkLabel: t("link"),
      fallbackTitle: t("fallbackTitle"),
    },
    fallbackFileName: t("fallbackFileName"),
  };
}
