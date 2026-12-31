import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/seo";

export const CORE_GENRES = [
  "action",
  "adventure",
  "animation",
  "comedy",
  "crime",
  "drama",
  "horror",
  "mystery",
  "romance",
  "sci-fi",
  "thriller",
];

export type SitemapMovie = {
  slug: string;
  title: string;
  image_url?: string | null;
  genre?: string | null;
  lastmod?: string | null;
};

export type SitemapSeries = {
  slug: string;
  title: string;
  image_url?: string | null;
  genre?: string | null;
  lastmod?: string | null;
};

export type SitemapEpisode = {
  series_slug: string;
  episode_code: string;
  title: string;
  image_url?: string | null;
  lastmod?: string | null;
};

export type SitemapPayload = {
  movies: SitemapMovie[];
  series: SitemapSeries[];
  episodes: SitemapEpisode[];
};

export type SitemapEntry = {
  loc: string;
  lastmod?: string;
  changefreq?: string;
  priority?: string;
  imageLoc?: string;
  imageTitle?: string;
};

export function escapeXml(str: string | null | undefined): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function fetchSitemapPayload(): Promise<SitemapPayload | null> {
  const { data, error } = await supabase.rpc("get_sitemap_payload");
  if (error || !data || typeof data !== "object") {
    console.error("get_sitemap_payload failed:", error?.message);
    return null;
  }
  const payload = data as Partial<SitemapPayload>;
  return {
    movies: Array.isArray(payload.movies) ? payload.movies : [],
    series: Array.isArray(payload.series) ? payload.series : [],
    episodes: Array.isArray(payload.episodes) ? payload.episodes : [],
  };
}

export function renderUrlSetXml(entries: SitemapEntry[]): string {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n`;
  xml += `        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

  const seen = new Set<string>();
  for (const item of entries) {
    if (!item.loc || seen.has(item.loc)) continue;
    seen.add(item.loc);

    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(item.loc)}</loc>\n`;
    if (item.lastmod) xml += `    <lastmod>${escapeXml(item.lastmod)}</lastmod>\n`;
    if (item.changefreq) xml += `    <changefreq>${item.changefreq}</changefreq>\n`;
    if (item.priority) xml += `    <priority>${item.priority}</priority>\n`;
    if (item.imageLoc) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(item.imageLoc)}</image:loc>\n`;
      if (item.imageTitle) {
        xml += `      <image:title>${escapeXml(item.imageTitle)}</image:title>\n`;
      }
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  }

  xml += `</urlset>`;
  return xml;
}

export function xmlResponse(xml: string, isFallback = false): Response {
  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "X-Robots-Tag": "all",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": isFallback
        ? "no-store, max-age=0"
        : "public, max-age=3600, s-maxage=14400, stale-while-revalidate=86400",
      "CDN-Cache-Control": isFallback
        ? "no-store, max-age=0"
        : "public, max-age=14400, s-maxage=14400, stale-while-revalidate=86400",
      "Last-Modified": new Date().toUTCString(),
    },
  });
}

export function buildSitemapIndexXml(todayIso: string): string {
  const sitemaps = [
    `${SITE_URL}/sitemap-core.xml`,
    `${SITE_URL}/sitemap-movies.xml`,
    `${SITE_URL}/sitemap-series.xml`,
    `${SITE_URL}/sitemap-episodes.xml`,
  ];

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
  for (const loc of sitemaps) {
    xml += `  <sitemap>\n`;
    xml += `    <loc>${loc}</loc>\n`;
    xml += `    <lastmod>${todayIso}</lastmod>\n`;
    xml += `  </sitemap>\n`;
  }
  xml += `</sitemapindex>`;
  return xml;
}
