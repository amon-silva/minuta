import type { Participant } from "@/features/meeting/model/types";

export const PARTICIPANT_SEPARATORS = /[,;\n\t]/;

const ANGLE_ADDRESS = /^(.*?)\s*<([^>]+)>$/;
const BARE_ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COMBINING_MARKS = /[̀-ͯ]/g;

export function normalizeName(name: string): string {
  return name.normalize("NFD").replace(COMBINING_MARKS, "").trim().toLowerCase();
}

export function containsSeparator(text: string): boolean {
  return PARTICIPANT_SEPARATORS.test(text);
}

export function parseToken(token: string): Participant | null {
  const trimmed = token.trim();
  if (!trimmed) return null;

  const angled = ANGLE_ADDRESS.exec(trimmed);
  if (angled) {
    const email = angled[2].trim();
    const name = angled[1].trim() || email;
    return { id: crypto.randomUUID(), name, email };
  }

  if (BARE_ADDRESS.test(trimmed)) {
    return { id: crypto.randomUUID(), name: trimmed, email: trimmed };
  }

  return { id: crypto.randomUUID(), name: trimmed };
}

export function isDuplicate(candidate: Participant, existing: Participant[]): boolean {
  const name = normalizeName(candidate.name);
  const email = candidate.email?.trim().toLowerCase();
  return existing.some((other) => {
    if (normalizeName(other.name) === name) return true;
    const otherEmail = other.email?.trim().toLowerCase();
    return Boolean(email && otherEmail && email === otherEmail);
  });
}

/** Returns only the new participants to append, deduplicated against `existing` and each other. */
export function parseParticipants(text: string, existing: Participant[]): Participant[] {
  const accepted: Participant[] = [];
  for (const token of text.split(PARTICIPANT_SEPARATORS)) {
    const parsed = parseToken(token);
    if (!parsed) continue;
    if (isDuplicate(parsed, existing) || isDuplicate(parsed, accepted)) continue;
    accepted.push(parsed);
  }
  return accepted;
}
