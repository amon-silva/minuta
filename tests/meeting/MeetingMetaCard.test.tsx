import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { MeetingMetaCard } from "@/features/meeting/MeetingMetaCard";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

beforeEach(() => useMeetingStore.getState().reset());

describe("MeetingMetaCard", () => {
  it("writes the subject to the store", async () => {
    const user = userEvent.setup();
    renderWithIntl(<MeetingMetaCard />);
    await user.type(screen.getByLabelText("Assunto"), "Retrospectiva");
    expect(useMeetingStore.getState().meta.subject).toBe("Retrospectiva");
  });

  it("writes the target duration", async () => {
    const user = userEvent.setup();
    renderWithIntl(<MeetingMetaCard />);
    const target = screen.getByLabelText("Duração alvo (min)");
    await user.clear(target);
    await user.type(target, "45");
    expect(useMeetingStore.getState().meta.targetMinutes).toBe(45);
  });

  it("treats a cleared target as zero rather than NaN", async () => {
    const user = userEvent.setup();
    renderWithIntl(<MeetingMetaCard />);
    await user.clear(screen.getByLabelText("Duração alvo (min)"));
    expect(useMeetingStore.getState().meta.targetMinutes).toBe(0);
  });

  it("writes the meeting link", async () => {
    const user = userEvent.setup();
    renderWithIntl(<MeetingMetaCard />);
    await user.type(screen.getByLabelText(/Link da reunião/), "https://meet.google.com/abc");
    expect(useMeetingStore.getState().meta.link).toBe("https://meet.google.com/abc");
  });

  it("adds a participant through the embedded tag field", async () => {
    const user = userEvent.setup();
    renderWithIntl(<MeetingMetaCard />);
    await user.type(screen.getByLabelText("Participantes"), "Ana,");
    expect(useMeetingStore.getState().participants.map((p) => p.name)).toEqual(["Ana"]);
  });
});
