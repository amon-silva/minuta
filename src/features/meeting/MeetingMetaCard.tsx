"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { ParticipantField } from "@/features/participants/ParticipantField";
import { LocationField } from "@/features/location/LocationField";
import { useMeetingStore } from "./model/store";

const inputClass =
  "w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none";

export function MeetingMetaCard() {
  const t = useTranslations("meta");
  const app = useTranslations("app");
  const ids = {
    subject: useId(),
    date: useId(),
    start: useId(),
    target: useId(),
    link: useId(),
  };

  const meta = useMeetingStore((s) => s.meta);
  const setMeta = useMeetingStore((s) => s.setMeta);
  const participants = useMeetingStore((s) => s.participants);
  const addParticipants = useMeetingStore((s) => s.addParticipants);
  const removeParticipant = useMeetingStore((s) => s.removeParticipant);

  return (
    <Card className="mb-6 grid grid-cols-1 gap-3.5 p-[18px] sm:grid-cols-2">
      <Field label={t("subject")} htmlFor={ids.subject} className="col-span-full">
        <input
          id={ids.subject}
          value={meta.subject}
          placeholder={t("subjectPlaceholder")}
          onChange={(e) => setMeta("subject", e.target.value)}
          className={inputClass}
        />
      </Field>

      <div className="col-span-full grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Field label={t("date")} htmlFor={ids.date}>
          <input
            id={ids.date}
            type="date"
            value={meta.date}
            onChange={(e) => setMeta("date", e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field label={t("start")} htmlFor={ids.start}>
          <input
            id={ids.start}
            type="time"
            value={meta.startTime}
            onChange={(e) => setMeta("startTime", e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field label={t("target")} htmlFor={ids.target}>
          <input
            id={ids.target}
            type="number"
            min={5}
            step={5}
            value={meta.targetMinutes || ""}
            onChange={(e) => setMeta("targetMinutes", Number(e.target.value) || 0)}
            className={`${inputClass} font-mono`}
          />
        </Field>
      </div>

      <ParticipantField
        participants={participants}
        onAdd={addParticipants}
        onRemove={removeParticipant}
      />

      <LocationField />

      <Field
        label={t("link")}
        htmlFor={ids.link}
        optional={app("optional")}
        className="col-span-full"
      >
        <input
          id={ids.link}
          type="url"
          value={meta.link}
          placeholder={t("linkPlaceholder")}
          onChange={(e) => setMeta("link", e.target.value)}
          className={inputClass}
        />
      </Field>
    </Card>
  );
}
