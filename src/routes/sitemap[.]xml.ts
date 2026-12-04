import { createFileRoute } from "@tanstack/react-router";
import { authors, novels } from "@/lib/catalog";

const STATIC = ["/", "/nadia-nawaz", "/novels", "/authors", "/playlists", "/pdfs", "/plans", "/requests", "/contact"];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const origin = new URL(request.url).origin;
        const paths = [
          ...STATIC,
          ...novels.map((n) => `/novels/${n.slug}`),
          ...authors.map((a) => `/authors/${a.slug}`),
        ];
        const body =
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          paths.map((p) => `  <url><loc>${origin}${encodeURI(p)}</loc></url>`).join("\n") +
          `\n</urlset>\n`;
        return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
      },
    },
  },
});
