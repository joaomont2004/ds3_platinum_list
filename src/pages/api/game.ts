import type { APIRoute } from "astro";
import { getSession, loadGame } from "../../lib/steam";

export const prerender = false;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
  });

export const GET: APIRoute = async ({ cookies, url }) => {
  const steamid = getSession(cookies);
  if (!steamid) return json({ error: "not_logged_in" }, 401);
  const appid = Number(url.searchParams.get("appid"));
  if (!Number.isInteger(appid) || appid <= 0 || appid > 1e8) return json({ error: "bad_appid" }, 400);
  try {
    const game = await loadGame(steamid, appid, (url.searchParams.get("name") ?? "").slice(0, 120));
    return game ? json(game) : json({ error: "no_achievements" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "steam_unavailable" }, 502);
  }
};
