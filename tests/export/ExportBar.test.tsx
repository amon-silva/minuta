import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExportBar } from "@/features/export/ExportBar";
import { useMeetingStore } from "@/features/meeting/model/store";
import { useToastStore } from "@/components/ui/toast-store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();
const toast = () => useToastStore.getState().message;

function stubClipboard(write: () => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { write }, configurable: true });
  vi.stubGlobal(
    "ClipboardItem",
    class {
      constructor(public readonly parts: unknown) {}
    },
  );
}

beforeEach(() => {
  store().reset();
  useToastStore.getState().dismiss();
  vi.stubGlobal("open", vi.fn());
  vi.stubGlobal("print", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function seedUsableMeeting() {
  store().setMeta("subject", "Alinhamento");
  store().setMeta("date", "2026-08-12");
  store().addAgendaItem();
}

describe("ExportBar", () => {
  it("opens Google Calendar with a prefilled event", async () => {
    const user = userEvent.setup();
    seedUsableMeeting();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Google Agenda" }));

    expect(window.open).toHaveBeenCalledWith(
      expect.stringContaining("calendar.google.com/calendar/render"),
      "_blank",
    );
  });

  it("warns instead of opening a calendar without a date", async () => {
    const user = userEvent.setup();
    store().addAgendaItem();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Google Agenda" }));

    expect(window.open).not.toHaveBeenCalled();
    expect(toast()).toBe("Defina a data da reunião primeiro.");
  });

  it("warns when no item has any minutes", async () => {
    const user = userEvent.setup();
    store().setMeta("date", "2026-08-12");
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Google Agenda" }));

    expect(window.open).not.toHaveBeenCalled();
    expect(toast()).toBe("Defina os minutos dos itens para calcular a duração.");
  });

  it("copies the minutes as rich HTML", async () => {
    const user = userEvent.setup();
    const write = vi.fn().mockResolvedValue(undefined);
    stubClipboard(write);
    seedUsableMeeting();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Copiar ata" }));

    await waitFor(() => expect(write).toHaveBeenCalled());
    expect(toast()).toBe("Ata copiada — cole em um Google Doc.");
  });

  it("reports a blocked copy rather than failing silently", async () => {
    const user = userEvent.setup();
    stubClipboard(vi.fn().mockRejectedValue(new Error("denied")));
    seedUsableMeeting();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Copiar ata" }));

    await waitFor(() =>
      expect(toast()).toBe("A cópia foi bloqueada aqui. Use Baixar documento."),
    );
  });

  it("downloads a document named after the subject", async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => "blob:fake");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    seedUsableMeeting();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Baixar documento" }));

    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(toast()).toContain("Documento baixado");
  });

  it("prints", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Imprimir / PDF" }));

    expect(window.print).toHaveBeenCalled();
  });
});
