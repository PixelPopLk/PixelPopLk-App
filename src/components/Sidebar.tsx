import React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Film, Tv, Home, Subtitles, BadgeDollarSign } from "lucide-react";
import { SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { TelegramIcon, FacebookIcon } from "./SocialIcons";

// Sidebar click-triggered ad destination (download pages only)
const SIDEBAR_CLICK_AD_URL = "https://directyp.org/4/dc67dd9ce96dd9a20b59e14a01a6a093";

const AD_COOLDOWN_MS = 20_000; // තත්පර 20ක Cooldown කාලය
const LAST_AD_STORAGE_KEY = "pxl_sidebar_last_ad_time";

const getRandomAdUrl = () => SIDEBAR_CLICK_AD_URL;

const isDownloadPage = () => {
  if (typeof window === "undefined") return false;
  const p = window.location.pathname;
  return (
    p.startsWith("/content/") ||
    p.startsWith("/episode/") ||
    p === "/VerifyAd" ||
    p.startsWith("/VerifyAd/") ||
    p === "/verify.html"
  );
};

// Download/Movie/Episode පිටු වලදී පමණක් තත්පර 20කට වරක් Ad එක Trigger වන Function එක
const triggerAdWithCooldown = () => {
  if (!isDownloadPage()) return;
  try {
    const lastAdTime = localStorage.getItem(LAST_AD_STORAGE_KEY);
    const now = Date.now();

    if (!lastAdTime || now - parseInt(lastAdTime, 10) >= AD_COOLDOWN_MS) {
      localStorage.setItem(LAST_AD_STORAGE_KEY, String(now));
      
      const activeAdUrl = getRandomAdUrl();
      const w = window.open(activeAdUrl, "_blank", "noopener");
      if (w) w.opener = null;
    }
  } catch {
    /* noop */
  }
};

const MOVIE_GENRES = ["Action", "Sci-Fi", "Horror", "Thriller", "Comedy", "Romance", "Drama"];
const TV_GENRES = ["Action", "Drama", "Mystery", "Animation", "Crime", "Sci-Fi", "Comedy"];

interface SidebarProps {
  onClose: () => void;
}

export function Sidebar({ onClose }: SidebarProps) {
  const navigate = useNavigate();

  const handleCategoryClick = (genre: string) => {
    // 🎯 Genre එකක් click කරපු ගමන් Ad එක Trigger වේ (Cooldown පරීක්ෂා කර)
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
    triggerAdWithCooldown();
    navigate({ to: toPath as any });
    onClose();
  };

  const handlePaidRequestClick = () => {
    navigate({ to: "/sinhala-subtitle-service" });
    onClose();
  };

  const handleHomeClick = () => {
    // 🎯 Home click කළ විටත් අවශ්‍ය නම් Ad එක Trigger වේ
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
      <div className="flex-1 flex flex-col gap-6">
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
            onClick={handlePaidRequestClick}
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
        </nav>
      </div>

      {/* Social Media Buttons at the bottom for Mobile */}
      <div className="flex flex-col gap-3 pt-6 border-t border-border/40">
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
