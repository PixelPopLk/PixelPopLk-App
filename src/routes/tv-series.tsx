import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Tv, Download, Calendar, Star, SlidersHorizontal, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import { z } from "zod";
import { supabase, SUBTITLES_TABLE, LIST_SUBTITLE_COLUMNS, type Subtitle } from "@/integrations/supabase/client";
import {
  buildGridItems,
  itemTitle,
  itemPoster,
  optimizePosterUrl,
  itemDate,
  formatDate,
  type GridItem,
} from "@/lib/subtitles";
import { Navbar } from "@/components/Navbar";
import AdBanner from "@/components/AdBanner";
import { useState, useMemo } from "react";

const BASE_URL = "https://pixelpoplk.pages.dev";
const PAGE_SIZE = 24;

const seriesSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(1),
  genre: z.string().optional().catch(undefined),
});

type SeriesPageData = {
  items: Subtitle[];
  total: number;
  page: number;
  genre: string;
};

async function fetchSeriesPage(genre: string | null = null, offset = 0, page = 1): Promise<SeriesPageData> {
  const cleanGenre = genre && genre !== "All" ? genre : null;
  const { data, error } = await supabase.rpc("get_catalog_series_page", {
    p_genre: cleanGenre,
    p_limit: PAGE_SIZE,
    p_offset: offset,
  });

  if (!error && data && typeof data === "object") {
    const payload = data as { items?: Subtitle[]; total?: number };
    return {
      items: Array.isArray(payload.items) ? payload.items : [],
      total: Number(payload.total ?? 0),
      page,
      genre: cleanGenre ?? "All",
    };
  }

  // Bounded fallback until aluth supabase/egress_optimization.sql is executed.
  const rpc = await supabase.rpc("search_homepage_subtitles", {
    p_query: null,
    p_type: "series",
    p_genre: cleanGenre,
    p_year: null,
    p_rating: null,
    p_movie_limit: 0,
    p_series_limit: PAGE_SIZE,
  });

  if (!rpc.error) {
    const rows = (rpc.data ?? []) as Subtitle[];
    const count = buildGridItems(rows).filter((it) => it.kind === "series").length;
    return { items: rows, total: count, page, genre: cleanGenre ?? "All" };
  }

  const fallback = await supabase
    .from(SUBTITLES_TABLE)
    .select(LIST_SUBTITLE_COLUMNS)
    .not("season", "is", null)
    .order("created_at", { ascending: false })
    .limit(120);

  if (fallback.error) throw fallback.error;
  const rows = (fallback.data ?? []) as Subtitle[];
  const count = buildGridItems(rows).filter((it) => it.kind === "series").length;
  return { items: rows, total: count, page, genre: cleanGenre ?? "All" };
}

