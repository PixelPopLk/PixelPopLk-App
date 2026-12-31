import { createFileRoute, Link } from "@tanstack/react-router";
import { Info, Subtitles, Zap, Globe, Sparkles } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { buildBreadcrumbSchema, SITE_URL } from "@/lib/seo";

const TITLE = "About Us | PixelPopLK — Sri Lanka's Sinhala Subtitle Platform";
const DESC =
  "Learn about PixelPopLK, our mission to deliver clean, accurate, UTF-8 Sinhala subtitles for movies and TV series across Sri Lanka.";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: `${SITE_URL}/about` },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/about` }],
  }),
  component: AboutPage,
});

function AboutPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "About Us", url: `${SITE_URL}/about` },
      ]),
    ],
  };

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar showBack backTo="/" backText="Home" />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-bold mb-3">
            <Info className="w-3.5 h-3.5" /> Who We Are
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            About <span className="text-gradient">PixelPopLK</span>
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-3 leading-relaxed">
            PixelPopLK is a modern Sri Lankan Sinhala subtitle platform built for movie lovers, TV series binge-watchers, K-Drama fans, and anime enthusiasts.
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-card">
            <Subtitles className="w-6 h-6 text-primary" />
            <h2 className="text-sm font-bold text-foreground">Clean UTF-8 Sinhala</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Every `.srt` subtitle is encoded in standard UTF-8 Unicode so Sinhala fonts render crisply on Smart TVs, Android, iOS, Windows, and macOS.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-card">
            <Zap className="w-6 h-6 text-amber-400" />
            <h2 className="text-sm font-bold text-foreground">Fast &amp; Organized</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              TV series are cleanly structured by season and episode, with instant downloads, Telegram delivery options, and smart Sinhala/English search.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-card">
            <Globe className="w-6 h-6 text-cyan-400" />
            <h2 className="text-sm font-bold text-foreground">Built for Community</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              From free community requests to custom priority translations and our free browser-based SRT Sync Tool, everything is designed around viewers.
            </p>
          </div>
        </div>

        <article className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-4 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" /> Our Mission
          </h2>
          <p>
            Language should never be a barrier to enjoying great cinema and storytelling. PixelPopLK brings natural, easy-to-read Sinhala translations synced accurately to popular WEB-DL, BluRay, and HDRip releases.
          </p>
          <p>
            Unlike cluttered download portals, we focus on speed, mobile usability, and reliable links. Have a title you want translated? Use our{" "}
            <Link to="/sinhala-subtitle-service" className="text-primary font-semibold hover:underline">
              Subtitle Request Service
            </Link>{" "}
            or reach out through our{" "}
            <Link to="/support" className="text-primary font-semibold hover:underline">
              Support page
            </Link>
            .
          </p>
        </article>
      </main>

      <Footer />
    </div>
  );
}
