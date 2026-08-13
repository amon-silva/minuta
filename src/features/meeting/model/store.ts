import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { emptyMeeting, parseStoredMeeting } from "./schema";
import type { ActionItem, AgendaItem, Meeting, MeetingMeta, Participant } from "./types";

export const DEFAULT_ITEM_MINUTES = 10;
export const MINUTES_STEP = 5;
const SEED_MINUTES = [10, 15, 5];

export type MeetingStore = Meeting & {
  hydrated: boolean;
  setHydrated(): void;
  setMeta<K extends keyof MeetingMeta>(key: K, value: MeetingMeta[K]): void;
  addParticipants(list: Participant[]): void;
  removeParticipant(id: string): void;
  addAgendaItem(): void;
  updateAgendaItem(id: string, patch: Partial<AgendaItem>): void;
  adjustMinutes(id: string, delta: number): void;
  removeAgendaItem(id: string): void;
  moveAgendaItem(activeId: string, overId: string): void;
  addAction(): void;
  updateAction(id: string, patch: Partial<ActionItem>): void;
  removeAction(id: string): void;
  initializeDefaults(today: string): void;
  reset(): void;
};

function newAgendaItem(minutes = DEFAULT_ITEM_MINUTES): AgendaItem {
  return { id: crypto.randomUUID(), title: "", owner: "", minutes, note: "" };
}

function newActionItem(): ActionItem {
  return { id: crypto.randomUUID(), description: "", owner: "", dueDate: "" };
}

/** Exported so the rehydration guard can be tested without touching localStorage. */
export function mergePersisted(persisted: unknown, current: MeetingStore): MeetingStore {
  const valid = parseStoredMeeting(persisted);
  return valid ? { ...current, ...valid } : current;
}

export const useMeetingStore = create<MeetingStore>()(
  persist(
    (set) => ({
      ...emptyMeeting(),
      hydrated: false,

      setHydrated: () => set({ hydrated: true }),

      setMeta: (key, value) => set((s) => ({ meta: { ...s.meta, [key]: value } })),

      addParticipants: (list) =>
        set((s) => (list.length ? { participants: [...s.participants, ...list] } : s)),

      removeParticipant: (id) =>
        set((s) => ({ participants: s.participants.filter((p) => p.id !== id) })),

      addAgendaItem: () => set((s) => ({ agenda: [...s.agenda, newAgendaItem()] })),

      updateAgendaItem: (id, patch) =>
        set((s) => ({
          agenda: s.agenda.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        })),

      adjustMinutes: (id, delta) =>
        set((s) => ({
          agenda: s.agenda.map((item) =>
            item.id === id ? { ...item, minutes: Math.max(0, item.minutes + delta) } : item,
          ),
        })),

      removeAgendaItem: (id) => set((s) => ({ agenda: s.agenda.filter((i) => i.id !== id) })),

      moveAgendaItem: (activeId, overId) =>
        set((s) => {
          const from = s.agenda.findIndex((i) => i.id === activeId);
          const to = s.agenda.findIndex((i) => i.id === overId);
          if (from === -1 || to === -1 || from === to) return s;
          const agenda = [...s.agenda];
          const [moved] = agenda.splice(from, 1);
          agenda.splice(to, 0, moved);
          return { agenda };
        }),

      addAction: () => set((s) => ({ actions: [...s.actions, newActionItem()] })),

      updateAction: (id, patch) =>
        set((s) => ({
          actions: s.actions.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        })),

      removeAction: (id) => set((s) => ({ actions: s.actions.filter((a) => a.id !== id) })),

      initializeDefaults: (today) =>
        set((s) => {
          const untouched = !s.meta.date && s.agenda.length === 0 && s.actions.length === 0;
          if (!untouched) return s;
          return {
            meta: { ...s.meta, date: today },
            agenda: SEED_MINUTES.map((m) => newAgendaItem(m)),
            actions: [newActionItem()],
          };
        }),

      reset: () => set({ ...emptyMeeting(), hydrated: true }),
    }),
    {
      name: "ata:draft:v1",
      version: 1,
      skipHydration: true,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        meta: s.meta,
        participants: s.participants,
        agenda: s.agenda,
        actions: s.actions,
      }),
      merge: (persisted, current) => mergePersisted(persisted, current as MeetingStore),
      onRehydrateStorage: () => (restored) => restored?.setHydrated(),
    },
  ),
);
