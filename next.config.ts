import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// GitHub Pages serves the repo at /<repo>/ unless a custom domain is used, so
// the workflow sets this. Empty locally and on any root-domain host.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  // Pages resolves /pt-BR/ to /pt-BR/index.html; without this the export
  // produces /pt-BR.html, which that URL never finds.
  trailingSlash: true,
  images: { unoptimized: true },
};

export default withNextIntl(nextConfig);
