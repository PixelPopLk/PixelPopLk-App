import type { Subtitle } from "@/integrations/supabase/client";

export type EpisodeInfo = { season: number; episode: number; episodeTitle?: string };
export type ParsedTitle = { showName: string; episode?: EpisodeInfo };

export function cleanShowName(raw: string) {
  return raw
    .replace(/[._]+/g, " ")
    .replace(/\s+-\s+$/, "")
    .replace(/[\s-:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseTitle(title: string): ParsedTitle {
  if (!title) return { showName: "" };

  let m = title.match(/^(.*?)[\s._-]*[Ss](\d{1,2})[\s._-]*[Ee](\d{1,3})(?:[\s._-]+(.+))?$/);
  if (m) return { showName: cleanShowName(m[1]), episode: { season: +m[2], episode: +m[3], episodeTitle: m[4]?.trim() } };

  m = title.match(/^(.*?)[\s._-]+Season[\s._-]?(\d{1,2})[\s._-]+Episode[\s._-]?(\d{1,3})(?:[\s._-]+(.+))?$/i);
  if (m) return { showName: cleanShowName(m[1]), episode: { season: +m[2], episode: +m[3], episodeTitle: m[4]?.trim() } };

  m = title.match(/^(.*?)[\s._-]+(\d{1,2})x(\d{1,3})(?:[\s._-]+(.+))?$/);
  if (m) return { showName: cleanShowName(m[1]), episode: { season: +m[2], episode: +m[3], episodeTitle: m[4]?.trim() } };

  m = title.match(/^(.*?)[\s._-]+(?:Episode|Epi|Ep)[\s._-]?(\d{1,3})(?:[\s._-]+(.+))?$/i);
  if (m) return { showName: cleanShowName(m[1]), episode: { season: 1, episode: +m[2], episodeTitle: m[3]?.trim() } };

  return { showName: title.trim() };
}

export function slugifyTitle(title: string, year?: number | string | null): string {
  let clean = (title || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!clean) clean = "subtitle";
  const y = year != null ? String(year).trim() : "";
  if (/^\d{4}$/.test(y) && !clean.endsWith(y)) {
    clean = `${clean}-${y}`;
  }
  return clean;
}

export type SeriesEpisode = Subtitle & { season: number; episode: number; epTitle?: string };

export type GridItem =
  | { kind: "movie"; key: string; id: Subtitle["id"]; slug: string; sub: Subtitle }
  | {
      kind: "series";
      key: string;
      id: Subtitle["id"]; // canonical episode ID used by saved/recent lists
      slug: string; // semantic slug for /tv-series/<slug>-sinhala-subtitles
      routeId: string; // collision-safe series slug used in legacy /content/$id URLs
      showName: string;
      poster: string;
      latestDate: string;
      episodes: SeriesEpisode[];
      episodeCount: number;
      seasonCount: number;
    };

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : parseInt(String(v), 10);
  return Number.isNaN(n) ? null : n;
}

function isSeriesRow(s: Subtitle): EpisodeInfo | null {
  if (s.series_id != null || s.series_slug) {
    const sNum = num(s.season) ?? 1;
    const eNum = num(s.episode) ?? 1;
    return { season: sNum, episode: eNum, episodeTitle: s.episode_title ?? undefined };
  }
  const sNum = num(s.season);
  const eNum = num(s.episode);
  if (sNum != null && eNum != null) return { season: sNum, episode: eNum, episodeTitle: s.episode_title ?? undefined };

  const g = (s.genre ?? "").toLowerCase();
  if (g.split(/[,/|]/).map((x) => x.trim()).includes("movie")) return null;

  const p = parseTitle(s.title ?? "");
  return p.episode ?? null;
}

export function buildGridItems(subs: Subtitle[]): GridItem[] {
  const groups = new Map<string, SeriesEpisode[]>();
  const movies: Subtitle[] = [];

  for (const s of subs) {
    const ep = isSeriesRow(s);
    if (ep) {
      const key = (s.series_slug || parseTitle(s.title).showName).toLowerCase();
      const list = groups.get(key) ?? [];
      list.push({ ...s, season: ep.season, episode: ep.episode, epTitle: s.episode_title || ep.episodeTitle });
      groups.set(key, list);
    } else {
      movies.push(s);
    }
  }

  const seriesItems: GridItem[] = Array.from(groups.entries()).map(([key, eps]) => {
    const sorted = [...eps].sort((a, b) => a.season - b.season || a.episode - b.episode);
    const latest = [...eps].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))[0];
    const canonical = sorted.find((e) => e.season === 1 && e.episode === 1) ?? sorted[0];
    const showName = cleanShowName(parseTitle(latest.title).showName);
    // Compact catalogue RPC rows carry a series slug. Keep the canonical
    // episode ID for saved/recent lists, but use the slug for navigation.
    const explicitSeriesSlug = eps.find((episode) => episode.series_slug?.trim())?.series_slug;
    const seriesSlug = explicitSeriesSlug || latest.slug || slugifyTitle(showName, latest.year);
    return {
      kind: "series",
      key: `series:${key}`,
      id: canonical.id,
      slug: seriesSlug,
      routeId: explicitSeriesSlug || String(canonical.id),
      showName,
      poster: latest.image_url,
      latestDate: latest.created_at,
      episodes: sorted,
      episodeCount: Number(latest.episode_count ?? sorted.length),
      seasonCount: Number(latest.season_count ?? new Set(sorted.map((episode) => episode.season)).size),
    };
  });

  const movieItems: GridItem[] = movies.map((s) => ({
    kind: "movie",
    key: `movie:${s.id}`,
    id: s.id,
    slug: s.slug || slugifyTitle(s.title, s.year),
    sub: s,
  }));

  return [...seriesItems, ...movieItems].sort((a, b) => {
    const da = a.kind === "movie" ? a.sub.created_at : a.latestDate;
    const db = b.kind === "movie" ? b.sub.created_at : b.latestDate;
    return +new Date(db) - +new Date(da);
  });
}

