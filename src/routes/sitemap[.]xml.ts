import { createFileRoute } from "@tanstack/react-router";
import { buildSitemapIndexXml, xmlResponse } from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const today = new Date().toISOString().slice(0, 10);
        return xmlResponse(buildSitemapIndexXml(today));
      },
      HEAD: async () => {
        const today = new Date().toISOString().slice(0, 10);
        const res = xmlResponse(buildSitemapIndexXml(today));
        return new Response(null, { status: 200, headers: res.headers });
      },
    },
  },
});
