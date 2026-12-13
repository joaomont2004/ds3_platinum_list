import type { APIRoute } from "astro";
import { games } from "../lib/games";
import { SITE_URL } from "../lib/site";

// Só páginas públicas com conteúdo próprio. As páginas automáticas (/jogo/) ficam de fora de propósito.
export const GET: APIRoute = () => {
  const paths = ["/", "/sobre/", "/privacidade/", "/termos/", ...games.flatMap(g => [`/${g.slug}/`, `/${g.slug}/guia/`])];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(p => `  <url><loc>${SITE_URL}${p}</loc></url>`).join("\n")}
</urlset>
`;
  return new Response(body, { headers: { "Content-Type": "application/xml" } });
};
