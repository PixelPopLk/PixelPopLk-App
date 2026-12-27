import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, Download, Upload, RotateCcw, CheckCircle2, FileText } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { buildBreadcrumbSchema, SITE_URL } from "@/lib/seo";

const TITLE = "Free SRT Subtitle Timing Sync Tool | PixelPopLK";
const DESC =
  "Fix out-of-sync Sinhala or English .srt subtitles directly in your browser. Shift subtitle timing forward or backward in milliseconds with zero upload required.";

export const Route = createFileRoute("/tools/subtitle-sync")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: `${SITE_URL}/tools/subtitle-sync` },
      { property: "og:type", content: "website" },
      { property: "og:image", content: `${SITE_URL}/og-banner.png` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/tools/subtitle-sync` }],
  }),
  component: SubtitleSyncToolPage,
});

function parseTimestampMs(ts: string): number | null {
  const m = ts.trim().match(/^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const ms = Number(m[4]);
  return ((h * 60 + min) * 60 + sec) * 1000 + ms;
}

function formatTimestampMs(totalMs: number): string {
  const clamped = Math.max(0, Math.round(totalMs));
  const h = Math.floor(clamped / 3_600_000);
  const min = Math.floor((clamped % 3_600_000) / 60_000);
  const sec = Math.floor((clamped % 60_000) / 1000);
  const ms = clamped % 1000;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

function shiftSrtContent(content: string, offsetMs: number): { shifted: string; lineCount: number } {
  let lineCount = 0;
  const shifted = content.replace(
    /(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/g,
    (_match, startTs, endTs) => {
      const start = parseTimestampMs(startTs);
      const end = parseTimestampMs(endTs);
      if (start === null || end === null) return _match;
      lineCount++;
      return `${formatTimestampMs(start + offsetMs)} --> ${formatTimestampMs(end + offsetMs)}`;
    },
  );
  return { shifted, lineCount };
}

function SubtitleSyncToolPage() {
  const [fileName, setFileName] = useState<string>("");
  const [rawContent, setRawContent] = useState<string>("");
  const [offsetSeconds, setOffsetSeconds] = useState<number>(0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setRawContent(typeof ev.target?.result === "string" ? ev.target.result : "");
    };
    reader.readAsText(file, "UTF-8");
  };

  const offsetMs = Math.round(offsetSeconds * 1000);
  const { shifted, lineCount } = rawContent
    ? shiftSrtContent(rawContent, offsetMs)
    : { shifted: "", lineCount: 0 };

  const previewLines = shifted.split(/\r?\n/).slice(0, 18).join("\n");

  const handleDownload = () => {
    if (!shifted) return;
    const blob = new Blob([shifted], { type: "application/x-subrip;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const base = fileName ? fileName.replace(/\.srt$/i, "") : "subtitle";
    a.download = `${base}-synced-PixelPopLK.srt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbSchema([
        { name: "Home", url: SITE_URL },
        { name: "Subtitle Sync Tool", url: `${SITE_URL}/tools/subtitle-sync` },
      ]),
      {
        "@type": "WebApplication",
        name: "PixelPopLK SRT Subtitle Sync Tool",
        url: `${SITE_URL}/tools/subtitle-sync`,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        description: DESC,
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

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-bold mb-3">
            <Clock className="w-3.5 h-3.5" /> 100% Free &amp; Private Browser Tool
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            SRT Subtitle <span className="text-gradient">Timing Sync Tool</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed max-w-2xl">
            උපසිරැසි පේළි වීඩියෝවට වඩා කලින් හෝ පසුව වැටෙනවා නම්, ඔබගේ `.srt` ගොනුව මෙතැනට තෝරා අවශ්‍ය තත්පර ගණන ඉදිරියට (+) හෝ පසුපසට (-) කර එවෙලේම බාගත කරගන්න.
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card space-y-6">
          {/* File Upload */}
          <label className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed border-border hover:border-primary/60 bg-muted/30 cursor-pointer transition text-center">
            <Upload className="w-8 h-8 text-primary" />
            <div>
              <p className="text-sm font-bold text-foreground">
                {fileName ? fileName : "Choose your .srt subtitle file"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Processed locally in your browser — UTF-8 Sinhala supported
              </p>
            </div>
            <input type="file" accept=".srt,text/plain" onChange={handleFileChange} className="hidden" />
          </label>

          {/* Shift Controls */}
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label htmlFor="offset-seconds" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Time Shift (Seconds)
              </label>
              <span className="text-xs font-bold text-primary">
                {offsetSeconds > 0 ? `+${offsetSeconds}s (Later)` : offsetSeconds < 0 ? `${offsetSeconds}s (Earlier)` : "0s (Original)"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[-5, -2, -1, -0.5, 0.5, 1, 2, 5].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => setOffsetSeconds((s) => Number((s + delta).toFixed(2)))}
                  className="px-3 py-1.5 rounded-xl border border-border bg-muted/50 hover:border-primary/50 text-xs font-bold transition cursor-pointer"
                >
                  {delta > 0 ? `+${delta}s` : `${delta}s`}
                </button>
              ))}
              <input
                id="offset-seconds"
                type="number"
                step="0.1"
                value={offsetSeconds}
                onChange={(e) => setOffsetSeconds(Number(e.target.value) || 0)}
                className="w-28 px-3 py-1.5 rounded-xl border border-border bg-background text-xs font-bold text-center"
              />
              <button
                type="button"
                onClick={() => setOffsetSeconds(0)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>

          {/* Preview & Download */}
          {rawContent && (
            <div className="space-y-4 pt-2 border-t border-border/60">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-500">
                  <CheckCircle2 className="w-4 h-4" /> Found {lineCount} timed subtitle cues
                </span>
                <span className="text-muted-foreground inline-flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" /> Live Preview
                </span>
              </div>

              <pre className="p-4 rounded-2xl bg-muted/40 border border-border text-xs font-mono overflow-x-auto max-h-56 leading-relaxed">
                {previewLines}
              </pre>

              <button
                type="button"
                onClick={handleDownload}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-primary text-primary-foreground font-bold text-sm shadow-glow hover:opacity-95 transition cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download Synced .SRT
              </button>
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Looking for Sinhala subtitles?{" "}
          <Link to="/movies" className="text-primary font-semibold hover:underline">
            Browse Movies
          </Link>{" "}
          or{" "}
          <Link to="/tv-series" className="text-primary font-semibold hover:underline">
            Browse TV Series
          </Link>
        </p>
      </main>
      <Footer />
    </div>
  );
}
