import { createFileRoute } from "@tanstack/react-router";
import { fetchSitemapPayload, renderUrlSetXml, xmlResponse, type SitemapEntry } from "@/lib/sitemap";
import { SITE_URL } from "@/lib/seo";
import { withSinhalaSubSuffix } from "@/lib/subtitles";

export const Route = createFileRoute("/sitemap-movies.xml")({
  server: {
    handlers: {
      GET: async () => {
        const payload = await fetchSitemapPayload();
        if (!payload) {
          return xmlResponse(renderUrlSetXml([]), true);
        }

        const entries: SitemapEntry[] = payload.movies
          .filter((m) => Boolean(m.slug))
          .map((m) => ({
            loc: `${SITE_URL}/movies/${withSinhalaSubSuffix(m.slug)}`,
            lastmod: m.lastmod || undefined,
            changefreq: "weekly",
            priority: "0.9",
            imageLoc: m.image_url || undefined,
            imageTitle: `${m.title} Sinhala Subtitle`,
          }));

        return xmlResponse(renderUrlSetXml(entries));
      },
    },
  },
});
