import { createFileRoute } from "@tanstack/react-router";
import { verifyDownloadToken } from "@/lib/downloadToken";

const SUPABASE_URL = "https://gilnzvsnkwrnfbwhobow.supabase.co";
const MAX_ID = 2_147_483_647;

function getClientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip =
    request.headers.get("cf-connecting-ip") ??
    forwarded?.split(",")[0]?.trim() ??
    "unknown";
  return ip.slice(0, 128);
}

function buildSafeFilename(rawTitle: string, rawUrl: string): string {
  const invalidChars = new Set(["\\", "/", ":", "*", "?", '"', "<", ">", "|"]);
  const cleanTitle =
    (rawTitle || "Subtitle")
      .split("")
      .filter((ch) => !invalidChars.has(ch))
      .join("")
      .trim() || "Subtitle";

  try {
    const u = new URL(rawUrl);
    const extMatch = u.pathname.match(/\.(zip|rar|7z|srt|sub|ass)$/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : "zip";
    return `${cleanTitle} Sinhala Sub - PixelPopLK.${ext}`;
  } catch {
    return `${cleanTitle} Sinhala Sub - PixelPopLK.zip`;
  }
}

export const Route = createFileRoute("/api/download")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        const tokenSecret = process.env.DOWNLOAD_TOKEN_SECRET || serviceRoleKey;

        if (!serviceRoleKey || !tokenSecret) {
          return new Response("Download service is not configured.", { status: 503 });
        }

        const url = new URL(request.url);
        const subtitleId = Number(url.searchParams.get("id"));
        const variant = url.searchParams.get("variant") === "telegram" ? "telegram" : "direct";
        const exp = Number(url.searchParams.get("exp"));
        const sig = url.searchParams.get("sig") ?? "";
        const titleParam = url.searchParams.get("title") ?? "Subtitle";

        if (!Number.isInteger(subtitleId) || subtitleId < 1 || subtitleId > MAX_ID) {
          return new Response("Invalid subtitle ID.", { status: 400 });
        }

        const valid = await verifyDownloadToken(subtitleId, variant, exp, sig, tokenSecret);
        if (!valid) {
          return new Response("Download link expired or invalid. Please refresh the page.", {
            status: 403,
            headers: { "Cache-Control": "no-store, private" },
          });
        }

        const clientKey = getClientKey(request);
        const headers = {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
        };

        try {
          const claimRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/claim_download_link`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              p_target_id: subtitleId,
              p_variant: variant,
              p_client_key: clientKey,
            }),
          });

          if (!claimRes.ok) {
            const errText = await claimRes.text();
            if (errText.includes("download request limit reached")) {
              return new Response("Too many download requests. Please try again in a minute.", {
                status: 429,
                headers: { "Cache-Control": "no-store, private" },
              });
            }
            return new Response("Download link unavailable.", { status: 503 });
          }

          const data = (await claimRes.json()) as Array<{ link?: unknown }>;
          const rawLink = typeof data[0]?.link === "string" ? data[0].link.trim() : "";
          if (!rawLink) {
            return new Response("Download link not found.", { status: 404 });
          }

          // Log download server-side before returning the 302 so Cloudflare Workers does not cancel the request
          try {
            const logRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/log_subtitle_download`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                p_subtitle_id: subtitleId,
                p_variant: variant,
              }),
              signal: AbortSignal.timeout(2500),
            });
            if (!logRes.ok) {
              console.warn("log_subtitle_download failed:", logRes.status);
            }
          } catch (logErr) {
            console.warn("log_subtitle_download error:", logErr);
          }

          let destination = rawLink;
          if (variant === "direct") {
            try {
              const targetUrl = new URL(rawLink);
              if (targetUrl.hostname.endsWith("supabase.co")) {
                targetUrl.searchParams.set("download", buildSafeFilename(titleParam, rawLink));
                destination = targetUrl.toString();
              }
            } catch {
              /* keep rawLink */
            }
          }

          return new Response(null, {
            status: 302,
            headers: {
              Location: destination,
              "Cache-Control": "no-store, private",
              "X-Robots-Tag": "noindex, nofollow",
            },
          });
        } catch (err) {
          console.error("api/download error:", err);
          return new Response("Download service temporarily unavailable.", { status: 503 });
        }
      },
    },
  },
});
