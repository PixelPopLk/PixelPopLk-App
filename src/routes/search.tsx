import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { z } from "zod";
import { supabase, type Subtitle } from "@/integrations/supabase/client";
import { buildGridItems } from "@/lib/subtitles";
import { transliterateSinhalaToEng } from "@/lib/fuzzySearch";
import { SITE_URL } from "@/lib/seo";
import { Navbar } from "@/components/Navbar";
import { SubtitleCard } from "@/components/SubtitleCard";
import { Footer } from "@/components/Footer";

const searchParamsSchema = z.object({
  q: z.string().optional().catch(""),
  type: z.enum(["movie", "series"]).optional().catch(undefined),
});

const SEARCH_MOVIE_LIMIT = 48;
const SEARCH_SERIES_LIMIT = 24;

async function fetchSearchResults(q?: string, type?: "movie" | "series"): Promise<Subtitle[]> {
  const queryText = q?.trim();
  if (!queryText) return [];

  const queryCandidates = [queryText];
  if (/[\u0D80-\u0DFF]/.test(queryText)) {
    const transliterated = transliterateSinhalaToEng(queryText).trim();
    if (transliterated && transliterated.toLowerCase() !== queryText.toLowerCase()) {
      queryCandidates.push(transliterated);
    }
  }

  for (const candidate of queryCandidates) {
    const { data, error } = await supabase.rpc("search_homepage_subtitles", {
      p_query: candidate,
      p_type: type ?? "all",
      p_genre: null,
      p_year: null,
      p_rating: null,
      p_movie_limit: SEARCH_MOVIE_LIMIT,
      p_series_limit: SEARCH_SERIES_LIMIT,
    });

    if (error) {
      throw new Error(`Subtitle search failed: ${error.message}`);
    }

    const rows = (data ?? []) as Subtitle[];
    if (rows.length > 0 || candidate === queryCandidates[queryCandidates.length - 1]) {
      return rows;
    }
  }

  return [];
}

export const Route = createFileRoute("/search")({
  validateSearch: (search) => searchParamsSchema.parse(search),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => fetchSearchResults(deps.q, deps.type),
  staleTime: 60 * 60 * 1000,
  head: () => ({
    meta: [
      { title: "Search Sinhala Subtitles | PixelPopLK" },
      {
        name: "description",
        content: "Search through Sinhala subtitles for movies and TV series on PixelPopLK.",
      },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: "Search Sinhala Subtitles | PixelPopLK" },
      { property: "og:url", content: `${SITE_URL}/search` },
      { property: "og:image", content: `${SITE_URL}/og-banner.png` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/search` }],
  }),
  component: SearchPage,
});

function SearchPage() {
  const { q = "", type } = Route.useSearch();
  const navigate = useNavigate({ from: "/search" });
  const data = Route.useLoaderData();
  const [searchTerm, setSearchTerm] = useState(q);

  useEffect(() => {
    setSearchTerm(q);
  }, [q]);

  const allItems = useMemo(() => buildGridItems(data), [data]);
  const searchResults = useMemo(
    () => (q.trim() && searchTerm.trim() === q.trim() ? allItems : []),
    [allItems, q, searchTerm],
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({
      search: { q: searchTerm.trim() || undefined, type },
      replace: true,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar showBack backTo="/" backText="Home" />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-2xl mx-auto text-center mb-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-3">
            {type === "series" ? "TV Series" : type === "movie" ? "Movies" : "Search"}{" "}
            <span className="text-gradient">Sinhala Subtitles</span>
          </h1>
          <form onSubmit={handleSearchSubmit} className="relative mt-4">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by movie name, series title, or Sinhala…"
              className="w-full pl-12 pr-28 py-3.5 rounded-full bg-card border border-border focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 text-sm shadow-card transition"
            />
            <button
              type="submit"
              className="absolute right-2 top-1/2 -translate-y-1/2 px-5 py-2 rounded-full bg-gradient-primary text-primary-foreground font-semibold text-xs shadow-glow hover:opacity-95 transition cursor-pointer"
            >
              Search
            </button>
          </form>
          {q && (
            <p className="text-xs text-muted-foreground mt-3">
              Found {searchResults.length} result{searchResults.length !== 1 ? "s" : ""} for "{q}"
            </p>
          )}
        </div>

        {!q.trim() ? (
          <div className="text-center py-16 text-muted-foreground">
            <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-base font-semibold">Search the subtitle catalogue</p>
            <p className="text-xs mt-1">Enter a movie or TV series title above and press Search.</p>
          </div>
        ) : searchResults.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-base font-semibold">No subtitles found matching your query.</p>
            <p className="text-xs mt-1">Try checking your spelling or search using another keyword.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 items-stretch">
            {searchResults.map((it, i) => (
              <SubtitleCard key={it.key} item={it} index={i} />
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
