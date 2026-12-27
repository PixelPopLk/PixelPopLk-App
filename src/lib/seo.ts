export const SITE_URL = "https://pixelpoplk.pages.dev";
export const DEFAULT_SHARE_IMAGE = `${SITE_URL}/og-banner.png`;

type SeoDescriptionInput = {
  metatags?: string | null;
  description?: string | null;
  title: string;
  year?: string | number | null;
  genres?: string[];
  kind: "movie" | "series" | "episode";
  showName?: string;
  season?: string | number | null;
  episode?: string | number | null;
  episodeTitle?: string;
};

const MAX_DESCRIPTION_LENGTH = 160;

function truncateDescription(value: string) {
  if (value.length <= MAX_DESCRIPTION_LENGTH) return value;
  const truncated = value.slice(0, MAX_DESCRIPTION_LENGTH - 1);
  const lastSpace = truncated.lastIndexOf(" ");
  return `${(lastSpace > 80 ? truncated.slice(0, lastSpace) : truncated).trim()}…`;
}

export function buildSeoDescription(input: SeoDescriptionInput) {
  const name = input.kind === "episode" ? (input.showName || input.title) : input.title;
  const yearSuffix = input.year ? ` (${input.year})` : "";
  const genreText = input.genres && input.genres.length > 0 ? ` [${input.genres.slice(0, 2).join(", ")}]` : "";
  const cleanSnippet = (input.description ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (input.kind === "episode") {
    const code = `S${String(input.season ?? 1).padStart(2, "0")}E${String(input.episode ?? 1).padStart(2, "0")}`;
    const epPart = input.episodeTitle ? ` - ${input.episodeTitle}` : "";
    const base = `Download ${name} ${code}${epPart} Sinhala Subtitles (.srt/.zip) on PixelPopLK.`;
    return truncateDescription(
      cleanSnippet ? `${base} ${cleanSnippet}` : `${base}${genreText} සිංහල උපසිරැසි නොමිලේ බාගත කරගන්න.`,
    );
  }

  if (input.kind === "series") {
    const base = `Download ${name}${yearSuffix} Sinhala Subtitles (All Seasons & Episodes)${genreText} on PixelPopLK.`;
    return truncateDescription(
      cleanSnippet ? `${base} ${cleanSnippet}` : `${base} සිංහල උපසිරැසි සමඟ නොමිලේ බලන්න.`,
    );
  }

  const base = `Download ${name}${yearSuffix} Sinhala Subtitle (.srt/.zip)${genreText} on PixelPopLK.`;
  return truncateDescription(
    cleanSnippet ? `${base} ${cleanSnippet}` : `${base} සිංහල උපසිරැසි නොමිලේ බාගත කරගන්න.`,
  );
}

export function shareImageUrl(imageUrl?: string | null) {
  return imageUrl?.trim() || DEFAULT_SHARE_IMAGE;
}

export function buildBreadcrumbSchema(items: Array<{ name: string; url: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
