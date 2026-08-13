import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { TimeRibbon } from "@/features/meeting/ribbon/TimeRibbon";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

beforeEach(() => store().reset());

function seed(minutes: number[], target = 30) {
  store().setMeta("targetMinutes", target);
  minutes.forEach((m) => {
    store().addAgendaItem();
    const item = store().agenda.at(-1)!;
    store().updateAgendaItem(item.id, { minutes: m });
  });
}

describe("TimeRibbon", () => {
  it("prompts for durations when the agenda has no minutes", () => {
    renderWithIntl(<TimeRibbon />);
    expect(
      screen.getByText("Defina os minutos de cada item para ver a distribuição."),
    ).toBeInTheDocument();
  });

  it("summarises the total, end time, and remaining slack", () => {
    seed([10, 5]);
    renderWithIntl(<TimeRibbon />);
    expect(screen.getByText(/15 min de folga/)).toBeInTheDocument();
    expect(screen.getByText(/termina 09:15/)).toBeInTheDocument();
  });

  it("reports being exactly on target", () => {
    seed([30]);
    renderWithIntl(<TimeRibbon />);
    expect(screen.getByText(/no alvo/)).toBeInTheDocument();
  });

  it("reports the overrun when the agenda exceeds the target", () => {
    seed([45]);
    renderWithIntl(<TimeRibbon />);
    expect(screen.getByText(/15 min acima do alvo/)).toBeInTheDocument();
  });

  it("renders one segment per timed item, each described for screen readers", () => {
    seed([10, 20]);
    renderWithIntl(<TimeRibbon />);
    const segments = screen.getAllByRole("listitem");
    expect(segments).toHaveLength(2);
    expect(segments[0]).toHaveAccessibleName(/09:00 às 09:10, 10 min/);
  });

  it("shows the target marker only when the agenda overruns", () => {
    seed([10]);
    const { unmount } = renderWithIntl(<TimeRibbon />);
    expect(screen.queryByText("alvo")).not.toBeInTheDocument();
    unmount();

    store().reset();
    seed([60]);
    renderWithIntl(<TimeRibbon />);
    expect(screen.getByText("alvo")).toBeInTheDocument();
  });

  it("reveals a tooltip on hover and hides it on leave", async () => {
    const user = userEvent.setup();
    seed([10, 20]);
    renderWithIntl(<TimeRibbon />);

    await user.hover(screen.getAllByRole("listitem")[0]);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("09:00");

    await user.unhover(screen.getAllByRole("listitem")[0]);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });
});
