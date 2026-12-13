#!/usr/bin/env node
// Ferramenta de rascunho de checklist. Veja PROCEDIMENTO.md.
//
//   npm run rascunho -- init <appid> --id <id> [--fandom <subdominio>]
//   npm run rascunho -- build <id> [--publicar [--beta]]
//
// "init" lê as conquistas públicas da Steam (sem chave), separa coleções de conquistas avulsas
// e sugere páginas da wiki. "build" busca os itens de cada coleção nas fontes do config,
// compara as fontes, escreve drafts/<id>/relatorio.md e o rascunho drafts/<id>/<id>.json.

import { mkdirSync, readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DRAFTS = join(ROOT, "drafts");
const UA = { "User-Agent": "Mozilla/5.0 (rascunho de checklist)" };

/* ---------------- utilidades ---------------- */

const args = process.argv.slice(2);
const flag = name => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? undefined : (args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true);
};
const die = msg => { console.error(`✗ ${msg}`); process.exit(1); };
const slug = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/['’]/g, "").replace(/\+(\d)/, " plus$1").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Normaliza nomes pra comparar fontes ("Wayward Compass" == "wayward compass"). */
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[’`]/g, "").replace(/[^a-z0-9]+/g, "");

async function get(url, type = "text", headers = {}) {
  const res = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
  return type === "json" ? res.json() : res.text();
}

/* ---------------- Steam (páginas públicas, sem chave) ---------------- */

async function steamPage(appid, lang) {
  return (await get(`https://steamcommunity.com/stats/${appid}/achievements/?l=${lang}`, "text", { Cookie: `Steam_Language=${lang}` })).replace(/\\"/g, '"');
}

async function steamAchievements(appid) {
  const html = await steamPage(appid, "english");
  const title = html.match(/<title>Steam Community :: (.*?) :: Achievements/)?.[1] ?? `App ${appid}`;
  const re = /\{"internal_key":\d+,"api_name":"([^"]*)","name":"((?:[^"\\]|\\.)*)","description":"((?:[^"\\]|\\.)*)","hidden":(true|false)/g;
  const str = s => JSON.parse(`"${s}"`);
  const list = [...html.matchAll(re)].map(m => ({ api: m[1], name: str(m[2]), desc: str(m[3]), hidden: m[4] === "true" }));
  if (!list.length) die(`não achei conquistas do app ${appid} na Steam (o jogo tem conquistas?)`);
  // Descrições em português, quando o jogo tem tradução (viram as notas dos itens).
  try {
    const pt = await steamPage(appid, "brazilian");
    const ptMap = Object.fromEntries([...pt.matchAll(re)].map(m => [m[1], str(m[3])]));
    for (const a of list) if (ptMap[a.api] && ptMap[a.api] !== a.desc) a.descPt = ptMap[a.api];
  } catch { /* opcional */ }
  let pct = {};
  try {
    const r = await get(`https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appid}`, "json");
    pct = Object.fromEntries((r.achievementpercentages?.achievements ?? []).map(a => [a.name, Number(a.percent)]));
  } catch { /* raridade é opcional */ }
  return { name: title.replace(/[™®]/g, "").trim(), list: list.map(a => ({ ...a, percent: pct[a.api] ?? null })) };
}

/** Classifica uma conquista pela descrição. */
function classify(a) {
  const d = a.desc.toLowerCase();
  if (/\b(all|every) (achievements|trophies)\b|platinum/.test(d)) return "platina";
  const gather = /\b(acquire|collect|obtain|learn|find|rescue|open|record|discover|unlock|gather|get|purchase|buy|craft|upgrade|complete|defeat|kill|read|listen|play|decipher)\b/.test(d);
  if (gather && /\b(all|every|each)\b/.test(d)) return "colecao";
  if (gather && /\b(half|\d+)\b|\bfirst\b/.test(d)) return "parcial";
  if (/\bending\b|\bfinal\b|\bending\)/.test(d) || /^ending|_ending|ending_/i.test(a.api)) return "final";
  if (/\b(defeat|kill|slay|destroy|beat|vanquish)\b/.test(d)) return "chefe";
  return "avulsa";
}

/* ---------------- Fandom (API MediaWiki) ---------------- */

const fandomApi = (sub, params) =>
  get(`https://${sub}.fandom.com/api.php?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`, "json");

async function fandomSearch(sub, text) {
  const r = await fandomApi(sub, { action: "query", list: "search", srsearch: text, srnamespace: "0|14", srlimit: "6" });
  return (r.query?.search ?? []).map(s => s.title);
}

