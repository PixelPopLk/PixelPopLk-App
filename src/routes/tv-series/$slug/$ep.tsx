import { useMemo, useState } from "react";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Home,
  ShieldAlert,
  Star,
  Tv,
} from "lucide-react";
import { supabase, type SeriesRecord, type Subtitle } from "@/integrations/supabase/client";
import { buildEpisodeSemanticPath, buildEpisodeSemanticSlug, formatRating, genreBadgeClass, optimizePosterUrl, splitGenres, stripSinhalaSubSuffix, withSinhalaSubSuffix } from "@/lib/subtitles";
import { buildBreadcrumbSchema, buildSeoDescription, shareImageUrl, SITE_URL } from "@/lib/seo";
import { Navbar } from "@/components/Navbar";
import { DownloadButton } from "@/components/InstantDownloadButton";
import { AdvertisingPromotion } from "@/components/AdvertisingPromotion";
import { DmcaModal } from "@/components/DmcaModal";
import { ShareBar } from "@/components/ShareBar";
import { SeoTagsCloud } from "@/components/SeoTagsCloud";
import { CommentsSection } from "@/components/CommentsSection";
import { Footer } from "@/components/Footer";

type EpisodeMini = {
  id: number;
  slug: string;
  episode_code: string;
  episode_title?: string | null;
  season_num: number;
  episode_num: number;
};

export type EpisodePagePayload = {
  series: SeriesRecord;
  episode: Subtitle & { season_num: number; episode_num: number };
  previous_episode: EpisodeMini | null;
  next_episode: EpisodeMini | null;
  season_episodes: EpisodeMini[];
};

function normalizeEpCode(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  let m = clean.match(/^s(\d{1,2})e(\d{1,3})$/);
  if (m) {
    return `s${String(Number(m[1])).padStart(2, "0")}e${String(Number(m[2])).padStart(2, "0")}`;
  }
  m = clean.match(/^season-(\d{1,2})-episode-(\d{1,3})$/);
  if (m) {
    return `s${String(Number(m[1])).padStart(2, "0")}e${String(Number(m[2])).padStart(2, "0")}`;
  }
  return null;
}

async function fetchEpisodeBySlugAndCode(rawSeriesSlug: string, rawEp: string): Promise<EpisodePagePayload> {
  if (!rawSeriesSlug || !/^[a-z0-9-]+$/i.test(rawSeriesSlug)) throw notFound();
  const normalizedCode = normalizeEpCode(rawEp);
  if (!normalizedCode) throw notFound();

  const baseSeriesSlug = stripSinhalaSubSuffix(rawSeriesSlug);
  const episodeMatch = normalizedCode.match(/^s(\d{2})e(\d{2,3})$/);
  if (!episodeMatch) throw notFound();

  // Permanently move legacy nested episode URLs to the compact root-level URL.
  throw redirect({
    to: "/$slug",
    params: {
      slug: buildEpisodeSemanticSlug(baseSeriesSlug, Number(episodeMatch[1]), Number(episodeMatch[2])),
    },
    statusCode: 301,
  });

  const { data, error } = await supabase.rpc("get_episode_page_data", {
    p_series_slug: baseSeriesSlug,
    p_ep_code: normalizedCode,
  });

  if (error) throw new Error(`Failed to load episode: ${error.message}`);
  if (!data || typeof data !== "object" || !(data as any).episode) {
    throw notFound();
  }

  return data as EpisodePagePayload;
}

