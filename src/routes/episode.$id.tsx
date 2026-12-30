import { useMemo, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  Calendar,
  Download,
  Star,
  Subtitles,
  Tv,
  Share2,
  Check,
  ChevronLeft,
  ChevronRight,
  Tag,
  Home,
  Sparkles,
  Info,
  FileArchive,
  Video,
  ShieldAlert,
} from "lucide-react";

import { ShareCardModal } from "@/components/ShareCardModal";
import { DmcaModal } from "@/components/DmcaModal";
import { AdvertisingPromotion } from "@/components/AdvertisingPromotion";
import { FacebookIcon, TelegramIcon } from "@/components/SocialIcons";

import {
  supabase,
  SUBTITLES_TABLE,
  type Subtitle,
} from "@/integrations/supabase/client";
import {
  buildGridItems,
  formatRating,
  genreBadgeClass,
  splitGenres,
  parseTitle,
} from "@/lib/subtitles";
import { Navbar } from "@/components/Navbar";
import AdBanner from "@/components/AdBanner";
import { DownloadButton } from "@/components/DownloadCountdown";
import { buildSeoDescription } from "@/lib/seo";

const BASE_URL = "https://pixelpoplk.pages.dev";
const DEFAULT_SHARE_IMAGE = `${BASE_URL}/og-banner.png`;

// 🟢 ආරක්ෂාව: download_link සහ telegram_link මෙතනින් select කරන්නේ නෑ (Bulk Scraping වැළැක්වීමට)
const SAFE_COLUMNS =
  "id, title, year, image_url, genre, rating, description, season, episode, created_at, updated_at, metatags, has_telegram";

type EpisodePageData = {
  episode: Subtitle;
  seriesId: number | string;
  previousEpisodeId: number | string | null;
  nextEpisodeId: number | string | null;
};

type EpisodeNavigation = {
  series_id?: number | string | null;
  previous_episode_id?: number | string | null;
  next_episode_id?: number | string | null;
};

