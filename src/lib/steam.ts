// Código só de servidor: login via Steam OpenID, sessão assinada e chamadas à Steam Web API.
// A chave fica na variável de ambiente STEAM_API_KEY (configurada na Vercel), nunca no código.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { AstroCookies } from "astro";
import { games } from "./games";

const OPENID = "https://steamcommunity.com/openid/login";
const API = "https://api.steampowered.com";
export const SESSION_COOKIE = "plat_sid";
/** Cookie legível pelo navegador só pra saber se vale a pena chamar /api/me. Não dá acesso a nada. */
export const HINT_COOKIE = "plat_in";
const SESSION_DAYS = 30;

export const apiKey = () => process.env.STEAM_API_KEY || "";
/** Sem chave em desenvolvimento local, o login e /api/me usam dados de exemplo. */
export const mockMode = () => !apiKey() && import.meta.env.DEV;
export const MOCK_STEAMID = "76561190000000000";

function secret() {
  const base = process.env.SESSION_SECRET || apiKey() || (import.meta.env.DEV ? "dev-only" : "");
  if (!base) throw new Error("STEAM_API_KEY não configurada");
  return createHmac("sha256", "plat-session").update(base).digest();
}
const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

export function setSession(cookies: AstroCookies, steamid: string, secure: boolean) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;
  const payload = `${steamid}.${exp}`;
  const opts = { path: "/", maxAge: SESSION_DAYS * 86400, sameSite: "lax" as const, secure };
  cookies.set(SESSION_COOKIE, `${payload}.${sign(payload)}`, { ...opts, httpOnly: true });
  cookies.set(HINT_COOKIE, "1", opts);
}

export function clearSession(cookies: AstroCookies) {
  cookies.delete(SESSION_COOKIE, { path: "/" });
  cookies.delete(HINT_COOKIE, { path: "/" });
}

export function getSession(cookies: AstroCookies): string | null {
  const raw = cookies.get(SESSION_COOKIE)?.value;
  const m = raw?.match(/^(\d{17})\.(\d+)\.([\w-]+)$/);
  if (!m) return null;
  const [, steamid, exp, mac] = m;
  const good = Buffer.from(sign(`${steamid}.${exp}`));
  const got = Buffer.from(mac);
  if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  return steamid;
}

/** Aceita só caminhos internos ("/sekiro/"), nunca outro site. */
export const safeNext = (next: string | null) => (next && /^\/(?!\/)[\w\-/]*$/.test(next) ? next : "/");

export function loginUrl(origin: string, next: string) {
  const returnTo = `${origin}/api/auth/callback?next=${encodeURIComponent(next)}`;
  const p = new URLSearchParams({
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "checkid_setup",
    "openid.return_to": returnTo,
    "openid.realm": origin,
    "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
    "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select",
  });
  return `${OPENID}?${p}`;
}

/** Confere com a própria Steam se a resposta do login é legítima e devolve o SteamID64. */
export async function verifyLogin(url: URL): Promise<string | null> {
  const q = url.searchParams;
  if (q.get("openid.mode") !== "id_res") return null;
  if (q.get("openid.op_endpoint") !== OPENID) return null;
  const returnTo = q.get("openid.return_to") ?? "";
  if (!returnTo.startsWith(`${url.origin}/api/auth/callback`)) return null;
  const id = q.get("openid.claimed_id")?.match(/^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/)?.[1];
  if (!id || q.get("openid.identity") !== q.get("openid.claimed_id")) return null;

  const body = new URLSearchParams();
  for (const [k, v] of q) if (k.startsWith("openid.")) body.set(k, v);
  body.set("openid.mode", "check_authentication");
  const res = await fetch(OPENID, {
    method: "POST",
    body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    signal: AbortSignal.timeout(8000),
  });
  const text = await res.text();
  return /^is_valid\s*:\s*true$/m.test(text) ? id : null;
}

