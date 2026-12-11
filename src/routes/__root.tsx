import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useLocation,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { PwaInstallPrompt } from "../components/PwaInstallPrompt";

const CLICK_AD_URL = "https://directyp.org/4/dc67dd9ce96dd9a20b59e14a01a6a093";
const CLICK_AD_COOLDOWN_MS = 20_000;
const LAST_CLICK_AD_STORAGE_KEY = "pxl_sidebar_last_ad_time";
const POPUNDER_SCRIPT_URL =
  "https://aarems.org/1/bbbc3f25184505e76457cefd0de317f0";

function isAdminPathname(pathname: string) {
  return pathname === "/manage-admin" || pathname.startsWith("/manage-admin/");
}

function isDownloadPathname(pathname: string) {
  return (
    pathname === "/content" ||
    pathname.startsWith("/content/") ||
    pathname === "/episode" ||
    pathname.startsWith("/episode/")
  );
}

function isAdScriptExcludedPathname(pathname: string) {
  return (
    isAdminPathname(pathname) ||
    isDownloadPathname(pathname) ||
    pathname === "/VerifyAd" ||
    pathname === "/verify.html"
  );
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error }: { error: Error; reset: () => void }) {
  console.error(error);
  useRouter();

  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });

    if (
      error?.message?.includes("dynamically imported module") ||
      error?.message?.includes("Unexpected token")
    ) {
      const lastReload = sessionStorage.getItem("last_chunk_reload");
      const now = Date.now();
      if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
        sessionStorage.setItem("last_chunk_reload", String(now));
        window.location.reload();
      }
    }
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 cursor-pointer"
          >
            Refresh Page
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Cache public SSR HTML at the edge. Private/admin/search/API responses are
  // explicitly excluded so user-specific data is never shared.
  headers: ({ matches }) => {
    const pathname = matches.at(-1)?.pathname ?? "/";
    const isPrivateOrDynamic =
      pathname.startsWith("/manage-admin") ||
      pathname.startsWith("/search") ||
      pathname.startsWith("/api/");

    if (isPrivateOrDynamic) {
      return {
        "Cache-Control": "no-store",
        "CDN-Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      };
    }

    return {
      "Cache-Control":
        "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
      "CDN-Cache-Control":
        "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400",
    };
  },
  head: ({ matches }) => {
    const pathname = matches.at(-1)?.pathname ?? "/";
    const shouldLoadPopunder = !isAdScriptExcludedPathname(pathname);

    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "Free Sinhala Subtitles for Movies & TV Series | සිංහල උපසිරැසි | Sinhala Sub" },
        { name: "theme-color", content: "#0e0e12" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      ],
      links: [
        { rel: "icon", href: "/logo.png", type: "image/png" },
        { rel: "apple-touch-icon", href: "/logo.png" },
        { rel: "manifest", href: "/manifest.json" },
        { rel: "alternate", type: "text/plain", href: "/llms.txt", title: "LLM Information" },
        { rel: "stylesheet", href: appCss },
      ],
      // Adsterra is inserted into document.head by RootComponent after hydration.
      // This avoids relying on route-head script reconciliation during client navigation.
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "PixelPopLK",
  "alternateName": ["PixelPop LK", "සිංහල උපසිරැසි", "Sinhala Subtitles"],
  "url": "https://pixelpoplk.pages.dev",
  "description": "Free Sinhala subtitles (.srt / .zip) for movies and TV series in Sri Lanka. Curated, fast, and direct or Telegram downloads.",
  "inLanguage": ["en", "si"],
  "potentialAction": {
    "@type": "SearchAction",
    "target": "https://pixelpoplk.pages.dev/search?q={search_term_string}",
    "query-input": "required name=search_term_string",
  },
};

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="si">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var theme = localStorage.getItem('theme');
                var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                document.documentElement.classList.toggle(
                  'dark',
                  theme === 'dark' || (!theme && prefersDark)
                );
              } catch (e) {
                document.documentElement.classList.remove('dark');
              }
            `,
          }}
        />
        <HeadContent />

        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('vite:preloadError', function() {
                var lastReload = sessionStorage.getItem('last_chunk_reload');
                var now = Date.now();
                if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
                  sessionStorage.setItem('last_chunk_reload', String(now));
                  window.location.reload();
                }
              });
              window.addEventListener('error', function(e) {
                if (e.message && (e.message.includes('dynamically imported module') || e.message.includes('Unexpected token'))) {
                  var lastReload = sessionStorage.getItem('last_chunk_reload');
                  var now = Date.now();
                  if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
                    sessionStorage.setItem('last_chunk_reload', String(now));
                    window.location.reload();
                  }
                }
              });
            `,
          }}
        />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />

        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').catch(function() {});
                });
              }
            `,
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />

      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const location = useLocation();
  const isAdminPage = isAdminPathname(location.pathname);
  const isDownloadPage = isDownloadPathname(location.pathname);
  const isAdScriptExcludedPage = isAdScriptExcludedPathname(location.pathname);
  const [adBlockDetected, setAdBlockDetected] = useState(false);

  useEffect(() => {
    if (isAdScriptExcludedPathname(location.pathname)) return;

    // Load the provider once per document. Appending to <head> after hydration
    // makes the script run reliably on both SSR entry and client-side routes.
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-pxl-adsterra="true"]',
    );
    if (existing) return;

    const script = document.createElement("script");
    script.src = POPUNDER_SCRIPT_URL;
    script.setAttribute("data-cfasync", "false");
    script.setAttribute("data-pxl-adsterra", "true");
    document.head.appendChild(script);
  }, [location.pathname]);

  useEffect(() => {
    const isSearchBot =
      typeof navigator !== "undefined" &&
      (navigator.webdriver ||
        /googlebot|google-inspectiontool|adsbot-google|storebot-google|mediapartners-google|googleother|bingbot|duckduckbot|applebot|slurp|yandexbot|baiduspider|oai-searchbot|chatgpt-user|perplexitybot|claude-searchbot|chrome-lighthouse|pagespeed/i.test(
          navigator.userAgent,
        ));

    if (isAdminPage || isSearchBot) {
      setAdBlockDetected(false);
      return;
    }

    let cancelled = false;
    let baitScript: HTMLScriptElement | null = null;

    // 1. CSS bait check (catches cosmetic adblockers & adblock browsers)
    const baitClasses = [
      "adsbox",
      "ad-placement",
      "ad-banner",
      "adsbygoogle",
      "text-ad",
      "ad-unit",
      "ad-slot",
      "advertisement",
      "sponsored-content",
    ];
    const baits = baitClasses.map((className) => {
      const bait = document.createElement("div");
      bait.className = className;
      bait.setAttribute("aria-hidden", "true");
      bait.style.cssText =
        "position:absolute;top:-10000px;left:-10000px;width:10px;height:10px;pointer-events:none;";
      document.body.appendChild(bait);
      return bait;
    });

    const confirmSameOriginOnline = async () => {
      try {
        const selfCheck = await fetch("/robots.txt", {
          method: "HEAD",
          cache: "no-store",
        });
        return selfCheck.ok;
      } catch {
        // Network itself is down — do not falsely lock out normal visitors.
        return false;
      }
    };

    const detectAdBlocker = async () => {
      const hiddenBaitCount = baits.filter((bait) => {
        const style = window.getComputedStyle(bait);
        const rect = bait.getBoundingClientRect();
        return (
          bait.offsetHeight === 0 ||
          bait.offsetWidth === 0 ||
          rect.width === 0 ||
          rect.height === 0 ||
          style.display === "none" ||
          style.visibility === "hidden" ||
          style.visibility === "collapse"
        );
      }).length;

      baits.forEach((bait) => bait.remove());
      if (cancelled) return;

      if (hiddenBaitCount >= 2) {
        setAdBlockDetected(true);
        return;
      }

      // 2. Same-origin /ads.js bait script check (catches uBlock Origin, AdGuard, Brave Shields, etc.)
      // Avoids external ad-domain probes so normal ISP/DNS/network conditions never cause false positives.
      if (navigator.onLine) {
        const win = window as Window & { __pxlAdBaitLoaded?: boolean };
        win.__pxlAdBaitLoaded = false;

        const scriptLoaded = await new Promise<boolean>((resolve) => {
          const script = document.createElement("script");
          baitScript = script;
          script.src = `/ads.js?t=${Date.now()}`;
          script.async = true;
          script.onload = () => resolve(win.__pxlAdBaitLoaded === true);
          script.onerror = () => resolve(false);
          document.head.appendChild(script);
        });

        baitScript?.remove();
        baitScript = null;
        if (cancelled) return;

        if (scriptLoaded) {
          setAdBlockDetected(false);
        } else if (await confirmSameOriginOnline()) {
          if (!cancelled) setAdBlockDetected(true);
        }
      }
    };

    const timer = window.setTimeout(() => {
      void detectAdBlocker();
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      baits.forEach((bait) => bait.remove());
      baitScript?.remove();
    };
  }, [isAdminPage, location.pathname]);

  // Adsterra is emitted by route head metadata. Force a document navigation
  // whenever crossing between ad-eligible and excluded route groups so scripts
  // and vendor-installed listeners cannot leak across page scopes.
  useEffect(() => {
    const guardAdScopeNavigation = (event: MouseEvent) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || (anchor.target && anchor.target !== "_self")) return;

      let destination: URL;
      try {
        destination = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (destination.origin !== window.location.origin) return;

      const currentPageIsExcluded = isAdScriptExcludedPathname(window.location.pathname);
      const destinationIsExcluded = isAdScriptExcludedPathname(destination.pathname);
      if (!currentPageIsExcluded && !destinationIsExcluded) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.assign(destination.href);
    };

    window.addEventListener("click", guardAdScopeNavigation, true);
    return () => window.removeEventListener("click", guardAdScopeNavigation, true);
  }, []);

  // Keep the existing Directyp click ad on subtitle/episode download pages only.
  // The actual Download buttons keep their dedicated five-second flow below.
  useEffect(() => {
    if (!isDownloadPage || isAdminPage || adBlockDetected) return;

    const handleGlobalClick = (event: MouseEvent) => {
      if (isAdminPathname(window.location.pathname)) return;
      const win = window as Window & { __pxlIsMovieContent?: boolean };
      // /content is shared by movie and series pages. Only resolved Movie
      // pages may use the legacy Directyp click popup; series and unresolved
      // content pages must never fall through to Directyp.
      if (window.location.pathname.startsWith("/content/") && win.__pxlIsMovieContent !== true) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;

      // Download buttons have their own dedicated ad flow. Never stack a
      // site-wide popup on top of the Direct Download / Telegram Download action.
      if (
        target.closest(
          '[data-download="true"], [data-download], [data-download-zone="true"], [data-no-ad="true"], a[download]',
        )
      ) {
        return;
      }

      const isInsidePopup = target.closest(
        '[role="dialog"], [role="alertdialog"], [aria-modal="true"], ' +
          ".modal, .dialog, .popup, [data-radix-dialog-content], " +
          "[data-sonner-toast], [data-toast], .toast, [role='alert'], " +
          '[class*="overlay"], [class*="backdrop"], [data-no-ad="true"]',
      );
      if (isInsidePopup) return;

      const clickable = target.closest(
        "a, button, [role='button'], [data-clickable='true']",
      ) as HTMLElement | null;
      if (!clickable) return;

      const linkElement = clickable.closest("a") as HTMLAnchorElement | null;
      const targetUrl = linkElement?.href ?? null;

      if (targetUrl) {
        try {
          const targetPath = new URL(targetUrl, window.location.href).pathname;
          if (isAdminPathname(targetPath)) return;
        } catch {
          // Ignore malformed link targets and continue with the normal checks.
        }
      }

      const now = Date.now();
      try {
        const lastAdTime = Number(localStorage.getItem(LAST_CLICK_AD_STORAGE_KEY) || 0);
        if (Number.isFinite(lastAdTime) && now - lastAdTime < CLICK_AD_COOLDOWN_MS) {
          return;
        }
        localStorage.setItem(LAST_CLICK_AD_STORAGE_KEY, String(now));
      } catch {
        // If storage is disabled, the popup is still only attempted on a click.
      }

      window.open(CLICK_AD_URL, "_blank", "noopener,noreferrer");
    };

    document.addEventListener("click", handleGlobalClick);
    return () => document.removeEventListener("click", handleGlobalClick);
  }, [isDownloadPage, isAdminPage, adBlockDetected]);

  const retryAfterDisablingGate = () => {
    window.location.reload();
  };

  const gateActive = adBlockDetected && !isAdminPage;

  return (
    <QueryClientProvider client={queryClient}>
      <PwaInstallPrompt />
      <Outlet />
      {gateActive && (
        <div
          className="fixed inset-0 z-[100000] flex min-h-screen items-center justify-center overflow-y-auto bg-background/95 px-4 py-8 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="adblock-gate-title"
          aria-describedby="adblock-gate-description"
        >
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl">
            <h2 id="adblock-gate-title" className="text-xl font-bold text-foreground">
              Adblocker Detected!
            </h2>
            <p id="adblock-gate-description" className="mt-3 text-sm leading-6 text-muted-foreground">
              කරුණාකර Adblocker ඕෆ් කර නැවත උත්සාහ කරන්න. (Please disable your adblocker to support free subtitles.)
            </p>
            <button
              type="button"
              onClick={retryAfterDisablingGate}
              className="mt-5 inline-flex w-full items-center justify-center rounded-md bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 cursor-pointer"
            >
              නැවත උත්සාහ කරන්න
            </button>
          </div>
        </div>
      )}
    </QueryClientProvider>
  );
}
