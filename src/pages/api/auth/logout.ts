import type { APIRoute } from "astro";
import { clearSession } from "../../../lib/steam";

export const prerender = false;

export const GET: APIRoute = ({ cookies, redirect }) => {
  clearSession(cookies);
  return redirect("/");
};
