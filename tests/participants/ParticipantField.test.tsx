import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ParticipantField } from "@/features/participants/ParticipantField";
import type { Participant } from "@/features/meeting/model/types";
import type { ParticipantSource } from "@/features/participants/participant-source";
import { renderWithIntl } from "../test-utils";

const emptySource: ParticipantSource = { search: async () => [] };

function setup(initial: Participant[] = [], source: ParticipantSource = emptySource) {
  const participants = [...initial];
  const onAdd = vi.fn((list: Participant[]) => participants.push(...list));
  const onRemove = vi.fn((id: string) => {
    const index = participants.findIndex((p) => p.id === id);
    if (index >= 0) participants.splice(index, 1);
  });

  const view = renderWithIntl(
    <ParticipantField
      participants={participants}
      onAdd={onAdd}
      onRemove={onRemove}
      source={source}
    />,
  );

  const rerender = () =>
    view.rerender(
      <ParticipantField
        participants={[...participants]}
        onAdd={onAdd}
        onRemove={onRemove}
        source={source}
      />,
    );

  return { onAdd, onRemove, participants, rerender };
}

const field = () => screen.getByRole("combobox");

beforeEach(() => localStorage.clear());

describe("committing participants", () => {
  it("turns typed text into a tag on comma", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(field(), "Ana Souza,");
    expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ name: "Ana Souza" })]);
    expect(field()).toHaveValue("");
  });

  it("commits on semicolon", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(field(), "Bruno;");
    expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ name: "Bruno" })]);
  });

  it("commits on Enter", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(field(), "Carla{Enter}");
    expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ name: "Carla" })]);
  });

  it("commits pending text on blur, so nothing typed is silently lost", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(field(), "Diego");
    await user.tab();
    expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ name: "Diego" })]);
  });

  it("splits pasted text into several tags at once", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.click(field());
    await user.paste("Ana, Bruno; Carla");
    expect(onAdd).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Ana" }),
      expect.objectContaining({ name: "Bruno" }),
      expect.objectContaining({ name: "Carla" }),
    ]);
  });

  it("rejects a duplicate regardless of case and accents", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup([{ id: "p1", name: "José" }]);
    await user.type(field(), "jose,");
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("ignores an empty commit", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(field(), ",");
    expect(onAdd).not.toHaveBeenCalled();
  });
});

describe("removing participants", () => {
  it("removes when the × is clicked", async () => {
    const user = userEvent.setup();
    const { onRemove } = setup([{ id: "p1", name: "Ana" }]);
    await user.click(screen.getByRole("button", { name: "Remover Ana" }));
    expect(onRemove).toHaveBeenCalledWith("p1");
  });

  it("takes two Backspaces: the first only focuses the last tag", async () => {
    const user = userEvent.setup();
    const { onRemove } = setup([{ id: "p1", name: "Ana" }]);

    await user.click(field());
    await user.keyboard("{Backspace}");
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.getByRole("listitem")).toHaveFocus();

    await user.keyboard("{Backspace}");
    expect(onRemove).toHaveBeenCalledWith("p1");
  });

  it("removes a focused tag with Delete", async () => {
    const user = userEvent.setup();
    const { onRemove } = setup([{ id: "p1", name: "Ana" }]);
    screen.getByRole("listitem").focus();
    await user.keyboard("{Delete}");
    expect(onRemove).toHaveBeenCalledWith("p1");
  });

  it("moves focus to the following tag after a removal", async () => {
    const user = userEvent.setup();
    const { rerender } = setup([
      { id: "p1", name: "Ana" },
      { id: "p2", name: "Bruno" },
    ]);
    await user.click(screen.getByRole("button", { name: "Remover Ana" }));
    rerender();
    await waitFor(() => expect(screen.getByRole("listitem")).toHaveFocus());
  });

  it("returns focus to the input when the last tag goes", async () => {
    const user = userEvent.setup();
    const { rerender } = setup([{ id: "p1", name: "Ana" }]);
    await user.click(screen.getByRole("button", { name: "Remover Ana" }));
    rerender();
    await waitFor(() => expect(field()).toHaveFocus());
  });

  it("announces the removal politely", async () => {
    const user = userEvent.setup();
    setup([{ id: "p1", name: "Ana" }]);
    await user.click(screen.getByRole("button", { name: "Remover Ana" }));
    expect(screen.getByRole("status")).toHaveTextContent("Ana removido");
  });
});

describe("keyboard navigation between tags", () => {
  it("walks left and right and escapes back to the input", async () => {
    const user = userEvent.setup();
    setup([
      { id: "p1", name: "Ana" },
      { id: "p2", name: "Bruno" },
    ]);
    const [ana, bruno] = screen.getAllByRole("listitem");

    bruno.focus();
    await user.keyboard("{ArrowLeft}");
    expect(ana).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(bruno).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(field()).toHaveFocus();
  });
});

describe("suggestions", () => {
  const source: ParticipantSource = {
    search: async () => [{ id: "h1", name: "Ana Souza", email: "ana@x.com" }],
  };

  it("adds a suggested contact with its email attached", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup([], source);
    await user.type(field(), "ana");
    const option = await screen.findByRole("option", { name: /Ana Souza/ });
    await user.click(option);
    expect(onAdd).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Ana Souza", email: "ana@x.com" }),
    ]);
  });

  it("takes the highlighted suggestion on Enter instead of the raw text", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup([], source);
    await user.type(field(), "ana");
    await screen.findByRole("option", { name: /Ana Souza/ });
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onAdd).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Ana Souza", email: "ana@x.com" }),
    ]);
  });
});
