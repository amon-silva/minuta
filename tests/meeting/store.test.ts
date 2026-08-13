import { beforeEach, describe, expect, it } from "vitest";
import { mergePersisted, useMeetingStore } from "@/features/meeting/model/store";
import { emptyMeeting } from "@/features/meeting/model/schema";

const reset = () => useMeetingStore.getState().reset();
const state = () => useMeetingStore.getState();

beforeEach(reset);

describe("meta", () => {
  it("updates a single field without disturbing the others", () => {
    state().setMeta("subject", "Sprint");
    state().setMeta("targetMinutes", 45);
    expect(state().meta.subject).toBe("Sprint");
    expect(state().meta.targetMinutes).toBe(45);
    expect(state().meta.startTime).toBe("09:00");
  });
});

describe("participants", () => {
  it("appends and removes by id", () => {
    state().addParticipants([
      { id: "p1", name: "Ana" },
      { id: "p2", name: "Bruno" },
    ]);
    expect(state().participants).toHaveLength(2);
    state().removeParticipant("p1");
    expect(state().participants.map((p) => p.name)).toEqual(["Bruno"]);
  });

  it("ignores removal of an unknown id", () => {
    state().addParticipants([{ id: "p1", name: "Ana" }]);
    state().removeParticipant("nope");
    expect(state().participants).toHaveLength(1);
  });
});

describe("agenda", () => {
  it("adds an item with the default duration", () => {
    state().addAgendaItem();
    expect(state().agenda).toHaveLength(1);
    expect(state().agenda[0].minutes).toBe(10);
  });

  it("patches an item by id", () => {
    state().addAgendaItem();
    const id = state().agenda[0].id;
    state().updateAgendaItem(id, { title: "Orçamento" });
    expect(state().agenda[0]).toMatchObject({ title: "Orçamento", minutes: 10 });
  });

  it("steps minutes without going below zero", () => {
    state().addAgendaItem();
    const id = state().agenda[0].id;
    state().adjustMinutes(id, 5);
    expect(state().agenda[0].minutes).toBe(15);
    state().adjustMinutes(id, -100);
    expect(state().agenda[0].minutes).toBe(0);
  });

  it("removes by id", () => {
    state().addAgendaItem();
    state().addAgendaItem();
    state().removeAgendaItem(state().agenda[0].id);
    expect(state().agenda).toHaveLength(1);
  });

  it("moves an item to the position of another", () => {
    state().addAgendaItem();
    state().addAgendaItem();
    state().addAgendaItem();
    const [a, b, c] = state().agenda.map((i) => i.id);
    state().moveAgendaItem(a, c);
    expect(state().agenda.map((i) => i.id)).toEqual([b, c, a]);
  });

  it("leaves the order untouched when ids are unknown or identical", () => {
    state().addAgendaItem();
    state().addAgendaItem();
    const before = state().agenda.map((i) => i.id);
    state().moveAgendaItem(before[0], before[0]);
    state().moveAgendaItem("ghost", before[1]);
    expect(state().agenda.map((i) => i.id)).toEqual(before);
  });
});

describe("actions", () => {
  it("adds, patches, and removes", () => {
    state().addAction();
    const id = state().actions[0].id;
    state().updateAction(id, { description: "Enviar resumo" });
    expect(state().actions[0].description).toBe("Enviar resumo");
    state().removeAction(id);
    expect(state().actions).toHaveLength(0);
  });
});

describe("initializeDefaults", () => {
  it("sets the date and seeds the starting rows", () => {
    state().initializeDefaults("2026-08-12");
    expect(state().meta.date).toBe("2026-08-12");
    expect(state().agenda.map((i) => i.minutes)).toEqual([10, 15, 5]);
    expect(state().actions).toHaveLength(1);
  });

  it("is idempotent, so remounting does not duplicate rows", () => {
    state().initializeDefaults("2026-08-12");
    state().initializeDefaults("2026-08-13");
    expect(state().agenda).toHaveLength(3);
  });

  it("does not overwrite a restored draft", () => {
    state().setMeta("date", "2026-01-01");
    state().addAgendaItem();
    state().initializeDefaults("2026-08-12");
    expect(state().meta.date).toBe("2026-01-01");
    expect(state().agenda).toHaveLength(1);
  });
});

describe("mergePersisted", () => {
  it("adopts a valid stored draft", () => {
    const stored = { ...emptyMeeting(), meta: { ...emptyMeeting().meta, subject: "Retro" } };
    const merged = mergePersisted(stored, state());
    expect(merged.meta.subject).toBe("Retro");
  });

  it("discards a corrupt draft and keeps the current state", () => {
    const merged = mergePersisted({ meta: { subject: 42 } }, state());
    expect(merged.meta.subject).toBe("");
  });

  it("discards a draft that is not an object at all", () => {
    expect(mergePersisted("garbage", state()).agenda).toEqual([]);
  });
});
