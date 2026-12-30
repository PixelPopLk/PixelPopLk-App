import { createFileRoute } from "@tanstack/react-router";

const SUPABASE_URL = "https://gilnzvsnkwrnfbwhobow.supabase.co";
const MAX_ID = 2_147_483_647;

type DownloadLogRequest = {
  subtitleId?: unknown;
  variant?: unknown;
};

function jsonResponse(body: Record<string, string>, status: number) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const Route = createFileRoute("/api/log-download")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // This endpoint is called by the same-origin download UI. Reject
        // cross-origin browser requests before using the server-only key.
        const origin = request.headers.get("origin");
        if (!origin || origin !== new URL(request.url).origin) {
          return jsonResponse({ error: "Invalid request origin." }, 403);
        }

        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!serviceRoleKey) {
          console.error("SUPABASE_SERVICE_ROLE_KEY is not configured");
          return jsonResponse({ error: "Download analytics is not configured." }, 503);
        }

        let body: DownloadLogRequest;
        try {
          body = (await request.json()) as DownloadLogRequest;
        } catch {
          return jsonResponse({ error: "Invalid request." }, 400);
        }

        const subtitleId = Number(body.subtitleId);
        const variant = body.variant === "telegram" ? "telegram" : "direct";
        if (!Number.isInteger(subtitleId) || subtitleId < 1 || subtitleId > MAX_ID) {
          return jsonResponse({ error: "Invalid subtitle ID." }, 400);
        }

        try {
          const response = await fetch(
            `${SUPABASE_URL}/rest/v1/rpc/log_subtitle_download`,
            {
              method: "POST",
              headers: {
                apikey: serviceRoleKey,
                Authorization: `Bearer ${serviceRoleKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                p_subtitle_id: subtitleId,
                p_variant: variant,
              }),
              signal: AbortSignal.timeout(5000),
            },
          );

          if (!response.ok) {
            console.error(
              "log_subtitle_download failed",
              response.status,
              await response.text(),
            );
            return jsonResponse({ error: "Could not save download count." }, 503);
          }

          return new Response(null, {
            status: 204,
            headers: { "Cache-Control": "no-store, private" },
          });
        } catch (error) {
          console.error("download analytics server error", error);
          return jsonResponse({ error: "Download analytics is temporarily unavailable." }, 503);
        }
      },
    },
  },
});