export const Route = createFileRoute("/tv-series")({
  validateSearch: (search) => seriesSearchSchema.parse(search),
  loaderDeps: ({ search }) => ({
    page: Math.max(1, search.page ?? 1),
    genre: search.genre ?? "All",
  }),
  loader: async ({ deps }) => fetchSeriesPage(deps.genre, (deps.page - 1) * PAGE_SIZE, deps.page),
  // Reuse this catalogue response during client-side navigation for five minutes.
  staleTime: 5 * 60 * 1000,
  head: ({ match }) => {
    const page = Math.max(1, match.search.page ?? 1);
    const pageSuffix = page > 1 ? ` - Page ${page}` : "";
    const canonicalUrl = page > 1 ? `${BASE_URL}/tv-series?page=${page}` : `${BASE_URL}/tv-series`;
    return {
      meta: [
        { title: `Sinhala Subtitles for TV Series${pageSuffix} | Download All Episodes | PixelPopLK` },
        {
          name: "description",
          content:
            "Download Sinhala subtitles for top TV series, K-Dramas, Anime, and web shows. Complete season subtitle packages, synced episode by episode on PixelPopLK.",
        },
        { name: "robots", content: match.search.genre ? "noindex, follow" : "index, follow" },
        { property: "og:title", content: `Sinhala Subtitles for TV Series${pageSuffix} | PixelPopLK` },
        {
          property: "og:description",
          content:
            "Download Sinhala subtitles for top TV series, K-Dramas, Anime, and web shows. Complete season subtitle packages on PixelPopLK.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "PixelPopLK" },
        { property: "og:image", content: `${BASE_URL}/og-banner.png` },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: `Sinhala Subtitles for TV Series${pageSuffix} | PixelPopLK` },
        {
          name: "twitter:description",
          content: "Download Sinhala subtitles for TV series on PixelPopLK.",
        },
        { name: "twitter:image", content: `${BASE_URL}/og-banner.png` },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: TVSeriesPage,
});

const TV_GENRES = ["All", "Action", "Drama", "Mystery", "Sci-Fi", "Crime", "Animation", "Comedy"];

function TVSeriesPage() {
  const initialData = Route.useLoaderData();
  const navigate = useNavigate({ from: "/tv-series" });
  const currentPage = initialData?.page ?? 1;
  const selectedGenre = initialData?.genre ?? "All";
  const rows = initialData?.items ?? [];
  const totalCount = initialData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const filteredSeries = useMemo(() => {
    return buildGridItems(rows).filter((it) => it.kind === "series");
  }, [rows]);

  const handleGenreChange = (genre: string) => {
    navigate({
      search: {
        genre: genre === "All" ? undefined : genre,
        page: undefined,
      },
    });
  };

  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Sinhala Subtitles for TV Series",
    "url": `${BASE_URL}/tv-series`,
    "numberOfItems": filteredSeries.length,
    "itemListElement": filteredSeries.slice(0, 24).map((it, idx) => ({
      "@type": "ListItem",
      "position": idx + 1,
      "url": `${BASE_URL}/content/${it.id}`,
      "name": `${itemTitle(it)} Sinhala Subtitles`,
    })),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": BASE_URL,
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "TV Series",
        "item": `${BASE_URL}/tv-series`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <Navbar showBack backTo="/" backText="Home" />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground mb-6">
          <Link to="/" className="hover:text-foreground transition">
            Home
          </Link>
          <span>/</span>
          <span className="text-foreground font-semibold">TV Series</span>
        </nav>

        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 grid place-items-center">
              <Tv className="w-5 h-5 text-primary" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Sinhala Subtitles for <span className="text-gradient">TV Series</span>
            </h1>
          </div>
          <p className="text-muted-foreground text-sm max-w-2xl leading-relaxed">
            Download Sinhala subtitles for popular television series, mini-series, Korean dramas, and anime.
            All episodes are structured season-by-season with fast direct download links.
          </p>
          <p className="text-xs text-muted-foreground mt-2 font-medium">
            Showing {filteredSeries.length} of {Math.max(totalCount, filteredSeries.length)} TV series available with Sinhala subtitles
          </p>
        </div>

        {/* Genre Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1 mb-6">
          <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0 mr-1" />
          {TV_GENRES.map((g) => {
            const active = selectedGenre === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => void handleGenreChange(g)}
                className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  active
                    ? "bg-gradient-primary text-primary-foreground border-transparent shadow-glow"
                    : "bg-card/60 text-muted-foreground border-border hover:text-foreground hover:border-primary/40"
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>

        {/* Ad Placement: High CTR 300x250 */}
        <div className="my-6">
          <AdBanner type="300x250" />
        </div>

        {/* Series Grid */}
        {filteredSeries.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Tv className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p className="text-base font-semibold">No TV series found in this category.</p>
            <button
              onClick={() => handleGenreChange("All")}
              className="mt-3 text-xs text-primary underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 items-stretch">
            {filteredSeries.map((it) => (
              <SeriesCard key={it.key} item={it as Extract<GridItem, { kind: "series" }>} />
            ))}
          </div>
        )}
        {totalPages > 1 && (
          <nav aria-label="TV Series pagination" className="mt-8 flex items-center justify-center gap-3 flex-wrap">
            {currentPage > 1 && (
              <Link
                to="/tv-series"
                search={{
                  page: currentPage - 1 > 1 ? currentPage - 1 : undefined,
                  genre: selectedGenre === "All" ? undefined : selectedGenre,
                }}
                rel="prev"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs sm:text-sm font-semibold hover:border-primary/50 hover:text-primary transition"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </Link>
            )}
            <span className="text-xs sm:text-sm font-medium text-muted-foreground px-2">
              Page {currentPage} of {totalPages}
            </span>
            {currentPage < totalPages && (
              <Link
                to="/tv-series"
                search={{
                  page: currentPage + 1,
                  genre: selectedGenre === "All" ? undefined : selectedGenre,
                }}
                rel="next"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs sm:text-sm font-semibold hover:border-primary/50 hover:text-primary transition"
              >
                Next <ChevronRight className="w-4 h-4" />
              </Link>
            )}
          </nav>
        )}

        {/* Bottom Ad */}
        <div className="mt-10 flex justify-center">
          <AdBanner type="160x300" />
        </div>

        {/* Rich SEO Content / Helpful Guide */}
        <section className="mt-14 p-6 sm:p-8 rounded-3xl bg-card border border-border/70 space-y-4">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Watching TV Series with Sinhala Subtitles
          </h2>
          <div className="grid md:grid-cols-2 gap-6 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <div className="space-y-2">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-primary" /> Episode Navigation Guide
              </h3>
              <p>
                Each TV Series page provides episode-by-episode Sinhala subtitles (.srt) grouped cleanly by Season. You can choose individual episodes or download the complete season pack to sync with your media player.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                <Download className="w-4 h-4 text-primary" /> Video & Subtitle Matching
              </h3>
              <p>
                Make sure your video file name and subtitle (.srt) file name match exactly (e.g. Breaking.Bad.S01E01.mkv and Breaking.Bad.S01E01.srt) for automatic subtitle loading on smart TVs and media boxes.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function SeriesCard({ item }: { item: Extract<GridItem, { kind: "series" }> }) {
  const title = itemTitle(item);
  const poster = itemPoster(item);
  const seasonCount = new Set(item.episodes.map((e) => e.season)).size;
  const rating = item.episodes.find((e) => e.rating != null && e.rating !== "")?.rating;
  const year = item.episodes.find((e) => e.year != null && e.year !== "")?.year;

  return (
    <Link
      to="/content/$id"
      params={{ id: String(item.id) }}
      className="group flex flex-col h-full text-left bg-card-elevated rounded-2xl overflow-hidden border border-border/80 hover:border-primary/50 transition-all duration-300 shadow-card hover:shadow-glow hover:-translate-y-1 w-full cursor-pointer"
      title={`${title} Sinhala Subtitles All Seasons`}
    >
      <div className="relative aspect-[2/3] w-full bg-muted overflow-hidden shrink-0">
        {poster ? (
          <img
            src={optimizePosterUrl(poster, 342)}
            alt={`${title} Sinhala Subtitles Poster`}
            width={300}
            height={450}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <div className="w-full h-full grid place-items-center text-muted-foreground">
            <Tv className="w-10 h-10" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />
        <div className="absolute top-2.5 left-2.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 text-white backdrop-blur-md border border-white/10 text-[10px] font-semibold uppercase tracking-wide">
            <Tv className="w-3 h-3 text-cyan-400" /> Series
          </span>
        </div>
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
          {rating ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 text-amber-300 backdrop-blur-md border border-amber-400/20 text-[10px] font-bold">
              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" /> {rating}
            </span>
          ) : <span />}
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/90 text-primary-foreground text-[10px] font-bold uppercase tracking-wide shadow-sm">
            {seasonCount}S · {item.episodes.length}EP
          </span>
        </div>
      </div>
      <div className="p-3 flex flex-col flex-1 justify-between gap-1.5">
        <div className="h-[2.65rem] overflow-hidden">
          <h3 className="text-sm font-semibold line-clamp-2 leading-snug group-hover:text-primary transition-colors">
            {title}
          </h3>
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground shrink-0">
          <span className="truncate">{year ?? formatDate(itemDate(item))}</span>
          <span className="px-1.5 py-0.5 rounded bg-muted/80 text-[10px] font-medium">
            {item.episodes.length} EP
          </span>
        </div>
      </div>
    </Link>
  );
}