async function fetchEpisodeData(id: string): Promise<EpisodePageData> {
  if (!/^\d+$/.test(id)) throw notFound();
  const numericId = Number(id);
  if (!Number.isSafeInteger(numericId) || numericId <= 0) throw notFound();

  let targetItem: Subtitle | null = null;
  let firstError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await supabase
      .from(SUBTITLES_TABLE)
      .select(SAFE_COLUMNS)
      .eq("id", numericId as any)
      .maybeSingle();

    if (!result.error) {
      targetItem = result.data as Subtitle | null;
      firstError = null;
      break;
    }

    firstError = result.error;
    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }

  if (firstError) throw firstError;
  if (!targetItem) throw notFound();

  const parsed = parseTitle(targetItem.title ?? "");
  if (
    targetItem.season == null &&
    targetItem.episode == null &&
    parsed.episode == null
  ) {
    throw notFound();
  }

  // Only IDs for the canonical series URL and adjacent episodes are returned.
  // Sibling descriptions and metadata are never loaded on an episode page.
  const { data: navigationData, error: navigationError } = await supabase.rpc(
    "get_episode_navigation",
    { p_episode_id: numericId },
  );
  if (navigationError) throw navigationError;

  const navigation = (navigationData ?? {}) as EpisodeNavigation;
  if (navigation.series_id) {
    return {
      episode: targetItem,
      seriesId: navigation.series_id,
      previousEpisodeId: navigation.previous_episode_id ?? null,
      nextEpisodeId: navigation.next_episode_id ?? null,
    };
  }

  // Older/newly imported subtitle rows may not yet have series_id populated.
  // Resolve the existing series by its stable title key without writing data.
  const showName = parsed.showName.trim().toLowerCase();
  if (!showName) throw notFound();

  const { data: seriesRecord, error: seriesError } = await supabase
    .from("series")
    .select("id, series_key")
    .eq("series_key", showName)
    .maybeSingle();

  if (seriesError) throw seriesError;
  if (!seriesRecord) throw notFound();

  const safeShowPrefix = parsed.showName.replace(/[%_\\\\]/g, "\\\\  const { data: siblingRows, error: siblingsError } = await supabase
    .from(SUBTITLES_TABLE)
    .select("id, season, episode")
    .eq("series_id", seriesRecord.id);

  if (siblingsError) throw siblingsError;

  const episodeRows = [
    ...(siblingRows ?? []),");
  const { data: siblingRows, error: siblingsError } = await supabase
    .from(SUBTITLES_TABLE)
    .select("id, title, season, episode")
    .ilike("title", `${safeShowPrefix}%`);

  if (siblingsError) throw siblingsError;

  const matchingSiblingRows = (siblingRows ?? []).filter(
    (row) =>
      parseTitle(row.title ?? "").showName.trim().toLowerCase() === showName,
  );

  const episodeRows = [
    ...matchingSiblingRows,
    {
      id: targetItem.id,
      season: targetItem.season ?? parsed.episode?.season,
      episode: targetItem.episode ?? parsed.episode?.episode,
    },
  ];
  const uniqueEpisodes = Array.from(
    new Map(episodeRows.map((row) => [String(row.id), row])).values(),
  ).sort(
    (a, b) =>
      Number(a.season ?? 0) - Number(b.season ?? 0) ||
      Number(a.episode ?? 0) - Number(b.episode ?? 0),
  );
  const currentIndex = uniqueEpisodes.findIndex(
    (row) => String(row.id) === String(targetItem!.id),
  );

  return {
    episode: targetItem,
    seriesId: seriesRecord.id,
    previousEpisodeId:
      currentIndex > 0 ? uniqueEpisodes[currentIndex - 1].id : null,
    nextEpisodeId:
      currentIndex >= 0 && currentIndex < uniqueEpisodes.length - 1
        ? uniqueEpisodes[currentIndex + 1].id
        : null,
  };
}

function findEpisode(data: EpisodePageData | null) {
  if (!data?.episode) return null;

  const item = buildGridItems([data.episode]).find(
    (candidate) => candidate.kind === "series",
  );
  if (!item || item.kind !== "series") return null;

  return {
    series: { ...item, id: data.seriesId },
    ep: item.episodes[0],
    previousEpisodeId: data.previousEpisodeId,
    nextEpisodeId: data.nextEpisodeId,
  };
}

function shareImage(imageUrl?: string | null) {
  return imageUrl?.trim() || DEFAULT_SHARE_IMAGE;
}

function buildEpisodeHead({
  loaderData,
}: {
  loaderData?: EpisodePageData;
}) {
  const found = findEpisode(loaderData ?? null);

  if (!found) {
    return {
      meta: [
        { title: "Episode — PixelPopLK" },
        { name: "robots", content: "noindex" },
      ],
    };
  }

  const { series, ep } = found;
  const poster = shareImage(ep.image_url || series.poster);
  const episodeTitle =
    ep.epTitle || `Episode ${String(ep.episode).padStart(2, "0")}`;
  const titleText = `${series.showName} S${String(ep.season).padStart(2, "0")}E${String(ep.episode).padStart(2, "0")} Sinhala Subtitle | ${series.showName} සිංහල උපසිරැසි | PixelPopLK`;
  const descText = buildSeoDescription({
    metatags: ep.metatags,
    description: ep.description,
    title: ep.title,
    genres: splitGenres(ep.genre),
    kind: "episode",
    showName: series.showName,
    season: ep.season,
    episode: ep.episode,
    episodeTitle,
  });
  const canonicalUrl = `${BASE_URL}/episode/${ep.id}`;

  return {
    meta: [
      { title: titleText },
      { name: "description", content: descText },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: titleText },
      { property: "og:description", content: descText },
      { property: "og:type", content: "video.episode" },
      { property: "og:url", content: canonicalUrl },
      { property: "og:site_name", content: "PixelPopLK" },
      { property: "og:locale", content: "si_LK" },
      { property: "og:locale:alternate", content: "en_US" },
      { property: "og:image", content: poster },
      { property: "og:image:secure_url", content: poster },
      { property: "og:image:alt", content: `${series.showName} ${episodeTitle} cover image` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: titleText },
      { name: "twitter:description", content: descText },
      { name: "twitter:image", content: poster },
      { name: "twitter:image:alt", content: `${series.showName} ${episodeTitle} cover image` },
    ],
    links: [{ rel: "canonical", href: canonicalUrl }],
  };
}

