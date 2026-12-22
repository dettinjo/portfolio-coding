import { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

// STATIC_EXPORT=1 produces a fully static site (for the GitHub Pages demo): no
// server, images unoptimized, optional basePath for a project page. The normal
// server build (Docker/Coolify) is unaffected.
const staticExport = process.env.STATIC_EXPORT === "1";
const basePath = process.env.PAGES_BASE_PATH || "";

/** @type {import('next').NextConfig} */
const nextConfig: NextConfig = {
  images: {
    remotePatterns: [],
    formats: ["image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 31536000,
    ...(staticExport ? { unoptimized: true } : {}),
  },
  output: staticExport ? "export" : "standalone",
  // Directory-style URLs (en/index.html) avoid GitHub Pages' file-vs-folder
  // ambiguity for the static export.
  ...(staticExport ? { trailingSlash: true } : {}),
  ...(staticExport && basePath ? { basePath, assetPrefix: basePath } : {}),
  ...(!staticExport
    ? {
        async headers() {
          const noIndexHeaders = [
            { key: "X-Robots-Tag", value: "noindex, nofollow" },
          ];
          const noIndexSources = [
            "/imprint",
            "/:locale/imprint",
            "/privacy_policy",
            "/:locale/privacy_policy",
            "/resume",
            "/resume/:path*",
            "/:locale/resume",
            "/:locale/resume/:path*",
            "/api/resume/pdf",
            "/api/resume/download/:path*",
            "/media/resume.pdf",
          ];
          return noIndexSources.map((source) => ({
            source,
            headers: noIndexHeaders,
          }));
        },
      }
    : {}),
};

export default withNextIntl(nextConfig);
