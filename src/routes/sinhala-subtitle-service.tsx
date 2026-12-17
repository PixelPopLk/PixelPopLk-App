import { createFileRoute, Link } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { FacebookIcon } from "@/components/SocialIcons";

const URL_ = "https://pixelpoplk.pages.dev/sinhala-subtitle-service";
const IMAGE = "https://pixelpoplk.pages.dev/og-banner.png";
const TITLE = "Request Sinhala Subtitles | සිංහල උපසිරැසි සේවාව – PixelPopLK";
const DESC =
  "Sinhala subtitles for movies & TV series: චිත්‍රපට, K-drama, anime හෝ cartoon සඳහා ඔබට අවශ්‍ය සිංහල උපසිරැසි PixelPopLK වෙතින් ඉල්ලන්න.";

const types = [
  ["චිත්‍රපට (Movies)", "තනි චිත්‍රපටයක් හෝ චිත්‍රපට මාලාවක්."],
  ["TV Series", "එක episode එකක්, season එකක් හෝ සම්පූර්ණ කතා මාලාවම."],
  ["K-Drama", "කොරියානු සහ අනෙකුත් ආසියානු නාට්‍ය මාලා."],
  ["Anime", "Anime series සහ anime චිත්‍රපට."],
  ["Cartoons", "පොඩි අයටත් තේරෙන සරල බසකින්."],
  ["වෙනත් නිර්මාණ", "Documentary හෝ වෙනත් ඕනෑම භාෂාවක කතාවක්."],
];

const quality = [
  ["ස්වාභාවික සිංහල", "වචනෙන් වචනේ පෙරළන්නේ නැතුව, කියන අදහස අපි කතා කරන විදිහට."],
  ["කියවන්න පහසු පේළි", "දර්ශනය මගහැරෙන්නේ නැති වෙන්න කෙටි, පැහැදිලි වාක්‍ය."],
  ["වෙලාවට ගැළපෙන timing", "දෙබස ඇහෙන වෙලාවටම උපසිරැසිය තිරයට."],
];

const steps = [
  ["විස්තර එක්රැස් කරන්න", "නම, නිකුත් වූ වර්ෂය, සහ series එකක් නම් season හා episode අංක."],
  ["ඔබ ළඟ ඇති පිටපත කියන්න", "WEB-DL, BluRay වැනි release එක අනුව timing වෙනස් වෙනවා."],
  ["පණිවිඩයක් යවන්න", "Telegram හෝ Facebook හරහා අපට එවන්න."],
  ["එකඟ වූ පසු වැඩ ආරම්භ වේ", "මිල සහ ගතවන කාලය ගැන කතා කරලා තීරණය කරමු."],
];

const faqs = [
  ["මේ සේවාව නොමිලේද?", "වෙබ් අඩවියේ දැනටමත් පළ කර ඇති උපසිරැසි නොමිලේ බාගත කරගන්න පුළුවන්. ඔබ වෙනුවෙන්ම අලුතින් සකසන වැඩකට ගාස්තුවක් අය වෙනවා."],
  ["මිල තීරණය වෙන්නේ කොහොමද?", "ධාවන කාලය, episode ගණන, භාෂාව සහ වැඩේ හදිසිය වැනි කරුණු අනුවයි. ස්ථිර මිල ගණන් නැහැ; කතා කරලා එකඟ වෙමු."],
  ["කොච්චර කාලයක් යනවද?", "වැඩේ ප්‍රමාණය අනුව වෙනස් වෙනවා. ඔබට දිනයක් තියෙනවා නම් මුලින්ම කියන්න. එදිනට කළ හැකිද කියා අපි දන්වන්නම්."],
  ["ඉංග්‍රීසි නොවන කතාවකටත් පුළුවන්ද?", "ඕනෑම භාෂාවක කතාවක් ගැන විමසන්න. ඉංග්‍රීසි උපසිරැසියක් තියෙනවා නම් ඒකත් එවන්න. වැඩේ භාරගත හැකිද කියා කලින්ම කියන්නම්."],
  ["උපසිරැසිය මගේ video එකට ගැළපෙයිද?", "Timing සකසන්නේ release එකකට අනුවයි. ඒ නිසා ඔබේ video file එකේ සම්පූර්ණ නම සහ ධාවන කාලය එවන්න."],
  ["චිත්‍රපටයත් ලැබෙනවද?", "නැහැ. මේ සේවාවෙන් ලැබෙන්නේ උපසිරැසි පමණයි; video file සපයන්නේ නැහැ."],
];

const schema = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Service", name: "Sinhala Subtitle Request Service", serviceType: "Sinhala subtitle translation", url: URL_, description: DESC, provider: { "@type": "Organization", name: "PixelPopLK", url: "https://pixelpoplk.pages.dev" } },
    { "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
};

export const Route = createFileRoute("/sinhala-subtitle-service")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "index, follow" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "PixelPopLK" },
      { property: "og:locale", content: "si_LK" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: URL_ },
      { property: "og:image", content: IMAGE },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: URL_ }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(schema) }],
  }),
  component: ServicePage,
});

const btn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const wrap = "mx-auto max-w-5xl px-4 sm:px-6";
const h2 = "text-2xl font-bold leading-snug sm:text-3xl";
const inline = "font-semibold text-primary underline underline-offset-4";

