import { useState } from "react";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { Calendar, Film, Star, ChevronRight, Home, ShieldAlert, FileCheck2, Clock } from "lucide-react";
import { supabase, type Subtitle } from "@/integrations/supabase/client";
import { formatDate, formatRating, genreBadgeClass, optimizePosterUrl, splitGenres, stripSinhalaSubSuffix, withSinhalaSubSuffix } from "@/lib/subtitles";
import { buildBreadcrumbSchema, buildSeoDescription, shareImageUrl, SITE_URL } from "@/lib/seo";
import { Navbar } from "@/components/Navbar";
import { DownloadButton } from "@/components/InstantDownloadButton";
import { AdvertisingPromotion } from "@/components/AdvertisingPromotion";
import { DmcaModal } from "@/components/DmcaModal";
import { ShareBar } from "@/components/ShareBar";
import { RelatedGrid, type RelatedEntry } from "@/components/RelatedGrid";
import { SeoTagsCloud } from "@/components/SeoTagsCloud";
import { CommentsSection } from "@/components/CommentsSection";
import { Footer } from "@/components/Footer";

type MoviePagePayload = {
  movie: Subtitle;
  related: RelatedEntry[];
};

async function fetchMovieBySlug(rawSlug: string): Promise<MoviePagePayload> {
  if (!rawSlug || !/^[a-z0-9-]+$/i.test(rawSlug)) throw notFound();
  const baseSlug = stripSinhalaSubSuffix(rawSlug);
  const canonicalSlug = withSinhalaSubSuffix(baseSlug);

  if (rawSlug !== canonicalSlug) {
    throw redirect({
      to: "/movies/$slug",
      params: { slug: canonicalSlug },
      statusCode: 301,
    });
  }

  const { data, error } = await supabase.rpc("get_movie_page_data", {
    p_slug: baseSlug,
  });

  if (error) throw new Error(`Failed to load movie: ${error.message}`);
  if (!data || typeof data !== "object" || !(data as any).movie) {
    throw notFound();
  }

  return data as MoviePagePayload;
}

export const Route = createFileRoute("/movies/$slug")({
  loader: async ({ params: { slug } }) => fetchMovieBySlug(slug),
  staleTime: 60 * 60 * 1000,
  head: ({ loaderData }) => {
    const movie = loaderData?.movie;
    if (!movie) {
      return {
        meta: [{ title: "Movie Not Found — PixelPopLK" }, { name: "robots", content: "noindex" }],
      };
    }

    const year =
      movie.year != null && movie.year !== ""
        ? String(movie.year)
        : new Date(movie.created_at).getFullYear().toString();
    const titleText = `${movie.title} Sinhala Subtitle | ${movie.title} සිංහල උපසිරැසි | PixelPopLK`;
    const descText = buildSeoDescription({
      metatags: movie.metatags,
      description: movie.description,
      title: movie.title,
      year,
      genres: splitGenres(movie.genre),
      kind: "movie",
    });
    const canonicalUrl = `${SITE_URL}/movies/${withSinhalaSubSuffix(movie.slug || "")}`;
    const imageUrl = shareImageUrl(movie.image_url);

    return {
      meta: [
        { title: titleText },
        { name: "description", content: descText },
        { name: "robots", content: "index, follow" },
        { property: "og:title", content: titleText },
        { property: "og:description", content: descText },
        { property: "og:type", content: "video.movie" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "PixelPopLK" },
        { property: "og:locale", content: "si_LK" },
        { property: "og:image", content: imageUrl },
        { property: "og:image:alt", content: `${movie.title} (${year}) poster` },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: titleText },
        { name: "twitter:description", content: descText },
        { name: "twitter:image", content: imageUrl },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
    };
  },
  component: MovieDetailPage,
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center bg-background">
      <div>
        <h1 className="text-2xl font-bold">Movie subtitle not found</h1>
        <Link to="/movies" className="mt-4 inline-block text-primary hover:underline">
          ← Browse all movies
        </Link>
      </div>
    </div>
  ),
});

