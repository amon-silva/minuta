import type { Metadata } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { routing } from "@/i18n/routing";
import { Toaster } from "@/components/ui/Toaster";
import "../globals.css";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "600", "800"],
  variable: "--font-display-loaded",
});
const body = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body-loaded",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono-loaded",
});

export const metadata: Metadata = {
  title: "Ata de reunião",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Opts this route into static rendering; without it next-intl reads headers()
  // to resolve the locale, which a static export cannot do.
  setRequestLocale(locale);

  return (
    // suppressHydrationWarning: the pre-paint script below adds the `dark` class
    // to <html> before React hydrates, so the class list intentionally differs
    // from the server's. It applies only to this element's own attributes.
    <html
      lang={locale}
      className={`${display.variable} ${body.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body>
        {/* Runs before hydration so a dark-mode user never sees a white flash.
            next/script rather than a raw <script>, which React warns about
            re-encountering on client navigation. ThemeToggle re-applies the
            class on mount, since navigation re-renders <html>. */}
        <Script id="theme" strategy="beforeInteractive">
          {`(function(){try{var s=localStorage.getItem('ata:theme:v1');var d=s?s==='dark':matchMedia('(prefers-color-scheme:dark)').matches;if(d)document.documentElement.classList.add('dark')}catch(e){}})()`}
        </Script>
        <NextIntlClientProvider>
          {children}
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
