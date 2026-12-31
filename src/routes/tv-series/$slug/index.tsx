import { useMemo, useState } from "react";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { Calendar, ChevronRight, Download, Home, Layers, ShieldAlert, Star, Tv } from "lucide-react";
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
    <div className="min-h-screen bg-background pb-24 md:pb-12">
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
        <section className="bg-card rounded-3xl border border-border shadow-card p-4 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border/60 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                  Seasons &amp; Episodes
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] font-semibold tabular-nums">
                  {seasonEpisodes.length} ep{seasonEpisodes.length === 1 ? "" : "s"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Pick an episode to view details and grab the Sinhala subtitle.
              </p>
            </div>

            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-0.5">
              {seasons.map((s) => {
                const active = s === activeSeason;
                const count = episodes.filter((e) => e.season_num === s).length;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSeason(s)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      active
                        ? "bg-gradient-primary text-primary-foreground border-transparent shadow-glow"
                        : "bg-background/60 text-muted-foreground border-border/80 hover:text-foreground hover:border-primary/40"
                    }`}
                  >
                    <span>Season {String(s).padStart(2, "0")}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums leading-none ${
                        active ? "bg-black/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {seasonEpisodes.map((ep) => {
              const epNum = String(ep.episode_num).padStart(2, "0");
              const epLabel = `S${String(ep.season_num).padStart(2, "0")}E${epNum}`;
              const epTitle = ep.episode_title || `Episode ${epNum}`;
              const epUrl = buildEpisodeSemanticPath(series.slug, ep.season_num, ep.episode_num);
              const dlCount = Number(ep.download_count ?? 0);

              return (
                <Link
                  key={ep.id}
                  to={epUrl as any}
                  className="group flex items-center gap-3.5 p-3 sm:p-3.5 rounded-2xl bg-background/50 border border-border/70 hover:bg-muted/40 hover:border-primary/40 transition-all"
                >
                  <div className="w-11 h-11 rounded-xl bg-muted/70 border border-border/80 group-hover:bg-primary/15 group-hover:border-primary/35 flex flex-col items-center justify-center shrink-0 transition-colors">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground group-hover:text-primary/80 leading-none">
                      EP
                    </span>
                    <span className="text-sm font-extrabold tabular-nums text-foreground group-hover:text-primary leading-tight mt-0.5">
                      {epNum}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition truncate">
                        {epTitle}
                      </h3>
                      <span className="shrink-0 font-mono text-[10px] font-semibold tracking-tight text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">
                        {epLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 min-w-0">
                      {ep.description_preview ? (
                        <p className="text-xs text-muted-foreground line-clamp-1 flex-1 min-w-0">
                          {ep.description_preview}
                        </p>
                      ) : (
                        <span className="text-xs text-muted-foreground">Sinhala subtitle</span>
                      )}
                      {dlCount > 0 && (
                        <span className="hidden sm:inline-flex items-center gap-1 shrink-0 text-[10px] font-medium text-muted-foreground tabular-nums">
                          <Download className="w-3 h-3" />
                          {dlCount.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <span className="w-8 h-8 rounded-full bg-muted/70 text-muted-foreground border border-border/70 group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-transparent grid place-items-center shrink-0 transition-all">
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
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
