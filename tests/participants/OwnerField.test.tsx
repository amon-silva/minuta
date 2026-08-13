import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OwnerField } from "@/features/participants/OwnerField";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

function setup(value = "") {
  const onChange = vi.fn();
  renderWithIntl(<OwnerField label="Responsável" value={value} onChange={onChange} />);
  return { onChange };
}

beforeEach(() => {
  store().reset();
  store().addParticipants([
    { id: "p1", name: "Ana Souza" },
    { id: "p2", name: "Bruno Lima" },
    { id: "p3", name: "José Carvalho" },
  ]);
});

describe("OwnerField", () => {
  it("suggests nothing until the field is focused", () => {
    setup();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("lists the meeting's participants on focus, without typing", async () => {
    const user = userEvent.setup();
    setup();

    await user.click(screen.getByRole("combobox"));

    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "Ana Souza",
      "Bruno Lima",
      "José Carvalho",
    ]);
  });

  it("filters the list as the user types, ignoring accents", async () => {
    const user = userEvent.setup();
    renderWithIntl(<OwnerField label="Responsável" value="jose" onChange={vi.fn()} />);

    await user.click(screen.getByRole("combobox"));

    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["José Carvalho"]);
  });

  it("writes the chosen participant's name", async () => {
    const user = userEvent.setup();
    const { onChange } = setup();

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Bruno Lima" }));

    expect(onChange).toHaveBeenCalledWith("Bruno Lima");
  });

  it("keeps the list closed after picking, instead of reopening on the new value", async () => {
    const user = userEvent.setup();
    // Re-renders with the chosen value, the way a controlled parent would.
    function Harness() {
      const [value, setValue] = useState("");
      return <OwnerField label="Responsável" value={value} onChange={setValue} />;
    }
    renderWithIntl(<Harness />);

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Bruno Lima" }));

    expect(screen.getByRole("combobox")).toHaveValue("Bruno Lima");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  });

  it("picks the highlighted participant on Enter", async () => {
    const user = userEvent.setup();
    const { onChange } = setup();

    await user.click(screen.getByRole("combobox"));
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(onChange).toHaveBeenCalledWith("Bruno Lima");
  });

  it("still accepts a free-typed name that is not a participant", async () => {
    const user = userEvent.setup();
    const { onChange } = setup();

    await user.type(screen.getByRole("combobox"), "X");

    expect(onChange).toHaveBeenCalledWith("X");
  });

  it("suggests nothing when the meeting has no participants", async () => {
    store().reset();
    const user = userEvent.setup();
    setup();

    await user.click(screen.getByRole("combobox"));

    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  });
});