export const Route = createFileRoute("/episode/$id")({
  loader: async ({ params: { id } }) => fetchEpisodeData(id),
  // Reuse public detail data on repeat client-side visits for 60 minutes.
  staleTime: 60 * 60 * 1000,
  head: buildEpisodeHead,
  component: EpisodePage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <p className="text-destructive">{error.message}</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-bold">Episode not found</h1>
        <Link to="/" className="mt-4 inline-block text-primary hover:underline">
          ← Back home
        </Link>
      </div>
    </div>
  ),
});

function EpisodeShareBar({
  title,
  poster,
  year,
  rating,
  genres = [],
}: {
  title: string;
  poster?: string;
  year?: string | null;
  rating?: string | null;
  genres?: string[];
}) {
  const [copied, setCopied] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);

  const handleCopy = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareUrl =
    typeof window !== "undefined"
      ? encodeURIComponent(window.location.href)
      : "";
  const shareText = encodeURIComponent(
    `${title} Sinhala Subtitle | PixelPopLK`,
  );

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-2 pt-4 border-t border-border/60">
        <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 mr-2">
          <Share2 className="w-3.5 h-3.5" /> Share:
        </span>

        {/* 🎨 1-Click Social Media Card Generator Modal Trigger */}
        <button
          onClick={() => setShowCardModal(true)}
          type="button"
          className="px-3 py-1.5 rounded-lg bg-gradient-primary text-primary-foreground hover:opacity-90 text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>Share Card (.png)</span>
        </button>

        <a
          href={`https://api.whatsapp.com/send?text=${shareText}%20${shareUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 text-xs font-semibold transition flex items-center gap-1.5"
        >
          <span>WhatsApp</span>
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-lg bg-blue-600/10 text-blue-500 hover:bg-blue-600/20 text-xs font-semibold transition flex items-center gap-1.5"
        >
          <FacebookIcon className="w-3.5 h-3.5" />
          <span>Facebook</span>
        </a>
        <a
          href={`https://t.me/share/url?url=${shareUrl}&text=${shareText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-lg bg-sky-500/10 text-sky-500 hover:bg-sky-500/20 text-xs font-semibold transition flex items-center gap-1.5"
        >
          <TelegramIcon className="w-3.5 h-3.5" />
          <span>Telegram</span>
        </a>
        <button
          onClick={handleCopy}
          type="button"
          className="px-3 py-1.5 rounded-lg bg-muted text-foreground hover:bg-muted/80 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : null}
          {copied ? "Link Copied!" : "Copy Link"}
        </button>
      </div>

      {showCardModal && (
        <ShareCardModal
          isOpen={showCardModal}
          onClose={() => setShowCardModal(false)}
          title={title}
          year={year ?? undefined}
          rating={rating}
          posterUrl={poster}
          genres={genres}
          kind="series"
        />
      )}
    </>
  );
}

