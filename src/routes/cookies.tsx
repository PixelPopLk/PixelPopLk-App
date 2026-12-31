import { createFileRoute, Link } from "@tanstack/react-router";
import { Cookie } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { buildBreadcrumbSchema, SITE_URL } from "@/lib/seo";

const TITLE = "Cookie Policy | PixelPopLK";
const DESC =
  "Learn how PixelPopLK uses browser cookies and local storage for theme preferences, saved subtitles, analytics, and free subtitle delivery.";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: `${SITE_URL}/cookies` },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/cookies` }],
  }),
  component: CookiesPage,
});

function CookiesPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "Cookie Policy", url: `${SITE_URL}/cookies` },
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
            <Cookie className="w-3.5 h-3.5" /> Transparency
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Cookie <span className="text-gradient">Policy</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Last updated: December 2026
          </p>
        </div>

        <article className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">1. What Are Cookies &amp; Local Storage?</h2>
            <p>
              Cookies and browser local storage are small pieces of data stored on your device when you visit a website. They help remember your preferences, keep pages fast, and support essential site features.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">2. How PixelPopLK Uses Storage</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Essential &amp; Preference Storage:</strong> Remembers your Dark/Light theme choice, saved bookmarks, recently viewed subtitles, and PWA install prompt dismissal.
              </li>
              <li>
                <strong>Performance &amp; Offline Caching:</strong> Our Service Worker caches core static assets (`/logo.png`, `/manifest.json`) so the site loads reliably even on slower mobile connections.
              </li>
              <li>
                <strong>Analytics Cookies:</strong> Google Tag Manager helps us measure popular genres, page speed, and overall site usage without identifying individual visitors.
              </li>
              <li>
                <strong>Advertising Partner Cookies:</strong> Third-party ad partners that help fund free Sinhala subtitle hosting may set cookies to manage ad frequency and prevent repetitive popups.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">3. Managing or Clearing Cookies</h2>
            <p>
              You can clear or block cookies and site data at any time through your browser settings (Chrome, Safari, Firefox, Edge, or Samsung Internet). Disabling local storage will reset your Saved Subtitles and Theme preference, while subtitle downloads will continue to function.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">4. More Information</h2>
            <p>
              For full details on how we handle data, please read our{" "}
              <Link to="/privacy-policy" className="text-primary font-semibold hover:underline">
                Privacy Policy
              </Link>{" "}
              or contact us via the{" "}
              <Link to="/support" className="text-primary font-semibold hover:underline">
                Support page
              </Link>
              .
            </p>
          </section>
        </article>
      </main>

      <Footer />
    </div>
  );
}
