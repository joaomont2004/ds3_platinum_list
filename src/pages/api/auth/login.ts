import type { APIRoute } from "astro";
import { apiKey, loginUrl, mockMode, MOCK_STEAMID, safeNext, setSession } from "../../../lib/steam";

export const prerender = false;

export const GET: APIRoute = ({ url, cookies, redirect }) => {
  const next = safeNext(url.searchParams.get("next"));
  if (mockMode()) {
    setSession(cookies, MOCK_STEAMID, false);
    return redirect(next);
  }
  if (!apiKey()) return new Response("Login com a Steam ainda não está configurado.", { status: 503 });
  return redirect(loginUrl(url.origin, next));
};
