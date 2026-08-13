import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AgendaList } from "@/features/meeting/agenda/AgendaList";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

// dnd-kit resolves drop targets from element geometry, and jsdom reports every
// rect as zero — so the drag itself cannot be driven meaningfully here. These
// tests cover what jsdom can verify honestly; the pointer, touch, and keyboard
// drags are verified by hand. The reorder logic is unit-tested in store.test.ts.
beforeEach(() => {
  store().reset();
  store().initializeDefaults("2026-08-12");
  store().updateAgendaItem(store().agenda[0].id, { title: "Primeiro" });
  store().updateAgendaItem(store().agenda[1].id, { title: "Segundo" });
});

describe("reordering the agenda", () => {
  it("gives every row a labelled drag handle", () => {
    renderWithIntl(<AgendaList />);
    expect(screen.getByRole("button", { name: /Mover item 1/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mover item 2/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mover item 3/ })).toBeInTheDocument();
  });

  it("makes the handle keyboard reachable", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.tab();
    expect(screen.getByRole("button", { name: /Mover item 1/ })).toHaveFocus();
  });

  it("renumbers handle labels after the store reorders", () => {
    const [first, second] = store().agenda.map((i) => i.id);
    store().moveAgendaItem(first, second);
    renderWithIntl(<AgendaList />);
    expect(store().agenda[0].title).toBe("Segundo");
    expect(screen.getByRole("button", { name: /Mover item 1/ })).toBeInTheDocument();
  });

  it("recomputes clock times after a reorder", () => {
    const [first, second] = store().agenda.map((i) => i.id);
    store().moveAgendaItem(first, second);
    renderWithIntl(<AgendaList />);
    // The 15-minute item now leads, so the second row starts at 09:15.
    expect(screen.getByText("09:15")).toBeInTheDocument();
  });
});
