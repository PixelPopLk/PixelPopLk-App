import React, { useEffect, useState } from "react";
import { Download, Send, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const DIRECT_AD_URL = "https://directyp.org/4/dc67dd9ce96dd9a20b59e14a01a6a093";
const DIRECT_AD_CYCLE_KEY = "pixelpop_direct_ad_opened";

interface DownloadButtonProps {
  subtitleId: string | number;
  title?: string;
  label?: string;
  className?: string;
  variant?: "primary" | "direct" | "telegram";
  compact?: boolean;
}

export function DownloadButton({
  subtitleId,
  title = "Subtitle",
  label,
  className,
  variant = "direct",
  compact = false,
}: DownloadButtonProps) {
  const normalizedVariant = variant === "telegram" ? "telegram" : "direct";
  const [signedUrl, setSignedUrl] = useState<string>("");
  const [status, setStatus] = useState<"idle" | "starting" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [adOpened, setAdOpened] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const numericId = Number(subtitleId);
    if (!Number.isInteger(numericId) || numericId < 1) return;

    fetch("/api/download-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subtitleId: numericId,
        variant: normalizedVariant,
        title,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { downloadUrl?: string } | null) => {
        if (!cancelled && data?.downloadUrl) {
          setSignedUrl(data.downloadUrl);
        }
      })
      .catch(() => {
        /* fallback handled on click */
      });

    return () => {
      cancelled = true;
    };
  }, [subtitleId, normalizedVariant, title]);

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setErrorMsg("");

    if (status === "starting" || status === "done") return;

    // Direct downloads use a two-step popunder flow:
    // first click opens the sponsor tab; the next click starts the download.
    // Telegram navigation never passes through the sponsor flow.
    if (normalizedVariant === "direct" && sessionStorage.getItem(DIRECT_AD_CYCLE_KEY) !== "1") {
      window.open(DIRECT_AD_URL, "_blank", "noopener,noreferrer");
      sessionStorage.setItem(DIRECT_AD_CYCLE_KEY, "1");
      setAdOpened(true);
      return;
    }

    let targetUrl = signedUrl;
    if (!targetUrl) {
      setStatus("starting");
      try {
        const res = await fetch("/api/download-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subtitleId: Number(subtitleId),
            variant: normalizedVariant,
            title,
          }),
        });
        const data = (await res.json()) as { downloadUrl?: string; error?: string };
        if (!res.ok || !data.downloadUrl) {
          throw new Error(data.error || "Download link is currently unavailable.");
        }
        targetUrl = data.downloadUrl;
        setSignedUrl(targetUrl);
      } catch (err) {
        setStatus("error");
        setErrorMsg(err instanceof Error ? err.message : "Download failed. Please try again.");
        return;
      }
    }

    setStatus("done");
    // Follow the same-origin endpoint; it returns a 302 to either the
    // Telegram destination or a file URL with Content-Disposition: attachment.
    // This is more reliable than an <a download> across a cross-origin redirect.
    window.location.assign(targetUrl);

    if (normalizedVariant === "direct") {
      // Browsers do not expose a reliable "file fully saved" event for
      // cross-origin attachment downloads, so re-arm the sponsor after 10s
      // from successfully triggering the download request.
      window.setTimeout(() => {
        sessionStorage.removeItem(DIRECT_AD_CYCLE_KEY);
        setAdOpened(false);
        setStatus("idle");
      }, 10_000);
    } else {
      window.setTimeout(() => {
        setStatus((prev) => (prev === "done" ? "idle" : prev));
      }, 3500);
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        data-no-ad="true"
        data-download="true"
        onClick={handleClick}
        className={
          className ??
          "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-primary text-primary-foreground text-xs font-bold shadow-sm hover:opacity-95 active:scale-95 transition cursor-pointer shrink-0"
        }
      >
        {status === "starting" ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : normalizedVariant === "telegram" ? (
          <Send className="w-3.5 h-3.5" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        <span>{adOpened && normalizedVariant === "direct" ? "Tap again to download" : label || (normalizedVariant === "telegram" ? "Telegram" : "Download")}</span>
      </button>
    );
  }

  const buttonStyle =
    normalizedVariant === "telegram"
      ? "border-sky-400/30 bg-gradient-to-r from-sky-600 via-blue-600 to-blue-700 hover:brightness-110 focus-visible:ring-sky-400"
      : "border-rose-400/30 bg-gradient-primary hover:brightness-110 focus-visible:ring-primary";

  return (
    <div className="flex w-full flex-col gap-2">
      <button
        type="button"
        data-no-ad="true"
        data-download="true"
        onClick={handleClick}
        className={
          className ??
          `group relative inline-flex min-h-[64px] w-full items-center gap-3.5 overflow-hidden rounded-2xl border px-4 py-3 text-left font-semibold text-white shadow-glow transition-all duration-200 active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${buttonStyle}`
        }
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20">
          {status === "starting" ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : status === "done" ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : normalizedVariant === "telegram" ? (
            <Send className="h-5 w-5" />
          ) : (
            <Download className="h-5 w-5" />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
          <span className="text-sm font-extrabold leading-tight sm:text-base">
            {status === "done"
              ? normalizedVariant === "telegram"
                ? "Opening Telegram..."
                : "Downloading Subtitle..."
              : adOpened && normalizedVariant === "direct"
                ? "Ad opened — tap again to download"
                : label ||
                  (normalizedVariant === "telegram"
                    ? "Telegram Video / Link"
                    : "Download Sinhala Subtitle (.zip)")}
          </span>
          <span className="text-[11px] font-medium leading-tight opacity-85">
            {normalizedVariant === "telegram"
              ? "Get movie/episode via Telegram channel"
              : adOpened
                ? "Return from the ad and tap once more"
                : "Instant direct download • UTF-8 Sinhala"}
          </span>
        </span>
      </button>

      {errorMsg && (
        <div className="flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
