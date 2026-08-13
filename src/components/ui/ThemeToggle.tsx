"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

export const THEME_KEY = "ata:theme:v1";

export function ThemeToggle() {
  const t = useTranslations("chrome");
  const [dark, setDark] = useState(false);

  // Read from the DOM, not storage: the pre-paint script in the layout has
  // already resolved the preference and stamped the class.
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      // A rejected write only costs the preference, not the toggle.
    }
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
