"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";

export const THEME_KEY = "ata:theme:v1";

// The theme lives on <html>, outside React. useSyncExternalStore reads it
// without an effect-then-setState cascade.
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isDarkNow() {
  return document.documentElement.classList.contains("dark");
}

/** Resolves the stored preference (or the OS default) and stamps it on <html>. */
export function applyStoredTheme(): boolean {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(THEME_KEY);
  } catch {
    // Unreadable storage just means we fall back to the OS preference.
  }
  const isDark = stored
    ? stored === "dark"
    : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", isDark);
  emit();
  return isDark;
}

export function ThemeToggle() {
  const t = useTranslations("chrome");
  const dark = useSyncExternalStore(subscribe, isDarkNow, () => false);

  // Re-applies the stored preference on every mount, not just the first. A
  // client-side navigation between locales re-renders <html>, and the server's
  // className has no `dark` class — so React wipes what the pre-hydration
  // script added. This heals it; the script still prevents the first-load flash.
  useEffect(() => {
    applyStoredTheme();
  }, []);

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      // A rejected write only costs the preference, not the toggle.
    }
    emit();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={t("theme")}
      data-print-hidden
      className="rounded-md border border-line bg-card px-2 py-1 font-mono text-[11px] text-muted hover:text-petrol focus-visible:outline-2 focus-visible:outline-petrol"
    >
      {dark ? "☾" : "☀"}
    </button>
  );
}
