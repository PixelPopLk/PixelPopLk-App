import { createFileRoute, Link } from "@tanstack/react-router";
import { LifeBuoy, Mail, Send, Clock, FileArchive, ShieldAlert } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { FacebookIcon } from "@/components/SocialIcons";
import { buildBreadcrumbSchema, SITE_URL } from "@/lib/seo";

const TITLE = "Support & Help Center | PixelPopLK";
const DESC =
  "Get help with downloading and extracting Sinhala subtitles (.zip/.srt), fixing subtitle sync issues, reporting broken links, or contacting PixelPopLK.";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: `${SITE_URL}/support` },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/support` }],
  }),
  component: SupportPage,
});

const FAQS = [
  {
    q: "How do I use the downloaded .zip subtitle file?",
    a: "Extract the downloaded .zip archive using your phone's file manager (ZArchiver / Files) or PC (WinRAR / 7-Zip / Windows Explorer). Place the extracted .srt file in the same folder as your video with the same file name, or load it manually inside VLC / MX Player.",
  },
  {
    q: "Why are Sinhala characters showing as boxes or symbols on my TV?",
    a: "All PixelPopLK subtitles use UTF-8 encoding. If your Smart TV or media player shows broken characters, open Subtitle Settings in your player and switch text encoding to 'UTF-8 (Unicode)' or use VLC / Kodi / Nova Video Player.",
  },
  {
    q: "The subtitle appears a few seconds too early or too late. How do I fix it?",
    a: "Different video releases (WEB-DL vs BluRay) can have slight intro differences. You can fix timing instantly in your browser using our free SRT Subtitle Sync Tool without installing any software.",
  },
  {
    q: "How do I report a broken download link or request a new subtitle?",
    a: "You can submit a Free Request from the bottom navigation bar, leave a comment on the specific movie or episode page, or message our team directly on Telegram.",
  },
];

function SupportPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "Support", url: `${SITE_URL}/support` },
      ]),
      {
        "@type": "FAQPage",
        mainEntity: FAQS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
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
            <LifeBuoy className="w-3.5 h-3.5" /> Help &amp; Contact
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            PixelPopLK <span className="text-gradient">Support Center</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Troubleshooting guides, quick tools, and direct contact channels.
          </p>
        </div>

        {/* Contact Channels */}
        <section className="grid sm:grid-cols-3 gap-4">
          <a
            href="https://t.me/pixelpoplk_admin"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-5 hover:bg-sky-500/15 transition space-y-2"
          >
            <Send className="w-5 h-5 text-sky-500" />
            <h2 className="text-sm font-bold text-foreground">Telegram Support</h2>
            <p className="text-xs text-muted-foreground">Fastest response for broken links &amp; inquiries.</p>
          </a>

          <a
            href="https://m.me/PixelPopLK9"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-5 hover:bg-blue-500/15 transition space-y-2"
          >
            <FacebookIcon className="w-5 h-5 text-blue-500" />
            <h2 className="text-sm font-bold text-foreground">Facebook Messenger</h2>
            <p className="text-xs text-muted-foreground">Message our page team directly on Messenger.</p>
          </a>

          <a
            href="mailto:admin.pixelpoplk@gmail.com"
            className="rounded-2xl border border-border bg-card p-5 hover:border-primary/40 transition space-y-2"
          >
            <Mail className="w-5 h-5 text-primary" />
            <h2 className="text-sm font-bold text-foreground">Email Support</h2>
            <p className="text-xs text-muted-foreground">admin.pixelpoplk@gmail.com</p>
          </a>
        </section>

        {/* Useful Links */}
        <section className="grid sm:grid-cols-3 gap-4">
          <Link
            to="/tools/subtitle-sync"
            className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 transition space-y-1.5"
          >
            <Clock className="w-5 h-5 text-primary" />
            <h3 className="text-sm font-bold text-foreground">Subtitle Sync Tool</h3>
            <p className="text-xs text-muted-foreground">Shift `.srt` timing forward or backward in seconds.</p>
          </Link>

          <Link
            to="/sinhala-subtitle-service"
            className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 transition space-y-1.5"
          >
            <FileArchive className="w-5 h-5 text-primary" />
            <h3 className="text-sm font-bold text-foreground">Custom Subtitle Service</h3>
            <p className="text-xs text-muted-foreground">Order priority Sinhala translations for any title.</p>
          </Link>

          <Link
            to="/dmca"
            className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 transition space-y-1.5"
          >
            <ShieldAlert className="w-5 h-5 text-primary" />
            <h3 className="text-sm font-bold text-foreground">DMCA Takedown</h3>
            <p className="text-xs text-muted-foreground">Submit a copyright or content removal notice.</p>
          </Link>
        </section>

        {/* FAQs */}
        <section className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-4">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-border">
            {FAQS.map((item) => (
              <details key={item.q} className="py-4 group">
                <summary className="cursor-pointer font-semibold text-sm text-foreground group-hover:text-primary transition">
                  {item.q}
                </summary>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
