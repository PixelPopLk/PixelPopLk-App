import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { withSinhalaSubSuffix } from "@/lib/subtitles";

type ResolvedRoute = {
  kind?: "movie" | "episode";
  slug?: string | null;
  episode_code?: string | null;
  series_slug?: string | null;
};

export const Route = createFileRoute("/content/$id")({
  loader: async ({ params: { id } }) => {
    // Support legacy slug-based /content/<series-slug> URLs introduced before
    // semantic /tv-series/* routes by redirecting them to the canonical page.
    if (!/^\d+$/.test(id)) {
      const slug = id.trim();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) throw notFound();

      const { data: seriesRecord, error: seriesError } = await supabase
        .from("series")
        .select("slug")
        .eq("slug", slug)
        .maybeSingle();

      if (seriesError) throw seriesError;
      if (!seriesRecord?.slug) throw notFound();

      throw redirect({
        to: "/tv-series/$slug",
        params: { slug: withSinhalaSubSuffix(seriesRecord.slug) },
        statusCode: 301,
      });
    }

    const numericId = Number(id);
    if (!Number.isSafeInteger(numericId) || numericId <= 0) throw notFound();

    const { data, error } = await supabase.rpc("resolve_legacy_route", {
      p_id: numericId,
    });

    if (error) throw error;
    const resolved = data as ResolvedRoute | null;
    if (!resolved) throw notFound();

    if (resolved.kind === "episode" && resolved.series_slug) {
      throw redirect({
        to: "/tv-series/$slug",
        params: { slug: withSinhalaSubSuffix(resolved.series_slug) },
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
