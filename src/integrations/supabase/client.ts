import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://gilnzvsnkwrnfbwhobow.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_ZWL-aXdaOXfnYKKaTJO58w_FIya45KL";

export type Subtitle = {
  id: number | string;
  slug?: string | null;
  series_id?: number | null;
  series_slug?: string | null;
  episode_code?: string | null;
  episode_title?: string | null;
  is_indexable?: boolean | null;
  created_at: string;
  updated_at?: string | null;
  title: string;
  download_link?: string;
  telegram_link?: string | null;
  image_url: string;
  genre?: string | null;
  description?: string | null;
  rating?: number | string | null;
  year?: number | string | null;
  season?: number | string | null;
  episode?: number | string | null;
  download_count?: number | null;
  direct_downloads?: number | null;
  telegram_downloads?: number | null;
  metatags?: string | null;
  has_telegram?: boolean | null;
  // Aggregate counts returned by the compact homepage catalogue RPC.
  episode_count?: number | null;
  season_count?: number | null;
};

export type SeriesRecord = {
  id: number;
  slug: string;
  title: string;
  series_key: string;
  year?: number | null;
  poster_url?: string | null;
  backdrop_url?: string | null;
  genre?: string | null;
  rating?: number | string | null;
  overview?: string | null;
  tmdb_id?: number | null;
  created_at: string;
  updated_at: string;
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

export const SUBTITLES_TABLE = "subtitles";
export const SERIES_TABLE = "series";

export const SUBTITLE_COLUMNS =
  "id, slug, series_id, episode_code, episode_title, is_indexable, created_at, updated_at, title, download_link, telegram_link, image_url, genre, description, rating, year, season, episode, download_count, direct_downloads, telegram_downloads, metatags";

export const SAFE_SUBTITLE_COLUMNS =
  "id, slug, series_id, episode_code, episode_title, is_indexable, created_at, updated_at, title, image_url, genre, description, rating, year, season, episode, download_count, metatags, has_telegram";

export const LIST_SUBTITLE_COLUMNS =
  "id, slug, series_id, episode_code, episode_title, created_at, updated_at, title, image_url, genre, rating, year, season, episode, download_count, has_telegram";

// 🟢 Download analytics — route through the server because the database
// intentionally grants log_subtitle_download only to service_role.
export function logDownload(
  subtitleId: number | string | null | undefined,
  variant: string = "direct",
) {
  if (subtitleId == null) return;
  const idNum =
    typeof subtitleId === "number" ? subtitleId : Number(subtitleId);
  if (!Number.isInteger(idNum) || idNum < 1) return;

  const normalizedVariant = variant === "telegram" ? "telegram" : "direct";

  void fetch("/api/log-download", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      subtitleId: idNum,
      variant: normalizedVariant,
    }),
  })
    .then((response) => {
      if (!response.ok) {
        console.warn("logDownload failed:", response.status);
      }
    })
    .catch((error) => {
      console.warn("logDownload request failed:", error);
    });
}
