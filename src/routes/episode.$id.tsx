import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { buildEpisodeSemanticSlug, withSinhalaSubSuffix } from "@/lib/subtitles";

type ResolvedRoute = {
  kind?: "movie" | "episode";
  slug?: string | null;
  episode_code?: string | null;
  series_slug?: string | null;
};

export const Route = createFileRoute("/episode/$id")({
  loader: async ({ params: { id } }) => {
    if (!/^\d+$/.test(id)) throw notFound();
    const numericId = Number(id);
    if (!Number.isSafeInteger(numericId) || numericId <= 0) throw notFound();

    const { data, error } = await supabase.rpc("resolve_legacy_route", {
      p_id: numericId,
    });

    if (error) throw error;
    const resolved = data as ResolvedRoute | null;
    if (!resolved) throw notFound();

    if (resolved.kind === "episode" && resolved.series_slug && resolved.episode_code) {
      const match = resolved.episode_code.match(/^s(\\d{1,2})e(\\d{1,3})$/i);
      if (!match) throw notFound();
      throw redirect({
        to: "/$slug",
        params: {
          slug: buildEpisodeSemanticSlug(resolved.series_slug, Number(match[1]), Number(match[2])),
        },
        statusCode: 301,
      });
    }

    if (resolved.slug) {
      throw redirect({
        to: "/movies/$slug",
        params: { slug: withSinhalaSubSuffix(resolved.slug) },
        statusCode: 301,
      });
    }

    throw notFound();
  },
  component: () => null,
});
