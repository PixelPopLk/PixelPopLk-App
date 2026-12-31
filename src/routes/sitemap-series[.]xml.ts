import { createFileRoute } from "@tanstack/react-router";
import { fetchSitemapPayload, renderUrlSetXml, xmlResponse, type SitemapEntry } from "@/lib/sitemap";
import { SITE_URL } from "@/lib/seo";
import { withSinhalaSubSuffix } from "@/lib/subtitles";

export const Route = createFileRoute("/sitemap-series.xml")({
  server: {
    handlers: {
      GET: async () => {
        const payload = await fetchSitemapPayload();
        if (!payload) {
          return xmlResponse(renderUrlSetXml([]), true);
        }

        const entries: SitemapEntry[] = payload.series
          .filter((s) => Boolean(s.slug))
          .map((s) => ({
            loc: `${SITE_URL}/tv-series/${withSinhalaSubSuffix(s.slug)}`,
            lastmod: s.lastmod || undefined,
            changefreq: "weekly",
            priority: "0.9",
            imageLoc: s.image_url || undefined,
            imageTitle: `${s.title} Sinhala Subtitles`,
          }));

        return xmlResponse(renderUrlSetXml(entries));
      },
    },
  },
});
