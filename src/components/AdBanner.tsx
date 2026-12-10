import { useEffect, useRef, useState } from "react";

interface AdBannerProps {
  keyId?: string;
  width?: number;
  height?: number;
  type?: "300x250" | "160x300" | "320x50";
  delay?: number; // Animation එක ඉවර වෙනකම් පොඩි Delay එකක් තැබීමට
}

export default function AdBanner({
  keyId,
  width,
  height,
  type = "300x250",
  delay = 0, // Start loading as soon as the ad slot is near the viewport.
}: AdBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isReady, setIsReady] = useState(false);

  // Ad configurations
  const adConfig = {
    "300x250": {
      key: "9dd5c8b0fb237459ed96d9d5952c404d",
      width: 300,
      height: 250,
    },
    "160x300": {
      key: "399fab0da57ef47c78efa4bbf8625b8b",
      width: 160,
      height: 300,
    },
    "320x50": {
      key: "9dd5c8b0fb237459ed96d9d5952c404d",
      width: 320,
      height: 50,
    },
  };

  const selectedKey = keyId || adConfig[type]?.key || adConfig["300x250"].key;
  const selectedWidth = width || adConfig[type]?.width || 300;
  const selectedHeight = height || adConfig[type]?.height || 250;

  // 🟢 Ads used to start loading (iframe + external script) a fixed 300ms
  // after mount regardless of whether they were even visible yet — on pages
  // with an ad further down the page, that's wasted network/CPU competing
  // with the actual page content during the critical initial load. Now we
  // wait until the ad slot is actually about to scroll into view.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let timerId: ReturnType<typeof setTimeout> | null = null;

    if (typeof IntersectionObserver === "undefined") {
      // Very old browsers without IntersectionObserver support — fall back
      // to the old fixed-delay behavior instead of never loading the ad.
      timerId = setTimeout(() => setIsReady(true), delay);
      return () => {
        if (timerId) clearTimeout(timerId);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          timerId = setTimeout(() => setIsReady(true), delay);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" }, // Load closer to the viewport so ads compete less with critical page resources.
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      if (timerId) clearTimeout(timerId);
    };
  }, [delay]);

  // 2. Ready වූ පසු Ad එක Load කිරීම
  useEffect(() => {
    if (!isReady || !containerRef.current) return;

    containerRef.current.innerHTML = "";

    const iframe = document.createElement("iframe");
    iframe.width = `${selectedWidth}`;
    iframe.height = `${selectedHeight}`;
    iframe.style.border = "none";
    iframe.style.overflow = "hidden";
    iframe.scrolling = "no";
    iframe.loading = "lazy";
    iframe.title = "Advertisement";

    containerRef.current.appendChild(iframe);

    const iframeDoc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!iframeDoc) return;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { 
              margin: 0; 
              padding: 0; 
              display: flex; 
              justify-content: center; 
              align-items: center; 
              background: transparent; 
            }
          </style>
        </head>
        <body>
          <script type="text/javascript">
            atOptions = {
              'key': '${selectedKey}',
              'format': 'iframe',
              'height': ${selectedHeight},
              'width': ${selectedWidth},
              'params': {}
            };
          </script>
          <script
            type="text/javascript"
            data-cfasync="false"
            src="https://bancadeltempoidea.org/22/${selectedKey}"
          ></script>
        </body>
      </html>
    `;

    iframeDoc.open();
    iframeDoc.write(htmlContent);
    iframeDoc.close();
  }, [isReady, selectedKey, selectedWidth, selectedHeight]);

  return (
    <div className="flex flex-col items-center my-4 w-full">
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground/60 mb-1">
        Advertisement
      </span>
      <div
        ref={containerRef}
        style={{ width: `${selectedWidth}px`, height: `${selectedHeight}px`, minHeight: `${selectedHeight}px` }}
        className="overflow-hidden bg-muted/15 border border-border/40 rounded-lg flex items-center justify-center max-w-full"
      >
        {!isReady && (
          <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        )}
      </div>
    </div>
  );
}
