import { useState } from "react";
import { Share2, Sparkles, Check } from "lucide-react";
import { ShareCardModal } from "@/components/ShareCardModal";
import { FacebookIcon, TelegramIcon } from "@/components/SocialIcons";

export function ShareBar({
  title,
  poster,
  year,
  rating,
  genres = [],
  kind = "movie",
}: {
  title: string;
  poster?: string;
  year?: string | null;
  rating?: string | null;
  genres?: string[];
  kind?: "movie" | "series";
}) {
  const [copied, setCopied] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);

  const handleCopy = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareUrl =
    typeof window !== "undefined" ? encodeURIComponent(window.location.href) : "";
  const shareText = encodeURIComponent(`${title} Sinhala Subtitle | PixelPopLK`);

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-2 pt-4 border-t border-border/60">
        <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 mr-1">
          <Share2 className="w-3.5 h-3.5" /> Share:
        </span>

        <button
          onClick={() => setShowCardModal(true)}
          type="button"
          className="px-3 py-1.5 rounded-lg bg-gradient-primary text-primary-foreground hover:opacity-90 text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>Share Card</span>
        </button>

        <a
          href={`https://api.whatsapp.com/send?text=${shareText}%20${shareUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 text-xs font-semibold transition"
        >
          WhatsApp
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-lg bg-blue-600/10 text-blue-500 hover:bg-blue-600/20 text-xs font-semibold transition flex items-center gap-1.5"
        >
          <FacebookIcon className="w-3.5 h-3.5" />
          <span>Facebook</span>
        </a>
        <a
          href={`https://t.me/share/url?url=${shareUrl}&text=${shareText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-lg bg-sky-500/10 text-sky-500 hover:bg-sky-500/20 text-xs font-semibold transition flex items-center gap-1.5"
        >
          <TelegramIcon className="w-3.5 h-3.5" />
          <span>Telegram</span>
        </a>
        <button
          onClick={handleCopy}
          type="button"
          className="px-3 py-1.5 rounded-lg bg-muted text-foreground hover:bg-muted/80 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : null}
          {copied ? "Copied!" : "Copy Link"}
        </button>
      </div>

      {showCardModal && (
        <ShareCardModal
          isOpen={showCardModal}
          onClose={() => setShowCardModal(false)}
          title={title}
          year={year ?? undefined}
          rating={rating}
          posterUrl={poster}
          genres={genres}
          kind={kind}
        />
      )}
    </>
  );
}
