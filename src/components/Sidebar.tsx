import { Link, useNavigate } from "@tanstack/react-router";
import {
  Film,
  Tv,
  Home,
  Subtitles,
  BadgeDollarSign,
  Clock,
  Info,
  LifeBuoy,
  ShieldAlert,
  Lock,
  Cookie,
} from "lucide-react";
import { SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { TelegramIcon, FacebookIcon } from "./SocialIcons";

const SIDEBAR_CLICK_AD_URL = "https://directyp.org/4/dc67dd9ce96dd9a20b59e14a01a6a093";
const AD_COOLDOWN_MS = 7_000;
const LAST_AD_STORAGE_KEY = "pxl_sidebar_last_ad_time";

function triggerAdWithCooldown() {
  if (typeof window === "undefined") return;
  const p = window.location.pathname;
  if (p.startsWith("/manage-admin") || p === "/dmca" || p === "/sinhala-subtitle-service") return;
  try {
    const lastAdTime = Number(localStorage.getItem(LAST_AD_STORAGE_KEY) || 0);
    const now = Date.now();
    if (!Number.isFinite(lastAdTime) || now - lastAdTime >= AD_COOLDOWN_MS) {
      localStorage.setItem(LAST_AD_STORAGE_KEY, String(now));
      window.open(SIDEBAR_CLICK_AD_URL, "_blank", "noopener,noreferrer");
    }
  } catch {
    /* noop */
  }
}

const MOVIE_GENRES = ["Action", "Sci-Fi", "Horror", "Thriller", "Comedy", "Romance", "Drama"];
const TV_GENRES = ["Action", "Drama", "Mystery", "Animation", "Crime", "Sci-Fi", "Comedy"];

interface SidebarProps {
  onClose: () => void;
}

export function Sidebar({ onClose }: SidebarProps) {
  const navigate = useNavigate();

  const handleCategoryClick = (genre: string) => {
    triggerAdWithCooldown();
    navigate({
      to: "/genres/$genre",
      params: {
        genre: genre.toLowerCase().trim().replace(/\s+/g, "-"),
      },
    });
    onClose();
  };

  const handleRouteClick = (toPath: string) => {
    if (toPath !== "/dmca" && toPath !== "/sinhala-subtitle-service") {
      triggerAdWithCooldown();
    }
    navigate({ to: toPath as any });
    onClose();
  };

  const handleHomeClick = () => {
    triggerAdWithCooldown();
    navigate({
      to: "/",
      search: {
        type: "all",
        genre: undefined,
        q: undefined,
      },
    });
    onClose();
  };

  return (
    <SheetContent side="left" className="w-[300px] border-r border-border bg-background flex flex-col justify-between p-6">
      <div className="flex-1 flex flex-col gap-5 overflow-y-auto scrollbar-hide">
        <SheetHeader className="text-left">
          <Link to="/" onClick={handleHomeClick} className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-primary grid place-items-center shadow-glow">
              <Subtitles className="w-5 h-5 text-primary-foreground" />
            </div>
            <SheetTitle className="font-extrabold text-lg sm:text-xl tracking-tight text-foreground">
              Pixel<span className="text-gradient">Pop</span>LK
            </SheetTitle>
          </Link>
        </SheetHeader>

        <nav className="flex flex-col gap-1">
          <button
            onClick={handleHomeClick}
            className="flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-xl text-foreground/80 hover:text-foreground hover:bg-muted/40 transition duration-200 cursor-pointer"
          >
            <Home className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">HOME</span>
          </button>

          <button
            onClick={() => handleRouteClick("/latest")}
            className="flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-xl text-foreground/80 hover:text-foreground hover:bg-muted/40 transition duration-200 cursor-pointer"
          >
            <Subtitles className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">LATEST RELEASES</span>
          </button>

          <button
            onClick={() => handleRouteClick("/tools/subtitle-sync")}
            className="flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-xl text-foreground/80 hover:text-foreground hover:bg-muted/40 transition duration-200 cursor-pointer"
          >
            <Clock className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">SUBTITLE SYNC TOOL</span>
          </button>

          <button
            onClick={() => handleRouteClick("/sinhala-subtitle-service")}
            className="flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-xl text-foreground/80 hover:text-foreground hover:bg-primary/10 transition duration-200 cursor-pointer"
          >
            <BadgeDollarSign className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">PAID REQUEST</span>
          </button>

          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="movies" className="border-none">
              <AccordionTrigger className="flex items-center justify-between w-full px-3 py-2.5 rounded-xl text-foreground/80 hover:text-foreground hover:bg-muted/40 hover:no-underline transition duration-200 cursor-pointer">
                <div className="flex items-center gap-3">
                  <Film className="w-4 h-4 text-primary" />
                  <span className="font-semibold text-sm">MOVIES</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-2 pt-1 pl-10 flex flex-col gap-1 border-none">
                <button
                  onClick={() => handleRouteClick("/movies")}
                  className="w-full text-left py-1.5 px-3 rounded-lg text-xs font-bold text-primary hover:bg-muted/20 transition cursor-pointer"
                >
                  Browse All Movies →
                </button>
                {MOVIE_GENRES.map((genre) => (
                  <button
                    key={genre}
                    onClick={() => handleCategoryClick(genre)}
                    className="w-full text-left py-1.5 px-3 rounded-lg text-xs font-medium text-foreground/80 hover:text-foreground hover:bg-muted/40 transition duration-150 cursor-pointer"
                  >
                    {genre}
                  </button>
                ))}
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="tv-series" className="border-none">
              <AccordionTrigger className="flex items-center justify-between w-full px-3 py-2.5 rounded-xl text-foreground/80 hover:text-foreground hover:bg-muted/40 hover:no-underline transition duration-200 cursor-pointer">
                <div className="flex items-center gap-3">
                  <Tv className="w-4 h-4 text-primary" />
                  <span className="font-semibold text-sm">TV SERIES</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-2 pt-1 pl-10 flex flex-col gap-1 border-none">
                <button
                  onClick={() => handleRouteClick("/tv-series")}
                  className="w-full text-left py-1.5 px-3 rounded-lg text-xs font-bold text-primary hover:bg-muted/20 transition cursor-pointer"
                >
                  Browse All TV Series →
                </button>
                {TV_GENRES.map((genre) => (
                  <button
                    key={genre}
                    onClick={() => handleCategoryClick(genre)}
                    className="w-full text-left py-1.5 px-3 rounded-lg text-xs font-medium text-foreground/80 hover:text-foreground hover:bg-muted/40 transition duration-150 cursor-pointer"
                  >
                    {genre}
                  </button>
                ))}
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <div className="mt-4 pt-4 border-t border-border/50 flex flex-col gap-1">
            <span className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Information &amp; Legal
            </span>
            <button
              onClick={() => handleRouteClick("/about")}
              className="flex items-center gap-3 w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-muted/40 transition cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-primary" /> About Us
            </button>
            <button
              onClick={() => handleRouteClick("/support")}
              className="flex items-center gap-3 w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-muted/40 transition cursor-pointer"
            >
              <LifeBuoy className="w-3.5 h-3.5 text-primary" /> Support
            </button>
            <button
              onClick={() => handleRouteClick("/dmca")}
              className="flex items-center gap-3 w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-muted/40 transition cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-primary" /> DMCA &amp; Takedown
            </button>
            <button
              onClick={() => handleRouteClick("/privacy-policy")}
              className="flex items-center gap-3 w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-muted/40 transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-primary" /> Privacy Policy
            </button>
            <button
              onClick={() => handleRouteClick("/cookies")}
              className="flex items-center gap-3 w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-muted/40 transition cursor-pointer"
            >
              <Cookie className="w-3.5 h-3.5 text-primary" /> Cookie Policy
            </button>
          </div>
        </nav>
      </div>

      <div className="flex flex-col gap-2.5 pt-4 border-t border-border/40">
        <a
          href="https://t.me/Pixel_Pop_Lk"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-[#229ED9]/30 bg-[#229ED9]/10 text-foreground hover:bg-[#229ED9]/25 hover:border-[#229ED9]/50 transition duration-200 text-xs font-bold"
        >
          <TelegramIcon className="w-4 h-4 text-[#229ED9]" />
          Join Telegram Channel
        </a>
        <a
          href="https://www.facebook.com/share/1Ec2mYq4aa/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-[#1877F2]/30 bg-[#1877F2]/10 text-foreground hover:bg-[#1877F2]/25 hover:border-[#1877F2]/50 transition duration-200 text-xs font-bold"
        >
          <FacebookIcon className="w-4 h-4 text-[#1877F2]" />
          Follow Facebook Page
        </a>
      </div>
    </SheetContent>
  );
}
