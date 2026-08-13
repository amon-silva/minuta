import {
  hhmmToMinutes,
  minutesToHHMM,
  scheduleFor,
  totalMinutes,
} from "@/features/meeting/model/time";
import type { Meeting } from "@/features/meeting/model/types";

export type CalendarStrings = {
  agendaHeading: string;
  untitledItem: (number: number) => string;
  linkLabel: string;
  fallbackTitle: string;
};

export type CalendarResult =
  | { ok: true; url: string }
  | { ok: false; reason: "no-date" | "no-duration" };

/** Google Calendar's floating local timestamp: yyyymmddThhmmss, paired with a ctz parameter. */
function stamp(date: string, minutesOfDay: number): string {
  const [year, month, day] = date.split("-");
  const clock = minutesToHHMM(minutesOfDay).replace(":", "");
  return `${year}${month}${day}T${clock}00`;
}

export function buildCalendarLink(
  meeting: Meeting,
  { timeZone, strings }: { timeZone: string; strings: CalendarStrings },
): CalendarResult {
  const { meta, agenda } = meeting;
  if (!meta.date) return { ok: false, reason: "no-date" };

  const total = totalMinutes(agenda);
  if (total === 0) return { ok: false, reason: "no-duration" };

  const startMinutes = hhmmToMinutes(meta.startTime);
  const schedule = scheduleFor(agenda, meta.startTime);

  const lines = agenda.map((item, index) => {
    const title = item.title.trim() || strings.untitledItem(index + 1);
    const owner = item.owner.trim() ? ` — ${item.owner.trim()}` : "";
    return `${minutesToHHMM(schedule[index].start)} · ${title} (${item.minutes} min)${owner}`;
  });

  const details =
    `${strings.agendaHeading} (${total} min)\n${lines.join("\n")}` +
    (meta.link ? `\n\n${strings.linkLabel}: ${meta.link}` : "");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: meta.subject.trim() || strings.fallbackTitle,
    dates: `${stamp(meta.date, startMinutes)}/${stamp(meta.date, startMinutes + total)}`,
    details,
    location: meta.location.trim() || meta.link.trim(),
    ctz: timeZone,
  });

  return { ok: true, url: `https://calendar.google.com/calendar/render?${params}` };
}
