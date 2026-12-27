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
  Clock,
  ArrowRight,
} from "lucide-react";
import { z } from "zod";

import { supabase, type Subtitle } from "@/integrations/supabase/client";
import { transliterateSinhalaToEng } from "@/lib/fuzzySearch";
import {
  buildGridItems,
  getItemHref,
  itemDate,
  itemGenres,
  itemPoster,
  optimizePosterUrl,
  itemTitle,
  formatDate,
  type GridItem,
} from "@/lib/subtitles";
import { buildBreadcrumbSchema, SITE_URL } from "@/lib/seo";
import { Navbar } from "@/components/Navbar";
import { SubtitleCard } from "@/components/SubtitleCard";
import { DmcaModal } from "@/components/DmcaModal";

const homeSearchSchema = z.object({
  type: z.enum(["all", "movie", "series"]).optional().catch("all"),
  genre: z.string().optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  year: z.string().optional().catch(undefined),
  rating: z.string().optional().catch(undefined),
});

const HOMEPAGE_MOVIE_LIMIT = 12;
const HOMEPAGE_SERIES_LIMIT = 12;
const HOMEPAGE_SEARCH_MOVIE_LIMIT = 48;
const HOMEPAGE_SEARCH_SERIES_LIMIT = 24;

async function fetchHomepageSubtitles(search: z.infer<typeof homeSearchSchema>): Promise<Subtitle[]> {
  const queryText = search.q?.trim() || null;
  const year =
    search.year && (/^\d{4}$/.test(search.year) || search.year === "Older")
      ? search.year
      : null;
  const rating =
    search.rating && /^\d+(?:\.\d+)?\+$/.test(search.rating)
      ? Number.parseFloat(search.rating)
      : null;
  const genericTokens = (queryText ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const isGenericQuery =
    genericTokens.length > 0 &&
    genericTokens.every((token) =>
      ["sub", "subs", "subtitle", "subtitles", "sinhala", "film", "movie"].includes(token),
    );

  const hasSpecificSearch = Boolean(queryText && !isGenericQuery);
  const queryCandidates: Array<string | null> = isGenericQuery || !queryText ? [null] : [queryText];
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
      throw new Error(`Homepage catalogue query failed: ${error.message}`);
    }

    const rows = (data ?? []) as Subtitle[];
    if (rows.length > 0 || candidate === queryCandidates[queryCandidates.length - 1]) {
      return rows;
    }
  }

  return [];
}