export const Route = createFileRoute("/tv-series/$slug/$ep")({
  loader: async ({ params: { slug, ep } }) => fetchEpisodeBySlugAndCode(slug, ep),
  staleTime: 60 * 60 * 1000,
  head: ({ loaderData }) => {
    const series = loaderData?.series;
    const ep = loaderData?.episode;
    if (!series || !ep) {
      return {
        meta: [{ title: "Episode Not Found — PixelPopLK" }, { name: "robots", content: "noindex" }],
      };
    }

    const codeUpper = `S${String(ep.season_num).padStart(2, "0")}E${String(ep.episode_num).padStart(2, "0")}`;
    const epTitle = ep.episode_title || `Episode ${String(ep.episode_num).padStart(2, "0")}`;
    const poster = shareImageUrl(ep.image_url || series.poster_url);
    const titleText = `${series.title} ${codeUpper} Sinhala Subtitle | ${series.title} සිංහල උපසිරැසි | PixelPopLK`;
    const descText = buildSeoDescription({
      metatags: ep.metatags,
      description: ep.description,
      title: ep.title,
      genres: splitGenres(ep.genre || series.genre),
      kind: "episode",
      showName: series.title,
      season: ep.season_num,
      episode: ep.episode_num,
      episodeTitle: epTitle,
    });
    const canonicalUrl = `${SITE_URL}${buildEpisodeSemanticPath(series.slug, ep.season_num, ep.episode_num)}`;
    const robotsDirective = ep.is_indexable === false ? "noindex, follow" : "index, follow";

    return {
      meta: [
        { title: titleText },
        { name: "description", content: descText },
        { name: "robots", content: robotsDirective },
        { property: "og:title", content: titleText },
        { property: "og:description", content: descText },
        { property: "og:type", content: "video.episode" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "PixelPopLK" },
        { property: "og:locale", content: "si_LK" },
        { property: "og:image", content: poster },
        { property: "og:image:alt", content: `${series.title} ${codeUpper} poster` },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: titleText },
        { name: "twitter:description", content: descText },
        { name: "twitter:image", content: poster },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: EpisodeDetailPage,
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center bg-background">
      <div>
        <h1 className="text-2xl font-bold">Episode subtitle not found</h1>
        <Link to="/tv-series" className="mt-4 inline-block text-primary hover:underline">
          ← Browse all TV series
        </Link>
      </div>
    </div>
  ),
});

export function EpisodeDetailView({ payload }: { payload: EpisodePagePayload }) {
  const { series, episode: ep, previous_episode, next_episode, season_episodes } = payload;
  const [dmcaOpen, setDmcaOpen] = useState(false);

  const genres = useMemo(() => splitGenres(ep.genre || series.genre), [ep.genre, series.genre]);
  const rating = formatRating(ep.rating || series.rating);
  const year = ep.year
    ? String(ep.year)
    : series.year
      ? String(series.year)
      : new Date(ep.created_at).getFullYear().toString();
  const poster = ep.image_url || series.poster_url || "";
  const codeUpper = `S${String(ep.season_num).padStart(2, "0")}E${String(ep.episode_num).padStart(2, "0")}`;
  const epTitle = ep.episode_title || `Episode ${String(ep.episode_num).padStart(2, "0")}`;
  const seriesRouteSlug = withSinhalaSubSuffix(series.slug);
  const seriesUrl = `${SITE_URL}/tv-series/${seriesRouteSlug}`;
  const canonicalUrl = `${SITE_URL}${buildEpisodeSemanticPath(series.slug, ep.season_num, ep.episode_num)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "TV Series", url: `${SITE_URL}/tv-series` },
        { name: series.title, url: seriesUrl },
        { name: codeUpper, url: canonicalUrl },
      ]),
      {
        "@type": "TVEpisode",
        "@id": `${canonicalUrl}#episode`,
        name: epTitle,
        episodeNumber: ep.episode_num,
        partOfSeason: {
          "@type": "TVSeason",
          seasonNumber: ep.season_num,
        },
        partOfSeries: {
          "@type": "TVSeries",
          name: series.title,
          url: seriesUrl,
        },
        image: shareImageUrl(poster),
        description:
          ep.description ||
          `Sinhala subtitle for ${series.title} Season ${ep.season_num} Episode ${ep.episode_num}`,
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

      <Navbar showBack backTo={`/tv-series/${seriesRouteSlug}`} backText={series.title} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground overflow-x-auto scrollbar-hide py-1">
          <Link to="/" className="hover:text-foreground transition flex items-center gap-1 shrink-0">
            <Home className="w-3.5 h-3.5" /> Home
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <Link to="/tv-series" className="hover:text-foreground transition shrink-0">
            TV Series
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <Link
            to="/tv-series/$slug"
            params={{ slug: seriesRouteSlug }}
            className="hover:text-foreground transition truncate max-w-[160px]"
          >
            {series.title}
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <span className="text-foreground font-semibold shrink-0">{codeUpper}</span>
        </nav>

        <article className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-card">
          {poster && (
            <div className="pointer-events-none absolute inset-0 opacity-[0.04] dark:opacity-[0.12]">
              <img
                src={optimizePosterUrl(poster, 185)}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover blur-3xl scale-125 brightness-[0.55] saturate-150"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-card/55 via-card/90 to-card" />
            </div>
          )}

          <div className="relative grid md:grid-cols-[290px_1fr] gap-6 sm:gap-8 p-5 sm:p-8">
            <div className="min-w-0">
              <div className="relative aspect-[2/3] rounded-2xl overflow-hidden border border-border shadow-card bg-muted max-w-[230px] sm:max-w-[260px] md:max-w-none mx-auto">
                {poster ? (
                  <img
                    src={optimizePosterUrl(poster, 500)}
                    alt={`${series.title} ${codeUpper}`}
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
                  <Tv className="w-3 h-3" /> {codeUpper}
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

              <Link
                to="/tv-series/$slug"
                params={{ slug: seriesRouteSlug }}
                className="mt-4 inline-block text-xs uppercase tracking-[0.18em] text-primary font-bold hover:underline"
              >
                {series.title} →
              </Link>

              <h1 className="mt-1 text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
                {series.title} {codeUpper} Sinhala Subtitle
              </h1>

              {ep.episode_title && (
                <p className="mt-1.5 text-sm text-primary font-semibold">
                  "{ep.episode_title}"
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Calendar className="w-4 h-4 text-primary" />
                  <span className="font-semibold text-foreground">{year}</span>
                </span>
                {rating && (
                  <span className="inline-flex items-center gap-1.5">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <span className="font-bold text-foreground">{rating}</span>
                    <span className="text-muted-foreground text-xs">/ 10 IMDb</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-500 font-semibold">
                  <FileCheck2 className="w-4 h-4" /> UTF-8 .SRT / .ZIP
                </span>
              </div>

              <div className="mt-6">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary mb-2">
                  Episode Synopsis
                </h2>
                <p className="text-[15px] leading-relaxed text-foreground/85 whitespace-pre-line text-justify [text-align-last:left]">
                  {ep.description ||
                    `${series.title} Season ${ep.season_num} Episode ${ep.episode_num} Sinhala subtitle synced for WEB-DL and BluRay releases.`}
                </p>
              </div>

              {/* Instant Download & Telegram */}
              <div className="mt-7 grid sm:grid-cols-2 gap-4" data-download-zone="true">
                <div className="min-w-0 space-y-2">
                  <DownloadButton
                    subtitleId={ep.id}
                    title={`${series.title} ${codeUpper}`}
                    label="Download Subtitle (.zip)"
                    variant="direct"
                  />
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    🔴 මෙම රතු බටනය ඔබලා සිංහල උපසිරැසිය බාගත කරගන්න.
                  </p>
                </div>
                {Boolean(ep.has_telegram) && (
                  <div className="min-w-0 space-y-2">
                    <DownloadButton
                      subtitleId={ep.id}
                      title={`${series.title} ${codeUpper}`}
                      label="Telegram Link"
                      variant="telegram"
                    />
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      🔵 මෙම නිල් බටනය ඔබලා Telegram Bot එකෙන් අදාළ වීඩියෝ ගොනුව ලබාගන්න.
                    </p>
                  </div>
                )}
                <p className="sm:col-span-2 text-xs leading-relaxed text-amber-600 dark:text-amber-400">
                  දැන්වීමක් හෝ අලුත් ටැබ් එකක් විවෘත වුණොත් එය වසා දමා ආපසු පැමිණ, අවශ්‍ය බටනය නැවත ඔබන්න.
                </p>
              </div>

              {/* Prev / Next Navigation */}
              <div className="mt-6 flex items-center justify-between gap-2 p-3 rounded-2xl bg-muted/40 border border-border">
                {previous_episode ? (
                  <Link
                    to={buildEpisodeSemanticPath(series.slug, previous_episode.season_num, previous_episode.episode_num) as any}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-card border border-border hover:border-primary/40 text-foreground transition"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    S{String(previous_episode.season_num).padStart(2, "0")}E
                    {String(previous_episode.episode_num).padStart(2, "0")}
                  </Link>
                ) : (
                  <div />
                )}

                <Link
                  to="/tv-series/$slug"
                  params={{ slug: seriesRouteSlug }}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  All Episodes
                </Link>

                {next_episode ? (
                  <Link
                    to={buildEpisodeSemanticPath(series.slug, next_episode.season_num, next_episode.episode_num) as any}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-primary text-primary-foreground shadow-glow hover:opacity-95 transition"
                  >
                    S{String(next_episode.season_num).padStart(2, "0")}E
                    {String(next_episode.episode_num).padStart(2, "0")}
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <span className="text-xs text-muted-foreground font-semibold px-3 py-2">
                    Latest Ep
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between flex-wrap gap-2 text-[11px] text-muted-foreground pt-3 border-t border-border/50">
                <span>
                  Sync off?{" "}
                  <Link to="/tools/subtitle-sync" className="text-primary font-semibold hover:underline">
                    Fix timing in your browser →
                  </Link>
                </span>
                <button
                  type="button"
                  onClick={() => setDmcaOpen(true)}
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" /> DMCA
                </button>
              </div>

              <AdvertisingPromotion />

              <ShareBar
                title={`${series.title} ${codeUpper}`}
                poster={poster}
                year={year}
                rating={rating}
                genres={genres}
                kind="series"
              />
            </div>
          </div>
        </article>

        {/* Quick Season Episode Switcher */}
        {season_episodes.length > 1 && (
          <section className="bg-card/60 rounded-3xl border border-border p-5 sm:p-6 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Season {String(ep.season_num).padStart(2, "0")} Episodes ({season_episodes.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {season_episodes.map((item) => {
                const isCurrent = item.id === ep.id;
                return (
                  <Link
                    key={item.id}
                    to={buildEpisodeSemanticPath(series.slug, item.season_num, item.episode_num) as any}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      isCurrent
                        ? "bg-gradient-primary text-primary-foreground border-transparent shadow-glow"
                        : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                    }`}
                  >
                    E{String(item.episode_num).padStart(2, "0")}
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <SeoTagsCloud title={series.title} year={year} isSeries />

        <CommentsSection commentTargetId={String(ep.id)} />
      </main>

      <DmcaModal
        isOpen={dmcaOpen}
        onClose={() => setDmcaOpen(false)}
        initialTitle={`${series.title} ${codeUpper}`}
      />
      <Footer />
    </div>
  );
}

function EpisodeDetailPage() {
  return <EpisodeDetailView payload={Route.useLoaderData()} />;
}
