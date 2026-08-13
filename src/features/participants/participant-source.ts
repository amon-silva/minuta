import type { SuggestionSource } from "@/components/ui/useSuggestions";
import type { Participant } from "@/features/meeting/model/types";
import { isDuplicate, normalizeName } from "./parse-participants";

export const PARTICIPANT_HISTORY_KEY = "ata:participants:v1";
const HISTORY_LIMIT = 200;
const MAX_SUGGESTIONS = 6;

export type ParticipantSource = SuggestionSource<Participant>;

export function readHistory(): Participant[] {
  try {
    const raw = localStorage.getItem(PARTICIPANT_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is Participant =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as Participant).name === "string",
    );
  } catch {
    return [];
  }
}

/** Most-recently-used first. Never throws: storage can be unavailable or full. */
export function rememberParticipants(list: Participant[]): void {
  if (list.length === 0) return;
  try {
    const merged: Participant[] = [];
    for (const candidate of [...list].reverse().concat(readHistory())) {
      if (!isDuplicate(candidate, merged)) merged.push(candidate);
    }
    localStorage.setItem(PARTICIPANT_HISTORY_KEY, JSON.stringify(merged.slice(0, HISTORY_LIMIT)));
  } catch {
    // History is a convenience; losing it must never break the field.
  }
}

export const localHistorySource: ParticipantSource = {
  async search(query) {
    const needle = normalizeName(query);
    if (!needle) return [];
    return readHistory()
      .filter(
        (person) =>
          normalizeName(person.name).includes(needle) ||
          normalizeName(person.email ?? "").includes(needle),
      )
      .slice(0, MAX_SUGGESTIONS);
  },
};
