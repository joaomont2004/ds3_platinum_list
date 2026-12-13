// Conta Steam no navegador: busca /api/me (com cache curto) e desenha o menu da conta.
import type { Me, MeGame } from "../lib/steam";

export type { Me, MeGame };

const CACHE_KEY = "plat:me";
const TTL = 5 * 60 * 1000;

export const isLoggedIn = () => document.cookie.split("; ").includes("plat_in=1");

let pending: Promise<Me | null> | null = null;

/** Dados da conta logada, ou null se não estiver logado. `force` ignora o cache. */
export function getMe(force = false): Promise<Me | null> {
  if (!isLoggedIn()) return Promise.resolve(null);
  if (!force) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null") as Me | null;
      if (cached && Date.now() - cached.fetchedAt < TTL) return Promise.resolve(cached);
    } catch { /* cache corrompido: busca de novo */ }
    if (pending) return pending;
  }
  pending = fetch("/api/me", { credentials: "same-origin" })
    .then(async res => {
      if (res.status === 401) { sessionStorage.removeItem(CACHE_KEY); return null; }
      if (!res.ok) throw new Error("steam_unavailable");
      const me = (await res.json()) as Me;
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(me));
      return me;
    })
    .finally(() => { pending = null; });
  return pending;
}

export const loginHref = () => `/api/auth/login?next=${encodeURIComponent(location.pathname)}`;

export function logout() {
  sessionStorage.removeItem(CACHE_KEY);
  location.href = "/api/auth/logout";
}

export const gameOf = (me: Me | null, id: string): MeGame | undefined => me?.games.find(g => g.id === id);

export const hours = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`);

/** Desenha o canto da navegação: botão de entrar ou avatar + nome + sair. */
export async function renderAccount(el: HTMLElement) {
  const login = el.querySelector<HTMLAnchorElement>("a.login");
  if (login) login.href = loginHref();
  if (!isLoggedIn()) return;
  try {
    const me = await getMe();
    if (!me) return;
    el.innerHTML = "";
    const who = document.createElement("a");
    who.className = "who";
    who.href = "/";
    who.title = "Seus jogos";
    if (me.avatar) {
      const img = document.createElement("img");
      img.src = me.avatar; img.alt = ""; img.width = 24; img.height = 24;
      who.append(img);
    }
    who.append(me.name);
    const out = document.createElement("button");
    out.type = "button"; out.className = "linkish"; out.textContent = "Sair";
    out.addEventListener("click", logout);
    el.append(who, out);
  } catch {
    // Steam fora do ar: mantém o botão de entrar.
  }
}
