import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Film, Download, Calendar, Star, SlidersHorizontal, Sparkles, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { z } from "zod";
import { supabase, SUBTITLES_TABLE, LIST_SUBTITLE_COLUMNS, type Subtitle } from "@/integrations/supabase/client";
import {
  buildGridItems,
  itemTitle,
  itemPoster,
  optimizePosterUrl,
  itemDate,
  formatDate,
  splitGenres,
  type GridItem,
} from "@/lib/subtitles";
import { Navbar } from "@/components/Navbar";
import AdBanner from "@/components/AdBanner";
import { useState, useMemo } from "react";

const BASE_URL = "https://pixelpoplk.pages.dev";
const PAGE_SIZE = 24;

const moviesSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(1),
  genre: z.string().optional().catch(undefined),
});

type MoviesPageData = {
  items: Subtitle[];
  total: number;
  page: number;
  genre: string;
  usedFallback?: boolean;
};

async function fetchMoviesPage(genre: string | null = null, offset = 0, page = 1): Promise<MoviesPageData> {
  const cleanGenre = genre && genre !== "All" ? genre : null;
  const { data, error } = await supabase.rpc("get_catalog_movies_page", {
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
  let query = supabase
    .from(SUBTITLES_TABLE)
    .select(LIST_SUBTITLE_COLUMNS)
    .is("season", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (cleanGenre) {
    query = query.ilike("genre", `%${cleanGenre}%`);
  }

  const fallback = await query;
  if (fallback.error) throw fallback.error;
  const rows = (fallback.data ?? []) as Subtitle[];
  return {
    items: rows,
    total: offset + rows.length + (rows.length === PAGE_SIZE ? PAGE_SIZE : 0),
    page,
    genre: cleanGenre ?? "All",
    usedFallback: true,
  };
}

export const Route = createFileRoute("/movies")({
  validateSearch: (search) => moviesSearchSchema.parse(search),
  loaderDeps: ({ search }) => ({
    page: Math.max(1, search.page ?? 1),
    genre: search.genre ?? "All",
  }),
  loader: async ({ deps }) => fetchMoviesPage(deps.genre, (deps.page - 1) * PAGE_SIZE, deps.page),
  // Reuse this catalogue response during client-side navigation for 60 minutes.
  staleTime: 60 * 60 * 1000,
  head: ({ match }) => {
    const page = Math.max(1, match.search.page ?? 1);
    const pageSuffix = page > 1 ? ` - Page ${page}` : "";
    const canonicalUrl = page > 1 ? `${BASE_URL}/movies?page=${page}` : `${BASE_URL}/movies`;
    return {
      meta: [
        { title: `Sinhala Subtitles for Movies${pageSuffix} | Free Download | PixelPopLK` },
        {
          name: "description",
          content:
            "Browse and download high-quality Sinhala subtitles for the latest Hollywood, Bollywood, and international movies. Fast, verified, and free on PixelPopLK.",
        },
        { name: "robots", content: match.search.genre ? "noindex, follow" : "index, follow" },
        { property: "og:title", content: `Sinhala Subtitles for Movies${pageSuffix} | PixelPopLK` },
        {
          property: "og:description",
          content:
            "Browse and download high-quality Sinhala subtitles for the latest Hollywood, Bollywood, and international movies. Fast, verified, and free on PixelPopLK.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "PixelPopLK" },
        { property: "og:image", content: `${BASE_URL}/og-banner.png` },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: `Sinhala Subtitles for Movies${pageSuffix} | PixelPopLK` },
        {
          name: "twitter:description",
          content: "Browse and download high-quality Sinhala subtitles for movies on PixelPopLK.",
        },
        { name: "twitter:image", content: `${BASE_URL}/og-banner.png` },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: MoviesPage,
});

const GENRES = ["All", "Action", "Sci-Fi", "Horror", "Thriller", "Comedy", "Drama", "Animation"];

function MoviesPage() {
  const initialData = Route.useLoaderData();
  const navigate = useNavigate({ from: "/movies" });
  const currentPage = initialData?.page ?? 1;
  const selectedGenre = initialData?.genre ?? "All";
  const rows = initialData?.items ?? [];
  const totalCount = initialData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const filteredMovies = useMemo(() => {
    return buildGridItems(rows).filter((it) => it.kind === "movie");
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
    "name": "Sinhala Subtitles for Movies",
    "url": `${BASE_URL}/movies`,
    "numberOfItems": filteredMovies.length,
    "itemListElement": filteredMovies.slice(0, 24).map((it, idx) => ({
      "@type": "ListItem",
      "position": idx + 1,
      "url": `${BASE_URL}/content/${it.id}`,
      "name": `${itemTitle(it)} Sinhala Subtitle`,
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
        "name": "Movies",
        "item": `${BASE_URL}/movies`,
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
          <span className="text-foreground font-semibold">Movies</span>
        </nav>

        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 grid place-items-center">
              <Film className="w-5 h-5 text-primary" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Sinhala Subtitles for <span className="text-gradient">Movies</span>
            </h1>
          </div>
          <p className="text-muted-foreground text-sm max-w-2xl leading-relaxed">
            Download the latest verified Sinhala subtitles (.srt/.zip) for Hollywood, Bollywood, and international cinema.
            Synced for BluRay, WEB-DL, and HDRip releases. Instant free download with zero wait time.
          </p>
          <p className="text-xs text-muted-foreground mt-2 font-medium">
            Showing {filteredMovies.length} of {Math.max(totalCount, filteredMovies.length)} movie subtitle{Math.max(totalCount, filteredMovies.length) !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Genre Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1 mb-6">
          <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0 mr-1" />
          {GENRES.map((g) => {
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

        {/* Two existing ad slots are kept together so both are visible before browsing. */}
        <section
          aria-label="Sponsored content"
          className="my-7 grid items-center justify-items-center gap-5 rounded-3xl border border-border/70 bg-card/50 px-3 py-2 sm:px-5 lg:grid-cols-2"
        >
          <AdBanner type="300x250" />
          <AdBanner type="160x300" />
        </section>

        {/* Movie Grid */}
        {filteredMovies.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Film className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p className="text-base font-semibold">No movie subtitles found in this category.</p>
            <button
              onClick={() => handleGenreChange("All")}
              className="mt-3 text-xs text-primary underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 items-stretch">
            {filteredMovies.map((it) => (
              <MovieCard key={it.key} item={it as Extract<GridItem, { kind: "movie" }>} />
            ))}
          </div>
        )}
        {totalPages > 1 && (
          <nav aria-label="Movies pagination" className="mt-8 flex items-center justify-center gap-3 flex-wrap">
            {currentPage > 1 && (
              <Link
                to="/movies"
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
                to="/movies"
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

        {/* Rich SEO Content / Helpful Guide */}
        <section className="mt-14 p-6 sm:p-8 rounded-3xl bg-card border border-border/70 space-y-4">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            How to Download & Add Sinhala Subtitles to Any Movie
          </h2>
          <div className="grid md:grid-cols-2 gap-6 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <div className="space-y-2">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-primary" /> උපසිරැසි භාවිතය (Sinhala Guide)
              </h3>
              <p>
                PixelPopLK වෙතින් බාගත කරගන්නා සියලුම සිංහල උපසිරැසි .zip ගොනු ලෙස ලැබේ. බාගත කිරීමෙන් පසු එම zip ගොනුව Extract කර .srt ගොනුව ඔබගේ චිත්‍රපට වීඩියෝව සමඟ එකම folder එකක තබා VLC හෝ MX Player මඟින් ධාවනය කරන්න.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                <Download className="w-4 h-4 text-primary" /> Compatibility & Sync Info
              </h3>
              <p>
                All our subtitle files are encoded in UTF-8 Unicode, guaranteeing clear Sinhala fonts across all devices including Android, iOS, Windows, Mac, and Smart TVs without font corruption or broken glyphs.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function MovieCard({ item }: { item: Extract<GridItem, { kind: "movie" }> }) {
  const title = itemTitle(item);
  const poster = itemPoster(item);
  const genres = splitGenres(item.sub.genre);

  return (
    <Link
      to="/content/$id"
      params={{ id: String(item.sub.id) }}
      className="group flex flex-col h-full text-left bg-card-elevated rounded-2xl overflow-hidden border border-border/80 hover:border-primary/50 transition-all duration-300 shadow-card hover:shadow-glow hover:-translate-y-1 w-full cursor-pointer"
      title={`${title} Sinhala Subtitle Download`}
    >
      <div className="relative aspect-[2/3] w-full bg-muted overflow-hidden shrink-0">
        {poster ? (
          <img
            src={optimizePosterUrl(poster, 342)}
            alt={`${title} Sinhala Subtitle Poster`}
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
            <Film className="w-10 h-10" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />
        <div className="absolute top-2.5 left-2.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 text-white backdrop-blur-md border border-white/10 text-[10px] font-semibold uppercase tracking-wide">
            <Film className="w-3 h-3 text-primary" /> Movie
          </span>
        </div>
        {item.sub.rating && (
          <div className="absolute bottom-2.5 left-2.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 text-amber-300 backdrop-blur-md border border-amber-400/20 text-[10px] font-bold">
              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" /> {item.sub.rating}
            </span>
          </div>
        )}
      </div>
      <div className="p-3 flex flex-col flex-1 justify-between gap-1.5">
        <div className="h-[2.65rem] overflow-hidden">
          <h3 className="text-sm font-semibold line-clamp-2 leading-snug group-hover:text-primary transition-colors">
            {title}
          </h3>
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground shrink-0">
          <span className="truncate">{item.sub.year ?? formatDate(itemDate(item))}</span>
          {genres.length > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-muted/80 text-[10px] font-medium truncate max-w-[90px]">
              {genres[0]}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
