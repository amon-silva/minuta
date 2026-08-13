import { useTranslations } from "next-intl";
import { LocaleSwitcher } from "@/components/ui/LocaleSwitcher";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { MeetingEditor } from "@/features/meeting/MeetingEditor";
import { SaveIndicator } from "@/features/meeting/SaveIndicator";

export default function HomePage() {
  const t = useTranslations("app");

  return (
    <main className="mx-auto max-w-[880px] px-5 pt-7 pb-20">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-petrol">
          {t("eyebrow")}
        </p>
        <span className="ml-auto flex items-center gap-2">
          <SaveIndicator />
          <LocaleSwitcher />
          <ThemeToggle />
        </span>
      </div>

      <h1 className="mb-6 max-w-[16ch] font-display text-[clamp(30px,5vw,46px)] font-extrabold leading-[1.02] tracking-[-0.02em]">
        {t("headline")}
      </h1>

      <MeetingEditor />
    </main>
  );
}
