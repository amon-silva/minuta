import { beforeEach, describe, expect, it } from "vitest";
import { mergePersisted, useMeetingStore } from "@/features/meeting/model/store";

beforeEach(() => useMeetingStore.getState().reset());

describe("draft round-trip", () => {
  it("restores every field a user can fill in", () => {
    const store = useMeetingStore.getState();
    store.setMeta("subject", "Retro");
    store.setMeta("date", "2026-08-12");
    store.setMeta("location", "Sala 4");
    store.setMeta("link", "https://meet.google.com/abc");
    store.addParticipants([{ id: "p1", name: "Ana", email: "ana@x.com" }]);
    store.addAgendaItem();
    store.updateAgendaItem(useMeetingStore.getState().agenda[0].id, { title: "Orçamento" });
    store.addAction();
    store.updateAction(useMeetingStore.getState().actions[0].id, { description: "Enviar" });

    // Serialised exactly as the persist middleware would write it.
    const snapshot = JSON.parse(
      JSON.stringify({
        meta: useMeetingStore.getState().meta,
        participants: useMeetingStore.getState().participants,
        agenda: useMeetingStore.getState().agenda,
        actions: useMeetingStore.getState().actions,
      }),
    );

    useMeetingStore.getState().reset();
    const restored = mergePersisted(snapshot, useMeetingStore.getState());

    expect(restored.meta.subject).toBe("Retro");
    expect(restored.meta.location).toBe("Sala 4");
    expect(restored.meta.link).toBe("https://meet.google.com/abc");
    expect(restored.participants[0].email).toBe("ana@x.com");
    expect(restored.agenda[0].title).toBe("Orçamento");
    expect(restored.actions[0].description).toBe("Enviar");
  });

  it("survives a participant with no email", () => {
    const store = useMeetingStore.getState();
    store.addParticipants([{ id: "p1", name: "Bruno" }]);
    const snapshot = JSON.parse(
      JSON.stringify({
        meta: store.meta,
        participants: useMeetingStore.getState().participants,
        agenda: [],
        actions: [],
      }),
    );
    const restored = mergePersisted(snapshot, useMeetingStore.getState());
    expect(restored.participants[0]).toMatchObject({ name: "Bruno" });
  });
});
