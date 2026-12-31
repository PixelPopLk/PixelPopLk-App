import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Film, Download, SlidersHorizontal, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import { z } from "zod";
import { useMemo } from "react";
import { supabase, SUBTITLES_TABLE, LIST_SUBTITLE_COLUMNS, type Subtitle } from "@/integrations/supabase/client";
import { buildGridItems, itemTitle, type GridItem } from "@/lib/subtitles";
import { Navbar } from "@/components/Navbar";
import { SubtitleCard } from "@/components/SubtitleCard";
import { Footer } from "@/components/Footer";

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

  let query = supabase
    .from(SUBTITLES_TABLE)
    .select(`slug, ${LIST_SUBTITLE_COLUMNS}`)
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
  };
}

export const Route = createFileRoute("/movies/")({
  validateSearch: (search) => moviesSearchSchema.parse(search),
  loaderDeps: ({ search }) => ({
    page: Math.max(1, search.page ?? 1),
    genre: search.genre ?? "All",
  }),
  loader: async ({ deps }) => fetchMoviesPage(deps.genre, (deps.page - 1) * PAGE_SIZE, deps.page),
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
            "Browse and download high-quality Sinhala subtitles for movies on PixelPopLK.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "PixelPopLK" },
        { property: "og:image", content: `${BASE_URL}/og-banner.png` },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: MoviesPage,
});

const GENRES = ["All", "Action", "Sci-Fi", "Horror", "Thriller", "Comedy", "Drama", "Animation"];

function MoviesPage() {
  const initialData = Route.useLoaderData();
  const navigate = useNavigate({ from: "/movies/" });
  const currentPage = initialData?.page ?? 1;
  const selectedGenre = initialData?.genre ?? "All";
  const rows = initialData?.items ?? [];
  const totalCount = initialData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const filteredMovies = useMemo(() => {
    return buildGridItems(rows).filter((it): it is Extract<GridItem, { kind: "movie" }> => it.kind === "movie");
  }, [rows]);

  const handleGenreChange = (genre: string) => {
    navigate({
      search: {
        genre: genre === "All" ? undefined : genre,
        page: undefined,
      },
    });
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
          { "@type": "ListItem", position: 2, name: "Movies", item: `${BASE_URL}/movies` },
        ],
      },
      {
        "@type": "ItemList",
        name: "Sinhala Subtitles for Movies",
        url: `${BASE_URL}/movies`,
        numberOfItems: filteredMovies.length,
        itemListElement: filteredMovies.slice(0, 24).map((it, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: `${BASE_URL}/movies/${it.slug}`,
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
          <span className="text-foreground font-semibold">Movies</span>
        </nav>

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
            Download verified Sinhala subtitles (.srt / .zip) for Hollywood, Bollywood, Tamil, Korean, and international cinema.
            Instant download with zero countdown wait.
          </p>
          <p className="text-xs text-muted-foreground mt-2 font-medium">
            Showing {filteredMovies.length} of {Math.max(totalCount, filteredMovies.length)} movie subtitles
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1 mb-7">
          <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0 mr-1" />
          {GENRES.map((g) => {
            const active = selectedGenre === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => handleGenreChange(g)}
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
            {filteredMovies.map((it, i) => (
              <SubtitleCard key={it.key} item={it} index={i} />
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

        <section className="mt-14 p-6 sm:p-8 rounded-3xl bg-card border border-border/70 space-y-4">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            How to Use Sinhala Subtitles on Any Device
          </h2>
          <div className="grid md:grid-cols-2 gap-6 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <div className="space-y-2">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-primary" /> උපසිරැසි භාවිතය (Sinhala Guide)
              </h3>
              <p>
                PixelPopLK වෙතින් බාගත කරගන්නා .zip ගොනුව Extract කර .srt ගොනුව ඔබගේ චිත්‍රපට වීඩියෝව සමඟ එකම folder එකක තබා VLC හෝ MX Player මඟින් ධාවනය කරන්න.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                <Download className="w-4 h-4 text-primary" /> Timing Out of Sync?
              </h3>
              <p>
                All files use UTF-8 Sinhala encoding. If your video release timing differs slightly, use our free{" "}
                <Link to="/tools/subtitle-sync" className="text-primary underline font-semibold">
                  Sinhala Subtitle Sync Tool
                </Link>{" "}
                to adjust timing in seconds.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
