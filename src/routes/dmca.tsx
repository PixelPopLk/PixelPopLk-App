import React, { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Send, CheckCircle2, FileText } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { buildBreadcrumbSchema, SITE_URL } from "@/lib/seo";

const TITLE = "DMCA & Copyright Takedown Policy | PixelPopLK";
const DESC =
  "Read PixelPopLK's DMCA & Copyright Compliance policy and submit a copyright takedown request. PixelPopLK hosts fan-translated Sinhala subtitle files (.srt/.zip) only.";

export const Route = createFileRoute("/dmca")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: `${SITE_URL}/dmca` },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/dmca` }],
  }),
  component: DmcaPage,
});

function DmcaPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [url, setUrl] = useState("");
  const [details, setDetails] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`DMCA Takedown Notice — ${url || "PixelPopLK"}`);
    const body = encodeURIComponent(
      `DMCA Takedown Notice / Copyright Infringement Claim\n\n` +
        `Rights Holder / Authorized Representative: ${name}\n` +
        `Contact Email: ${email}\n` +
        `Infringing URL(s): ${url}\n\n` +
        `Description of Copyrighted Work & Claim:\n${details}\n\n` +
        `Good Faith & Authority Statement:\nI have a good faith belief that the use of the material is not authorized by the copyright owner, its agent, or the law, and I state under penalty of perjury that I am authorized to act on behalf of the copyright owner.`,
    );
    window.location.href = `mailto:admin.pixelpoplk@gmail.com?subject=${subject}&body=${body}`;
    setSubmitted(true);
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "DMCA & Takedown", url: `${SITE_URL}/dmca` },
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
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-bold mb-3">
            <ShieldCheck className="w-3.5 h-3.5" /> Legal &amp; Copyright Compliance
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            DMCA &amp; Copyright <span className="text-gradient">Takedown Request</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Last updated: December 2026
          </p>
        </div>

        <section className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-5 text-sm leading-relaxed text-muted-foreground">
          <div>
            <h2 className="text-base font-bold text-foreground mb-1">1. Subtitles Only — No Media Hosting</h2>
            <p>
              PixelPopLK is an independent Sinhala subtitle archive. We do <strong>not</strong> host, upload, stream, or store any copyrighted video, movie, television episode, or audio files on our servers or Cloudflare infrastructure. All downloadable files hosted by PixelPopLK are plain-text fan-translated subtitle files (`.srt`, `.ass`, or `.zip` archives containing subtitle text).
            </p>
          </div>

          <div>
            <h2 className="text-base font-bold text-foreground mb-1">2. Third-Party External Links</h2>
            <p>
              Any external links referenced on PixelPopLK (such as Telegram channels or external cloud links) point to third-party services outside of our ownership and control. PixelPopLK does not control the content hosted on external platforms.
            </p>
          </div>

          <div>
            <h2 className="text-base font-bold text-foreground mb-1">3. Safe Harbor &amp; Expeditious Removal</h2>
            <p>
              PixelPopLK respects the intellectual property rights of creators, studios, and distributors. In accordance with the Digital Millennium Copyright Act (17 U.S.C. § 512), we promptly review and remove any content or link upon receipt of a valid takedown notice within <strong>24–48 hours</strong>.
            </p>
          </div>

          <div>
            <h2 className="text-base font-bold text-foreground mb-1">4. Required Information for a Valid Notice</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Identification of the copyrighted work claimed to have been infringed.</li>
              <li>Exact PixelPopLK URL(s) where the material is located.</li>
              <li>Your full name, organization, and a valid contact email address.</li>
              <li>A statement of good-faith belief and accuracy under penalty of perjury.</li>
            </ul>
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-5">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <FileText className="w-4 h-4" />
            <h2>Submit a Takedown Notice</h2>
          </div>

          {submitted ? (
            <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <h3 className="text-base font-bold text-foreground">Takedown Request Prepared</h3>
              <p className="text-xs text-muted-foreground">
                Your email client has been opened to send the notice to{" "}
                <span className="font-semibold text-foreground">admin.pixelpoplk@gmail.com</span>. We respond within 24–48 hours.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-2 text-xs font-semibold text-primary underline cursor-pointer"
              >
                Submit another notice
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-muted-foreground block mb-1.5">
                    Copyright Owner / Representative *
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name or organization"
                    className="w-full px-4 py-2.5 rounded-xl bg-muted/50 border border-border text-sm focus:outline-none focus:border-primary"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-muted-foreground block mb-1.5">
                    Contact Email *
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="legal@company.com"
                    className="w-full px-4 py-2.5 rounded-xl bg-muted/50 border border-border text-sm focus:outline-none focus:border-primary"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground block mb-1.5">
                  PixelPopLK Page URL(s) *
                </span>
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://pixelpoplk.pages.dev/movies/..."
                  className="w-full px-4 py-2.5 rounded-xl bg-muted/50 border border-border text-sm focus:outline-none focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground block mb-1.5">
                  Proof of Ownership &amp; Details *
                </span>
                <textarea
                  required
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe the copyrighted work and confirm your authority to act on behalf of the rights holder..."
                  className="w-full px-4 py-2.5 rounded-xl bg-muted/50 border border-border text-sm focus:outline-none focus:border-primary resize-y"
                />
              </label>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-primary text-primary-foreground text-sm font-bold shadow-glow hover:opacity-95 transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Send Takedown Notice
              </button>
            </form>
          )}
        </section>

        <p className="text-xs text-muted-foreground">
          Need general help instead? Visit our{" "}
          <Link to="/support" className="text-primary font-semibold hover:underline">
            Support Center
          </Link>
          .
        </p>
      </main>

      <Footer />
    </div>
  );
}
