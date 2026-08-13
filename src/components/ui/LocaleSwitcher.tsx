"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { routing } from "@/i18n/routing";

const LABELS: Record<string, string> = { "pt-BR": "PT", "en-US": "EN" };

export function LocaleSwitcher() {
  const t = useTranslations("chrome");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  function switchTo(next: string) {
    const stripped = pathname.replace(new RegExp(`^/(${routing.locales.join("|")})`), "") || "/";
    router.replace(next === routing.defaultLocale ? stripped : `/${next}${stripped}`);
  }

  return (
    <div role="group" aria-label={t("language")} className="flex gap-1" data-print-hidden>
      {routing.locales.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => switchTo(option)}
          aria-current={option === locale}
          className={`rounded-md border px-2 py-1 font-mono text-[11px] focus-visible:outline-2 focus-visible:outline-petrol ${
            option === locale
              ? "border-petrol bg-petrol-soft text-petrol"
              : "border-line bg-card text-muted hover:text-petrol"
          }`}
        >
          {LABELS[option]}
        </button>
      ))}
    </div>
  );
}
