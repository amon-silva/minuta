"use client";

import { useMemo } from "react";
import type { SuggestionSource } from "@/components/ui/useSuggestions";
import { useMeetingStore } from "@/features/meeting/model/store";
import type { Participant } from "@/features/meeting/model/types";
import { normalizeName } from "./parse-participants";

const MAX_SUGGESTIONS = 6;

/**
 * Suggests from the people already on this meeting. An empty query lists them
 * all, so focusing an owner field shows who is available without typing.
 */
export function useParticipantSource(): SuggestionSource<Participant> {
  const participants = useMeetingStore((s) => s.participants);

  return useMemo(
    () => ({
      async search(query: string) {
        const needle = normalizeName(query);
        return participants
          .filter((person) => !needle || normalizeName(person.name).includes(needle))
          .slice(0, MAX_SUGGESTIONS);
      },
    }),
    [participants],
  );
}
