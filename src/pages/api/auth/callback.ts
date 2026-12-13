import type { APIRoute } from "astro";
import { safeNext, setSession, verifyLogin } from "../../../lib/steam";

export const prerender = false;

export const GET: APIRoute = async ({ url, cookies, redirect }) => {
  const next = safeNext(url.searchParams.get("next"));
  let steamid: string | null = null;
  try {
    steamid = await verifyLogin(url);
  } catch {
    // Steam fora do ar ou lenta: trata como falha de login.
  }
  if (!steamid) return redirect(`/?login=erro`);
  setSession(cookies, steamid, url.protocol === "https:");
  return redirect(next);
};