async function steam<T>(path: string, params: Record<string, string>): Promise<T> {
  const p = new URLSearchParams({ key: apiKey(), format: "json", ...params });
  const res = await fetch(`${API}/${path}?${p}`, { signal: AbortSignal.timeout(8000) });
  // GetPlayerAchievements responde 400/403 com JSON explicando (perfil privado, jogo sem stats).
  if (!res.ok && res.status !== 400 && res.status !== 403) throw new Error(`Steam ${path}: HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

export interface MeGame {
  id: string;
  appid: number;
  playtime: number;
  /** apiname -> unlocktime (só as desbloqueadas) */
  unlocked: Record<string, number>;
  total: number;
  /** A Steam não devolveu as conquistas (detalhes de jogo privados, por exemplo). */
  hidden?: boolean;
}
export interface Me {
  steamid: string;
  name: string;
  avatar: string;
  profileUrl: string;
  /** false quando os "detalhes de jogo" do perfil estão privados. */
  gamesVisible: boolean;
  games: MeGame[];
  fetchedAt: number;
}

const supported = () => new Map(games.filter(g => g.steamAppId).map(g => [g.steamAppId!, g.id]));

export async function loadMe(steamid: string): Promise<Me> {
  if (mockMode()) return mockMe();
  const [summary, owned] = await Promise.all([
    steam<{ response: { players: any[] } }>("ISteamUser/GetPlayerSummaries/v2/", { steamids: steamid }),
    steam<{ response: { games?: { appid: number; playtime_forever: number }[] } }>(
      "IPlayerService/GetOwnedGames/v1/", { steamid, include_played_free_games: "1" }),
  ]);
  const player = summary.response.players[0] ?? {};
  const map = supported();
  const mine = (owned.response.games ?? []).filter(g => map.has(g.appid));

  const gamesOut = await Promise.all(mine.map(async (g): Promise<MeGame> => {
    const base = { id: map.get(g.appid)!, appid: g.appid, playtime: g.playtime_forever, unlocked: {}, total: 0 };
    try {
      const r = await steam<{ playerstats: { success: boolean; achievements?: { apiname: string; achieved: number; unlocktime: number }[] } }>(
        "ISteamUserStats/GetPlayerAchievements/v1/", { steamid, appid: String(g.appid) });
      const list = r.playerstats.achievements;
      if (!r.playerstats.success || !list) return { ...base, hidden: true };
      return {
        ...base,
        total: list.length,
        unlocked: Object.fromEntries(list.filter(a => a.achieved).map(a => [a.apiname, a.unlocktime])),
      };
    } catch {
      return { ...base, hidden: true };
    }
  }));

  return {
    steamid,
    name: player.personaname ?? "Jogador",
    avatar: player.avatarmedium ?? "",
    profileUrl: player.profileurl ?? `https://steamcommunity.com/profiles/${steamid}`,
    gamesVisible: Array.isArray(owned.response.games),
    games: gamesOut,
    fetchedAt: Date.now(),
  };
}

/** Dados falsos só pra desenvolver a interface sem chave. */
function mockMe(): Me {
  const t = 1_700_000_000;
  return {
    steamid: MOCK_STEAMID,
    name: "Jogador de teste",
    avatar: "",
    profileUrl: "https://steamcommunity.com/",
    gamesVisible: true,
    fetchedAt: Date.now(),
    games: [
      { id: "ds3", appid: 374320, playtime: 5400, total: 43,
        unlocked: Object.fromEntries(["ACH01", "ACH13", "ACH27", "ACH28", "ACH29", "ACH30", "ACH04", "ACH17", "ACH41"].map(a => [a, t])) },
      { id: "er", appid: 1245620, playtime: 9000, total: 42,
        unlocked: Object.fromEntries(["ACH25", "ACH04", "ACH39", "ACH40", "ACH16"].map(a => [a, t])) },
    ],
  };
}