function EpisodePage() {
  const data = Route.useLoaderData();
  const isLoading = false;

  const found = useMemo(() => findEpisode(data ?? null), [data]);

  const series = found?.series;
  const ep = found?.ep;

  const genres = useMemo(() => (ep ? splitGenres(ep.genre) : []), [ep]);
  const rating = useMemo(() => (ep ? formatRating(ep.rating) : null), [ep]);
  const year = useMemo(() => {
    if (!ep) return "";
    return ep.year != null && ep.year !== ""
      ? String(ep.year)
      : new Date(ep.created_at).getFullYear().toString();
  }, [ep]);

  const poster = ep?.image_url || series?.poster || "";
  const episodeTitle = ep
    ? ep.epTitle || `Episode ${String(ep.episode).padStart(2, "0")}`
    : "";
  const [dmcaOpen, setDmcaOpen] = useState(false);

  const prevEpisodeId = found?.previousEpisodeId ?? null;
  const nextEpisodeId = found?.nextEpisodeId ?? null;

  const episodeSchema =
    series && ep
      ? {
          "@context": "https://schema.org",
          "@type": "TVEpisode",
          name: episodeTitle,
          episodeNumber: ep.episode,
          partOfSeason: {
            "@type": "TVSeason",
            seasonNumber: ep.season,
          },
          partOfSeries: {
            "@type": "TVSeries",
            name: series.showName,
            image: series.poster,
          },
          image: poster,
          description:
            ep.description ||
            `Sinhala subtitle for ${series.showName} Season ${ep.season} Episode ${ep.episode}`,

        }
      : null;

  // 🟢 Google Breadcrumb Schema
  const breadcrumbSchema =
    series && ep
      ? {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Home",
              item: BASE_URL,
            },
            {
              "@type": "ListItem",
              position: 2,
              name: "TV Series",
              item: `${BASE_URL}/tv-series`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: series.showName,
              item: `${BASE_URL}/content/${series.id}`,
            },
            {
              "@type": "ListItem",
              position: 4,
              name: `S${String(ep.season).padStart(2, "0")} E${String(ep.episode).padStart(2, "0")}`,
              item: `${BASE_URL}/episode/${ep.id}`,
            },
          ],
        }
      : null;

  const backToUrl = series ? `/content/${series.id}` : "/";
  const backToText = series ? `Back to ${series.showName}` : "Home";

  return (
    <EpisodeShell backTo={backToUrl} backText={backToText}>
      {isLoading ? (
        <div className="h-96 rounded-3xl bg-muted/30 animate-pulse" />
      ) : !data ? (
        <p>Loading…</p>
      ) : !found || !series || !ep ? (
        <div className="p-10 text-center text-destructive">
          Episode not found
        </div>
      ) : (
        <>
          {episodeSchema && (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify(episodeSchema),
              }}
            />
          )}
          {breadcrumbSchema && (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify(breadcrumbSchema),
              }}
            />
          )}

          {/* 🟢 Breadcrumb Navigation UI */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-4 overflow-x-auto scrollbar-hide py-1">
            <Link
              to="/"
              className="hover:text-foreground transition flex items-center gap-1"
            >
              <Home className="w-3.5 h-3.5" /> Home
            </Link>
            <ChevronRight className="w-3 h-3 shrink-0" />
            <Link to="/tv-series" className="hover:text-foreground transition">
              TV Series
            </Link>
            <ChevronRight className="w-3 h-3 shrink-0" />
            <Link
              to="/content/$id"
              params={{ id: String(series.id) }}
              className="hover:text-foreground transition truncate max-w-[150px]"
            >
              {series.showName}
            </Link>
            <ChevronRight className="w-3 h-3 shrink-0" />
            <span className="text-foreground font-semibold shrink-0">
              S{String(ep.season).padStart(2, "0")} E
              {String(ep.episode).padStart(2, "0")}
            </span>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-border shadow-card">
            {poster && (
              <div className="pointer-events-none absolute inset-0 opacity-[0.06] dark:opacity-30">
                <img
                  src={poster}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover blur-lg scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-background/65 via-background/85 to-background/95" />
              </div>
            )}
            <div className="relative grid md:grid-cols-[320px_1fr] gap-0">
              <div className="p-4 sm:p-6 md:p-8 md:pr-0">
                <div className="relative aspect-[2/3] rounded-2xl overflow-hidden border border-border shadow-card bg-muted max-w-[240px] sm:max-w-[280px] md:max-w-none mx-auto md:mx-0">
                  {poster && (
                    <img
                      src={poster}
                      alt={ep.title}
                      fetchPriority="high"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                </div>
              </div>
              <div className="p-6 sm:p-8 md:pl-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/15 text-primary text-xs font-semibold uppercase tracking-wide">
                    <Tv className="w-3 h-3" /> Episode
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-card/70 border border-border text-[11px] font-semibold uppercase tracking-wide">
                    S{String(ep.season).padStart(2, "0")} · E
                    {String(ep.episode).padStart(2, "0")}
                  </span>
                  {genres.map((g) => (
                    <Link
                      key={g}
                      to="/genres/$genre"
                      params={{
                        genre: g.toLowerCase().trim().replace(/\s+/g, "-"),
                      }}
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-bold uppercase tracking-wide transition hover:scale-105 hover:border-primary/60 cursor-pointer ${genreBadgeClass(g.toLowerCase())}`}
                    >
                      {g}
                    </Link>
                  ))}
                </div>

                <p className="mt-4 text-xs uppercase tracking-[0.18em] text-muted-foreground font-semibold">
                  {series.showName}
                </p>
                <h1 className="mt-1 text-2xl sm:text-4xl font-extrabold leading-[1.1] tracking-tight">
                  {series.showName} S{String(ep.season).padStart(2, "0")}E
                  {String(ep.episode).padStart(2, "0")} Sinhala Subtitle
                </h1>
                {ep.epTitle && (
                  <p className="mt-1 text-sm text-primary font-medium">
                    {ep.epTitle}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="w-4 h-4 text-primary" />
                    <span className="font-semibold text-foreground">
                      {year}
                    </span>
                  </span>
                  {rating && (
                    <span className="inline-flex items-center gap-1.5">
                      <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                      <span className="font-bold text-foreground">
                        {rating}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        / 10 IMDb
                      </span>
                    </span>
                  )}
                </div>

                {ep.description ? (
                  <div className="mt-6">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary mb-2">
                      Overview
                    </h3>
                    <p className="text-[15px] leading-relaxed text-foreground/85 whitespace-pre-line text-justify [text-align-last:left]">
                      {ep.description}
                    </p>
                  </div>
                ) : (
                  <div className="mt-6 p-4 rounded-xl bg-background/40 border border-border text-sm text-muted-foreground leading-relaxed">
                    High-quality Sinhala subtitle synced for the official
                    release.
                  </div>
                )}

                <AdvertisingPromotion />

                {/* 🟢 Download Options Guide (Subtitle vs Telegram Video) */}
                <div className="mt-4 p-4 rounded-2xl bg-card/80 border border-border shadow-sm text-xs text-muted-foreground space-y-2.5">
                  <div className="flex items-center gap-2 font-semibold text-foreground text-sm">
                    <Info className="w-4 h-4 text-primary shrink-0" />
                    <span>Download Options Guide / බාගත කරගන්නේ කෙසේද?</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-muted/40 border border-border/40">
                      <FileArchive className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-foreground block">
                          1. Direct Download (.zip)
                        </span>
                        <span className="text-[11px] leading-relaxed">
                          මෙම කථාංගයේ <b>සිංහල උපසිරැසි ගොනුව පමණක්</b> (.zip)
                          බාගත වේ. (Subtitle File Only)
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-muted/40 border border-border/40">
                      <Video className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-foreground block">
                          2. Telegram Download
                        </span>
                        <span className="text-[11px] leading-relaxed">
                          කථාංගයේ <b>සම්පූර්ණ වීඩියෝව (Episode Video)</b>{" "}
                          Telegram හරහා ලබාගත හැක. (Video File)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 🟢 Banner Ad: Download Guide එකට පහළින් */}
                <div className="my-4">
                  <AdBanner type="300x250" />
                </div>

                {/* 🟢 Secure Blob Download Buttons */}
                <div
                  className="mt-5 flex flex-col sm:flex-row gap-3"
                  data-download-zone="true"
                >
                  <DownloadButton
                    key={`episode-${ep.id}-direct`}
                    subtitleId={ep.id}
                    title={`${series.showName} S${String(ep.season).padStart(2, "0")}E${String(ep.episode).padStart(2, "0")}`}
                    label="Direct Download (.zip)"
                  />
                  {Boolean(
                    (ep as any).has_telegram || (ep as any).telegram_link,
                  ) && (
                    <DownloadButton
                      key={`episode-${ep.id}-telegram`}
                      subtitleId={ep.id}
                      title={`${series.showName} S${String(ep.season).padStart(2, "0")}E${String(ep.episode).padStart(2, "0")}`}
                      label="Telegram Download"
                      variant="telegram"
                    />
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between flex-wrap gap-2 text-[11px] text-muted-foreground pt-3 border-t border-border/40">
                  <span>
                    ⚡ Fast Episode Subtitle Download. Thank you for supporting
                    PixelPopLK ❤
                  </span>
                  <button
                    type="button"
                    onClick={() => setDmcaOpen(true)}
                    className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>DMCA / Copyright Notice</span>
                  </button>
                </div>

                <DmcaModal
                  isOpen={dmcaOpen}
                  onClose={() => setDmcaOpen(false)}
                  initialTitle={`${series.showName} S${String(ep.season).padStart(2, "0")}E${String(ep.episode).padStart(2, "0")}`}
                />

                {/* 🟢 Next Episode & Previous Episode Navigation Bar */}
                <div className="mt-6 flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-2xl bg-card/60 border border-border">
                  {prevEpisodeId ? (
                    <Link
                      to="/episode/$id"
                      params={{ id: String(prevEpisodeId) }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-muted hover:bg-muted/80 text-foreground transition"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous Ep
                    </Link>
                  ) : (
                    <div />
                  )}

                  <span className="text-[11px] font-bold text-muted-foreground uppercase">
                    S{String(ep.season).padStart(2, "0")} · E
                    {String(ep.episode).padStart(2, "0")}
                  </span>

                  {nextEpisodeId ? (
                    <Link
                      to="/episode/$id"
                      params={{ id: String(nextEpisodeId) }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-primary text-primary-foreground hover:opacity-90 transition shadow-glow"
                    >
                      Next Ep <ChevronRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <span className="text-xs text-muted-foreground font-semibold px-3 py-2">
                      Latest Ep
                    </span>
                  )}
                </div>

                <p className="mt-3 text-[11px] text-muted-foreground">
                  Opens in a new tab. Thank you for supporting PixelPopLK ❤
                </p>

                {/* 🟢 Ad 2: 160x300 Ad Banner */}
                <div className="mt-5 flex justify-center w-full">
                  <AdBanner type="160x300" />
                </div>

                <EpisodeShareBar
                  title={`${series.showName} S${ep.season}E${ep.episode}`}
                  poster={poster}
                  year={year}
                  rating={rating}
                  genres={genres}
                />
              </div>
            </div>
          </div>

          {/* 🟢 Episode SEO Tags Cloud */}
          <div className="mt-8 bg-card/40 rounded-3xl border border-border/60 p-4 sm:p-6 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-primary" /> Popular Searches &
              Tags
            </h4>
            <div className="flex flex-wrap gap-2">
              {[
                `${series.showName} Sinhala Sub`,
                `${series.showName} Sinhala Subtitles`,
                `${series.showName} Sinhala Subtitle Download`,
                `${series.showName} TV Series Sinhala Sub`,
                `${series.showName} Sinhala Subtitles All Episodes`,
                `${series.showName} Sinhala Subtitle SRT`,
              ].map((tag) => (
                <Link
                  key={tag}
                  to="/"
                  search={{ q: tag }}
                  className="px-2.5 py-1 rounded-lg bg-muted/60 hover:bg-muted text-[11px] text-muted-foreground hover:text-foreground border border-border/60 transition"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          </div>

        </>
      )}
    </EpisodeShell>
  );
}

function EpisodeShell({
  children,
  backTo = "/",
  backText = "Home",
}: {
  children: React.ReactNode;
  backTo?: string;
  backText?: string;
}) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar showBack backTo={backTo} backText={backText} />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
