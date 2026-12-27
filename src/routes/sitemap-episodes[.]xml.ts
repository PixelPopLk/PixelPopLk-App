import { createFileRoute } from "@tanstack/react-router";
import { fetchSitemapPayload, renderUrlSetXml, xmlResponse, type SitemapEntry } from "@/lib/sitemap";
import { SITE_URL } from "@/lib/seo";
import { withSinhalaSubSuffix } from "@/lib/subtitles";

export const Route = createFileRoute("/sitemap-episodes.xml")({
  server: {
    handlers: {
      GET: async () => {
        const payload = await fetchSitemapPayload();
        if (!payload) {
          return xmlResponse(renderUrlSetXml([]), true);
        }

        const entries: SitemapEntry[] = payload.episodes
          .filter((ep) => Boolean(ep.series_slug && ep.episode_code))
          .map((ep) => ({
            loc: `${SITE_URL}/tv-series/${withSinhalaSubSuffix(ep.series_slug)}/${ep.episode_code}`,
            lastmod: ep.lastmod || undefined,
            changefreq: "monthly",
            priority: "0.7",
            imageLoc: ep.image_url || undefined,
            imageTitle: `${ep.title} Sinhala Subtitle`,
          }));

        return xmlResponse(renderUrlSetXml(entries));
      },
    },
  },
});
