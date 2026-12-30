import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Search,
  Download,
  Film,
  Tv,
  Sparkles,
  X,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Subtitles,
  SlidersHorizontal,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ChevronDown,
  Bookmark,
  BookmarkCheck,
  History,
  Star,
} from "lucide-react";
import { z } from "zod";

import { supabase, type Subtitle } from "@/integrations/supabase/client";
import { parseTitle } from "@/lib/subtitles";
import { transliterateSinhalaToEng } from "@/lib/fuzzySearch";
import {
  buildGridItems,
  itemDate,
  itemGenres,
  itemPoster,
  optimizePosterUrl,
  itemTitle,
  itemRouteId,
  formatDate,
  type GridItem,
} from "@/lib/subtitles";
import { Navbar } from "@/components/Navbar";
import AdBanner from "@/components/AdBanner";
import { DmcaModal } from "@/components/DmcaModal";

const homeSearchSchema = z.object({
  type: z.enum(["all", "movie", "series"]).optional().catch("all"),
  genre: z.string().optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  year: z.string().optional().catch(undefined),
  rating: z.string().optional().catch(undefined),
});

// The homepage RPC returns one compact row per movie/series card. Search and filters
// run in SQL against the full catalogue; only the card summary crosses the network.
const HOMEPAGE_MOVIE_LIMIT = 12;
const HOMEPAGE_SERIES_LIMIT = 12;
const HOMEPAGE_SEARCH_MOVIE_LIMIT = 48;
const HOMEPAGE_SEARCH_SERIES_LIMIT = 24;