function Contact() {
  return (
    <div className="flex flex-col justify-center gap-3 sm:flex-row">
      <a href="https://t.me/pixelpoplk_admin" target="_blank" rel="noopener noreferrer" data-no-ad="true" className={`${btn} bg-gradient-primary text-primary-foreground shadow-glow`}>
        <Send className="h-5 w-5" aria-hidden="true" /> Telegram හරහා පණිවිඩයක් යවන්න
      </a>
      <a href="https://www.facebook.com/share/1CgyZAWmrf/" target="_blank" rel="noopener noreferrer" data-no-ad="true" className={`${btn} border border-border bg-card hover:bg-muted`}>
        <FacebookIcon className="h-5 w-5" /> Facebook හරහා කතා කරන්න
      </a>
    </div>
  );
}

function ServicePage() {
  return (
    <div className="min-h-screen bg-background leading-relaxed text-foreground">
      <Navbar />
      <main>
        <header className="bg-[image:var(--gradient-hero)] py-12 text-center sm:py-20">
          <div className={wrap}>
            <h1 className="text-3xl font-extrabold leading-snug sm:text-5xl sm:leading-tight">
              ඔබ බලන්න ආස කතාවට සිංහල උපසිරැසි නැද්ද?
            </h1>
            <p className="mx-auto mb-8 mt-5 max-w-2xl text-muted-foreground sm:text-lg">
              චිත්‍රපටයක්, TV series එකක්, K-drama, anime හෝ cartoon එකක් වේවා, ඔබට අවශ්‍ය Sinhala subtitles අපෙන් ඉල්ලන්න.
            </p>
            <Contact />
            <p className="mt-4 text-sm text-muted-foreground">මිල වැඩේ අනුව සාකච්ඡා කර තීරණය කළ හැකියි.</p>

            <figure className="mx-auto mt-10 max-w-2xl">
              <div className="flex aspect-video flex-col items-center justify-end rounded-2xl border border-white/10 bg-black p-4 shadow-card sm:p-8">
                <p lang="en" className="text-sm text-white/60">“I’ve been waiting for you.”</p>
                <p className="mt-2 text-xl font-bold text-yellow-200 [text-shadow:0_2px_4px_#000] sm:text-3xl">මම ඔයා එනකම් බලාගෙන හිටියේ.</p>
              </div>
              <figcaption className="mt-3 text-sm text-muted-foreground">
                උදාහරණයක්: “මම ඔබ සඳහා බලා සිටිමින් සිටියා” වගේ යාන්ත්‍රික පරිවර්තනයක් නොව, කතා කරන සිංහල.
              </figcaption>
            </figure>
          </div>
        </header>

        <section aria-labelledby="types" className={`${wrap} py-12`}>
          <h2 id="types" className={h2}>ඔබට ඉල්ලිය හැකි දේ</h2>
          <dl className="mt-6 grid gap-x-10 sm:grid-cols-2">
            {types.map(([t, d]) => (
              <div key={t} className="border-t border-border py-4">
                <dt className="font-bold">{t}</dt>
                <dd className="text-muted-foreground">{d}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="quality" className="bg-muted/40 py-12">
          <div className={wrap}>
            <h2 id="quality" className={h2}>කියවන්න පහසු, රසවිඳීමට බාධාවක් නැති උපසිරැසි</h2>
            <ul className="mt-6 grid gap-6 sm:grid-cols-3">
              {quality.map(([t, d]) => (
                <li key={t} className="border-l-4 border-primary pl-4">
                  <h3 className="font-bold">{t}</h3>
                  <p className="text-muted-foreground">{d}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="how" className={`${wrap} py-12`}>
          <h2 id="how" className={h2}>උපසිරැසි ඉල්ලන්නේ මෙහෙමයි</h2>
          <ol className="mt-6 list-decimal space-y-4 pl-6 marker:font-bold marker:text-primary">
            {steps.map(([t, d]) => (
              <li key={t}>
                <h3 className="font-bold">{t}</h3>
                <p className="text-muted-foreground">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 font-semibold">මේ පණිවිඩය copy කරගෙන විස්තර පුරවන්න:</p>
          <pre className="mt-2 select-all whitespace-pre-wrap rounded-2xl border border-dashed border-border bg-card p-4 font-sans">
            {"ආයුබෝවන්, මට සිංහල උපසිරැසි අවශ්‍යයි.\nනම සහ වර්ෂය:\nSeason / Episode:\nVideo file එකේ නම:\nඅවශ්‍ය දිනය:"}
          </pre>
        </section>

        <section aria-labelledby="search" className={`${wrap} pb-12`}>
          <h2 id="search" className={h2}>“[කතාවේ නම] Sinhala subtitles” කියලා හොයනවද?</h2>
          <p className="mt-3 text-muted-foreground">
            ඉල්ලීමක් කරන්න කලින් අපේ <Link to="/movies" className={inline}>චිත්‍රපට උපසිරැසි</Link>,{" "}
            <Link to="/tv-series" className={inline}>TV series උපසිරැසි</Link> සහ{" "}
            <Link to="/latest" className={inline}>අලුතින්ම එකතු කළ උපසිරැසි</Link> බලන්න. ඔබ හොයන එක එහි නැත්නම් අපට කියන්න.
          </p>
        </section>

        <section aria-labelledby="faq" className={`${wrap} pb-12`}>
          <h2 id="faq" className={`${h2} mb-4`}>නිතර අසන ප්‍රශ්න</h2>
          {faqs.map(([q, a]) => (
            <details key={q} className="border-t border-border py-4">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-muted-foreground">{a}</p>
            </details>
          ))}
        </section>

        <section aria-labelledby="cta" className="bg-[image:var(--gradient-hero)] px-4 py-14 text-center">
          <h2 id="cta" className={`${h2} mb-6`}>ඊළඟට බලන්න ඕන කතාව මොකක්ද?</h2>
          <Contact />
        </section>
      </main>
      <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
        © PixelPopLK · <Link to="/" className={inline}>මුල් පිටුවට</Link>
      </footer>
    </div>
  );
}
