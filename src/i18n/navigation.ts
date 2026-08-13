import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// Locale-aware navigation. Using next/navigation directly does not work with
// localePrefix "as-needed": switching to the default locale navigates to "/",
// where the middleware re-detects Accept-Language and redirects straight back.
// These helpers carry the locale and set the NEXT_LOCALE cookie.
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