async function fandomCategory(sub, cat) {
  const out = [];
  let cont;
  do {
    const r = await fandomApi(sub, { action: "query", list: "categorymembers", cmtitle: cat.startsWith("Category:") ? cat : `Category:${cat}`,
      cmnamespace: "0", cmlimit: "500", ...(cont ? { cmcontinue: cont } : {}) });
    out.push(...(r.query?.categorymembers ?? []).map(m => m.title));
    cont = r.continue?.cmcontinue;
  } while (cont);
  return out;
}

/** Limpa wikitext: {{G|150}} -> 150, [[a|b]] -> b, negrito/itálico. */
const cleanWiki = t => t
  .replace(/\{\{[^{}|]*\|([^{}|]*)(?:\|[^{}]*)?\}\}/g, "$1").replace(/\{\{[^{}]*\}\}/g, "")
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "").replace(/<[^>]+>/g, "").trim();

async function fandomWikitext(sub, page) {
  const r = await fandomApi(sub, { action: "parse", page, prop: "wikitext", redirects: "1" });
  if (!r.parse) throw new Error(`página "${page}" não existe em ${sub}.fandom.com`);
  return r.parse.wikitext;
}

/** Caminho simples em JSON: "charms.*.name" (asterisco percorre objeto ou lista). */
function jsonPath(data, path) {
  let cur = [data];
  for (const key of path.split(".")) {
    cur = cur.flatMap(v => (key === "*" ? (Array.isArray(v) ? v : Object.values(v ?? {})) : v?.[key] !== undefined ? [v[key]] : []));
  }
  return cur.map(String);
}

