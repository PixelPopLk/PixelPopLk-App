import { createFileRoute } from "@tanstack/react-router";
import { CORE_GENRES, fetchSitemapPayload, renderUrlSetXml, xmlResponse, type SitemapEntry } from "@/lib/sitemap";
import { SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/sitemap-core.xml")({
  server: {
    handlers: {
      GET: async () => {
        const payload = await fetchSitemapPayload();
        const activeGenres = new Set<string>();

        if (payload) {
          for (const item of [...payload.movies, ...payload.series]) {
            const lowerGenre = String(item.genre ?? "").toLowerCase();
            for (const g of CORE_GENRES) {
              const normalized = g.replace(/-/g, " ");
              if (
                lowerGenre.includes(g) ||
                lowerGenre.includes(normalized) ||
                (g === "sci-fi" && lowerGenre.includes("scifi"))
              ) {
                activeGenres.add(g);
              }
            }
          }
        }

        const today = new Date().toISOString().slice(0, 10);
        const entries: SitemapEntry[] = [
          {
            loc: `${SITE_URL}/`,
            lastmod: today,
            changefreq: "daily",
            priority: "1.0",
            imageLoc: `${SITE_URL}/og-banner.png`,
            imageTitle: "PixelPopLK — Sinhala Subtitles for Movies & TV Series",
          },
          {
            loc: `${SITE_URL}/movies`,
            lastmod: today,
            changefreq: "daily",
            priority: "0.9",
          },
          {
            loc: `${SITE_URL}/tv-series`,
            lastmod: today,
            changefreq: "daily",
            priority: "0.9",
          },
          {
            loc: `${SITE_URL}/latest`,
            lastmod: today,
            changefreq: "daily",
            priority: "0.8",
          },
          {
            loc: `${SITE_URL}/tools/subtitle-sync`,
            lastmod: today,
            changefreq: "monthly",
            priority: "0.7",
          },
          {
            loc: `${SITE_URL}/sinhala-subtitle-service`,
            lastmod: today,
            changefreq: "monthly",
            priority: "0.7",
          },
          {
            loc: `${SITE_URL}/about`,
            lastmod: today,
            changefreq: "monthly",
            priority: "0.6",
          },
          {
            loc: `${SITE_URL}/support`,
            lastmod: today,
            changefreq: "monthly",
            priority: "0.6",
          },
          {
            loc: `${SITE_URL}/dmca`,
            lastmod: today,
            changefreq: "monthly",
            priority: "0.5",
          },
          {
            loc: `${SITE_URL}/privacy-policy`,
            lastmod: today,
            changefreq: "monthly",
            priority: "0.5",
          },
          {
            loc: `${SITE_URL}/cookies`,
            lastmod: today,
            changefreq: "monthly",
            priority: "0.5",
          },
          ...CORE_GENRES.filter((g) => activeGenres.size === 0 || activeGenres.has(g)).map((g) => ({
            loc: `${SITE_URL}/genres/${g}`,
            lastmod: today,
            changefreq: "weekly",
            priority: "0.8",
          })),
        ];

        return xmlResponse(renderUrlSetXml(entries));
      },
    },
  },
});
