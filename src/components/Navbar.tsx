import { useState, useRef, useEffect } from "react";
import { flushSync } from "react-dom";
import { Link } from "@tanstack/react-router";
import { Menu, Search, X, ArrowLeft, Sun, Moon } from "lucide-react";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { Sidebar } from "./Sidebar";
import { TelegramIcon, FacebookIcon } from "./SocialIcons";
import { searchFuzzy } from "@/lib/fuzzySearch";
import { optimizePosterUrl, withSinhalaSubSuffix } from "@/lib/subtitles";

export interface SearchItem {
  id: string | number;
  slug?: string;
  href?: string;
  title: string;
  type: "Movie" | "TV Series";
  year?: string;
  posterUrl?: string;
  description?: string;
}

export function LogoIcon({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <img
      src="/logo.png"
      alt="PixelPop LK Logo"
      width={40}
      height={40}
      decoding="async"
      className={`${className} object-contain`}
    />
  );
}

interface NavbarProps {
  showSearch?: boolean;
  query?: string;
  setQuery?: (v: string) => void;
  showBack?: boolean;
  backTo?: string;
  backText?: string;
  searchResults?: SearchItem[];
}

export function Navbar({
  showSearch = false,
  query = "",
  setQuery,
  showBack = false,
  backTo = "/",
  backText = "Back",
  searchResults = [],
}: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== "undefined") {
      return document.documentElement.classList.contains("dark");
    }
    return true;
  });

  const toggleTheme = (event: React.MouseEvent<HTMLButtonElement>) => {
    const nextIsDark = !isDark;
    const root = document.documentElement;
    const bounds = event.currentTarget.getBoundingClientRect();
    root.style.setProperty("--theme-origin-x", `${bounds.left + bounds.width / 2}px`);
    root.style.setProperty("--theme-origin-y", `${bounds.top + bounds.height / 2}px`);

    const applyTheme = () => {
      root.classList.toggle("dark", nextIsDark);
      localStorage.setItem("theme", nextIsDark ? "dark" : "light");
      setIsDark(nextIsDark);
    };

    // Use the browser's compositor-backed View Transition when available.
    // Keep a synchronous fallback for older browsers and reduced-motion users.
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const viewTransitionDocument = document as Document & {
      startViewTransition?: (callback: () => void) => { finished: Promise<void> };
    };

    if (!reduceMotion && viewTransitionDocument.startViewTransition) {
      viewTransitionDocument.startViewTransition(() => {
        flushSync(applyTheme);
      });
    } else {
      applyTheme();
    }
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "dark" || (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
      document.documentElement.classList.add("dark");
      setIsDark(true);
    } else {
      document.documentElement.classList.remove("dark");
      setIsDark(false);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowPopup(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredResults = searchFuzzy(searchResults, query);

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-background/92 border-b border-border transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <button
                className="p-2 rounded-xl hover:bg-muted/40 transition cursor-pointer text-foreground hover:text-primary"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            </SheetTrigger>
            <Sidebar onClose={() => setIsOpen(false)} />
          </Sheet>

          <Link to="/" className="flex items-center gap-2">
            <LogoIcon className="w-9 h-9" />
            <span className="font-extrabold text-lg sm:text-xl tracking-tight hidden xs:inline-block">
              Pixel<span className="text-gradient">Pop</span>LK
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 ml-2" aria-label="Main Navigation">
            <Link
              to="/movies"
              activeProps={{ className: "bg-primary/15 text-primary" }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/50 transition"
            >
              Movies
            </Link>
            <Link
              to="/tv-series"
              activeProps={{ className: "bg-primary/15 text-primary" }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/50 transition"
            >
              TV Series
            </Link>
            <Link
              to="/latest"
              activeProps={{ className: "bg-primary/15 text-primary" }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/50 transition"
            >
              Latest
            </Link>
            <Link
              to="/tools/subtitle-sync"
              activeProps={{ className: "bg-primary/15 text-primary" }}
              className="px-3 py-1.5 rounded-full text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/50 transition"
            >
              Sync Tool
            </Link>
          </nav>
        </div>

        {showSearch && setQuery && (
          <div ref={searchRef} className="flex-1 max-w-xl mx-auto relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowPopup(true);
              }}
              onFocus={() => setShowPopup(true)}
              placeholder="Search movies, series, Sinhala…"
              className="w-full pl-10 pr-10 py-2 rounded-full bg-muted/60 border border-border focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 text-sm transition"
            />
            {query && (
              <button
                aria-label="Clear"
                onClick={() => {
                  setQuery("");
                  setShowPopup(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {showPopup && query.trim() !== "" && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-background/98 border border-border rounded-2xl shadow-2xl z-50 overflow-hidden max-h-96 overflow-y-auto p-2 divide-y divide-border/40">
                {filteredResults.length > 0 ? (
                  filteredResults.map((item) => {
                    const isSeries = item.type === "TV Series";
                    const slug = item.slug ? withSinhalaSubSuffix(item.slug) : null;
                    const itemKey = item.href ?? `${item.type}:${item.id}`;
                    const linkClass =
                      "flex items-center gap-3 p-2.5 hover:bg-muted/70 rounded-xl cursor-pointer transition group";
                    const linkContent = (
                      <>
                        {item.posterUrl ? (
                          <img
                            src={optimizePosterUrl(item.posterUrl, 185)}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            className="w-12 h-16 object-cover rounded-lg shrink-0 bg-muted border border-border/50 group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-12 h-16 rounded-lg bg-muted border border-border/50 flex items-center justify-center text-[10px] text-muted-foreground font-bold shrink-0">
                            NO IMG
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-bold text-foreground group-hover:text-primary truncate transition">
                              {item.title}
                            </h4>
                            <span className="text-[10px] bg-primary/20 text-primary font-bold px-2 py-0.5 rounded-full shrink-0">
                              {item.type}
                            </span>
                          </div>
                          {item.year && (
                            <span className="text-xs text-muted-foreground font-medium block mt-0.5">
                              {item.year}
                            </span>
                          )}
                        </div>
                      </>
                    );

                    const handleResultClick = () => {
                      setShowPopup(false);
                    };

                    if (slug && isSeries) {
                      return (
                        <Link
                          key={itemKey}
                          to="/tv-series/$slug"
                          params={{ slug }}
                          onClick={handleResultClick}
                          className={linkClass}
                        >
                          {linkContent}
                        </Link>
                      );
                    }

                    if (slug) {
                      return (
                        <Link
                          key={itemKey}
                          to="/movies/$slug"
                          params={{ slug }}
                          onClick={handleResultClick}
                          className={linkClass}
                        >
                          {linkContent}
                        </Link>
                      );
                    }

                    return (
                      <Link
                        key={itemKey}
                        to="/content/$id"
                        params={{ id: String(item.id) }}
                        onClick={handleResultClick}
                        className={linkClass}
                      >
                        {linkContent}
                      </Link>
                    );
                  })
                ) : (
                  <div className="p-4 text-center text-sm text-muted-foreground">
                    No movies or TV series found for "<span className="text-foreground font-semibold">{query}</span>"
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-full bg-muted/60 border border-border hover:bg-muted text-foreground transition cursor-pointer flex items-center justify-center"
            aria-label="Toggle theme"
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            <style>{`
              @keyframes theme-icon-in {
                from { opacity: 0; transform: rotate(-90deg) scale(0.65); }
                to { opacity: 1; transform: rotate(0deg) scale(1); }
              }
              .theme-toggle-icon {
                animation: theme-icon-in 240ms cubic-bezier(0.2, 0.75, 0.25, 1) both;
                will-change: transform, opacity;
              }
              @media (prefers-reduced-motion: reduce) {
                .theme-toggle-icon { animation: none; }
              }
            `}</style>
            <span key={isDark ? "dark" : "light"} className="theme-toggle-icon inline-flex items-center justify-center">
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </span>
          </button>

          {showBack ? (
            <Link
              to={backTo as any}
              className="inline-flex min-w-0 max-w-[45vw] items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition font-medium ml-2"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="min-w-0 truncate" title={backText}>
                {backText}
              </span>
            </Link>
          ) : (
            <div className="hidden md:flex items-center gap-2.5">
              <a
                href="https://t.me/Pixel_Pop_Lk"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#229ED9]/30 bg-[#229ED9]/10 text-foreground hover:bg-[#229ED9]/25 hover:border-[#229ED9]/50 transition duration-300 text-xs font-bold"
              >
                <TelegramIcon className="w-3.5 h-3.5 text-[#229ED9]" />
                Join Telegram
              </a>
              <a
                href="https://www.facebook.com/share/1Ec2mYq4aa/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#1877F2]/30 bg-[#1877F2]/10 text-foreground hover:bg-[#1877F2]/25 hover:border-[#1877F2]/50 transition duration-300 text-xs font-bold"
              >
                <FacebookIcon className="w-3.5 h-3.5 text-[#1877F2]" />
                Follow Facebook
              </a>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
