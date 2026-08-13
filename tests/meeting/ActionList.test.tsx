import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ActionList } from "@/features/meeting/actions/ActionList";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

beforeEach(() => {
  store().reset();
  store().addAction();
});

describe("ActionList", () => {
  it("writes the description", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ActionList />);
    await user.type(screen.getByLabelText("Ação"), "Enviar resumo");
    expect(store().actions[0].description).toBe("Enviar resumo");
  });

  it("writes the owner and the due date", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ActionList />);
    await user.type(screen.getByLabelText("Responsável"), "Ana");
    await user.type(screen.getByLabelText("Prazo"), "2026-09-01");
    expect(store().actions[0]).toMatchObject({ owner: "Ana", dueDate: "2026-09-01" });
  });

  it("adds and removes rows", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ActionList />);
    await user.click(screen.getByRole("button", { name: "+ Adicionar ação" }));
    expect(store().actions).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Remover ação 1" }));
    expect(store().actions).toHaveLength(1);
  });

  it("renders nothing but the add button when there are no actions", () => {
    store().reset();
    renderWithIntl(<ActionList />);
    expect(screen.queryByLabelText("Ação")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Adicionar ação" })).toBeInTheDocument();
  });
});
