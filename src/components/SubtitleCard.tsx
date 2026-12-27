import { Link } from "@tanstack/react-router";
import { Film, Tv, Star, Bookmark, BookmarkCheck } from "lucide-react";
import {
  formatDate,
  getItemHref,
  itemDate,
  itemGenres,
  itemPoster,
  itemTitle,
  optimizePosterUrl,
  type GridItem,
} from "@/lib/subtitles";

function getCardYear(item: GridItem): number | null {
  if (item.kind === "movie") {
    const y = item.sub?.year;
    if (y !== undefined && y !== null && String(y).trim() !== "") return parseInt(String(y), 10);
    return item.sub?.created_at ? new Date(item.sub.created_at).getFullYear() : null;
  }
  const ep = item.episodes?.[0];
  if (ep?.year !== undefined && ep?.year !== null && String(ep.year).trim() !== "") return parseInt(String(ep.year), 10);
  return item.latestDate ? new Date(item.latestDate).getFullYear() : null;
}

function getCardRating(item: GridItem): number | null {
  const raw = item.kind === "movie" ? item.sub?.rating : item.episodes?.[0]?.rating;
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const n = typeof raw === "number" ? raw : parseFloat(String(raw));
  return Number.isNaN(n) ? null : n;
}

export function SubtitleCard({
  item,
  index = 0,
  isSaved = false,
  onToggleSaved,
  onItemOpen,
}: {
  item: GridItem;
  index?: number;
  isSaved?: boolean;
  onToggleSaved?: (id: string) => void;
  onItemOpen?: (id: string) => void;
}) {
  const tv = item.kind === "series";
  const title = itemTitle(item);
  const poster = itemPoster(item);
  const seasonCount = tv ? item.seasonCount : 0;
  const rating = getCardRating(item);
  const year = getCardYear(item);
  const primaryGenre = itemGenres(item)[0];
  const href = getItemHref(item);

  return (
    <div
      className="h-full relative group/card"
      style={{
        animation: `fadeInUp 0.3s ease forwards`,
        animationDelay: `${Math.min(index * 0.02, 0.25)}s`,
      }}
    >
      <Link
        to={href as any}
        onClick={() => onItemOpen?.(String(item.id))}
        className="group flex flex-col h-full text-left bg-card-elevated rounded-2xl overflow-hidden border border-border/80 hover:border-primary/60 transition-all duration-300 shadow-card hover:shadow-glow hover:-translate-y-1 w-full cursor-pointer"
        title={`${title} Sinhala Subtitle`}
      >
        <div className="relative aspect-[2/3] w-full bg-muted overflow-hidden shrink-0">
          {poster ? (
            <img
              src={optimizePosterUrl(poster, 342)}
              srcSet={`${optimizePosterUrl(poster, 185)} 185w, ${optimizePosterUrl(poster, 342)} 342w`}
              sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 220px"
              alt={`${title} Sinhala Subtitle`}
              width={300}
              height={450}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          ) : (
            <div className="w-full h-full grid place-items-center text-muted-foreground">
              {tv ? <Tv className="w-10 h-10" /> : <Film className="w-10 h-10" />}
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/90 via-black/40 to-transparent pointer-events-none" />

          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 text-white backdrop-blur-md border border-white/10 text-[10px] font-semibold uppercase tracking-wide">
              {tv ? <Tv className="w-3 h-3 text-cyan-400" /> : <Film className="w-3 h-3 text-primary" />}
              {tv ? "Series" : "Movie"}
            </span>
          </div>

          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
            {rating !== null ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/75 text-amber-300 backdrop-blur-md border border-amber-400/20 text-[10px] font-bold">
                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                {rating.toFixed(1)}
              </span>
            ) : (
              <span />
            )}

            {tv && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/95 text-primary-foreground text-[10px] font-bold uppercase tracking-wide shadow-sm">
                {seasonCount}S · {item.episodeCount}EP
              </span>
            )}
          </div>
        </div>

        <div className="p-3 flex flex-col flex-1 justify-between gap-1.5">
          <div className="h-[2.65rem] overflow-hidden">
            <h3 className="text-sm font-semibold line-clamp-2 leading-snug group-hover:text-primary transition-colors" title={title}>
              {title}
            </h3>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground shrink-0">
            <span className="truncate">{year ?? formatDate(itemDate(item))}</span>
            {primaryGenre && (
              <span className="px-1.5 py-0.5 rounded bg-muted/80 text-[10px] font-medium truncate max-w-[90px]">
                {primaryGenre}
              </span>
            )}
          </div>
        </div>
      </Link>

      {onToggleSaved && (
        <button
          type="button"
          onClick={() => onToggleSaved(String(item.id))}
          aria-label={isSaved ? `Remove ${title} from saved subtitles` : `Save ${title} for later`}
          aria-pressed={isSaved}
          className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-black/65 text-white backdrop-blur-md border border-white/15 grid place-items-center hover:text-primary hover:border-primary/60 hover:bg-black/85 transition cursor-pointer"
        >
          {isSaved ? <BookmarkCheck className="w-4 h-4 text-primary" /> : <Bookmark className="w-4 h-4" />}
        </button>
      )}
    </div>
  );
}
