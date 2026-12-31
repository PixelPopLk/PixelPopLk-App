import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock } from "lucide-react";
import { useMemo } from "react";
import { supabase, type Subtitle } from "@/integrations/supabase/client";
import { buildGridItems, getItemHref, itemTitle } from "@/lib/subtitles";
import { buildBreadcrumbSchema, SITE_URL } from "@/lib/seo";
import { Navbar } from "@/components/Navbar";
import { SubtitleCard } from "@/components/SubtitleCard";
import { Footer } from "@/components/Footer";

async function fetchLatestReleases(): Promise<Subtitle[]> {
  const { data, error } = await supabase.rpc("search_homepage_subtitles", {
    p_query: null,
    p_type: "all",
    p_genre: null,
    p_year: null,
    p_rating: null,
    p_movie_limit: 48,
    p_series_limit: 24,
  });

  if (error) throw new Error(`Latest catalogue query failed: ${error.message}`);
  return (data ?? []) as Subtitle[];
}

export const Route = createFileRoute("/latest")({
  loader: async () => fetchLatestReleases(),
  staleTime: 60 * 60 * 1000,
  head: () => ({
    meta: [
      { title: "Latest Sinhala Subtitles | New Movie & Series Releases | PixelPopLK" },
      {
        name: "description",
        content:
          "Download the newest Sinhala subtitles uploaded today. Fresh releases for recent movies, newly aired TV episodes, and trending shows on PixelPopLK.",
      },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: "Latest Sinhala Subtitles | PixelPopLK" },
      {
        property: "og:description",
        content:
          "Download the newest Sinhala subtitles uploaded today for movies and TV series on PixelPopLK.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/latest` },
      { property: "og:site_name", content: "PixelPopLK" },
      { property: "og:image", content: `${SITE_URL}/og-banner.png` },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/latest` }],
  }),
  component: LatestPage,
});

function LatestPage() {
  const data = Route.useLoaderData();
  const items = useMemo(() => buildGridItems(data ?? []), [data]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "Latest Subtitles", url: `${SITE_URL}/latest` },
      ]),
      {
        "@type": "ItemList",
        name: "Latest Sinhala Subtitles",
        url: `${SITE_URL}/latest`,
        numberOfItems: items.length,
        itemListElement: items.slice(0, 24).map((it, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: `${SITE_URL}${getItemHref(it)}`,
          name: `${itemTitle(it)} Sinhala Subtitle`,
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Navbar showBack backTo="/" backText="Home" />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground mb-6">
          <Link to="/" className="hover:text-foreground transition">Home</Link>
          <span>/</span>
          <span className="text-foreground font-semibold">Latest Subtitles</span>
        </nav>

        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 grid place-items-center">
              <Clock className="w-5 h-5 text-primary" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Latest <span className="text-gradient">Sinhala Subtitles</span>
            </h1>
          </div>
          <p className="text-muted-foreground text-sm max-w-2xl leading-relaxed">
            Freshly added Sinhala subtitle files for new movies and TV series. Updated daily with accurate Sinhala translations and instant downloads.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 items-stretch">
          {items.map((it, i) => (
            <SubtitleCard key={it.key} item={it} index={i} />
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
