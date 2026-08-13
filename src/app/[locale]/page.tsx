import { useTranslations } from "next-intl";
import { MeetingEditor } from "@/features/meeting/MeetingEditor";

export default function HomePage() {
  const t = useTranslations("app");

  return (
    <main className="mx-auto max-w-[880px] px-5 pt-7 pb-20">
      <p className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-petrol">
        {t("eyebrow")}
      </p>
      <h1 className="mb-6 max-w-[16ch] font-display text-[clamp(30px,5vw,46px)] font-extrabold leading-[1.02] tracking-[-0.02em]">
        {t("headline")}
      </h1>
      <MeetingEditor />
    </main>
  );
}
