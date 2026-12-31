import { createFileRoute } from "@tanstack/react-router";
import { signDownloadToken } from "@/lib/downloadToken";

const MAX_ID = 2_147_483_647;

type TokenRequest = {
  subtitleId?: unknown;
  variant?: unknown;
  title?: unknown;
};

function jsonResponse(body: Record<string, string | number>, status: number) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const Route = createFileRoute("/api/download-link")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        const tokenSecret = process.env.DOWNLOAD_TOKEN_SECRET || serviceRoleKey;
        if (!tokenSecret) {
          return jsonResponse({ error: "Download service is not configured." }, 503);
        }

        let body: TokenRequest;
        try {
          body = (await request.json()) as TokenRequest;
        } catch {
          return jsonResponse({ error: "Invalid request." }, 400);
        }

        const subtitleId = Number(body.subtitleId);
        const variant = body.variant === "telegram" ? "telegram" : "direct";
        const title = typeof body.title === "string" ? body.title.trim().slice(0, 140) : "Subtitle";

        if (!Number.isInteger(subtitleId) || subtitleId < 1 || subtitleId > MAX_ID) {
          return jsonResponse({ error: "Invalid subtitle ID." }, 400);
        }

        const { exp, sig } = await signDownloadToken(subtitleId, variant, tokenSecret);
        const params = new URLSearchParams({
          id: String(subtitleId),
          variant,
          title,
          exp: String(exp),
          sig,
        });

        return jsonResponse(
          {
            downloadUrl: `/api/download?${params.toString()}`,
            exp,
            sig,
          },
          200,
        );
      },
    },
  },
});