function MovieDetailPage() {
  const { movie, related } = Route.useLoaderData();
  const [dmcaOpen, setDmcaOpen] = useState(false);

  const year =
    movie.year != null && movie.year !== ""
      ? String(movie.year)
      : new Date(movie.created_at).getFullYear().toString();
  const genres = splitGenres(movie.genre);
  const rating = formatRating(movie.rating);
  const canonicalUrl = `${SITE_URL}/movies/${movie.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "Movies", url: `${SITE_URL}/movies` },
        { name: movie.title, url: canonicalUrl },
      ]),
      {
        "@type": "Movie",
        "@id": `${canonicalUrl}#movie`,
        name: movie.title,
        url: canonicalUrl,
        image: shareImageUrl(movie.image_url),
        datePublished: year,
        genre: genres,
        description: buildSeoDescription({
          description: movie.description,
          title: movie.title,
          year,
          genres,
          kind: "movie",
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

      <Navbar showBack backTo="/movies" backText="Movies" />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground overflow-x-auto scrollbar-hide py-1">
          <Link to="/" className="hover:text-foreground transition flex items-center gap-1 shrink-0">
            <Home className="w-3.5 h-3.5" /> Home
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <Link to="/movies" className="hover:text-foreground transition shrink-0">
            Movies
          </Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <span className="text-foreground font-semibold truncate">{movie.title}</span>
        </nav>

        {/* Cinematic Detail Card */}
        <article className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-card">
          {movie.image_url && (
            <div className="pointer-events-none absolute inset-0 opacity-[0.04] dark:opacity-[0.12]">
              <img
                src={optimizePosterUrl(movie.image_url, 185)}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover blur-3xl scale-125 brightness-[0.55] saturate-150"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-card/55 via-card/90 to-card" />
            </div>
          )}

          <div className="relative grid md:grid-cols-[300px_1fr] gap-6 sm:gap-8 p-5 sm:p-8">
            {/* Poster */}
            <div className="min-w-0">
              <div className="relative aspect-[2/3] rounded-2xl overflow-hidden border border-border shadow-card bg-muted max-w-[240px] sm:max-w-[280px] md:max-w-none mx-auto">
                {movie.image_url ? (
                  <img
                    src={optimizePosterUrl(movie.image_url, 500)}
                    alt={`${movie.title} (${year}) Sinhala Subtitle`}
                    fetchPriority="high"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full grid place-items-center text-muted-foreground">
                    <Film className="w-16 h-16" />
                  </div>
                )}
              </div>
            </div>

            {/* Content & Actions */}
            <div className="min-w-0 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/15 text-primary text-xs font-semibold uppercase tracking-wide">
                    <Film className="w-3 h-3" /> Movie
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
                  {movie.title} Sinhala Subtitles
                </h1>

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
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="w-3.5 h-3.5" /> {formatDate(movie.updated_at || movie.created_at)}
                  </span>
                </div>

                {movie.description && (
                  <div className="mt-6">
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary mb-2">
                      Overview
                    </h2>
                    <p className="text-[15px] leading-relaxed text-foreground/85 whitespace-pre-line break-words text-justify [text-align-last:left]">
                      {movie.description}
                    </p>
                  </div>
                )}

                {/* Instant Download & Telegram Actions */}
                <div className="mt-7 grid sm:grid-cols-2 gap-4" data-download-zone="true">
                  <div className="min-w-0 space-y-2">
                    <DownloadButton
                      subtitleId={movie.id}
                      title={movie.title}
                      label="Download Subtitle (.zip)"
                      variant="direct"
                    />
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      🔴 මෙම රතු බටනය ඔබලා සිංහල උපසිරැසිය බාගත කරගන්න.
                    </p>
                  </div>
                  {Boolean(movie.has_telegram) && (
                    <div className="min-w-0 space-y-2">
                      <DownloadButton
                        subtitleId={movie.id}
                        title={movie.title}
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

                <div className="mt-4 flex items-center justify-between flex-wrap gap-2 text-[11px] text-muted-foreground pt-3 border-t border-border/50">
                  <span>
                    Sync off?{" "}
                    <Link to="/tools/subtitle-sync" className="text-primary font-semibold hover:underline">
                      Fix timing with our free Sync Tool →
                    </Link>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDmcaOpen(true)}
                    className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>DMCA</span>
                  </button>
                </div>

                <AdvertisingPromotion />
              </div>

              <ShareBar
                title={movie.title}
                poster={movie.image_url}
                year={year}
                rating={rating}
                genres={genres}
                kind="movie"
              />
            </div>
          </div>
        </article>

        <RelatedGrid kind="movie" items={related} genres={genres} />

        <SeoTagsCloud title={movie.title} year={year} isSeries={false} />

        <CommentsSection commentTargetId={String(movie.id)} />
      </main>

      <DmcaModal isOpen={dmcaOpen} onClose={() => setDmcaOpen(false)} initialTitle={movie.title} />
      <Footer />
    </div>
  );
}
