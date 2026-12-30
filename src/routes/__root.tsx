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

const POPUNDER_SCRIPT_URL = "https://aarems.org/1/bbbc3f25184505e76457cefd0de317f0";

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
  head: () => ({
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
  }),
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

        {/* Google Tag Manager */}
        <script
          dangerouslySetInnerHTML={{
            __html: "(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-N7SMDX72');",
          }}
        />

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
        {/* Google Tag Manager (noscript) */}
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-N7SMDX72"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
            title="Google Tag Manager"
          />
        </noscript>
        {children}
        <Scripts />

      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const location = useLocation();
  const isAdminPage =
    location.pathname === "/manage-admin" ||
    location.pathname.startsWith("/manage-admin/");
  const isServicePage = location.pathname === "/sinhala-subtitle-service";
  const [adBlockDetected, setAdBlockDetected] = useState(false);

  useEffect(() => {
    const isSearchBot =
      typeof navigator !== "undefined" &&
      (navigator.webdriver ||
        /googlebot|google-inspectiontool|adsbot-google|storebot-google|mediapartners-google|googleother|bingbot|duckduckbot|applebot|slurp|yandexbot|baiduspider|oai-searchbot|chatgpt-user|perplexitybot|claude-searchbot|chrome-lighthouse|pagespeed/i.test(
          navigator.userAgent,
        ));

    if (isAdminPage || isServicePage || isSearchBot) {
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

  // Load popunder on public pages, but keep the paid subtitle request page ad-free.
  useEffect(() => {
    const win = window as Window & { __pxlPopunderLoaded?: boolean };

    // If navigation happened inside an SPA after the popunder script was loaded,
    // reload once so its global click listener is cleared on the service page.
    if (isServicePage && win.__pxlPopunderLoaded) {
      win.__pxlPopunderLoaded = false;
      window.location.replace(location.href);
      return;
    }

    if (isAdminPage || isServicePage || adBlockDetected) return;

    const existing = document.querySelector(`script[src="${POPUNDER_SCRIPT_URL}"]`);
    if (existing) {
      win.__pxlPopunderLoaded = true;
      return;
    }

    win.__pxlPopunderLoaded = true;
    const script = document.createElement("script");
    script.src = POPUNDER_SCRIPT_URL;
    script.setAttribute("data-cfasync", "false");
    script.async = true;
    document.body.appendChild(script);
  }, [isAdminPage, isServicePage, adBlockDetected, location.href]);

  const retryAfterDisablingGate = () => {
    window.location.reload();
  };

  const gateActive = adBlockDetected && !isAdminPage && !isServicePage;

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
