// Progresso salvo no localStorage, uma chave por jogo.
// As chaves dos itens são "<conquista>/<item>", usando IDs estáveis dos arquivos de dados,
// então renomear um item não apaga o progresso de ninguém.

export interface State {
  done: Record<string, 1>;
  closed: Record<string, boolean>;
}

const key = (gameId: string) => `plat:${gameId}`;

export function loadState(gameId: string): State {
  try {
    const raw = localStorage.getItem(key(gameId));
    if (raw) return { done: {}, closed: {}, ...JSON.parse(raw) };
  } catch {}
  return { done: {}, closed: {} };
}

export function saveState(gameId: string, state: State) {
  try { localStorage.setItem(key(gameId), JSON.stringify(state)); } catch {}
}

// Versão 1 do site (só DS3): chave "ds3-plat-v1", itens como "<seção>|<nome>|<ciclo>".
const V1_SECTIONS: Record<string, string> = {
  rings: "rings", sorc: "sorceries", pyro: "pyromancies", mir: "miracles",
  gems: "infusion", gest: "gestures", end: "endings",
};
const V1_RENAMED: Record<string, string> = {
  "To Link the Fire": "To Link the First Flame",
};

/** Converte o progresso da primeira versão do site, uma única vez. */
export function migrateV1(
  gameId: string,
  findId: (achievementId: string, name: string) => string | undefined,
) {
  if (gameId !== "ds3") return;
  let old: { done?: Record<string, 1> } | null = null;
  try { old = JSON.parse(localStorage.getItem("ds3-plat-v1") ?? "null"); } catch {}
  if (!old?.done) return;

  const state = loadState(gameId);
  for (const oldKey of Object.keys(old.done)) {
    const [sec, rawName] = oldKey.split("|");
    const ach = V1_SECTIONS[sec];
    const name = V1_RENAMED[rawName] ?? rawName;
    const id = ach && findId(ach, name);
    if (id) state.done[`${ach}/${id}`] = 1;
  }
  saveState(gameId, state);
  try { localStorage.setItem("ds3-plat-v1-migrated", localStorage.getItem("ds3-plat-v1")!); localStorage.removeItem("ds3-plat-v1"); } catch {}
}
