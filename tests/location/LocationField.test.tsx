import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocationField } from "@/features/location/LocationField";
import { useMeetingStore } from "@/features/meeting/model/store";
import { useToastStore } from "@/components/ui/toast-store";
import { renderWithIntl } from "../test-utils";

beforeEach(() => {
  useMeetingStore.getState().reset();
  useToastStore.getState().dismiss();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ features: [] }) }),
  );
  vi.stubGlobal("open", vi.fn());
});

afterEach(() => vi.unstubAllGlobals());

describe("LocationField", () => {
  it("writes the location to the store", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LocationField />);
    await user.type(screen.getByRole("combobox"), "Sala 4");
    expect(useMeetingStore.getState().meta.location).toBe("Sala 4");
  });

  it("warns instead of opening Maps with an empty location", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LocationField />);

    await user.click(screen.getByRole("button", { name: "Abrir no Maps" }));

    expect(window.open).not.toHaveBeenCalled();
    expect(useToastStore.getState().message).toBe("Preencha o local para abrir no Maps.");
  });

  it("opens Maps with the typed location", async () => {
    const user = userEvent.setup();
    useMeetingStore.getState().setMeta("location", "Rua A, 10");
    renderWithIntl(<LocationField />);

    await user.click(screen.getByRole("button", { name: "Abrir no Maps" }));

    expect(window.open).toHaveBeenCalledWith(expect.stringContaining("Rua%20A"), "_blank");
  });

  it("toggles the embedded map", async () => {
    const user = userEvent.setup();
    useMeetingStore.getState().setMeta("location", "Rua A, 10");
    renderWithIntl(<LocationField />);

    await user.click(screen.getByRole("button", { name: "Mostrar mapa aqui" }));
    expect(screen.getByTitle("Mapa do local")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Esconder mapa" }));
    expect(screen.queryByTitle("Mapa do local")).not.toBeInTheDocument();
  });

  it("warns instead of opening the map with an empty location", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LocationField />);

    await user.click(screen.getByRole("button", { name: "Mostrar mapa aqui" }));

    expect(screen.queryByTitle("Mapa do local")).not.toBeInTheDocument();
    expect(useToastStore.getState().message).toBe("Preencha o local para ver o mapa.");
  });
});
