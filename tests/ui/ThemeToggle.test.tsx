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

  it("reflects a stored dark preference on mount", () => {
    localStorage.setItem(THEME_KEY, "dark");
    renderWithIntl(<ThemeToggle />);
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
  });

  it("re-applies the stored theme to <html> on mount", () => {
    // A locale navigation re-renders <html> and strips the class; mounting must heal it.
    localStorage.setItem(THEME_KEY, "dark");
    document.documentElement.classList.remove("dark");
    renderWithIntl(<ThemeToggle />);
    expect(document.documentElement).toHaveClass("dark");
  });

  it("clears the class on mount when the stored preference is light", () => {
    localStorage.setItem(THEME_KEY, "light");
    document.documentElement.classList.add("dark");
    renderWithIntl(<ThemeToggle />);
    expect(document.documentElement).not.toHaveClass("dark");
  });
});
