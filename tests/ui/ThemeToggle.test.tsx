import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ThemeToggle, THEME_KEY } from "@/components/ui/ThemeToggle";
import { renderWithIntl } from "../test-utils";

const toggle = () => screen.getByRole("button", { name: "Alternar tema claro e escuro" });

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

describe("ThemeToggle", () => {
  it("turns dark mode on and records the choice", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ThemeToggle />);

    await user.click(toggle());

    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("turns it back off", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ThemeToggle />);

    await user.click(toggle());
    await user.click(toggle());

    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("reflects a theme the pre-paint script already applied", () => {
    document.documentElement.classList.add("dark");
    renderWithIntl(<ThemeToggle />);
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
  });
});
