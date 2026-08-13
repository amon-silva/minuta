import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AgendaList } from "@/features/meeting/agenda/AgendaList";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

beforeEach(() => {
  store().reset();
  store().initializeDefaults("2026-08-12");
});

describe("AgendaList", () => {
  it("renders one row per agenda item with its ordinal label", () => {
    renderWithIntl(<AgendaList />);
    expect(screen.getByLabelText("Item 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Item 3")).toBeInTheDocument();
  });

  it("shows the running clock time for each row", () => {
    renderWithIntl(<AgendaList />);
    // Seeds are 10, 15, 5 minutes from the 09:00 default start.
    expect(screen.getByText("09:00")).toBeInTheDocument();
    expect(screen.getByText("09:10")).toBeInTheDocument();
    expect(screen.getByText("09:25")).toBeInTheDocument();
  });

  it("writes the title to the store", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.type(screen.getByLabelText("Item 1"), "Orçamento");
    expect(store().agenda[0].title).toBe("Orçamento");
  });

  it("writes the owner to the store", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.type(screen.getAllByLabelText("Responsável")[0], "Ana");
    expect(store().agenda[0].owner).toBe("Ana");
  });

  it("steps minutes up and down in fives", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.click(screen.getAllByRole("button", { name: "Aumentar 5 minutos" })[0]);
    expect(store().agenda[0].minutes).toBe(15);
    await user.click(screen.getAllByRole("button", { name: "Diminuir 5 minutos" })[0]);
    expect(store().agenda[0].minutes).toBe(10);
  });

  it("never steps below zero", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    const minus = screen.getAllByRole("button", { name: "Diminuir 5 minutos" })[2];
    await user.click(minus);
    await user.click(minus);
    expect(store().agenda[2].minutes).toBe(0);
  });

  it("recomputes later start times when an earlier item changes", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.click(screen.getAllByRole("button", { name: "Aumentar 5 minutos" })[0]);
    expect(screen.getByText("09:15")).toBeInTheDocument();
  });

  it("removes a row", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.click(screen.getByRole("button", { name: "Remover item 1" }));
    expect(store().agenda).toHaveLength(2);
  });

  it("adds a row with the add button", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.click(screen.getByRole("button", { name: "+ Adicionar item" }));
    expect(store().agenda).toHaveLength(4);
  });

  it("reports the item count", () => {
    renderWithIntl(<AgendaList />);
    expect(screen.getByText("3 itens")).toBeInTheDocument();
  });
});
