// Confere os arquivos de dados de cada jogo antes do build.
import { readdirSync, readFileSync } from "node:fs";

const dir = new URL("../src/data/games/", import.meta.url);
const errors = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);

for (const file of readdirSync(dir).filter(f => f.endsWith(".json"))) {
  const g = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
  for (const key of ["id", "slug", "name", "cycles", "achievements"]) if (!g[key]) err(file, `campo "${key}" faltando`);
  if (!g.sources?.length) err(file, "nenhuma fonte listada em \"sources\"");
  if (!Number.isInteger(g.steamAppId)) err(file, "falta \"steamAppId\" (o site só lista jogos da Steam)");
  const steamIds = new Set();
  const steamId = (id, where) => {
    if (!id) return;
    if (steamIds.has(id)) err(file, `conquista da Steam "${id}" ligada duas vezes (${where})`);
    steamIds.add(id);
  };

  const achIds = new Set();
  for (const a of g.achievements ?? []) {
    if (achIds.has(a.id)) err(file, `conquista duplicada "${a.id}"`);
    achIds.add(a.id);
    steamId(a.steam, a.id);
    if (a.steam && a.items.some(it => it.steam)) err(file, `"${a.id}" ligada à Steam como coleção e item ao mesmo tempo`);
    if (typeof a.expected !== "number") err(file, `"${a.id}" sem total esperado ("expected")`);
    else if (a.items.length !== a.expected) err(file, `"${a.id}" tem ${a.items.length} itens, esperado ${a.expected}`);

    const ids = new Set();
    for (const it of a.items) {
      if (!it.id || !it.name) err(file, `item sem id ou nome em "${a.id}"`);
      if (ids.has(it.id)) err(file, `id duplicado "${it.id}" em "${a.id}"`);
      ids.add(it.id);
      steamId(it.steam, `${a.id}/${it.id}`);
      if (it.cycle != null && !(it.cycle >= 0 && it.cycle < g.cycles.length)) err(file, `ciclo inválido em "${it.id}"`);
    }
  }
  console.log(`✓ ${file}: ${g.achievements.length} conquistas, ${g.achievements.reduce((n, a) => n + a.items.length, 0)} itens`);
}

if (errors.length) {
  console.error("\n" + errors.map(e => "✗ " + e).join("\n"));
  process.exit(1);
}
