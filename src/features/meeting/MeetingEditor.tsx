"use client";

import { useEffect } from "react";
import { useMeetingStore } from "./model/store";
import { todayISO } from "./model/time";
import { MeetingMetaCard } from "./MeetingMetaCard";
import { AgendaList } from "./agenda/AgendaList";

export function MeetingEditor() {
  const hydrated = useMeetingStore((s) => s.hydrated);

  // Rehydration is deferred to the client so server and client markup agree.
  useEffect(() => {
    void useMeetingStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (hydrated) useMeetingStore.getState().initializeDefaults(todayISO());
  }, [hydrated]);

  if (!hydrated) {
    return <div className="h-[420px] animate-pulse rounded-card border border-line bg-card" />;
  }

  return (
    <>
      <MeetingMetaCard />
      <AgendaList />
    </>
  );
}
