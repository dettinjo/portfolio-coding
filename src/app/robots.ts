import { MetadataRoute } from "next";
import { siteConfig } from "@/lib/config";
import { AI_CRAWLERS } from "@/lib/ai-crawlers";

// Static so it can be emitted under `output: export` (GitHub Pages demo).
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const serverUrl = siteConfig.site.serverUrl;

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/banner", "/*/banner", "/api/banner"],
      },
      {
        userAgent: AI_CRAWLERS,
        disallow: "/",
      },
    ],
    sitemap: [`${serverUrl}/sitemap.xml`],
  };
}
