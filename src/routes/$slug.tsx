import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { EpisodeDetailView, type EpisodePagePayload } from "@/routes/tv-series/$slug/$ep";
import { buildEpisodeSemanticSlug, buildEpisodeSemanticPath, splitGenres } from "@/lib/subtitles";
import { buildSeoDescription, shareImageUrl, SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/$slug")({
  loader: async ({ params: { slug } }): Promise<EpisodePagePayload> => {
    const match = slug.match(/^(.+)-s(\d{2})-e(\d{2,3})-sinhala-sub$/i);
    if (!match) throw notFound();
    const seriesSlug = match[1].toLowerCase();
    const season = Number(match[2]);
    const episode = Number(match[3]);
    const episodeCode = `s${String(season).padStart(2, "0")}e${String(episode).padStart(2, "0")}`;
    const { data, error } = await supabase.rpc("get_episode_page_data", {
      p_series_slug: seriesSlug,
      p_ep_code: episodeCode,
    });
    if (error) throw new Error(`Failed to load episode: ${error.message}`);
    if (!data || typeof data !== "object") throw notFound();
    const candidate = data as Partial<EpisodePagePayload>;
    if (!candidate.episode || !candidate.series) throw notFound();

    const payload = candidate as EpisodePagePayload;
    const canonicalSlug = buildEpisodeSemanticSlug(payload.series.slug, payload.episode.season_num, payload.episode.episode_num);
    if (slug !== canonicalSlug) throw redirect({ to: "/$slug", params: { slug: canonicalSlug }, statusCode: 301 });
    return payload;
  },
  staleTime: 60 * 60 * 1000,
  head: ({ loaderData }) => {
    const series = loaderData?.series;
    const episode = loaderData?.episode;
    if (!series || !episode) return { meta: [{ title: "Episode Not Found — PixelPopLK" }, { name: "robots", content: "noindex" }] };
    const code = `S${String(episode.season_num).padStart(2, "0")}E${String(episode.episode_num).padStart(2, "0")}`;
    const title = `${series.title} ${code} Sinhala Subtitle | ${series.title} සිංහල උපසිරැසි | PixelPopLK`;
    const description = buildSeoDescription({
      metatags: episode.metatags, description: episode.description, title: episode.title,
      genres: splitGenres(episode.genre || series.genre), kind: "episode", showName: series.title,
      season: episode.season_num, episode: episode.episode_num, episodeTitle: episode.episode_title || undefined,
    });
    const canonical = `${SITE_URL}${buildEpisodeSemanticPath(series.slug, episode.season_num, episode.episode_num)}`;
    const image = shareImageUrl(episode.image_url || series.poster_url);
    return {
      meta: [
        { title }, { name: "description", content: description },
        { name: "robots", content: episode.is_indexable === false ? "noindex, follow" : "index, follow" },
        { property: "og:title", content: title }, { property: "og:description", content: description },
        { property: "og:type", content: "video.episode" }, { property: "og:url", content: canonical },
        { property: "og:site_name", content: "PixelPopLK" }, { property: "og:locale", content: "si_LK" },
        { property: "og:image", content: image }, { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title }, { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: canonical }],
    };
  },
  component: EpisodeSemanticPage,
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6 text-center bg-background">
      <div>
        <h1 className="text-2xl font-bold">Episode subtitle not found</h1>
        <a href="/tv-series" className="mt-4 inline-block text-primary hover:underline">← Browse all TV series</a>
      </div>
    </div>
  ),
});

function EpisodeSemanticPage() {
  const payload = Route.useLoaderData();
  return <EpisodeDetailView payload={payload} />;
}
