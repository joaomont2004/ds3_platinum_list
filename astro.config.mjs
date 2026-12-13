import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel";

// Páginas continuam estáticas; só as rotas com `prerender = false` (src/pages/api) viram funções.
export default defineConfig({
  output: "static",
  adapter: vercel(),
});