export const Route = createFileRoute("/")({
  validateSearch: (search) => homeSearchSchema.parse(search),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => fetchHomepageSubtitles(deps),
  staleTime: 60 * 60 * 1000,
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
        { title: "PixelPopLK — Free Sinhala Subtitles for Movies & TV Series | සිංහල උපසිරැසි" },
        {
          name: "description",
          content:
            "Download free Sinhala subtitles (.srt / .zip) for movies and TV series on PixelPopLK. Fast instant downloads and Telegram links.",
        },
        { property: "og:title", content: "PixelPopLK — Free Sinhala Subtitles | සිංහල උපසිරැසි" },
        {
          property: "og:description",
          content:
            "Download free Sinhala subtitles (.srt / .zip) for movies and TV series on PixelPopLK.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: `${SITE_URL}/` },
        { property: "og:site_name", content: "PixelPopLK" },
        { property: "og:image", content: `${SITE_URL}/og-banner.png` },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:locale", content: "si_LK" },
        { property: "og:locale:alternate", content: "en_US" },
        { name: "robots", content: hasFilterParams ? "noindex, follow" : "index, follow" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: "PixelPopLK — Free Sinhala Subtitles" },
        {
          name: "twitter:description",
          content: "Free Sinhala subtitles for movies and TV series with instant downloads.",
        },
        { name: "twitter:image", content: `${SITE_URL}/og-banner.png` },
      ],
      links: [{ rel: "canonical", href: `${SITE_URL}/` }],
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
  const raw = it.kind === "movie" ? it.sub?.rating : itemRatingFallback(it);
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const n = typeof raw === "number" ? raw : parseFloat(String(raw));
  return Number.isNaN(n) ? null : n;
}

function itemRatingFallback(it: Extract<GridItem, { kind: "series" }>) {
  return it.episodes?.[0]?.rating;
}

function sanitizeInput(str: string): string {
  return str ? str.replace(/<[^>]*>/g, "") : "";
}

function HomePage() {
  const navigate = useNavigate({ from: "/" });
  const { type = "all", genre, q, year, rating } = Route.useSearch();
  const [query, setQuery] = useState("");
  const [slide, setSlide] = useState(0);
  const [yearFilter, setYearFilter] = useState<YearFilter>(() => {
    if (year === "2026" || year === "2025" || year === "2024" || year === "2023" || year === "Older") return year;
    return "All";
  });
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>(() => {
    if (rating === "8.0+" || rating === "7.0+" || rating === "6.0+") return rating;
    return "All";
  });
  const [sortFilter, setSortFilter] = useState<SortFilter>("latest");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestTitle, setRequestTitle] = useState("");
  const [requestType, setRequestType] = useState<"movie" | "tv">("movie");
  const [requestNotes, setRequestNotes] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestStatusMsg, setRequestStatusMsg] = useState("");

  useEffect(() => {
    setQuery(q !== undefined ? sanitizeInput(q) : "");
  }, [q]);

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
    setYearFilter(
      year === "2026" || year === "2025" || year === "2024" || year === "2023" || year === "Older"
        ? year
        : "All",
    );
    setRatingFilter(
      rating === "8.0+" || rating === "7.0+" || rating === "6.0+" ? rating : "All",
    );
  }, [year, rating]);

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

  const data = Route.useLoaderData();
  const items = useMemo(() => buildGridItems(data ?? []), [data]);
  const featured = useMemo(() => items.slice(0, 6), [items]);
  const savedItems = useMemo(
    () =>
      savedIds
        .map((id) => items.find((item) => String(item.id) === id))
        .filter((item): item is GridItem => Boolean(item)),
    [items, savedIds],
  );
  const recentItems = useMemo(
    () =>
      recentIds
        .map((id) => items.find((item) => String(item.id) === id))
        .filter((item): item is GridItem => Boolean(item)),
    [items, recentIds],
  );

  useEffect(() => {
    if (featured.length < 2) return;
    let t: ReturnType<typeof setInterval> | null = null;
    const startTimer = () => {
      if (t) clearInterval(t);
      t = setInterval(() => {
        if (!document.hidden) setSlide((s) => (s + 1) % featured.length);
      }, 6000);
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
      setTimeout(() => setRequestModalOpen(false), 2000);
    }
  };

  const jsonLd = useMemo(() => {
    if (!filtered || filtered.length === 0) return null;
    return {
      "@context": "https://schema.org",
      "@graph": [
        buildBreadcrumbSchema([{ name: "Home", url: SITE_URL }]),
        {
          "@type": "ItemList",
          name: "Latest Sinhala Subtitles",
          numberOfItems: filtered.length,
          itemListElement: filtered.slice(0, 20).map((it, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            url: `${SITE_URL}${getItemHref(it)}`,
            name: itemTitle(it),
          })),
        },
      ],
    };
  }, [filtered]);

  return (
    <div className="min-h-screen bg-background">
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}

      <Navbar
        showSearch
        query={query}
        setQuery={(val) => setQuery(sanitizeInput(val))}
        searchResults={items.map((it) => ({
          id: it.id,
          slug: it.slug,
          href: getItemHref(it),
          title: itemTitle(it),
          type: it.kind === "movie" ? "Movie" : "TV Series",
          posterUrl: itemPoster(it),
          year: getItemYear(it) ? String(getItemYear(it)) : undefined,
        }))}
      />

      <main>
        <Hero featured={featured} slide={slide} setSlide={setSlide} />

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
              <Row
                title="Saved for later"
                icon={<BookmarkCheck className="w-4 h-4" />}
                items={savedItems}
                resetKey={`saved-${savedIds.join("|")}`}
                savedIds={savedIds}
                onToggleSaved={toggleSaved}
                onItemOpen={recordRecent}
              />
            )}
            {recentItems.length > 0 && (
              <Row
                title="Recently viewed"
                icon={<History className="w-4 h-4" />}
                items={recentItems}
                resetKey={`recent-${recentIds.join("|")}`}
                savedIds={savedIds}
                onToggleSaved={toggleSaved}
                onItemOpen={recordRecent}
              />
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
                  {filtered.length} result{filtered.length === 1 ? "" : "s"}
                  {query && ` for "${query}"`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground font-semibold shrink-0 mr-1">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                  Filters
                </div>
                <FilterSelect
                  id="filter-year"
                  label="Filter by release year"
                  value={yearFilter}
                  onChange={(v) => {
                    const next = v as YearFilter;
                    setYearFilter(next);
                    navigate({ search: (prev) => ({ ...prev, year: next === "All" ? undefined : next }) });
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
                  label="Filter by IMDb rating"
                  value={ratingFilter}
                  onChange={(v) => {
                    const next = v as RatingFilter;
                    setRatingFilter(next);
                    navigate({ search: (prev) => ({ ...prev, rating: next === "All" ? undefined : next }) });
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
                  label="Sort subtitles"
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
                      navigate({ search: (prev) => ({ ...prev, year: undefined, rating: undefined }) });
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

          {filtered.length === 0 ? (
            <EmptyState />
          ) : query ? (
            <div className="mt-8">
              <Row
                title="Search Results"
                icon={<Search className="w-4 h-4" />}
                items={filtered}
                resetKey={rowResetKey}
                savedIds={savedIds}
                onToggleSaved={toggleSaved}
                onItemOpen={recordRecent}
              />
            </div>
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

        {/* Quick Tools & Request Cards */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10 grid md:grid-cols-2 gap-6">
          <div className="bg-gradient-to-br from-primary/10 via-card to-card rounded-3xl border border-border/80 p-7 shadow-card flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-bold mb-3">
                <Sparkles className="w-3.5 h-3.5" /> Subtitle Requests
              </span>
              <h2 className="text-xl font-bold tracking-tight">
                Can't find your <span className="text-gradient">Sinhala Subtitle</span>?
              </h2>
              <p className="text-muted-foreground text-sm mt-2 leading-relaxed">
                Submit a free request or commission priority Sinhala subtitle translation for any movie, K-Drama, or TV series.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setRequestModalOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-primary text-primary-foreground font-semibold text-sm shadow-glow hover:opacity-95 transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> Request Subtitle
              </button>
              <Link
                to="/sinhala-subtitle-service"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Custom Paid Service <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="bg-gradient-to-br from-cyan-500/10 via-card to-card rounded-3xl border border-border/80 p-7 shadow-card flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-500 text-xs font-bold mb-3">
                <Clock className="w-3.5 h-3.5" /> Free Browser Tool
              </span>
              <h2 className="text-xl font-bold tracking-tight">
                Subtitle Timing <span className="text-gradient">Sync Shifter</span>
              </h2>
              <p className="text-muted-foreground text-sm mt-2 leading-relaxed">
                උපසිරැසිය වීඩියෝවට වඩා කලින් හෝ පසුව වැටෙනවාද? තත්පර කිහිපයකින් ඔබගේ .SRT ගොනුව නිවැරදිව Sync කරගන්න.
              </p>
            </div>
            <div className="mt-5">
              <Link
                to="/tools/subtitle-sync"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-border bg-card hover:border-primary/50 text-foreground font-semibold text-sm transition"
              >
                <Clock className="w-4 h-4 text-primary" /> Open Sync Tool
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {requestModalOpen && (
        <div
          data-no-ad="true"
          className="fixed inset-0 bg-background/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border p-6 sm:p-8 rounded-3xl max-w-md w-full shadow-2xl relative">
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
                  placeholder="e.g. IMDb Link, specific season/episode..."
                  rows={3}
                  className="mt-2 w-full px-4 py-2.5 rounded-xl bg-muted/60 border border-border focus:border-primary focus:outline-none text-sm resize-none"
                />
              </label>

              {requestStatusMsg && (
                <p className={`text-xs flex items-center gap-1.5 ${requestStatusMsg.includes("Error") ? "text-destructive" : "text-primary"}`}>
                  {requestStatusMsg.includes("Error") ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                  {requestStatusMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={requestLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-primary text-primary-foreground font-bold text-sm shadow-glow hover:opacity-95 transition cursor-pointer disabled:opacity-60"
              >
                {requestLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Submitting...
                  </>
                ) : (
                  "Submit Request"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Hero({
  featured,
  slide,
  setSlide,
}: {
  featured: GridItem[];
  slide: number;
  setSlide: (i: number | ((s: number) => number)) => void;
}) {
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
            Free curated Sinhala subtitles for movies and TV series.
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
  const currentHref = getItemHref(current);

  return (
    <section className="bg-hero border-b border-border/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-10">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h1 className="text-xs sm:text-sm font-bold tracking-tight flex items-center gap-2 text-foreground">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 border border-primary/25 text-primary text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> Trending Sinhala Subtitles
            </span>
          </h1>
          {featured.length > 1 && (
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {slide + 1} / {featured.length}
            </span>
          )}
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl">
          <div key={current.key} className="relative min-h-[370px] sm:min-h-[420px] animate-[heroFade_0.45s_ease-out]">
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
            <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/15 via-zinc-950/40 to-zinc-950/85 sm:bg-gradient-to-r sm:from-zinc-950/90 sm:via-zinc-950/65 sm:to-zinc-950/30" />

            <div className="relative h-full max-w-6xl mx-auto px-6 sm:px-10 lg:px-14 py-8 sm:py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 sm:gap-8">
              <div className="max-w-xl flex-1">
                {itemPoster(current) ? (
                  <Link
                    to={currentHref as any}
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
                    to={currentHref as any}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-primary text-primary-foreground font-semibold text-sm shadow-glow hover:opacity-95 hover:-translate-y-0.5 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> {tv ? "View Episodes" : "Get Subtitle"}
                  </Link>
                  <Link
                    to={currentHref as any}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md text-sm font-medium hover:bg-white/20 transition cursor-pointer"
                  >
                    Details
                  </Link>
                </div>
              </div>

              {itemPoster(current) && (
                <Link
                  to={currentHref as any}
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
  label,
  value,
  onChange,
  options,
  active,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  active: boolean;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`appearance-none cursor-pointer pl-3 pr-7 py-2.5 min-h-11 rounded-lg text-xs font-semibold border transition focus:outline-none focus:ring-2 focus:ring-primary/30 ${
          active
            ? "bg-primary/15 border-primary/40 text-primary"
            : "bg-card/60 border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
        }`}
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
    <div id="browse" className="flex gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1 py-1">
      {CATEGORIES.map((c) => {
        const isActive = active === c;
        return (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={`shrink-0 min-h-11 px-4 py-2.5 rounded-full text-sm font-medium border transition cursor-pointer ${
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

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((c) => Math.min(items.length, c + ROW_PAGE_SIZE));
        }
      },
      { rootMargin: "400px" },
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

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 py-1 items-stretch">
        {visibleItems.map((it, i) => (
          <div key={it.key} className="h-full">
            <SubtitleCard
              item={it}
              index={i}
              isSaved={savedIds.includes(String(it.id))}
              onToggleSaved={onToggleSaved}
              onItemOpen={onItemOpen}
            />
          </div>
        ))}
      </div>

      {hasMore && (
        <div ref={sentinelRef} className="flex justify-center px-4 mt-6">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => Math.min(items.length, c + ROW_PAGE_SIZE))}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full border border-border bg-card/70 backdrop-blur text-xs sm:text-sm font-semibold hover:bg-card hover:border-primary/40 transition cursor-pointer shadow-md"
          >
            <ChevronDown className="w-4 h-4 text-primary" />
            <span>Load More ({items.length - visibleCount} remaining)</span>
          </button>
        </div>
      )}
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
          <Link to="/tools/subtitle-sync" className="hover:text-primary transition">Sync Tool</Link>
          <Link to="/sinhala-subtitle-service" className="hover:text-primary transition">Subtitle Service</Link>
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
