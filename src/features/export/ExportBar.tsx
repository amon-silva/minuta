"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useToastStore } from "@/components/ui/toast-store";
import { useMeetingStore } from "@/features/meeting/model/store";
import type { Meeting } from "@/features/meeting/model/types";
import { buildCalendarLink } from "./calendar-link";
import { documentFileName, renderMinutesDocument } from "./minutes-document";
import { useDocumentStrings } from "./useDocumentStrings";

export function ExportBar() {
  const t = useTranslations("export");
  const locale = useLocale();
  const strings = useDocumentStrings();
  const showToast = useToastStore((s) => s.show);

  // Read at click time rather than subscribing: the bar never needs to re-render
  // as the draft changes, and getState() always yields the current draft.
  function currentMeeting(): Meeting {
    const { meta, participants, agenda, actions } = useMeetingStore.getState();
    return { meta, participants, agenda, actions };
  }

  function html(): string {
    return renderMinutesDocument(currentMeeting(), { locale, strings: strings.document });
  }

  function onCalendar() {
    const result = buildCalendarLink(currentMeeting(), {
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      strings: strings.calendar,
    });
    if (!result.ok) {
      showToast(result.reason === "no-date" ? t("needDate") : t("needDuration"));
      return;
    }
    window.open(result.url, "_blank");
  }

  async function onCopy() {
    const markup = html();
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([markup], { type: "text/html" }),
          "text/plain": new Blob([markup.replace(/<[^>]+>/g, " ")], { type: "text/plain" }),
        }),
      ]);
      showToast(t("copied"));
    } catch {
      showToast(t("copyFailed"));
    }
  }

  function onDownload() {
    const meeting = currentMeeting();
    const blob = new Blob([`﻿${html()}`], { type: "application/msword" });
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = documentFileName(meeting.meta.subject, strings.fallbackFileName);
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
    showToast(t("downloaded"));
  }

  return (
    <div
      data-print-hidden
      className="sticky bottom-3.5 z-[14] mt-9 flex flex-wrap items-center gap-2.5 rounded-card bg-dock px-3.5 py-3"
    >
      <span className="mr-auto font-mono text-[11px] text-dock-muted">{t("hint")}</span>
      <Button onClick={onCalendar}>{t("calendar")}</Button>
      <Button onClick={onCopy}>{t("copy")}</Button>
      <Button onClick={() => window.print()}>{t("print")}</Button>
      <Button variant="primary" onClick={onDownload}>
        {t("download")}
      </Button>
    </div>
  );
}
