import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Download,
  CheckCircle2,
  Loader2,
  Send,
  AlertCircle,
} from "lucide-react";
import { logDownload } from "@/integrations/supabase/client";

const AD_URL =
  "https://directyp.org/4/dc67dd9ce96dd9a20b59e14a01a6a093";
const AD_DOMAIN_PROBES = [
  "https://bancadeltempoidea.org/22/9dd5c8b0fb237459ed96d9d5952c404d",
  "https://aarems.org/1/bbbc3f25184505e76457cefd0de317f0",
];

const RESET_DELAY_MS = 30 * 1000;

async function areAdDomainsBlocked(): Promise<boolean> {
  if (typeof window === "undefined" || !navigator.onLine) return false;

  const probe = async (url: string) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    try {
      await fetch(url, { mode: "no-cors", cache: "no-store", signal: controller.signal });
      return true;
    } catch {
      return false;
    } finally {
      window.clearTimeout(timer);
    }
  };

  const results = await Promise.all(AD_DOMAIN_PROBES.map(probe));
  if (results.some(Boolean)) return false;

  try {
    const selfCheck = await fetch("/robots.txt", { method: "HEAD", cache: "no-store" });
    return selfCheck.ok;
  } catch {
    return false;
  }
}

// Safe URL Validator: ඕනෑම වලංගු HTTP / HTTPS link එකකට ඉඩ දීම
export function isSafeUrl(url: string | null | undefined): boolean {
  if (!url || typeof window === "undefined") return false;
  try {
    const cleanUrl = url.trim();
    if (cleanUrl.startsWith("/")) return true;
    const parsed = new URL(cleanUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function triggerBrowserDownload(rawUrl: string, title?: string) {
  const fullUrl = rawUrl.trim();
  const rawTitle = title || "Subtitle";
  const safeTitle = rawTitle
    .replace(/[^a-zA-Z0-9\s\-_().]/g, "")
    .replace(/\s+/g, " ")
    .trim() || "Subtitle";

  try {
    if (fullUrl.startsWith("/")) {
      window.open(fullUrl, "_blank", "noopener,noreferrer");
      return;
    }

    const urlObj = new URL(fullUrl);
    const extMatch = urlObj.pathname.match(/\.(zip|rar|7z|srt|sub|ass)$/i);
    const extension = extMatch ? extMatch[1].toLowerCase() : "zip";
    const fileName = `${safeTitle} Sinhala Sub - PixelPopLK.${extension}`;

    const isCloudHost =
      /drive\.google\.com|mediafire\.com|mega\.nz|dropbox\.com|pixeldrain\.com|1drv\.ms/i.test(
        urlObj.hostname,
      );
    if (isCloudHost) {
      window.open(fullUrl, "_blank", "noopener,noreferrer");
      return;
    }

    if (urlObj.hostname.endsWith("supabase.co")) {
      urlObj.searchParams.set("download", fileName);
    }
    const downloadUrl = urlObj.toString();

    const a = document.createElement("a");
    a.href = downloadUrl;
    a.setAttribute("download", fileName);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    window.open(fullUrl, "_blank", "noopener,noreferrer");
  }
}

interface DownloadButtonProps {
  subtitleId?: string | number;
  title?: string;
  label?: string;
  className?: string;
  variant?: "primary" | "direct" | "telegram";
}

type ButtonState = "idle" | "loading" | "ready";

export function DownloadButton({
  subtitleId,
  title,
  label,
  className,
  variant = "direct",
}: DownloadButtonProps) {
  const normalizedVariant = variant === "telegram" ? "telegram" : "direct";

  const [state, setState] = useState<ButtonState>("idle");
  const [downloadLink, setDownloadLink] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [adWarning, setAdWarning] = useState<string>("");

  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const adNetworkBlockedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void areAdDomainsBlocked().then((blocked) => {
      if (!cancelled) adNetworkBlockedRef.current = blocked;
    });
    return () => {
      cancelled = true;
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const fetchDirectLink = useCallback(async (): Promise<{ link: string | null; error?: string }> => {
    if (!subtitleId) return { link: null };
    try {
      const response = await fetch("/api/download-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "direct",
          subtitleId: Number(subtitleId),
          variant: normalizedVariant,
        }),
      });
      const data = (await response.json()) as { link?: unknown; error?: unknown };
      if (!response.ok) {
        return {
          link: null,
          error: typeof data.error === "string" ? data.error : "Download link එක ලබාගත නොහැක.",
        };
      }
      return { link: typeof data.link === "string" ? data.link.trim() : null };
    } catch {
      return { link: null, error: "Download සේවාවට සම්බන්ධ විය නොහැක. නැවත උත්සාහ කරන්න." };
    }
  }, [subtitleId, normalizedVariant]);

  const startDownload = useCallback(
    (finalUrl: string) => {
      if (normalizedVariant === "telegram") {
        window.open(finalUrl.trim(), "_blank", "noopener,noreferrer");
      } else {
        triggerBrowserDownload(finalUrl, title);
      }
      logDownload(subtitleId, normalizedVariant);
    },
    [normalizedVariant, subtitleId, title],
  );

  const handleButtonClick = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (state === "loading") return;

    if (state === "ready" && downloadLink && isSafeUrl(downloadLink)) {
      startDownload(downloadLink);
      return;
    }

    if (adNetworkBlockedRef.current) {
      setErrorMsg("");
      setAdWarning(
        "ඔබගේ VPN Ad-blocker, Private DNS, හෝ Adblocker මගින් දැන්වීම් අවහිර කර ඇත. කරුණාකර එය ඕෆ් කර පිටුව Refresh කර නැවත උත්සාහ කරන්න.",
      );
      return;
    }

    setAdWarning("");
    setErrorMsg("");

    // Open the ad URL immediately on user click without requiring a 5s wait.
    try {
      const adWindow = window.open(AD_URL, "_blank", "noopener,noreferrer");
      if (adWindow) adWindow.opener = null;
    } catch {
      /* noop */
    }

    setState("loading");
    const result = await fetchDirectLink();

    if (result.error) {
      setErrorMsg(result.error);
      setState("idle");
      setTimeout(() => setErrorMsg(""), 6000);
      return;
    }

    if (!result.link || !isSafeUrl(result.link)) {
      setErrorMsg(
        "මෙම උපසිරැසිය සඳහා download link එකක් තවමත් එක් කර නොමැත. කරුණාකර සුළු වේලාවකින් නැවත උත්සාහ කරන්න.",
      );
      setState("idle");
      setTimeout(() => setErrorMsg(""), 6000);
      return;
    }

    setDownloadLink(result.link);
    setState("ready");

    // Brief pause so the ad tab opens cleanly before starting the file download.
    window.setTimeout(() => {
      startDownload(result.link!);
    }, 600);

    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      setState("idle");
      setDownloadLink("");
    }, RESET_DELAY_MS);
  };

  const getButtonContent = () => {
    switch (state) {
      case "idle":
        return (
          <>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20">
              {normalizedVariant === "telegram" ? <Send className="h-5 w-5" /> : <Download className="h-5 w-5" />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left">
              <span className="text-sm font-extrabold leading-tight sm:text-base">
                {label || (normalizedVariant === "telegram" ? "Open Video in Telegram" : "Direct Download (.zip)")}
              </span>
              <span className="text-[11px] font-medium leading-tight opacity-80">
                {normalizedVariant === "telegram" ? "Open video through Telegram" : "Download subtitle package (.ZIP)"}
              </span>
            </span>
            <span className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1.5 text-[11px] font-bold ring-1 ring-white/15">
              {normalizedVariant === "telegram" ? "OPEN" : "GET"}
            </span>
          </>
        );

      case "loading":
        return (
          <>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15">
              <Loader2 className="h-5 w-5 animate-spin" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col items-start text-left">
              <span className="text-sm font-extrabold">Preparing download...</span>
              <span className="text-[11px] font-medium opacity-80">Please wait a moment</span>
            </span>
          </>
        );

      case "ready":
        return (
          <>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left">
              <span className="text-sm font-extrabold leading-tight sm:text-base">
                {normalizedVariant === "telegram" ? "Open Video in Telegram" : "Download Started"}
              </span>
              <span className="text-[11px] font-medium leading-tight opacity-80">
                Click again if it didn&apos;t open automatically
              </span>
            </span>
            <Download className="h-5 w-5 shrink-0" />
          </>
        );
    }
  };

  const getButtonClass = () => {
    const base =
      "group relative inline-flex min-h-[76px] w-full max-w-md items-center gap-3 overflow-hidden rounded-2xl border px-4 py-3.5 text-left font-semibold transition-all duration-200 active:scale-[0.985] select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";
    switch (state) {
      case "idle":
        return normalizedVariant === "telegram"
          ? base + " border-sky-400/30 bg-gradient-to-r from-sky-600 via-blue-600 to-blue-700 text-white focus-visible:ring-sky-400"
          : base + " border-rose-400/30 bg-gradient-to-r from-rose-600 via-rose-600 to-red-700 text-white focus-visible:ring-rose-400";
      case "loading":
        return base + " border-indigo-300/30 bg-gradient-to-r from-indigo-600 to-violet-700 text-white focus-visible:ring-indigo-400";
      case "ready":
        return base + " border-emerald-300/30 bg-gradient-to-r from-emerald-600 to-teal-700 text-white focus-visible:ring-emerald-400";
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      <button
        type="button"
        data-no-ad="true"
        data-download="true"
        onClick={handleButtonClick}
        className={className ? `${className} ${getButtonClass()}` : getButtonClass()}
      >
        {getButtonContent()}
      </button>

      {adWarning && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2 text-xs font-semibold text-amber-800 dark:text-amber-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{adWarning}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-1.5 p-2 rounded-xl bg-destructive/15 text-destructive border border-destructive/30 text-xs font-semibold animate-shake">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
