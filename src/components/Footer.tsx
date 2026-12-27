import { Link } from "@tanstack/react-router";
import { Subtitles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/40 mt-14 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-8">
        <div className="flex flex-col md:flex-row gap-6 items-center justify-between">
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <div className="w-9 h-9 rounded-xl bg-gradient-primary grid place-items-center shadow-glow">
              <Subtitles className="w-4.5 h-4.5 text-primary-foreground" />
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight">
                Pixel<span className="text-gradient">Pop</span>LK
              </span>
              <p className="text-xs text-muted-foreground">
                © {new Date().getFullYear()} PixelPopLK · Free Sinhala Subtitles
              </p>
            </div>
          </div>

          <nav
            aria-label="Footer Browse Navigation"
            className="flex items-center gap-4 sm:gap-6 flex-wrap justify-center text-xs font-semibold text-muted-foreground"
          >
            <Link to="/movies" className="hover:text-primary transition">
              Movies
            </Link>
            <Link to="/tv-series" className="hover:text-primary transition">
              TV Series
            </Link>
            <Link to="/latest" className="hover:text-primary transition">
              Latest
            </Link>
            <Link to="/tools/subtitle-sync" className="hover:text-primary transition">
              Sync Tool
            </Link>
            <Link to="/sinhala-subtitle-service" className="hover:text-primary transition">
              Paid Request
            </Link>
          </nav>
        </div>

        <div className="border-t border-border/60 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <nav
            aria-label="Footer Legal & Support Navigation"
            className="flex items-center gap-4 sm:gap-5 flex-wrap justify-center"
          >
            <Link to="/about" className="hover:text-foreground transition">
              About Us
            </Link>
            <Link to="/support" className="hover:text-foreground transition">
              Support
            </Link>
            <Link to="/dmca" className="hover:text-foreground transition font-medium">
              DMCA &amp; Copyright Takedown
            </Link>
            <Link to="/privacy-policy" className="hover:text-foreground transition">
              Privacy Policy
            </Link>
            <Link to="/cookies" className="hover:text-foreground transition">
              Cookie Policy
            </Link>
          </nav>

          <p className="text-[11px] text-muted-foreground/80 text-center sm:text-right">
            PixelPopLK hosts fan-translated Sinhala subtitle files (.srt/.zip) only.
          </p>
        </div>
      </div>
    </footer>
  );
}