async function fetchHomepageSubtitles(search: z.infer<typeof homeSearchSchema>): Promise<Subtitle[]> {
  const queryText = search.q?.trim() || null;
  const year = search.year && (/^\d{4}$/.test(search.year) || search.year === "Older")
    ? search.year
    : null;
  const rating = search.rating && /^\d+(?:\.\d+)?\+$/.test(search.rating)
    ? Number.parseFloat(search.rating)
    : null;
  const genericTokens = (queryText ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const isGenericQuery = genericTokens.length > 0 && genericTokens.every((token) =>
    ["sub", "subs", "subtitle", "subtitles", "sinhala", "film", "movie"].includes(token)
  );

  const hasSpecificSearch = Boolean(queryText && !isGenericQuery);
  const queryCandidates = isGenericQuery || !queryText ? [null] : [queryText];
  if (queryText && /[\u0D80-\u0DFF]/.test(queryText)) {
    const transliterated = transliterateSinhalaToEng(queryText).trim();
    if (transliterated && transliterated.toLowerCase() !== queryText.toLowerCase()) {
      queryCandidates.push(transliterated);
    }
  }

  for (const candidate of queryCandidates) {
    const { data, error } = await supabase.rpc("search_homepage_subtitles", {
      p_query: candidate,
      p_type: search.type ?? "all",
      p_genre: search.genre?.trim() || null,
      p_year: year,
      p_rating: rating,
      p_movie_limit: hasSpecificSearch ? HOMEPAGE_SEARCH_MOVIE_LIMIT : HOMEPAGE_MOVIE_LIMIT,
      p_series_limit: hasSpecificSearch ? HOMEPAGE_SEARCH_SERIES_LIMIT : HOMEPAGE_SERIES_LIMIT,
    });

    if (error) {
      // Do not silently fall back to downloading the full catalogue: that would
      // undo the Egress protection this loader is intended to provide.
      throw new Error(`Homepage catalogue query failed: ${error.message}`);
    }

    let rows = (data ?? []) as Subtitle[];

    // The homepage RPC aggregates episodes only through subtitles.series_id.
    // Admin-imported episodes can have NULL series_id, so include those rows
    // in their existing series cards using read-only title/series-key matching.
    if ((search.type ?? "all") !== "movie") {
      const { data: unlinkedEpisodes, error: unlinkedError } = await supabase
        .from("subtitles")
        .select("id, created_at, updated_at, title, image_url, genre, rating, year, season, episode, download_count, has_telegram")
        .is("series_id", null)
        .not("season", "is", null)
        .not("episode", "is", null)
        .order("created_at", { ascending: false })
        .limit(500);

      if (unlinkedError) throw unlinkedError;

      const episodeGroups = new Map<string, Subtitle[]>();
      for (const episode of (unlinkedEpisodes ?? []) as Subtitle[]) {
        const showName = parseTitle(episode.title ?? "").showName.trim();
        const key = showName.toLowerCase();
        if (!key) continue;
        const group = episodeGroups.get(key) ?? [];
        group.push(episode);
        episodeGroups.set(key, group);
      }

      if (episodeGroups.size) {
        const { data: seriesRows, error: seriesError } = await supabase
          .from("series")
          .select("id, slug, title, series_key, poster_url, genre, rating, year, overview, updated_at")
          .in("series_key", Array.from(episodeGroups.keys()));

        if (seriesError) throw seriesError;

        const cardsBySlug = new Map(
          rows
            .filter((row) => row.series_slug || row.slug)
            .map((row) => [String(row.series_slug ?? row.slug), row]),
        );

        for (const series of seriesRows ?? []) {
          const key = String(series.series_key ?? "").trim().toLowerCase();
          const episodes = episodeGroups.get(key);
          if (!episodes?.length) continue;

          const matchesQuery = !hasSpecificSearch || !candidate ||
            String(series.title ?? "").toLowerCase().includes(candidate.toLowerCase()) ||
            String(series.genre ?? "").toLowerCase().includes(candidate.toLowerCase());
          const matchesGenre = !search.genre ||
            String(series.genre ?? "").toLowerCase().includes(search.genre.toLowerCase());
          const matchesYear = !year ||
            (year === "Older"
              ? series.year != null && Number(series.year) <= 2022
              : String(series.year ?? "") === year);
          const matchesRating = rating == null ||
            (series.rating != null && Number(series.rating) >= rating);
          if (!matchesQuery || !matchesGenre || !matchesYear || !matchesRating) continue;

          const latestEpisode = episodes.reduce((latest, episode) =>
            new Date(episode.created_at) > new Date(latest.created_at) ? episode : latest,
          );
          const slug = String(series.slug);
          const existingCard = cardsBySlug.get(slug);

          if (existingCard) {
            const latestDate = new Date(latestEpisode.created_at) > new Date(existingCard.created_at)
              ? latestEpisode.created_at
              : existingCard.created_at;
            const updatedCard = {
              ...existingCard,
              created_at: latestDate,
              episode_count: Number(existingCard.episode_count ?? 0) + episodes.length,
              season_count: Math.max(
                Number(existingCard.season_count ?? 0),
                new Set(episodes.map((episode) => Number(episode.season))).size,
              ),
            };
            rows = rows.map((row) => row === existingCard ? updatedCard : row);
            cardsBySlug.set(slug, updatedCard);
          } else {
            const card = {
              id: series.id,
              slug,
              series_slug: slug,
              created_at: latestEpisode.created_at,
              updated_at: series.updated_at,
              title: series.title,
              image_url: series.poster_url,
              genre: series.genre,
              description: String(series.overview ?? "").slice(0, 240),
              rating: series.rating,
              year: series.year,
              season: "1",
              episode: "1",
              download_count: episodes.reduce((sum, episode) => sum + Number(episode.download_count ?? 0), 0),
              episode_count: episodes.length,
              season_count: new Set(episodes.map((episode) => Number(episode.season))).size,
              has_telegram: episodes.some((episode) => Boolean(episode.has_telegram)),
            } as Subtitle;
            rows.push(card);
            cardsBySlug.set(slug, card);
          }
        }
      }
    }

    if (rows.length > 0 || candidate === queryCandidates[queryCandidates.length - 1]) {
      return rows;
    }
  }

  return [];
}

export const Route = createFileRoute("/")({
  validateSearch: (search) => homeSearchSchema.parse(search),
  // Search/filter state is handled by the bounded database RPC, not by
  // downloading the entire catalogue for every URL change.
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => fetchHomepageSubtitles(deps),
  // Keep the homepage catalogue fresh after an admin adds new episodes.
  staleTime: 30 * 1000,
  head: ({ match }) => {
    const search = match.search;
    const hasFilterParams = Boolean(
      search.q ||
      search.genre ||
      search.year ||
      search.rating ||
      (search.type !== undefined && search.type !== "all"),
    );

    return {
      meta: [
      { title: "Free Sinhala Subtitles for Movies & TV Series | සිංහල උපසිරැසි | Sinhala Sub" },
      {
        name: "description",
        content:
          "Get free Sinhala subtitles for movies and TV series on PixelPopLK. Find movie and TV series download links on our Telegram channel and enjoy your favourite entertainment.",
      },
      { property: "og:title", content: "Free Sinhala Subtitles for Movies & TV Series | සිංහල උපසිරැසි | Sinhala Sub" },
      { property: "og:description", content: "Get free Sinhala subtitles for movies and TV series on PixelPopLK. Find movie and TV series download links on our Telegram channel and enjoy your favourite entertainment." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://pixelpoplk.pages.dev/" },
      { property: "og:site_name", content: "PixelPopLK" },
      { property: "og:image", content: "https://pixelpoplk.pages.dev/og-banner.png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Free Sinhala Subtitles for Movies & TV Series | සිංහල උපසිරැසි | Sinhala Sub" },
      { property: "og:locale", content: "si_LK" },
      { property: "og:locale:alternate", content: "en_US" },
      {
        name: "robots",
        content: hasFilterParams ? "noindex, follow" : "index, follow",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Free Sinhala Subtitles for Movies & TV Series | සිංහල උපසිරැසි | Sinhala Sub" },
      { name: "twitter:description", content: "Get free Sinhala subtitles for movies and TV series on PixelPopLK. Find movie and TV series download links on our Telegram channel and enjoy your favourite entertainment." },
      { name: "twitter:image", content: "https://pixelpoplk.pages.dev/og-banner.png" },
      { name: "twitter:image:alt", content: "Free Sinhala Subtitles for Movies & TV Series | සිංහල උපසිරැසි | Sinhala Sub" },
    ],
      links: [{ rel: "canonical", href: "https://pixelpoplk.pages.dev/" }],
    };
  },
  component: HomePage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen flex items-center justify-center p-6 text-center">
      <div>
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-muted-foreground mt-2">{error.message}</p>
      </div>
    </div>
  ),
  notFoundComponent: () => <div className="p-10 text-center">Not found</div>,
});

type Category = "All" | "Movies" | "TV Series" | "Action" | "Sci-Fi" | "Horror" | "Thriller";
const CATEGORIES: Category[] = ["All", "Movies", "TV Series", "Action", "Sci-Fi", "Horror", "Thriller"];

type YearFilter = "All" | "2026" | "2025" | "2024" | "2023" | "Older";
type RatingFilter = "All" | "8.0+" | "7.0+" | "6.0+";
type SortFilter = "latest" | "alpha";

const SAVED_SUBTITLES_KEY = "pixelpoplk_saved_subtitles";
const RECENT_SUBTITLES_KEY = "pixelpoplk_recent_subtitles";
const MAX_RECENT_ITEMS = 12;

function readStoredIds(key: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function getItemYear(it: GridItem): number | null {
  if (it.kind === "movie") {
    const y = it.sub?.year;
    if (y !== undefined && y !== null && String(y).trim() !== "") return parseInt(String(y), 10);
    return it.sub?.created_at ? new Date(it.sub.created_at).getFullYear() : null;
  }
  const ep = it.episodes?.[0];
  if (ep?.year !== undefined && ep?.year !== null && String(ep.year).trim() !== "") return parseInt(String(ep.year), 10);
  return it.latestDate ? new Date(it.latestDate).getFullYear() : null;
}

function getItemRating(it: GridItem): number | null {
  const raw = it.kind === "movie" ? it.sub?.rating : it.episodes?.[0]?.rating;
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const n = typeof raw === "number" ? raw : parseFloat(String(raw));
  return isNaN(n) ? null : n;
}

function sanitizeInput(str: string): string {
  if (!str) return "";
  return str.replace(/<[^>]*>/g, "");
}

function HomePage() {
  const navigate = useNavigate();
  const { type = "all", genre, q, year, rating } = Route.useSearch();
  const [query, setQuery] = useState("");
  const [slide, setSlide] = useState(0);
  const [yearFilter, setYearFilter] = useState<YearFilter>(() => {
    if (year === "2026" || year === "2025" || year === "2024" || year === "2023") return year;
    if (year === "Older") return "Older";
    return "All";
  });
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>(() => {
    if (rating === "8.0+" || rating === "7.0+" || rating === "6.0+") return rating;
    return "All";
  });
  const [sortFilter, setSortFilter] = useState<SortFilter>("latest");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  // Monetag Timer States
  const [modalOpen, setModalOpen] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const [targetId, setTargetId] = useState<string | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const completedRef = useRef(false);

  // Request Subtitle Form States
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestTitle, setRequestTitle] = useState("");
  const [requestType, setRequestType] = useState<"movie" | "tv">("movie");
  const [requestNotes, setRequestNotes] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestStatusMsg, setRequestStatusMsg] = useState("");

  useEffect(() => {
    setQuery(q !== undefined ? sanitizeInput(q) : "");
  }, [q]);

  // Debounce URL/search-loader updates so typing does not fire one DB request per keystroke.
  useEffect(() => {
    const cleanQuery = sanitizeInput(query);
    const timer = window.setTimeout(() => {
      if (cleanQuery === (q ?? "")) return;
      navigate({
        search: (prev) => ({ ...prev, q: cleanQuery || undefined }),
        replace: true,
      });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [query, q, navigate]);

  useEffect(() => {
    const nextYear: YearFilter =
      year === "2026" || year === "2025" || year === "2024" || year === "2023"
        ? year
        : year === "Older"
          ? "Older"
          : "All";
    setYearFilter(nextYear);

    const nextRating: RatingFilter =
      rating === "8.0+" || rating === "7.0+" || rating === "6.0+"
        ? rating
        : "All";
    setRatingFilter(nextRating);
  }, [year, rating]);

  // Keep a small on-device library so returning visitors can pick up where they left off.
  useEffect(() => {
    setSavedIds(readStoredIds(SAVED_SUBTITLES_KEY));
    setRecentIds(readStoredIds(RECENT_SUBTITLES_KEY));
  }, []);

  const toggleSaved = (id: string) => {
    setSavedIds((current) => {
      const next = current.includes(id) ? current.filter((savedId) => savedId !== id) : [id, ...current];
      localStorage.setItem(SAVED_SUBTITLES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const recordRecent = (id: string) => {
    setRecentIds((current) => {
      const next = [id, ...current.filter((recentId) => recentId !== id)].slice(0, MAX_RECENT_ITEMS);
      localStorage.setItem(RECENT_SUBTITLES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleQueryChange = (val: string) => {
    setQuery(sanitizeInput(val));
  };

  const data = Route.useLoaderData();
  const isLoading = false;
  const error: Error | null = null;

  const items = useMemo(() => buildGridItems(data ?? []), [data]);
  const featured = useMemo(() => items.slice(0, 6), [items]);
  const savedItems = useMemo(
    () => savedIds.map((id) => items.find((item) => String(item.id) === id)).filter((item): item is GridItem => Boolean(item)),
    [items, savedIds],
  );
  const recentItems = useMemo(
    () => recentIds.map((id) => items.find((item) => String(item.id) === id)).filter((item): item is GridItem => Boolean(item)),
    [items, recentIds],
  );

  useEffect(() => {
    if (featured.length < 2) return;
    let t: NodeJS.Timeout | null = null;

    const startTimer = () => {
      if (t) clearInterval(t);
      t = setInterval(() => {
        if (!document.hidden) {
          setSlide((s) => (s + 1) % featured.length);
        }
      }, 5500);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (t) clearInterval(t);
      } else {
        startTimer();
      }
    };

    startTimer();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (t) clearInterval(t);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [featured.length]);

  // Search, category, genre, year and rating filters are applied by the RPC.
  // Do not re-filter compact series summaries in the browser: they intentionally
  // contain one representative episode rather than every episode.
  const filtered = useMemo(() => {
    if (sortFilter === "alpha") {
      return [...items].sort((a, b) => itemTitle(a).localeCompare(itemTitle(b)));
    }
    return items;
  }, [items, sortFilter]);

  const rowResetKey = `${type}|${genre ?? ""}|${query}|${yearFilter}|${ratingFilter}|${sortFilter}`;

  const activeCategory = useMemo<Category>(() => {
    if (type === "all" && !genre) return "All";
    if (type === "movie" && !genre) return "Movies";
    if (type === "series" && !genre) return "TV Series";
    if (genre === "Action") return "Action";
    if (genre === "Sci-Fi") return "Sci-Fi";
    if (genre === "Horror") return "Horror";
    if (genre === "Thriller") return "Thriller";
    return "All";
  }, [type, genre]);

  const handleCategoryChange = (cat: Category) => {
    if (cat === "All") {
      navigate({ search: (prev) => ({ ...prev, type: "all", genre: undefined }) });
    } else if (cat === "Movies") {
      navigate({ search: (prev) => ({ ...prev, type: "movie", genre: undefined }) });
    } else if (cat === "TV Series") {
      navigate({ search: (prev) => ({ ...prev, type: "series", genre: undefined }) });
    } else {
      navigate({ search: (prev) => ({ ...prev, type: "all", genre: cat }) });
    }
  };

  const handleDownloadClick = (id: string) => {
    completedRef.current = false;
    setTargetId(id);
    setCountdown(5);
    setModalOpen(true);
    
    const adUrl = "https://directyp.org/4/dc67dd9ce96dd9a20b59e14a01a6a093";
    
    window.open(adUrl, "_blank");
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestTitle.trim()) return;

    const lastSubmit = localStorage.getItem("last_request_submit_time");
    const now = Date.now();
    if (lastSubmit && now - parseInt(lastSubmit, 10) < 15000) {
      setRequestStatusMsg("Error: Please wait 15 seconds before submitting another request.");
      return;
    }

    setRequestLoading(true);
    setRequestStatusMsg("");

    const { error } = await supabase.from("subtitle_requests").insert({
      title: requestTitle.trim(),
      type: requestType,
      notes: requestNotes.trim() || null,
    });

    setRequestLoading(false);
    if (error) {
      setRequestStatusMsg(`Error: ${error.message}`);
    } else {
      setRequestStatusMsg("Request submitted successfully! Thank you ❤");
      setRequestTitle("");
      setRequestNotes("");
      localStorage.setItem("last_request_submit_time", String(now));
      setTimeout(() => setRequestModalOpen(false), 2500);
    }
  };

  useEffect(() => {
    if (!modalOpen) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          completedRef.current = true;
          setModalOpen(false);
          if (targetId) {
            navigate({ to: "/content/$id", params: { id: targetId } });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [modalOpen, targetId, navigate]);

  const collectionSchema = useMemo(() => {
    if (!filtered || filtered.length === 0) return null;
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://pixelpoplk.pages.dev";
    return {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": "Latest Sinhala Subtitles",
      "numberOfItems": filtered.length,
      "itemListElement": filtered.slice(0, 20).map((it, idx) => ({
        "@type": "ListItem",
        "position": idx + 1,
        "url": `${baseUrl}/content/${itemRouteId(it)}`,
        "name": itemTitle(it)
      }))
    };
  }, [filtered]);

  return (
    <main className="min-h-screen bg-background">
      {collectionSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
        />
      )}
      
      {/* 🟢 Navbar එක data-no-ad යොදා Search input එක ආරක්ෂා කර ඇත */}
      <div data-no-ad="true">
        <Navbar
          showSearch
          query={query}
          setQuery={handleQueryChange}
          searchResults={items.map((it) => ({
            id: itemRouteId(it),
            title: itemTitle(it),
            type: it.kind === "movie" ? "Movie" : "TV Series",
            posterUrl: itemPoster(it),
            year: getItemYear(it) ? String(getItemYear(it)) : undefined,
          }))}
        />
      </div>

      <Hero 
        featured={featured} 
        slide={slide} 
        setSlide={setSlide} 
        loading={isLoading} 
        onDownload={handleDownloadClick} 
      />

      {(savedItems.length > 0 || recentItems.length > 0) && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8" aria-label="Your subtitle library">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 grid place-items-center text-primary">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Your Library</h2>
              <p className="text-xs text-muted-foreground">Saved and recently viewed subtitles stay on this device.</p>
            </div>
          </div>
          {savedItems.length > 0 && (
            <Row title="Saved for later" icon={<BookmarkCheck className="w-4 h-4" />} items={savedItems} resetKey={`saved-${savedIds.join("|")}`} savedIds={savedIds} onToggleSaved={toggleSaved} onItemOpen={recordRecent} />
          )}
          {recentItems.length > 0 && (
            <Row title="Recently viewed" icon={<History className="w-4 h-4" />} items={recentItems} resetKey={`recent-${recentIds.join("|")}`} savedIds={savedIds} onToggleSaved={toggleSaved} onItemOpen={recordRecent} />
          )}
        </section>
      )}

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="rounded-3xl border border-border/80 bg-card/70 backdrop-blur-md p-4 sm:p-5 shadow-card">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Browse <span className="text-gradient">Subtitles</span>
              </h2>
              <p className="text-muted-foreground text-xs sm:text-sm mt-0.5">
                {isLoading ? "Loading…" : `${filtered.length} result${filtered.length === 1 ? "" : "s"}`}
                {query && ` for "${query}"`}
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2" data-no-ad="true">
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground font-semibold shrink-0 mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                Filters
              </div>
            <FilterSelect
              id="filter-year"
              value={yearFilter}
              onChange={(v) => {
                const next = v as YearFilter;
                setYearFilter(next);
                navigate({
                  search: (prev) => ({ ...prev, year: next === "All" ? undefined : next }),
                });
              }}
              options={[
                { value: "All", label: "Year" },
                { value: "2026", label: "2026" },
                { value: "2025", label: "2025" },
                { value: "2024", label: "2024" },
                { value: "2023", label: "2023" },
                { value: "Older", label: "Older" },
              ]}
              active={yearFilter !== "All"}
            />
            <FilterSelect
              id="filter-rating"
              value={ratingFilter}
              onChange={(v) => {
                const next = v as RatingFilter;
                setRatingFilter(next);
                navigate({
                  search: (prev) => ({ ...prev, rating: next === "All" ? undefined : next }),
                });
              }}
              options={[
                { value: "All", label: "IMDb Rating" },
                { value: "8.0+", label: "8.0+ ⭐" },
                { value: "7.0+", label: "7.0+ ⭐" },
                { value: "6.0+", label: "6.0+ ⭐" },
              ]}
              active={ratingFilter !== "All"}
            />
            <FilterSelect
              id="filter-sort"
              value={sortFilter}
              onChange={(v) => setSortFilter(v as SortFilter)}
              options={[
                { value: "latest", label: "Sort: Latest" },
                { value: "alpha", label: "Sort: A–Z" },
              ]}
              active={sortFilter !== "latest"}
            />
            {(yearFilter !== "All" || ratingFilter !== "All" || sortFilter !== "latest") && (
              <button
                onClick={() => {
                  setYearFilter("All");
                  setRatingFilter("All");
                  setSortFilter("latest");
                  navigate({
                    search: (prev) => ({ ...prev, year: undefined, rating: undefined }),
                  });
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-muted/40 hover:bg-muted/70 border border-border text-xs text-muted-foreground hover:text-foreground transition cursor-pointer"
              >
                <X className="w-3 h-3" /> Reset
              </button>
            )}
            </div>
          </div>

          <FilterTabs active={activeCategory} onChange={handleCategoryChange} />
        </div>

        {/* 🟢 High CTR Banner 300x250 */}
        <div className="my-6">
          <AdBanner type="300x250" />
        </div>

        {error && (
          <div className="mt-8 p-6 rounded-xl border border-destructive/30 bg-destructive/10 text-sm">
            Failed to load subtitles: {(error as Error).message}
          </div>
        )}

        {isLoading ? (
          <SkeletonRow />
        ) : filtered.length === 0 ? (
          <EmptyState />
        ) : query ? (
          <Row 
            title="Search Results" 
            icon={<Search className="w-4 h-4" />} 
            items={filtered} 
            resetKey={rowResetKey}
            savedIds={savedIds}
            onToggleSaved={toggleSaved}
            onItemOpen={recordRecent}
          />
        ) : (
          <div className="mt-8 space-y-12">
            {type !== "series" && (
              <Row
                title={genre ? `${genre} Movies` : "Movies"}
                viewAllType="movie"
                icon={<Film className="w-4 h-4" />}
                items={filtered.filter((it) => it.kind === "movie")}
                resetKey={rowResetKey}
                savedIds={savedIds}
                onToggleSaved={toggleSaved}
                onItemOpen={recordRecent}
              />
            )}
            {type !== "movie" && (
              <Row
                title={genre ? `${genre} TV Series` : "TV Series"}
                viewAllType="series"
                icon={<Tv className="w-4 h-4" />}
                items={filtered.filter((it) => it.kind === "series")}
                resetKey={rowResetKey}
                savedIds={savedIds}
                onToggleSaved={toggleSaved}
                onItemOpen={recordRecent}
              />
            )}
          </div>
        )}
      </section>

      {/* Request Subtitle Banner Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10">
        <div className="bg-gradient-to-r from-primary/10 to-cyan-500/10 rounded-3xl border border-border/80 p-8 text-center max-w-4xl mx-auto shadow-card">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Can't find your <span className="text-gradient">Subtitle</span>?
          </h2>
          <p className="text-muted-foreground text-sm mt-2 max-w-lg mx-auto">
            Submit a request and we will translate and upload it as soon as possible!
          </p>
          <button
            onClick={() => {
              const lastSubmit = localStorage.getItem("last_request_submit_time");
              const now = Date.now();
              if (lastSubmit && now - parseInt(lastSubmit, 10) < 15000) {
                const remaining = Math.ceil((15000 - (now - parseInt(lastSubmit, 10))) / 1000);
                alert(`කරුණාකර තවත් තත්පර ${remaining} ක් රැඳී සිටින්න. (Please wait ${remaining}s before next request)`);
                return;
              }
              setRequestModalOpen(true);
            }}
            className="mt-5 inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-primary text-primary-foreground font-semibold text-sm shadow-glow hover:opacity-95 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" /> Request a Subtitle
          </button>
          <p className="mt-4 text-sm">
            <a href="/sinhala-subtitle-service" className="text-primary underline underline-offset-4">
              ඔබටම සිංහල උපසිරැසි සාදා ගන්න අවශ්‍යද? අපේ සේවාව බලන්න
            </a>
          </p>
        </div>
      </section>

      <Footer />

      {/* 🟢 Request Subtitle Modal (data-no-ad යොදා ad popups වළක්වා ඇත) */}
      {requestModalOpen && (
          <div
            data-no-ad="true"
            className="fixed inset-0 bg-background/80 backdrop-blur-md z-50 flex items-center justify-center p-4 cursor-default"
          >
            <div className="bg-card border border-border p-6 sm:p-8 rounded-3xl max-w-md w-full shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => {
                  setRequestModalOpen(false);
                  setRequestTitle("");
                  setRequestNotes("");
                  setRequestStatusMsg("");
                }}
                aria-label="Close dialog"
                className="absolute top-4 right-4 min-w-11 min-h-11 text-muted-foreground hover:text-foreground transition cursor-pointer grid place-items-center"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold tracking-tight">Request a Subtitle</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Tell us what subtitle you need, and we'll work on it.
              </p>

              <form onSubmit={handleRequestSubmit} className="mt-5 space-y-4 text-left">
                <label className="block">
                  <span className="text-xs font-semibold uppercase text-muted-foreground">Movie / Series Title *</span>
                  <input
                    type="text"
                    required
                    value={requestTitle}
                    onChange={(e) => setRequestTitle(e.target.value)}
                    placeholder="e.g. Inception (2010)"
                    className="mt-2 w-full px-4 py-2.5 rounded-xl bg-muted/60 border border-border focus:border-primary focus:outline-none text-sm transition-colors"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase text-muted-foreground">Type</span>
                  <select
                    value={requestType}
                    onChange={(e) => setRequestType(e.target.value as "movie" | "tv")}
                    className="mt-2 w-full px-4 py-2.5 rounded-xl bg-muted/60 border border-border focus:border-primary focus:outline-none text-sm cursor-pointer"
                  >
                    <option value="movie" className="bg-background text-foreground">Movie</option>
                    <option value="tv" className="bg-background text-foreground">TV Series</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase text-muted-foreground">Additional Notes (Optional)</span>
                  <textarea
                    value={requestNotes}
                    onChange={(e) => setRequestNotes(e.target.value)}
                    placeholder="e.g. IMDb Link, specific season/episode, or sync details..."
                    rows={3}
                    className="mt-2 w-full px-4 py-2.5 rounded-xl bg-muted/60 border border-border focus:border-primary focus:outline-none text-sm resize-none"
                  />
                </label>

                {requestStatusMsg && (
                  <p className={`text-xs flex items-center gap-1.5 ${requestStatusMsg.includes("Error") ? "text-destructive" : "text-primary"}`}>
                    {requestStatusMsg.includes("Error") ? <AlertCircle className="w-4.5 h-4.5" /> : <CheckCircle2 className="w-4.5 h-4.5" />}
                    {requestStatusMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={requestLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-primary text-primary-foreground font-bold text-sm shadow-glow hover:opacity-95 transition cursor-pointer disabled:opacity-60"
                >
                  {requestLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Submitting...</>
                  ) : (
                    "Submit Request"
                  )}
                </button>
              </form>
            </div>
          </div>
        )}
      

      {/* 🟢 Clean Countdown Modal (Alerts සහ freeze ඉවත් කර ඇත) */}
      {modalOpen && (
          <div
            data-no-ad="true"
            className="fixed inset-0 bg-background/80 backdrop-blur-md z-50 flex items-center justify-center p-4 cursor-default"
          >
            <div className="bg-card border border-border p-6 sm:p-8 rounded-3xl max-w-sm w-full text-center shadow-2xl relative overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/15 grid place-items-center mb-4 animate-bounce">
                <Sparkles className="w-8 h-8 text-primary animate-pulse" />
              </div>

              <h3 className="text-xl font-bold tracking-tight">Loading Content...</h3>
              <p className="text-muted-foreground text-sm mt-2">
                Please wait a moment while we prepare your page.
              </p>

              <div className="my-6 flex items-center justify-center relative h-20">
                <div className="w-20 h-20 rounded-full border-4 border-primary/20 border-t-primary animate-spin absolute" />
                <div className="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-extrabold text-primary bg-muted/40">
                  {countdown}
                </div>
              </div>

              <p className="text-[11px] text-muted-foreground/70 bg-muted/30 py-2.5 px-3 rounded-xl border border-border leading-relaxed">
                Loading your destination, please do not close this window.
              </p>
            </div>
          </div>
        )}
      
    </main>
  );
}

function Hero({
  featured,
  slide,
  setSlide,
  loading,
  onDownload,
}: {
  featured: GridItem[];
  slide: number;
  setSlide: (i: number | ((s: number) => number)) => void;
  loading: boolean;
  onDownload: (id: string) => void;
}) {
  if (loading) {
    return (
      <section className="bg-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="h-72 rounded-3xl bg-muted/40 animate-pulse" />
        </div>
      </section>
    );
  }

  if (featured.length === 0) {
    return (
      <section className="bg-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 text-center">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" /> Sinhala Subtitles
          </span>
          <h1 className="mt-5 text-4xl sm:text-6xl font-extrabold tracking-tight">
            <span className="text-gradient">PixelPopLK</span>
          </h1>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
            Premium curated Sinhala subtitles for the films and series you love.
          </p>
        </div>
      </section>
    );
  }

  const current = featured[slide];
  const tv = current.kind === "series";
  const next = () => setSlide((s) => (s + 1) % featured.length);
  const prev = () => setSlide((s) => (s - 1 + featured.length) % featured.length);
  const heroRating = getItemRating(current);
  const heroYear = getItemYear(current);
  const heroGenres = itemGenres(current).slice(0, 3);
  const heroDesc = current.kind === "movie" ? current.sub?.description : current.episodes?.[0]?.description;

  return (
    <section className="bg-hero border-b border-border/50">
      <h1 className="sr-only">Sinhala subtitles for movies and TV series</h1>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-10">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 border border-primary/25 text-primary text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> Trending Now
            </span>
            <span className="text-xs font-medium text-muted-foreground hidden xs:inline">Latest Sinhala Subtitles</span>
          </div>
          {featured.length > 1 && (
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {slide + 1} / {featured.length}
            </span>
          )}
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl">
          <div
              key={current.key}
              className="relative min-h-[380px] sm:min-h-[430px] animate-[heroFade_0.5s_ease-out]"
            >
              <img
                src={optimizePosterUrl(itemPoster(current), 780)}
                alt=""
                aria-hidden="true"
                loading={slide === 0 ? "eager" : "lazy"}
                fetchPriority={slide === 0 ? "high" : "low"}
                decoding="async"
                className="absolute inset-0 w-full h-full min-h-full object-cover object-center scale-105 blur-md opacity-90 sm:scale-110 sm:blur-xl sm:opacity-70"
                onError={(e) => ((e.currentTarget as HTMLImageElement).style.opacity = "0")}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/10 via-zinc-950/25 to-zinc-950/65 sm:bg-gradient-to-r sm:from-zinc-950/80 sm:via-zinc-950/55 sm:to-zinc-950/25" />
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/35 via-transparent to-zinc-950/5 sm:from-zinc-950/55 sm:to-zinc-950/15" />

              <div className="relative h-full max-w-6xl mx-auto px-6 sm:px-10 lg:px-14 py-8 sm:py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 sm:gap-8">
                <div className="max-w-xl flex-1 pb-0">
                {itemPoster(current) ? (
                  <Link
                    to="/content/$id"
                    params={{ id: itemRouteId(current) }}
                    className="md:hidden block w-28 sm:w-32 aspect-[2/3] mb-5 rounded-xl overflow-hidden border border-white/20 shadow-xl ring-1 ring-white/10"
                  >
                    <img
                      src={optimizePosterUrl(itemPoster(current), 342)}
                      alt={itemTitle(current)}
                      width={300}
                      height={450}
                      loading={slide === 0 ? "eager" : "lazy"}
                      fetchPriority={slide === 0 ? "high" : "low"}
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </Link>
                ) : null}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 text-white text-xs font-semibold backdrop-blur-md border border-white/15">
                      {tv ? <Tv className="w-3.5 h-3.5 text-cyan-400" /> : <Film className="w-3.5 h-3.5 text-primary" />}
                      {tv ? "TV Series" : "Movie"}
                    </span>
                    {heroRating !== null && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-400/25">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {heroRating.toFixed(1)}
                      </span>
                    )}
                    {heroYear && (
                      <span className="px-2.5 py-1 rounded-lg bg-white/10 text-zinc-200 text-xs font-semibold border border-white/10">
                        {heroYear}
                      </span>
                    )}
                    {heroGenres.map((g) => (
                      <span key={g} className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-white/5 text-zinc-300 text-xs border border-white/10">
                        {g}
                      </span>
                    ))}
                  </div>

                  <h2 className="mt-4 text-2xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight leading-[1.12] text-white drop-shadow-md">
                    {itemTitle(current)}
                  </h2>

                  {heroDesc ? (
                    <p className="mt-3 text-sm text-zinc-300/90 line-clamp-2 leading-relaxed max-w-lg">
                      {heroDesc}
                    </p>
                  ) : null}

                  <p className="mt-3 text-xs text-zinc-400 flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-primary" />
                    {tv
                      ? `${current.episodeCount} episode${current.episodeCount === 1 ? "" : "s"} · Updated `
                      : "Released "}
                    {formatDate(itemDate(current))}
                  </p>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      to="/content/$id"
                      params={{ id: itemRouteId(current) }}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-primary text-primary-foreground font-semibold text-sm shadow-glow hover:opacity-95 hover:-translate-y-0.5 transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" /> {tv ? "View Episodes" : "Get Subtitle"}
                    </Link>
                    <Link
                      to="/content/$id"
                      params={{ id: itemRouteId(current) }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md text-sm font-medium hover:bg-white/20 transition cursor-pointer"
                    >
                      Details
                    </Link>
                  </div>
                </div>

                {itemPoster(current) && (
                  <Link
                    to="/content/$id"
                    params={{ id: itemRouteId(current) }}
                    className="hidden md:block shrink-0 w-48 lg:w-56 aspect-[2/3] rounded-2xl overflow-hidden border border-white/20 shadow-2xl ring-1 ring-white/10 hover:scale-[1.03] transition-transform duration-300"
                  >
                    <img
                      src={optimizePosterUrl(itemPoster(current), 500)}
                      alt={itemTitle(current)}
                      loading={slide === 0 ? "eager" : "lazy"}
                      fetchPriority={slide === 0 ? "high" : "low"}
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </Link>
                )}
              </div>
          </div>

          {featured.length > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                aria-label="Previous"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/55 text-white backdrop-blur-md border border-white/20 hover:bg-black/80 grid place-items-center transition cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/55 text-white backdrop-blur-md border border-white/20 hover:bg-black/80 grid place-items-center transition cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                {featured.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSlide(i)}
                    aria-label={`Slide ${i + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      i === slide ? "w-7 bg-primary" : "w-2 bg-white/40 hover:bg-white/70"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function FilterSelect({
  id,
  value,
  onChange,
  options,
  active,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  active: boolean;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        aria-label={id === "year-filter" ? "Filter by release year" : id === "rating-filter" ? "Filter by rating" : id === "sort-filter" ? "Sort subtitles" : id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`appearance-none cursor-pointer pl-3 pr-7 py-2.5 min-h-11 rounded-lg text-xs font-semibold border transition focus:outline-none focus:ring-2 focus:ring-primary/30 ${
          active
            ? "bg-primary/15 border-primary/40 text-primary"
            : "bg-card/60 border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
        }`}
        style={{ backgroundImage: "none" }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-background text-foreground">
            {o.label}
          </option>
        ))}
      </select>
      <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">
        <svg width="10" height="6" viewBox="0 0 10 6" fill="none">
          <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

function FilterTabs({ active, onChange }: { active: Category; onChange: (c: Category) => void }) {
  return (
    <div id="browse" className="flex gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1 py-1" data-no-ad="true">
      {CATEGORIES.map((c) => {
        const isActive = active === c;
        return (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={`shrink-0 min-h-11 px-4 py-2.5 rounded-full text-sm font-medium border transition ${
              isActive
                ? "bg-gradient-primary text-primary-foreground border-transparent shadow-glow"
                : "bg-card/60 text-muted-foreground border-border hover:text-foreground hover:border-primary/40"
            }`}
          >
            {c}
          </button>
        );
      })}
    </div>
  );
}

const ROW_PAGE_SIZE = 24;

function Row({ 
  title, 
  icon, 
  items, 
  resetKey,
  savedIds,
  onToggleSaved,
  onItemOpen,
  viewAllType,
}: { 
  title: string; 
  viewAllType?: "movie" | "series";
  icon?: React.ReactNode; 
  items: GridItem[]; 
  resetKey: string;
  savedIds: string[];
  onToggleSaved: (id: string) => void;
  onItemOpen: (id: string) => void;
}) {
  const [visibleCount, setVisibleCount] = useState(ROW_PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleCount(ROW_PAGE_SIZE);
  }, [resetKey]);

  const hasMore = visibleCount < items.length;

  // 🟢 Infinite Scroll Sentinel: Scroll වෙද්දී Auto-Load වීම
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((c) => Math.min(items.length, c + ROW_PAGE_SIZE));
        }
      },
      { rootMargin: "400px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, items.length]);

  if (items.length === 0) return null;

  const visibleItems = items.slice(0, visibleCount);

  return (
    <div className="group/row relative">
      <div className="flex items-end justify-between mb-3 px-0.5">
        <h3 className="flex items-center gap-2 text-lg sm:text-xl font-bold tracking-tight">
          <span className="text-primary">{icon}</span>
          {title}
          <span className="text-xs font-medium text-muted-foreground ml-1">({items.length})</span>
        </h3>
        {viewAllType && (
          <Link
            to={viewAllType === "series" ? "/tv-series" : "/movies"}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-primary hover:underline whitespace-nowrap"
          >
            View All <ChevronRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      <div className="relative">
        {/* 🟢 Grid Cards Container */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 py-1 items-stretch">
          {visibleItems.map((it, i) => (
            <div key={it.key} className="h-full">
              <SubtitleCard item={it} index={i} isSaved={savedIds.includes(String(it.id))} onToggleSaved={onToggleSaved} onItemOpen={onItemOpen} />
            </div>
          ))}
        </div>

        {/* 🟢 Infinite Scroll Sentinel & Fallback Load Button */}
        {hasMore && (
          <div ref={sentinelRef} className="flex justify-center px-4 sm:px-6 lg:px-8 mt-6">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => Math.min(items.length, c + ROW_PAGE_SIZE))}
              className="flex items-center gap-2 px-6 py-2.5 rounded-full border border-border bg-card/70 backdrop-blur text-xs sm:text-sm font-semibold hover:bg-card hover:border-primary/40 transition cursor-pointer shadow-md"
            >
              <ChevronDown className="w-4 h-4 text-primary" />
              <span>Load More Subtitles ({items.length - visibleCount} remaining)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function SkeletonRow() {
  return (
    <div className="mt-8 space-y-10">
      {Array.from({ length: 2 }).map((_, r) => (
        <div key={r}>
          <div className="h-5 w-32 bg-muted/40 rounded animate-pulse mb-3" />
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="shrink-0 w-[44vw] sm:w-[28vw] md:w-[22vw] lg:w-[18vw] xl:w-[15vw] max-w-[220px] rounded-2xl overflow-hidden border border-border bg-card/40"
              >
                <div className="aspect-[2/3] bg-muted/40 animate-pulse" />
                <div className="p-3 space-y-2">
                  <div className="h-3 rounded bg-muted/40 animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-muted/40 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// 🟢 ප්‍රධානම වෙනස: <button> වෙනුවට සැබෑ <Link> (<a> tag) භාවිතා කිරීම
// මේ නිසා Google Search Engine එකට site එකේ තියෙන සියලුම Subtitles auto index කරගැනීමට හැකියාව ලැබේ!
function SubtitleCard({ 
  item, 
  index, 
  isSaved,
  onToggleSaved,
  onItemOpen,
}: { 
  item: GridItem; 
  index: number; 
  isSaved: boolean;
  onToggleSaved: (id: string) => void;
  onItemOpen: (id: string) => void;
}) {
  const tv = item.kind === "series";
  const title = itemTitle(item);
  const poster = itemPoster(item);
  const seasonCount = tv ? item.seasonCount : 0;
  const rating = getItemRating(item);
  const year = getItemYear(item);
  const primaryGenre = itemGenres(item)[0];

  return (
    <div
      className="h-full relative group/card"
      style={{
        opacity: 0,
        animation: `fadeInUp 0.35s ease forwards`,
        animationDelay: `${Math.min(index * 0.02, 0.3)}s`,
      }}
    >
      <Link
        to="/content/$id"
        params={{ id: itemRouteId(item) }}
        onClick={() => onItemOpen(String(item.id))}
        className="group flex flex-col h-full text-left bg-card-elevated rounded-2xl overflow-hidden border border-border/80 hover:border-primary/50 transition-all duration-300 shadow-card hover:shadow-glow hover:-translate-y-1 w-full cursor-pointer"
      >
        <div className="relative aspect-[2/3] w-full bg-muted overflow-hidden shrink-0">
          {poster ? (
            <img
              src={optimizePosterUrl(poster, 342)}
              srcSet={`${optimizePosterUrl(poster, 185)} 185w, ${optimizePosterUrl(poster, 342)} 342w`}
              sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 220px"
              alt={`${title} Sinhala Subtitle`}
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

          {/* Subtle bottom vignette for crisp badge readability */}
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />

          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 text-white backdrop-blur-md border border-white/10 text-[10px] font-semibold uppercase tracking-wide">
              {tv ? <Tv className="w-3 h-3 text-cyan-400" /> : <Film className="w-3 h-3 text-primary" />}
              {tv ? "Series" : "Movie"}
            </span>
          </div>

          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
            {rating !== null ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 text-amber-300 backdrop-blur-md border border-amber-400/20 text-[10px] font-bold">
                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                {rating.toFixed(1)}
              </span>
            ) : <span />}

            {tv && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/90 text-primary-foreground text-[10px] font-bold uppercase tracking-wide shadow-sm">
                {seasonCount}S · {item.episodeCount}EP
              </span>
            )}
          </div>
        </div>

        <div className="p-3 flex flex-col flex-1 justify-between gap-1.5">
          <div className="h-[2.65rem] overflow-hidden">
            <h3 className="text-sm font-semibold line-clamp-2 leading-snug group-hover:text-primary transition-colors" title={title}>
              {title}
            </h3>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground shrink-0">
            <span className="truncate">{year ?? formatDate(itemDate(item))}</span>
            {primaryGenre && (
              <span className="px-1.5 py-0.5 rounded bg-muted/80 text-[10px] font-medium truncate max-w-[90px]">
                {primaryGenre}
              </span>
            )}
          </div>
        </div>
      </Link>
      <button
        type="button"
        onClick={() => onToggleSaved(String(item.id))}
        aria-label={isSaved ? `Remove ${title} from saved subtitles` : `Save ${title} for later`}
        aria-pressed={isSaved}
        className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-black/60 text-white backdrop-blur-md border border-white/15 grid place-items-center hover:text-primary hover:border-primary/60 hover:bg-black/80 transition cursor-pointer"
      >
        {isSaved ? <BookmarkCheck className="w-4 h-4 text-primary" /> : <Bookmark className="w-4 h-4" />}
      </button>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mt-16 text-center">
      <div className="w-16 h-16 mx-auto rounded-2xl bg-muted grid place-items-center">
        <Search className="w-7 h-7 text-muted-foreground" />
      </div>
      <h3 className="mt-4 text-lg font-semibold">No subtitles found</h3>
      <p className="mt-1 text-sm text-muted-foreground">Try adjusting your search or category filters.</p>
    </div>
  );
}

function Footer() {
  const [dmcaOpen, setDmcaOpen] = useState(false);

  return (
    <footer className="border-t border-border bg-card/40 mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row gap-6 items-center justify-between">
        <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
          <div className="w-9 h-9 rounded-xl bg-gradient-primary grid place-items-center shadow-glow">
            <Subtitles className="w-4.5 h-4.5 text-primary-foreground" />
          </div>
          <div>
            <span className="font-extrabold text-base tracking-tight">
              Pixel<span className="text-gradient">Pop</span>LK
            </span>
            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} PixelPopLK · Free Sinhala Subtitles
            </p>
          </div>
        </div>

        <nav aria-label="Footer Navigation" className="flex items-center gap-4 sm:gap-6 flex-wrap justify-center text-xs font-medium text-muted-foreground">
          <Link to="/movies" className="hover:text-primary transition">Movies</Link>
          <Link to="/tv-series" className="hover:text-primary transition">TV Series</Link>
          <Link to="/latest" className="hover:text-primary transition">Latest</Link>
          <button
            type="button"
            onClick={() => setDmcaOpen(true)}
            className="inline-flex items-center gap-1 hover:text-primary transition cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>DMCA</span>
          </button>
        </nav>
      </div>
      <DmcaModal isOpen={dmcaOpen} onClose={() => setDmcaOpen(false)} />
    </footer>
  );
}
