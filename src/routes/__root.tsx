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
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { PwaInstallPrompt } from "../components/PwaInstallPrompt";
import { FloatingBottomNav } from "../components/FloatingBottomNav";

const CLICK_AD_URL = "https://directyp.org/4/dc67dd9ce96dd9a20b59e14a01a6a093";
const CLICK_AD_COOLDOWN_MS = 7_000;
const POPUNDER_SCRIPT_URL = "https://aarems.org/1/bbbc3f25184505e76457cefd0de317f0";
const LAST_CLICK_AD_STORAGE_KEY = "pxl_sidebar_last_ad_time";

function isAdFreePath(pathname: string) {
  return (
    pathname === "/manage-admin" ||
    pathname.startsWith("/manage-admin/") ||
    pathname === "/dmca" ||
    pathname.startsWith("/dmca/") ||
    pathname === "/sinhala-subtitle-service"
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
            className="inline-flex items-center justify-center rounded-full bg-gradient-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-95"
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
            className="inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 cursor-pointer"
          >
            Refresh Page
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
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
      } as Record<string, string>;
    }

    return {
      "Cache-Control":
        "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
      "CDN-Cache-Control":
        "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400",
    } as Record<string, string>;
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
      { rel: "preconnect", href: "https://image.tmdb.org", crossOrigin: "anonymous" },
      { rel: "dns-prefetch", href: "https://image.tmdb.org" },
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
  name: "PixelPopLK",
  alternateName: ["PixelPop LK", "සිංහල උපසිරැසි", "Sinhala Subtitles"],
  url: "https://pixelpoplk.pages.dev",
  description:
    "Free Sinhala subtitles (.srt / .zip) for movies and TV series in Sri Lanka. Curated, fast, and direct or Telegram downloads.",
  inLanguage: ["en", "si"],
  potentialAction: {
    "@type": "SearchAction",
    target: "https://pixelpoplk.pages.dev/search?q={search_term_string}",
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
              window.addEventListener('load', function() {
                var loadGtm = function() {
                  (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-N7SMDX72');
                };
                if ('requestIdleCallback' in window) { requestIdleCallback(loadGtm, { timeout: 2500 }); }
                else { setTimeout(loadGtm, 1200); }
              });
            `,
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
  const isAdFree = isAdFreePath(location.pathname);

  // Load popunder on all public pages (excluding admin, DMCA, and paid service pages).
  // If navigating into an ad-free page after popunder loaded, do a clean replace to clear global listeners.
  useEffect(() => {
    const isSearchBot =
      typeof navigator !== "undefined" &&
      (navigator.webdriver ||
        /googlebot|google-inspectiontool|adsbot-google|storebot-google|mediapartners-google|googleother|bingbot|duckduckbot|applebot|slurp|yandexbot|baiduspider|oai-searchbot|chatgpt-user|perplexitybot|claude-searchbot|chrome-lighthouse|pagespeed/i.test(
          navigator.userAgent,
        ));

    const win = window as Window & { __pxlPopunderLoaded?: boolean };

    if (isAdFree && win.__pxlPopunderLoaded) {
      win.__pxlPopunderLoaded = false;
      window.location.replace(location.href);
      return;
    }

    if (isAdFree || isSearchBot) return;

    const existing = document.querySelector(`script[src="${POPUNDER_SCRIPT_URL}"]`);
    if (existing) {
      win.__pxlPopunderLoaded = true;
      return;
    }

    const timer = window.setTimeout(() => {
      if (document.querySelector(`script[src="${POPUNDER_SCRIPT_URL}"]`)) return;
      win.__pxlPopunderLoaded = true;
      const script = document.createElement("script");
      script.src = POPUNDER_SCRIPT_URL;
      script.setAttribute("data-cfasync", "false");
      script.async = true;
      document.body.appendChild(script);
    }, 600);

    return () => window.clearTimeout(timer);
  }, [isAdFree, location.href]);

  // Global click ad on non-download buttons/links with a 7-second cooldown (excluded on DMCA & admin).
  useEffect(() => {
    if (isAdFree) return;

    const handleGlobalClick = (event: MouseEvent) => {
      if (isAdFreePath(window.location.pathname)) return;

      const target = event.target;
      if (!(target instanceof Element)) return;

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
          '[class*="overlay"], [class*="backdrop"]',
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
          if (isAdFreePath(targetPath)) return;
        } catch {
          /* ignore malformed targets */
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
        /* ignore storage errors */
      }

      window.open(CLICK_AD_URL, "_blank", "noopener,noreferrer");
    };

    document.addEventListener("click", handleGlobalClick);
    return () => document.removeEventListener("click", handleGlobalClick);
  }, [isAdFree]);

  return (
    <QueryClientProvider client={queryClient}>
      <PwaInstallPrompt />
      <Outlet />
      <FloatingBottomNav />
    </QueryClientProvider>
  );
}
