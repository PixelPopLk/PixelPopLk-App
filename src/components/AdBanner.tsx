import { useEffect, useRef, useState } from "react";

interface AdBannerProps {
  width?: number;
  height?: number;
  type?: "300x250" | "160x300";
  delay?: number;
}

const AD_CONFIG = {
  "300x250": {
    key: "9dd5c8b0fb237459ed96d9d5952c404d",
    width: 300,
    height: 250,
    scriptUrl:
      "https://bancadeltempoidea.org/22/9dd5c8b0fb237459ed96d9d5952c404d",
  },
  "160x300": {
    key: "399fab0da57ef47c78efa4bbf8625b8b",
    width: 160,
    height: 300,
    scriptUrl:
      "https://bancadeltempoidea.org/22/399fab0da57ef47c78efa4bbf8625b8b",
  },
} as const;

/**
 * Adsterra's supplied synchronous iframe banner snippet is kept intact inside
 * an isolated iframe document. This preserves the exact atOptions + script
 * URL pair for each placement and prevents the two global atOptions objects
 * from overwriting one another when both placements are present on a page.
 */
function createAdDocument(
  ad: (typeof AD_CONFIG)[keyof typeof AD_CONFIG],
): string {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      html, body {
        width: ${ad.width}px;
        height: ${ad.height}px;
        margin: 0;
        padding: 0;
        overflow: hidden;
        background: transparent;
      }
    </style>
  </head>
  <body>
    <script>
      atOptions = {
        'key' : '${ad.key}',
        'format' : 'iframe',
        'height' : ${ad.height},
        'width' : ${ad.width},
        'params' : {}
      };
    </script>
    <script data-cfasync="false" src="${ad.scriptUrl}"></script>
  </body>
</html>`;
}

export default function AdBanner({
  width,
  height,
  type = "300x250",
  delay = 0,
}: AdBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isReady, setIsReady] = useState(false);

  const baseAd = AD_CONFIG[type] ?? AD_CONFIG["300x250"];
  const selectedWidth = width ?? baseAd.width;
  const selectedHeight = height ?? baseAd.height;

  // Load the banner only when its placement approaches the viewport.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    let timerId: ReturnType<typeof setTimeout> | undefined;

    if (typeof IntersectionObserver === "undefined") {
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
      { rootMargin: "600px 0px" },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
      if (timerId) clearTimeout(timerId);
    };
  }, [delay]);

  const adDocument = createAdDocument({
    ...baseAd,
    width: selectedWidth,
    height: selectedHeight,
  });

  return (
    <div className="flex justify-center my-4 w-full">
      <div
        ref={containerRef}
        style={{
          width: `${selectedWidth}px`,
          height: `${selectedHeight}px`,
        }}
        className="overflow-hidden bg-muted/10 rounded-lg flex items-center justify-center"
      >
        {isReady ? (
          <iframe
            title="Advertisement"
            width={selectedWidth}
            height={selectedHeight}
            srcDoc={adDocument}
            loading="lazy"
            scrolling="no"
            style={{ border: "none", overflow: "hidden" }}
          />
        ) : (
          <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        )}
      </div>
    </div>
  );
}