export const SINHALA_SUB_SUFFIX = "-sinhala-subtitles";

export function withSinhalaSubSuffix(slug: string): string {
  const clean = slug.toLowerCase().trim();
  return clean.endsWith(SINHALA_SUB_SUFFIX) ? clean : `${clean}${SINHALA_SUB_SUFFIX}`;
}

export function stripSinhalaSubSuffix(slug: string): string {
  const clean = slug.toLowerCase().trim();
  return clean.endsWith(SINHALA_SUB_SUFFIX)
    ? clean.slice(0, -SINHALA_SUB_SUFFIX.length)
    : clean;
}

export function getItemHref(it: GridItem): string {
  return it.kind === "movie"
    ? `/movies/${withSinhalaSubSuffix(it.slug)}`
    : `/tv-series/${withSinhalaSubSuffix(it.slug)}`;
}

export function itemTitle(it: GridItem) {
  return it.kind === "movie" ? it.sub.title : it.showName;
}

export function itemRouteId(it: GridItem): string {
  return it.kind === "series" ? it.routeId : String(it.id);
}

export function itemPoster(it: GridItem) {
  return it.kind === "movie" ? it.sub.image_url : it.poster;
}

export function optimizePosterUrl(url: string, width: 185 | 342 | 500 | 780 | 1280): string {
  if (!url) return url;
  return url.replace(
    /https:\/\/image\.tmdb\.org\/t\/p\/(?:w92|w154|w185|w342|w500|w780|w1280|original)(?=\/)/,
    `https://image.tmdb.org/t/p/w${width}`,
  );
}

export function itemDate(it: GridItem) {
  return it.kind === "movie" ? it.sub.created_at : it.latestDate;
}

export function splitGenres(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,/|]/)) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

export function formatGenre(genre: string): string {
  if (!genre) return "";
  const g = genre.trim().toLowerCase();
  if (g === "sci-fi" || g === "scifi" || g === "sci fi") return "Sci-Fi";
  if (g === "tv series" || g === "tv-series") return "TV Series";

  return g
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("-")
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function itemGenres(it: GridItem): string[] {
  const raw = it.kind === "movie" ? [it.sub.genre] : it.episodes.map((e) => e.genre);
  const allGenres = raw.flatMap((g) => splitGenres(g)).map((g) => g.trim());

  const uniqueSet = new Set<string>();
  allGenres.forEach((g) => {
    if (g) uniqueSet.add(formatGenre(g));
  });
  return Array.from(uniqueSet);
}

export function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

export function formatRating(r: number | string | null | undefined) {
  if (r == null || r === "") return null;
  const n = typeof r === "number" ? r : parseFloat(String(r));
  if (Number.isNaN(n)) return String(r);
  return n.toFixed(1);
}

const GENRE_PALETTE = [
  "bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/25",
  "bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/25",
  "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
  "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/25",
  "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25",
  "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
  "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/25",
  "bg-pink-500/12 text-pink-700 dark:text-pink-300 border-pink-500/25",
  "bg-lime-500/12 text-lime-700 dark:text-lime-300 border-lime-500/25",
];

export function genreBadgeClass(g: string) {
  let h = 0;
  for (let i = 0; i < g.length; i++) h = (h * 31 + g.charCodeAt(i)) >>> 0;
  return GENRE_PALETTE[h % GENRE_PALETTE.length];
}

/** Canonical root-level URL for an individual series episode. */
export function buildEpisodeSemanticSlug(seriesSlug: string, season: number, episode: number): string {
  const base = stripSinhalaSubSuffix(seriesSlug).replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return `${base}-s${String(season).padStart(2, "0")}-e${String(episode).padStart(2, "0")}-sinhala-sub`;
}

export function buildEpisodeSemanticPath(seriesSlug: string, season: number, episode: number): string {
  return `/${buildEpisodeSemanticSlug(seriesSlug, season, episode)}`;
}