/** Links de uma página. pick="first" pega o primeiro link de cada linha de tabela/lista; "all" pega todos. */
async function fandomPage(sub, page, pick = "first", section) {
  const r = await fandomApi(sub, { action: "parse", page, prop: "wikitext", redirects: "1" });
  if (!r.parse) throw new Error(`página "${page}" não existe em ${sub}.fandom.com`);
  let text = r.parse.wikitext;
  if (section) {
    const i = text.search(new RegExp(`^=+\\s*${section}\\s*=+`, "mi"));
    if (i < 0) throw new Error(`seção "${section}" não encontrada em "${page}"`);
    const rest = text.slice(i).split("\n");
    const level = rest[0].match(/^=+/)[0].length;
    const end = rest.slice(1).findIndex(l => new RegExp(`^={1,${level}}[^=]`).test(l));
    text = rest.slice(0, end < 0 ? undefined : end + 1).join("\n");
  }
  const rows = text.split(/\n\|-[^\n]*\n|\n(?=[*#])/);
  const linkRe = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g;
  const names = [];
  for (const row of rows) {
    if (!/^\s*[|!*#]/m.test(row)) continue;
    const links = [...row.matchAll(linkRe)].map(m => m[1].trim()).filter(t => !/^(File|Image|Category|Template|w|wikipedia):/i.test(t));
    names.push(...(pick === "all" ? links : links.slice(0, 1)));
  }
  return names;
}

/* ---------------- fontes ---------------- */

async function readSource(src, id) {
  let names;
  if (src.placeholder) {
    names = Array.from({ length: src.count }, (_, i) => `${src.placeholder} ${i + 1}`);
  } else if (src.fandom && src.category) {
    names = await fandomCategory(src.fandom, src.category);
  } else if (src.fandom && src.page && src.regex) {
    const text = await fandomWikitext(src.fandom, src.page);
    names = [...text.matchAll(new RegExp(src.regex, "gm"))].map(m =>
      src.formato ? src.formato.replace(/\$(\d)/g, (_, i) => cleanWiki(m[Number(i)] ?? "")).replace(/\s*\(\s*-?\s*\)$/, "").trim() : cleanWiki(m[1]));
  } else if (src.fandom && src.page) {
    names = await fandomPage(src.fandom, src.page, src.pick, src.section);
  } else if (src.file) {
    names = readFileSync(join(DRAFTS, id, src.file), "utf8").split(/\r?\n/);
  } else if (src.url && src.json) {
    names = jsonPath(await get(src.url, "json"), src.json);
  } else if (src.url) {
    const text = await get(src.url);
    names = src.regex ? [...text.matchAll(new RegExp(src.regex, "g"))].map(m => m[1]) : text.split(/\r?\n/);
  } else {
    throw new Error(`fonte sem tipo: ${JSON.stringify(src)}`);
  }
  const exclude = (src.exclude ?? []).map(r => new RegExp(r, "i"));
  const rename = src.rename ?? {};
  const seen = new Set();
  return names
    .map(n => n.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim())
    .map(n => rename[n] ?? n)
    .filter(n => n && !exclude.some(r => r.test(n)))
    .filter(n => (seen.has(norm(n)) ? false : (seen.add(norm(n)), true)));
}

const describeSource = s =>
  s.placeholder ? `marcadores "${s.placeholder}"` :
  s.category ? `${s.fandom}.fandom.com Category:${s.category.replace(/^Category:/, "")}` :
  s.page ? `${s.fandom}.fandom.com/wiki/${s.page}${s.section ? ` §${s.section}` : ""}` :
  s.file ? `arquivo ${s.file}` : s.url;

const sourceUrl = s =>
  s.origem ? s.origem :
  s.category ? `https://${s.fandom}.fandom.com/wiki/Category:${encodeURIComponent(s.category.replace(/^Category:/, "").replace(/ /g, "_"))}` :
  s.page ? `https://${s.fandom}.fandom.com/wiki/${encodeURIComponent(s.page.replace(/ /g, "_"))}` :
  s.url ?? null;

/* ---------------- init ---------------- */

async function init() {
  const appid = Number(args[1]);
  if (!Number.isInteger(appid)) die("uso: npm run rascunho -- init <appid> --id <id> [--fandom <subdominio>]");
  const id = flag("id");
  if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id)) die("informe --id (letras minúsculas, números e hífen)");
  const dir = join(DRAFTS, id);
  if (existsSync(join(dir, "config.json")) && !flag("forcar")) die(`drafts/${id}/config.json já existe (use --forcar pra recriar)`);
  mkdirSync(join(dir, "fontes"), { recursive: true });

  const steam = await steamAchievements(appid);
  writeFileSync(join(dir, "steam.json"), JSON.stringify(steam, null, 2) + "\n");
  const fandom = typeof flag("fandom") === "string" ? flag("fandom") : null;

  const collections = {};
  for (const a of steam.list.filter(a => classify(a) === "colecao")) {
    const num = a.desc.match(/\b(\d+)\b/)?.[1];
    const entry = { conquista: a.name, descricao: a.desc, expected: num ? Number(num) : null, fontes: [] };
    if (fandom) {
      const q = a.desc.replace(/\b(acquire|collect|obtain|learn|find|rescue|open|record|discover|unlock|gather|get|all|every|each|of|the|and|in|your|hallownest's)\b/gi, " ")
        .replace(/[^\w\s']/g, " ").replace(/\s+/g, " ").trim();
      try { entry.sugestoes = await fandomSearch(fandom, q || a.name); } catch { entry.sugestoes = []; }
    }
    collections[a.api] = entry;
  }

  const config = {
    appid, id, slug: slug(steam.name), name: steam.name, short: id.toUpperCase(),
    cycles: ["Jogo"],
    wikiBase: fandom ? `https://${fandom}.fandom.com/wiki/` : null,
    fandom,
    notes: "",
    colecoes: collections,
    // Ajustes por conquista avulsa: { "API": { "grupo": "chefes|finais|outras|<novo>", "nome": "...", "nota": "...", "ciclo": 1, "perdivel": true, "ignorar": true } }
    avulsas: {},
  };
  writeFileSync(join(dir, "config.json"), JSON.stringify(config, null, 2) + "\n");

  const count = t => steam.list.filter(a => classify(a) === t).length;
  console.log(`✓ ${steam.name}: ${steam.list.length} conquistas`);
  console.log(`  coleções: ${count("colecao")} · parciais: ${count("parcial")} · chefes: ${count("chefe")} · finais: ${count("final")} · avulsas: ${count("avulsa")} · platina: ${count("platina")}`);
  console.log(`  próximo passo: preencha "fontes" de cada coleção em drafts/${id}/config.json e rode: npm run rascunho -- build ${id}`);
}

/* ---------------- build ---------------- */

const GROUPS = {
  chefe: ["chefes", "Chefes", "Conquistas de chefes"],
  final: ["finais", "Finais", "Conquistas de final"],
  parcial: ["progresso", "Progresso", "Conquistas que saem no caminho das coleções"],
  avulsa: ["outras", "Outras", "Conquistas restantes"],
};

async function build() {
  const id = args[1];
  const dir = join(DRAFTS, id ?? "");
  if (!id || !existsSync(join(dir, "config.json"))) die("uso: npm run rascunho -- build <id> (rode init antes)");
  const cfg = JSON.parse(readFileSync(join(dir, "config.json"), "utf8"));
  const steam = JSON.parse(readFileSync(join(dir, "steam.json"), "utf8"));
  const report = [`# Relatório de rascunho: ${cfg.name}`, "", `Gerado em ${new Date().toLocaleString("pt-BR")}.`, ""];
  const achievements = [];
  const usedSources = new Set();
  let pending = 0;

  // 1) Coleções
  report.push("## Coleções", "");
  for (const [api, c] of Object.entries(cfg.colecoes)) {
    const a = steam.list.find(x => x.api === api);
    if (!a) { report.push(`- ⚠ ${api}: não existe mais na Steam`); continue; }
    report.push(`### ${a.name}`, `> ${a.desc}`, "");
    if (c.ignorar) { report.push("Ignorada no config.", ""); continue; }
    if (c.semLista) { report.push("Sem lista detalhada por enquanto: entra como conquista avulsa.", ""); continue; }
    if (!c.fontes?.length) {
      pending++;
      report.push("⚠ **Sem fontes.** Preencha `fontes` no config.", c.sugestoes?.length ? `Sugestões da wiki: ${c.sugestoes.map(s => `\`${s}\``).join(", ")}` : "", "");
      continue;
    }
    const lists = [];
    for (const s of c.fontes) {
      try {
        lists.push({ s, names: await readSource(s, id) });
        const u = sourceUrl(s); if (u) usedSources.add(u);
      } catch (e) {
        report.push(`- ✗ Falha em ${describeSource(s)}: ${e.message}`);
      }
    }
    if (!lists.length) { pending++; report.push(""); continue; }

    const [A, B] = lists;
    if (c.comparar === "contagem") {
      const expected = c.expected ?? null;
      const counts = lists.map(l => l.names.length);
      const agree = counts.every(n => n === counts[0]) && (expected == null || counts[0] === expected) && lists.length > 1;
      report.push(
        `Fontes: ${lists.map(l => `${describeSource(l.s)} (${l.names.length})`).join(" · ")}`,
        `**${lists.length < 2 ? "⚠ só 1 fonte" : agree ? "✓ quantidades batem" : "⚠ quantidades divergem"}** (comparação só por quantidade: itens são locais)`, "");
      if (!agree) pending++;
      const items = A.names.map((n, i) => ({ id: `${c.prefixo ?? slug(a.name)}-${String(i + 1).padStart(2, "0")}`, name: n, ...(c.wiki ? { wiki: c.wiki } : {}) }));
      achievements.push({
        id: c.id ?? slug(a.name), name: a.name, desc: c.desc ?? a.descPt ?? a.desc, expected: expected ?? items.length,
        ...(agree ? {} : { flag: lists.length < 2 ? "1 fonte" : "fontes divergem" }),
        ...(c.nota ? { note: c.nota } : {}),
        ...(c.wikiLinks === false || !cfg.wikiBase ? { wikiLinks: false } : {}),
        steam: api, items,
      });
      continue;
    }
    const inB = new Set((B?.names ?? []).map(norm));
    const inA = new Set(A.names.map(norm));
    const both = A.names.filter(n => !B || inB.has(norm(n)));
    const onlyA = B ? A.names.filter(n => !inB.has(norm(n))) : [];
    const onlyB = B ? B.names.filter(n => !inA.has(norm(n))) : [];
    const expected = c.expected ?? null;
    const items = [
      ...both.map(n => ({ id: slug(n), name: n })),
      ...onlyA.map(n => ({ id: slug(n), name: n, note: "Só em 1 fonte: conferir" })),
      ...onlyB.map(n => ({ id: slug(n), name: n, note: "Só em 1 fonte: conferir" })),
    ];
    for (const [k, extra] of Object.entries(c.itens ?? {})) {
      const it = items.find(i => i.id === k || norm(i.name) === norm(k));
      if (it) Object.assign(it, extra); else report.push(`- ⚠ ajuste de item "${k}" não bateu com nenhum item`);
    }
    const status = !B ? "⚠ só 1 fonte" : onlyA.length || onlyB.length ? "⚠ fontes divergem" : "✓ fontes batem";
    report.push(
      `Fontes: ${lists.map(l => `${describeSource(l.s)} (${l.names.length})`).join(" · ")}`,
      `**${status}** · ${both.length} em comum${expected != null ? ` · esperado ${expected}` : ""}${expected != null && expected !== items.length ? ` · ⚠ total ${items.length} ≠ ${expected}` : ""}`,
      onlyA.length ? `- Só na fonte 1: ${onlyA.join(", ")}` : "",
      onlyB.length ? `- Só na fonte 2: ${onlyB.join(", ")}` : "",
      "",
    );
    if (status !== "✓ fontes batem" || (expected != null && expected !== items.length)) pending++;
    achievements.push({
      id: c.id ?? slug(a.name), name: a.name, desc: c.desc ?? a.descPt ?? a.desc,
      expected: expected ?? items.length,
      ...(status !== "✓ fontes batem" ? { flag: !B ? "1 fonte" : "fontes divergem" } : {}),
      ...(c.nota ? { note: c.nota } : {}),
      ...(c.wikiLinks === false || !cfg.wikiBase ? { wikiLinks: false } : {}),
      steam: api,
      items: c.wiki ? items.map(i => ({ ...i, wiki: c.wiki })) : items,
    });
  }

  // 2) Conquistas avulsas, agrupadas
  const groups = new Map();
  for (const a of steam.list) {
    const kind = classify(a);
    if (kind === "platina" || (kind === "colecao" && !cfg.colecoes[a.api]?.semLista)) continue;
    const adj = cfg.avulsas?.[a.api] ?? {};
    if (adj.ignorar) continue;
    const known = Object.values(GROUPS).find(g => g[0] === adj.grupo);
    const [gid, gname, gdesc] = known ?? (adj.grupo ? [slug(adj.grupo), adj.grupo, ""] : GROUPS[kind === "colecao" ? "avulsa" : kind]);
    if (!groups.has(gid)) groups.set(gid, { id: gid, name: gname, desc: gdesc, items: [] });
    groups.get(gid).items.push({
      id: slug(adj.nome ?? a.name), name: adj.nome ?? a.name,
      ...(adj.nota !== undefined ? (adj.nota ? { note: adj.nota } : {}) : { note: a.descPt ?? a.desc }),
      ...(adj.ciclo ? { cycle: adj.ciclo } : {}),
      ...(adj.perdivel ? { missable: true } : {}),
      steam: a.api,
    });
  }
  const order = ["chefes", "finais", "progresso", "outras"];
  const sorted = [...groups.values()].sort((x, y) => (order.indexOf(x.id) + 1 || 99) - (order.indexOf(y.id) + 1 || 99));
  for (const g of sorted) {
    achievements.push({ ...g, expected: g.items.length, wikiLinks: false });
  }

  // 3) Rascunho do jogo
  const game = {
    id: cfg.id, slug: cfg.slug, name: cfg.name, short: cfg.short,
    verified: !!cfg.verified,
    ...(cfg.verifiedAt ? { verifiedAt: cfg.verifiedAt } : {}),
    cycles: cfg.cycles,
    ...(cfg.wikiBase ? { wikiBase: cfg.wikiBase } : {}),
    steamAppId: cfg.appid,
    sources: [`https://steamcommunity.com/stats/${cfg.appid}/achievements`, ...usedSources],
    ...(cfg.notes ? { notes: cfg.notes } : {}),
    achievements,
  };
  writeFileSync(join(dir, `${cfg.id}.json`), JSON.stringify(game, null, 2) + "\n");

  const linked = achievements.reduce((n, a) => n + (a.steam ? 1 : a.items.filter(i => i.steam).length), 0);
  report.splice(4, 0, `**Resumo:** ${achievements.length} seções · ${achievements.reduce((n, a) => n + a.items.length, 0)} itens · ${linked}/${steam.list.length} conquistas da Steam ligadas · **${pending} pendência(s)**`, "");
  writeFileSync(join(dir, "relatorio.md"), report.filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n") + "\n");
  console.log(`✓ drafts/${id}/${cfg.id}.json e drafts/${id}/relatorio.md`);
  console.log(`  ${pending} pendência(s). Leia o relatório.`);

  if (flag("publicar")) {
    if (pending && !flag("beta")) die("ainda há pendências no relatório; resolva, ou publique como beta com --beta");
    const dest = join(ROOT, "src", "data", "games", `${cfg.id}.json`);
    copyFileSync(join(dir, `${cfg.id}.json`), dest);
    execFileSync(process.execPath, [join(ROOT, "scripts", "validate.mjs")], { stdio: "inherit" });
    console.log(`✓ publicado em src/data/games/${cfg.id}.json (verified: false até a revisão final)`);
  }
}

/* ---------------- main ---------------- */

const cmd = args[0];
if (cmd === "init") await init();
else if (cmd === "build") await build();
else die("comandos: init <appid> --id <id> [--fandom <subdominio>] | build <id> [--publicar]");
