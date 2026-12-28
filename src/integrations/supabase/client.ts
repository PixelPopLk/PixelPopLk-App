import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://gilnzvsnkwrnfbwhobow.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_ZWL-aXdaOXfnYKKaTJO58w_FIya45KL";

export type Subtitle = {
  id: number | string;
  created_at: string;
  updated_at?: string | null;
  title: string;
  download_link: string;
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
  // Slugs returned by compact catalogue RPCs identify series without
  // colliding with numeric IDs from the subtitles table.
  slug?: string | null;
  series_slug?: string | null;
  // Aggregate counts returned by the compact homepage catalogue RPC.
  episode_count?: number | null;
  season_count?: number | null;
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }, // 🟢 Admin Dashboard එකෙන් Logout නොවී රැඳී සිටීමට persistSession සක්‍රීය කර ඇත
});

export const SUBTITLES_TABLE = "subtitles";

// 🟢 අලුත් direct_downloads සහ telegram_downloads columns මෙයට ඇතුළත් කර ඇත
export const SUBTITLE_COLUMNS =
  "id, created_at, updated_at, title, download_link, telegram_link, image_url, genre, description, rating, year, season, episode, download_count, direct_downloads, telegram_downloads";

// 🟢 Public catalogue reads contain metadata only; download URLs/arrays are fetched by the gated server flow.
export const SAFE_SUBTITLE_COLUMNS =
  "id, created_at, updated_at, title, image_url, genre, description, rating, year, season, episode, download_count, metatags, has_telegram";

// 🟢 Lightweight columns for grid/list views (omits heavy description & metatags to save Supabase egress)
export const LIST_SUBTITLE_COLUMNS =
  "id, created_at, updated_at, title, image_url, genre, rating, year, season, episode, download_count, has_telegram";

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
