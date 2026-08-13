import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["pt-BR", "en-US"],
  defaultLocale: "pt-BR",
  // Always prefixed: a static site has no middleware to negotiate the locale
  // from Accept-Language, so every route has to name its own. The root page
  // picks one from the browser and redirects.
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];
