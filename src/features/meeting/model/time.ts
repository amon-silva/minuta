import type { AgendaItem } from "./types";

export const DEFAULT_START_MINUTES = 9 * 60;
const MINUTES_PER_DAY = 1440;

export function minutesToHHMM(minutesOfDay: number): string {
  const wrapped = ((minutesOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function hhmmToMinutes(value: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return DEFAULT_START_MINUTES;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return DEFAULT_START_MINUTES;
  return hours * 60 + minutes;
}

function safeMinutes(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function totalMinutes(agenda: AgendaItem[]): number {
  return agenda.reduce((sum, item) => sum + safeMinutes(item.minutes), 0);
}

/** Local calendar date as yyyy-mm-dd. Never use toISOString(), which reports UTC. */
export function todayISO(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function scheduleFor(
  agenda: AgendaItem[],
  startTime: string,
): { start: number; end: number }[] {
  let cursor = hhmmToMinutes(startTime);
  return agenda.map((item) => {
    const start = cursor;
    cursor += safeMinutes(item.minutes);
    return { start, end: cursor };
  });
}
