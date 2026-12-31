import { useMemo, useState } from "react";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { Calendar, ChevronRight, Home, Layers, PlayCircle, ShieldAlert, Star, Tv } from "lucide-react";
import { supabase, type SeriesRecord } from "@/integrations/supabase/client";
import { buildEpisodeSemanticPath, formatRating, genreBadgeClass, optimizePosterUrl, splitGenres, stripSinhalaSubSuffix, withSinhalaSubSuffix } from "@/lib/subtitles";
import { buildBreadcrumbSchema, buildSeoDescription, shareImageUrl, SITE_URL } from "@/lib/seo";
import { Navbar } from "@/components/Navbar";
import { AdvertisingPromotion } from "@/components/AdvertisingPromotion";
import { DmcaModal } from "@/components/DmcaModal";
import { ShareBar } from "@/components/ShareBar";
import { RelatedGrid, type RelatedEntry } from "@/components/RelatedGrid";
import { SeoTagsCloud } from "@/components/SeoTagsCloud";
import { CommentsSection } from "@/components/CommentsSection";
import { Footer } from "@/components/Footer";

type SeriesEpisodeRow = {
  id: number;
  slug: string;
  episode_code: string;
  title: string;
  episode_title?: string | null;
  season_num: number;
  episode_num: number;
  created_at: string;
  updated_at?: string | null;
  has_telegram?: boolean | null;
  download_count?: number | null;
  description_preview?: string | null;
};

type SeriesPagePayload = {
  series: SeriesRecord;
  episodes: SeriesEpisodeRow[];
  related: RelatedEntry[];
};

async function fetchSeriesBySlug(rawSlug: string): Promise<SeriesPagePayload> {
  if (!rawSlug || !/^[a-z0-9-]+$/i.test(rawSlug)) throw notFound();
  const baseSlug = stripSinhalaSubSuffix(rawSlug);
  const canonicalSlug = withSinhalaSubSuffix(baseSlug);

  if (rawSlug !== canonicalSlug) {
    throw redirect({
      to: "/tv-series/$slug",
      params: { slug: canonicalSlug },
      statusCode: 301,
    });
  }

  const { data, error } = await supabase.rpc("get_series_page_data", {
    p_slug: baseSlug,
  });

  if (error) throw new Error(`Failed to load TV series: ${error.message}`);
  if (!data || typeof data !== "object" || !(data as any).series) {
    throw notFound();
  }

  return data as SeriesPagePayload;
}

