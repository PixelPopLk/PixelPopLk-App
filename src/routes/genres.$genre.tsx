import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Tag } from "lucide-react";
import { useMemo } from "react";
import { supabase, type Subtitle } from "@/integrations/supabase/client";
import { buildGridItems, formatGenre, getItemHref, itemTitle } from "@/lib/subtitles";
import { buildBreadcrumbSchema, SITE_URL } from "@/lib/seo";
import { Navbar } from "@/components/Navbar";
import { SubtitleCard } from "@/components/SubtitleCard";
import { Footer } from "@/components/Footer";

const ALL_GENRES = [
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

async function fetchGenreContent(genreParam: string): Promise<Subtitle[]> {
  const cleanGenre = genreParam.trim();
  const { data, error } = await supabase.rpc("search_homepage_subtitles", {
    p_query: null,
    p_type: "all",
    p_genre: cleanGenre,
    p_year: null,
    p_rating: null,
    p_movie_limit: 48,
    p_series_limit: 24,
  });

  if (error) {
    throw new Error(`Genre catalogue query failed: ${error.message}`);
  }

  return (data ?? []) as Subtitle[];
}

export const Route = createFileRoute("/genres/$genre")({
  staleTime: 60 * 60 * 1000,
  loader: async ({ params }) => {
    if (!ALL_GENRES.includes(params.genre.toLowerCase())) throw notFound();
    const data = await fetchGenreContent(params.genre);
    return { data, genre: params.genre };
  },
  head: ({ params }) => {
    const genreTitle = formatGenre(params.genre.replace(/-/g, " "));
    const titleText = `${genreTitle} Sinhala Subtitles | Movies & TV Series | PixelPopLK`;
    const descText = `Download Sinhala subtitles for the best ${genreTitle} movies and TV series. Free .srt/.zip downloads on PixelPopLK.`;
    const canonicalUrl = `${SITE_URL}/genres/${params.genre.toLowerCase()}`;

    return {
      meta: [
        { title: titleText },
        { name: "description", content: descText },
        { name: "robots", content: "index, follow" },
        { property: "og:title", content: titleText },
        { property: "og:description", content: descText },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "PixelPopLK" },
        { property: "og:image", content: `${SITE_URL}/og-banner.png` },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: GenrePage,
});

function GenrePage() {
  const { data, genre } = Route.useLoaderData();
  const genreTitle = formatGenre(genre.replace(/-/g, " "));
  const items = useMemo(() => buildGridItems(data ?? []), [data]);
  const canonicalUrl = `${SITE_URL}/genres/${genre.toLowerCase()}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: genreTitle, url: canonicalUrl },
      ]),
      {
        "@type": "ItemList",
        name: `${genreTitle} Sinhala Subtitles`,
        url: canonicalUrl,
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
          <span className="text-muted-foreground">Genres</span>
          <span>/</span>
          <span className="text-foreground font-semibold">{genreTitle}</span>
        </nav>

        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 grid place-items-center">
              <Tag className="w-5 h-5 text-primary" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              {genreTitle} <span className="text-gradient">Sinhala Subtitles</span>
            </h1>
          </div>
          <p className="text-muted-foreground text-sm max-w-2xl leading-relaxed">
            Explore {genreTitle} movies and TV series with Sinhala subtitles. Instant .srt/.zip downloads on PixelPopLK.
          </p>
          <p className="text-xs text-muted-foreground mt-2 font-medium">
            Found {items.length} title{items.length !== 1 ? "s" : ""} in {genreTitle}
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1 mb-7">
          {ALL_GENRES.map((g) => {
            const active = g.toLowerCase() === genre.toLowerCase();
            return (
              <Link
                key={g}
                to="/genres/$genre"
                params={{ genre: g }}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                  active
                    ? "bg-gradient-primary text-primary-foreground border-transparent shadow-glow"
                    : "bg-card/60 text-muted-foreground border-border hover:text-foreground hover:border-primary/40"
                }`}
              >
                {formatGenre(g)}
              </Link>
            );
          })}
        </div>

        {items.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <p className="text-base font-semibold">No subtitles currently listed under {genreTitle}.</p>
            <Link to="/movies" className="mt-3 inline-block text-xs text-primary underline">
              Browse all movies
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 items-stretch">
            {items.map((it, i) => (
              <SubtitleCard key={it.key} item={it} index={i} />
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
