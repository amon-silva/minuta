import { minutesToHHMM, scheduleFor, totalMinutes } from "@/features/meeting/model/time";
import type { Meeting } from "@/features/meeting/model/types";

export type DocumentStrings = {
  minutesTitle: string;
  agenda: string;
  actions: string;
  attendees: string;
  location: string;
  link: string;
  time: string;
  item: string;
  owner: string;
  duration: string;
  notes: string;
  action: string;
  due: string;
  total: string;
  untitledItem: (number: number) => string;
};

export function escapeHtml(value: string): string {
  return (value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatDate(iso: string, locale: string): string {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Intl.DateTimeFormat(locale).format(new Date(year, month - 1, day));
}

export function documentFileName(subject: string, fallback: string): string {
  const slug = (subject.trim() || fallback)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `ata-${slug || fallback}.doc`;
}

export function renderMinutesDocument(
  meeting: Meeting,
  { locale, strings }: { locale: string; strings: DocumentStrings },
): string {
  const { meta, participants, agenda, actions } = meeting;
  const schedule = scheduleFor(agenda, meta.startTime);
  const total = totalMinutes(agenda);

  const agendaRows = agenda
    .map((item, index) => {
      const title = item.title.trim() || strings.untitledItem(index + 1);
      return (
        `<tr><td>${minutesToHHMM(schedule[index].start)}</td>` +
        `<td>${escapeHtml(title)}</td>` +
        `<td>${escapeHtml(item.owner)}</td>` +
        `<td>${item.minutes} min</td>` +
        `<td>${escapeHtml(item.note)}</td></tr>`
      );
    })
    .join("");

  const filled = actions.filter((a) => a.description || a.owner || a.dueDate);
  const actionRows = filled.length
    ? filled
        .map(
          (a) =>
            `<tr><td>${escapeHtml(a.description)}</td>` +
            `<td>${escapeHtml(a.owner)}</td>` +
            `<td>${formatDate(a.dueDate, locale)}</td></tr>`,
        )
        .join("")
    : "<tr><td>&nbsp;</td><td></td><td></td></tr>";

  const attendees = participants.map((p) => escapeHtml(p.name)).join(", ");
  const extras =
    (meta.location
      ? `<p style="margin:0 0 4pt"><b>${strings.location}:</b> ${escapeHtml(meta.location)}</p>`
      : "") +
    (meta.link
      ? `<p style="margin:0 0 4pt"><b>${strings.link}:</b> <a href="${escapeHtml(meta.link)}">${escapeHtml(meta.link)}</a></p>`
      : "");

  const endTime = minutesToHHMM(schedule.at(-1)?.end ?? 0);

  return (
    '<meta charset="utf-8">' +
    '<div style="font-family:Arial,sans-serif;font-size:11pt;color:#111">' +
    `<h1 style="font-size:18pt;margin:0 0 4pt">${strings.minutesTitle} — ${escapeHtml(meta.subject)}</h1>` +
    `<p style="margin:0 0 12pt;color:#555">${formatDate(meta.date, locale)} · ${meta.startTime} – ${endTime} (${total} min)</p>` +
    extras +
    `<p style="margin:0 0 14pt"><b>${strings.attendees}:</b> ${attendees}</p>` +
    `<h2 style="font-size:13pt;margin:0 0 6pt">${strings.agenda}</h2>` +
    '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:10pt">' +
    `<tr style="background:#EFEFEF"><th align="left">${strings.time}</th><th align="left">${strings.item}</th>` +
    `<th align="left">${strings.owner}</th><th align="left">${strings.duration}</th><th align="left">${strings.notes}</th></tr>` +
    agendaRows +
    `<tr><td></td><td></td><td align="right"><b>${strings.total}</b></td><td><b>${total} min</b></td><td></td></tr>` +
    "</table>" +
    `<h2 style="font-size:13pt;margin:16pt 0 6pt">${strings.actions}</h2>` +
    '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:10pt">' +
    `<tr style="background:#EFEFEF"><th align="left">${strings.action}</th><th align="left">${strings.owner}</th><th align="left">${strings.due}</th></tr>` +
    actionRows +
    "</table></div>"
  );
}
