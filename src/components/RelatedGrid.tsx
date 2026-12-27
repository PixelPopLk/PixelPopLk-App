import { Link } from "@tanstack/react-router";
import { Film, Tv, Star, Sparkles, Tag } from "lucide-react";
import { formatGenre, genreBadgeClass, optimizePosterUrl, withSinhalaSubSuffix } from "@/lib/subtitles";

export type RelatedEntry = {
  id: number | string;
  slug: string;
  title: string;
  year?: number | string | null;
  image_url?: string | null;
  genre?: string | null;
  rating?: number | string | null;
};

export function RelatedGrid({
  kind,
  items,
  genres,
}: {
  kind: "movie" | "series";
  items: RelatedEntry[];
  genres: string[];
}) {
  if (items.length === 0 && genres.length === 0) return null;

  return (
    <section className="space-y-6">
      {items.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              Related {kind === "series" ? "TV Series" : "Movies"}
            </h2>
            <Link
              to={kind === "series" ? "/tv-series" : "/movies"}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Browse All →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3.5">
            {items.map((item) => {
              const routeSlug = withSinhalaSubSuffix(item.slug);
              const href = kind === "series" ? `/tv-series/${routeSlug}` : `/movies/${routeSlug}`;
              return (
                <Link
                  key={String(item.id)}
                  to={href as any}
                  className="group flex flex-col bg-card-elevated rounded-2xl overflow-hidden border border-border/80 hover:border-primary/50 transition shadow-card hover:shadow-glow hover:-translate-y-0.5"
                >
                  <div className="relative aspect-[2/3] bg-muted overflow-hidden">
                    {item.image_url ? (
                      <img
                        src={optimizePosterUrl(item.image_url, 342)}
                        alt={`${item.title} Sinhala Subtitle`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full grid place-items-center text-muted-foreground">
                        {kind === "series" ? <Tv className="w-8 h-8" /> : <Film className="w-8 h-8" />}
                      </div>
                    )}
                    {item.rating && (
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/75 text-amber-300 text-[10px] font-bold">
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        {Number(item.rating).toFixed(1)}
                      </span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <h3 className="text-xs font-semibold line-clamp-2 group-hover:text-primary transition">
                      {item.title}
                    </h3>
                    {item.year && (
                      <p className="text-[10px] text-muted-foreground mt-0.5">{item.year}</p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {genres.length > 0 && (
        <div className="bg-card/50 rounded-2xl border border-border/70 p-4 sm:p-5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 mr-2">
            <Tag className="w-3.5 h-3.5 text-primary" /> Explore Genres:
          </span>
          {genres.map((g) => {
            const formatted = formatGenre(g);
            return (
              <Link
                key={g}
                to="/genres/$genre"
                params={{ genre: g.toLowerCase().trim().replace(/\s+/g, "-") }}
                className={`px-3 py-1 rounded-full border text-[11px] font-bold uppercase tracking-wide transition hover:scale-105 ${genreBadgeClass(
                  g.toLowerCase(),
                )}`}
              >
                {formatted} Subtitles
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