export const Route = createFileRoute("/tv-series/$slug/")({
  loader: async ({ params: { slug } }) => fetchSeriesBySlug(slug),
  staleTime: 60 * 60 * 1000,
  head: ({ loaderData }) => {
    const series = loaderData?.series;
    if (!series) {
      return {
        meta: [{ title: "TV Series Not Found — PixelPopLK" }, { name: "robots", content: "noindex" }],
      };
    }

    const year = series.year ? String(series.year) : "";
    const genres = splitGenres(series.genre);
    const titleText = `${series.title} Sinhala Subtitles | ${series.title} සිංහල උපසිරැසි | PixelPopLK`;
    const descText = buildSeoDescription({
      description: series.overview,
      title: series.title,
      year,
      genres,
      kind: "series",
    });
    const canonicalUrl = `${SITE_URL}/tv-series/${withSinhalaSubSuffix(series.slug)}`;
    const imageUrl = shareImageUrl(series.poster_url);

    return {
      meta: [
        { title: titleText },
        { name: "description", content: descText },
        { name: "robots", content: "index, follow" },
        { property: "og:title", content: titleText },
        { property: "og:description", content: descText },
        { property: "og:type", content: "video.tv_show" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "PixelPopLK" },
        { property: "og:locale", content: "si_LK" },
        { property: "og:image", content: imageUrl },
        { property: "og:image:alt", content: `${series.title} poster` },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: titleText },
        { name: "twitter:description", content: descText },
        { name: "twitter:image", content: imageUrl },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: SeriesDetailPage,
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center bg-background">
      <div>
        <h1 className="text-2xl font-bold">TV Series not found</h1>
        <Link to="/tv-series" className="mt-4 inline-block text-primary hover:underline">
          ← Browse all TV series
        </Link>
      </div>
    </div>
  ),
});

function SeriesDetailPage() {
  const { series, episodes, related } = Route.useLoaderData();
  const [dmcaOpen, setDmcaOpen] = useState(false);

  const genres = useMemo(() => splitGenres(series.genre), [series.genre]);
  const rating = formatRating(series.rating);
  const year = series.year ? String(series.year) : "";

  const seasons = useMemo(() => {
    const set = new Set(episodes.map((e) => e.season_num));
    return Array.from(set).sort((a, b) => a - b);
  }, [episodes]);

  const [selectedSeason, setSelectedSeason] = useState<number>(seasons[0] ?? 1);
  const activeSeason = seasons.includes(selectedSeason) ? selectedSeason : seasons[0] ?? 1;

  const seasonEpisodes = useMemo(
    () =>
      episodes
        .filter((e) => e.season_num === activeSeason)
        .sort((a, b) => a.episode_num - b.episode_num),
    [episodes, activeSeason],
  );

  // Preserve legacy comment thread ID (canonical first episode ID)
  const commentTargetId = String(
    episodes.find((e) => e.season_num === 1 && e.episode_num === 1)?.id ??
      episodes[0]?.id ??
      `series-${series.id}`,
  );

  const canonicalUrl = `${SITE_URL}/tv-series/${series.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "TV Series", url: `${SITE_URL}/tv-series` },
        { name: series.title, url: canonicalUrl },
      ]),
      {
        "@type": "TVSeries",
        "@id": `${canonicalUrl}#series`,
        name: series.title,
        url: canonicalUrl,
        image: shareImageUrl(series.poster_url),
        genre: genres,
        numberOfSeasons: seasons.length,
        numberOfEpisodes: episodes.length,
        description: buildSeoDescription({
          description: series.overview,
          title: series.title,
          year,
          genres,
          kind: "series",
        }),
        inLanguage: "si-LK",
      },
    ],
  };

  return (
    <div className="min-h-screen bg-background pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Navbar showBack backTo="/tv-series" backText="TV Series" />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground overflow-x-auto scrollbar-hide py-1">
          <Link to="/" className="hover:text-foreground transition flex items-center gap-1 shrink-0">
            <Home className="w-3.5 h-3.5" /> Home
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <Link to="/tv-series" className="hover:text-foreground transition shrink-0">
            TV Series
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <span className="text-foreground font-semibold truncate">{series.title}</span>
        </nav>

        {/* Series Hero Card */}
        <article className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-card">
          {(series.backdrop_url || series.poster_url) && (
            <div className="pointer-events-none absolute inset-0 opacity-[0.04] dark:opacity-[0.12]">
              <img
                src={optimizePosterUrl(series.backdrop_url || series.poster_url || "", 342)}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover blur-3xl scale-125 brightness-[0.55] saturate-150"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-card/55 via-card/90 to-card" />
            </div>
          )}

          <div className="relative grid md:grid-cols-[280px_1fr] gap-6 sm:gap-8 p-5 sm:p-8">
            <div className="min-w-0">
              <div className="relative aspect-[2/3] rounded-2xl overflow-hidden border border-border shadow-card bg-muted max-w-[230px] sm:max-w-[260px] md:max-w-none mx-auto">
                {series.poster_url ? (
                  <img
                    src={optimizePosterUrl(series.poster_url, 500)}
                    alt={`${series.title} Sinhala Subtitles`}
                    fetchPriority="high"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full grid place-items-center text-muted-foreground">
                    <Tv className="w-16 h-16" />
                  </div>
                )}
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/15 text-primary text-xs font-semibold uppercase tracking-wide">
                  <Tv className="w-3 h-3" /> TV Series
                </span>
                {genres.map((g) => (
                  <Link
                    key={g}
                    to="/genres/$genre"
                    params={{ genre: g.toLowerCase().trim().replace(/\s+/g, "-") }}
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-bold uppercase tracking-wide transition hover:scale-105 ${genreBadgeClass(
                      g.toLowerCase(),
                    )}`}
                  >
                    {g}
                  </Link>
                ))}
              </div>

              <h1 className="mt-4 text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight break-words">
                {series.title} Sinhala Subtitles
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                {year && (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="w-4 h-4 text-primary" />
                    <span className="font-semibold text-foreground">{year}</span>
                  </span>
                )}
                {rating && (
                  <span className="inline-flex items-center gap-1.5">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <span className="font-bold text-foreground">{rating}</span>
                    <span className="text-muted-foreground text-xs">/ 10 IMDb</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Layers className="w-4 h-4 text-primary" />
                  {seasons.length} Season{seasons.length === 1 ? "" : "s"} · {episodes.length} Episode{episodes.length === 1 ? "" : "s"}
                </span>
              </div>

              {series.overview && (
                <div className="mt-6">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary mb-2">
                    Series Overview
                  </h2>
                  <p className="text-[15px] leading-relaxed text-foreground/85 whitespace-pre-line break-words text-justify [text-align-last:left]">
                    {series.overview}
                  </p>
                </div>
              )}

              <div className="mt-5 flex items-center justify-end text-[11px] text-muted-foreground">
                <button
                  type="button"
                  onClick={() => setDmcaOpen(true)}
                  className="inline-flex items-center gap-1 hover:text-primary transition cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> DMCA
                </button>
              </div>

              <ShareBar
                title={series.title}
                poster={series.poster_url ?? undefined}
                year={year}
                rating={rating}
                genres={genres}
                kind="series"
              />
            </div>
          </div>
        </article>

        {/* Seasons & Episodes Section */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-700/60 bg-slate-950/55 shadow-xl shadow-black/10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />

          <div className="flex flex-col gap-5 border-b border-slate-700/50 p-5 sm:p-7 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-200">
                <Tv className="h-3.5 w-3.5" />
                Episode guide
              </div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-50 sm:text-2xl">
                Seasons <span className="text-slate-500">&amp;</span> Episodes
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-400">
                Choose a season and open an episode to view its Sinhala subtitles.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:min-w-[220px]">
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/70 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Seasons</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-slate-100">{seasons.length}</p>
              </div>
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/70 px-4 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">In this season</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-slate-100">{seasonEpisodes.length}</p>
              </div>
            </div>
          </div>

          <div className="space-y-5 p-4 sm:p-6 lg:p-7">
            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">Select season</h3>
                <span className="text-[11px] font-medium text-slate-500">Season {String(activeSeason).padStart(2, "0")} selected</span>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide" role="group" aria-label="Choose a season">
                {seasons.map((s) => {
                  const active = s === activeSeason;
                  const count = episodes.filter((episode) => episode.season_num === s).length;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSeason(s)}
                      aria-pressed={active}
                      className={`group flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                        active
                          ? "border-cyan-300/50 bg-gradient-to-br from-cyan-400/15 to-emerald-400/10 text-white shadow-lg shadow-cyan-950/20"
                          : "border-slate-700/70 bg-slate-900/60 text-slate-400 hover:border-slate-500 hover:bg-slate-800/80 hover:text-slate-100"
                      }`}
                    >
                      <span className={`grid h-9 w-9 place-items-center rounded-xl text-sm font-extrabold tabular-nums transition ${
                        active ? "bg-cyan-300 text-slate-950" : "bg-slate-800 text-slate-300 group-hover:bg-slate-700"
                      }`}>
                        {String(s).padStart(2, "0")}
                      </span>
                      <span>
                        <span className="block text-xs font-bold">Season {String(s).padStart(2, "0")}</span>
                        <span className={`mt-0.5 block text-[10px] ${active ? "text-cyan-100/70" : "text-slate-500"}`}>
                          {count} {count === 1 ? "episode" : "episodes"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-100">Season {String(activeSeason).padStart(2, "0")} episodes</h3>
                <p className="mt-0.5 text-xs text-slate-500">Select any episode to see details and subtitle options.</p>
              </div>
              <span className="shrink-0 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] font-semibold tabular-nums text-slate-300">
                {seasonEpisodes.length} total
              </span>
            </div>

            {seasonEpisodes.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2">
                {seasonEpisodes.map((ep) => {
                  const epLabel = `S${String(ep.season_num).padStart(2, "0")}E${String(ep.episode_num).padStart(2, "0")}`;
                  const epTitle = ep.episode_title || `Episode ${String(ep.episode_num).padStart(2, "0")}`;
                  const epUrl = buildEpisodeSemanticPath(series.slug, ep.season_num, ep.episode_num);

                  return (
                    <Link
                      key={ep.id}
                      to={epUrl as any}
                      className="group flex min-w-0 items-center gap-3 rounded-2xl border border-slate-700/60 bg-slate-900/55 p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:gap-4 sm:p-4"
                    >
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-cyan-300/15 bg-cyan-400/10 text-cyan-200 transition group-hover:border-cyan-300/30 group-hover:bg-cyan-300 group-hover:text-slate-950">
                        <PlayCircle className="h-5 w-5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-slate-700 bg-slate-800/90 px-2 py-0.5 text-[10px] font-bold tracking-wide text-cyan-200">
                            {epLabel}
                          </span>
                          <span className="text-[10px] font-medium text-slate-500">Sinhala subtitles</span>
                        </div>
                        <h4 className="truncate text-sm font-bold text-slate-100 transition group-hover:text-cyan-100">
                          {epTitle}
                        </h4>
                        {ep.description_preview ? (
                          <p className="mt-1 line-clamp-1 text-xs text-slate-500">{ep.description_preview}</p>
                        ) : (
                          <p className="mt-1 text-xs text-slate-500">View episode details</p>
                        )}
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-[11px] font-bold text-emerald-200 transition group-hover:border-emerald-300/40 group-hover:bg-emerald-300 group-hover:text-slate-950">
                        Open
                        <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 px-5 py-10 text-center">
                <Tv className="mx-auto h-8 w-8 text-slate-600" />
                <p className="mt-3 text-sm font-semibold text-slate-300">No episodes available</p>
                <p className="mt-1 text-xs text-slate-500">There are no episodes listed for this season yet.</p>
              </div>
            )}
          </div>
        </section>

        <AdvertisingPromotion />

        <RelatedGrid kind="series" items={related} genres={genres} />

        <SeoTagsCloud title={series.title} year={year || undefined} isSeries />

        <CommentsSection commentTargetId={commentTargetId} />
      </main>

      <DmcaModal isOpen={dmcaOpen} onClose={() => setDmcaOpen(false)} initialTitle={series.title} />
      <Footer />
    </div>
  );
}
