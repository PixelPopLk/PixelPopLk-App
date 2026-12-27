import { createFileRoute, Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { buildBreadcrumbSchema, SITE_URL } from "@/lib/seo";

const TITLE = "Privacy Policy | PixelPopLK";
const DESC =
  "Read how PixelPopLK handles user privacy, analytics, advertising partners, subtitle requests, and local browser preferences.";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: `${SITE_URL}/privacy-policy` },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/privacy-policy` }],
  }),
  component: PrivacyPolicyPage,
});

function PrivacyPolicyPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "Privacy Policy", url: `${SITE_URL}/privacy-policy` },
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
            <Lock className="w-3.5 h-3.5" /> Your Privacy Matters
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Privacy <span className="text-gradient">Policy</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Effective Date: December 2026
          </p>
        </div>

        <article className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">1. Overview</h2>
            <p>
              PixelPopLK respects your privacy. You can browse and download Sinhala subtitles on our platform without creating an account or providing personal registration details.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">2. Information You Voluntarily Provide</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Comments &amp; Feedback:</strong> When posting a comment on a subtitle page, the display name and message you submit are stored and displayed publicly.
              </li>
              <li>
                <strong>Subtitle Requests:</strong> Titles and optional notes submitted through the Free Subtitle Request form are stored solely to review and fulfill community requests.
              </li>
              <li>
                <strong>Advertising Inquiries:</strong> Contact details submitted via our promotions form are forwarded directly to our team solely to respond to your advertising request.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">3. Automated Logs &amp; Security Rate-Limiting</h2>
            <p>
              To protect our download endpoints from automated scraping and abuse, our server temporarily processes request IP addresses for rate-limiting purposes. We do not sell, rent, or trade visitor IP addresses or personal information to third parties.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">4. Analytics &amp; Advertising Partners</h2>
            <p>
              PixelPopLK uses Google Tag Manager / analytics to understand overall traffic trends and keep the service fast. To keep all Sinhala subtitles 100% free, we also work with third-party advertising networks (such as popunder and direct sponsor links). These third-party providers may use cookies or similar technologies according to their own privacy policies.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">5. Browser-Local Storage</h2>
            <p>
              Features like your Dark/Light theme preference, Saved Subtitles, Recently Viewed list, and the{" "}
              <Link to="/tools/subtitle-sync" className="text-primary font-semibold hover:underline">
                SRT Subtitle Sync Tool
              </Link>{" "}
              run entirely inside your browser. Files you load into the Sync Tool are never uploaded to our servers.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">6. External Links</h2>
            <p>
              Our site contains links to external platforms such as Telegram, Facebook, and sponsor pages. We are not responsible for the privacy practices of external websites.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-foreground mb-1.5">7. Contact Us</h2>
            <p>
              If you have any questions about this Privacy Policy or wish to request removal of a comment or submission, please email{" "}
              <a href="mailto:admin.pixelpoplk@gmail.com" className="text-primary font-semibold hover:underline">
                admin.pixelpoplk@gmail.com
              </a>{" "}
              or visit our{" "}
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
