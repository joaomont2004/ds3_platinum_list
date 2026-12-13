import type { APIRoute } from "astro";
import { clearSession, getSession, loadMe } from "../../lib/steam";

export const prerender = false;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
  });

export const GET: APIRoute = async ({ cookies }) => {
  const steamid = getSession(cookies);
  if (!steamid) {
    clearSession(cookies);
    return json({ error: "not_logged_in" }, 401);
  }
  try {
    return json(await loadMe(steamid));
  } catch (e) {
    console.error(e);
    return json({ error: "steam_unavailable" }, 502);
  }
};
