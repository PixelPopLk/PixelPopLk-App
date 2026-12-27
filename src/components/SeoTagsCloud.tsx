import { Link } from "@tanstack/react-router";
import { Tag } from "lucide-react";

export function SeoTagsCloud({
  title,
  year,
  isSeries,
}: {
  title: string;
  year?: string;
  isSeries?: boolean;
}) {
  if (!title) return null;

  const cleanTitle = title.trim();
  const tags = [
    `${cleanTitle} Sinhala Sub`,
    `${cleanTitle} Sinhala Subtitles`,
    `${cleanTitle} Sinhala Subtitle Download`,
    `${cleanTitle} Subtitles SRT`,
    `${cleanTitle} Sinhala Sub File`,
    ...(year
      ? [
          `${cleanTitle} (${year}) Sinhala Sub`,
          `${cleanTitle} ${year} Subtitle Download`,
        ]
      : []),
    ...(isSeries
      ? [
          `${cleanTitle} TV Series Sinhala Sub`,
          `${cleanTitle} All Episodes Sinhala Subtitles`,
        ]
      : [
          `${cleanTitle} Movie Sinhala Subtitle`,
          `Download ${cleanTitle} Sinhala Sub`,
        ]),
  ];

  return (
    <section className="bg-card/40 rounded-3xl border border-border/60 p-4 sm:p-6 space-y-3 min-w-0 w-full">
      <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
        <Tag className="w-3.5 h-3.5 text-primary" /> Popular Searches &amp; Tags
      </h2>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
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
    </section>
  );
}
