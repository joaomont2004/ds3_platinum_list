export interface Item {
  id: string;
  name: string;
  cycle?: number;
  missable?: boolean;
  note?: string;
  /** Nome da página no wiki, quando difere do nome do item (ex.: anéis +1). */
  wiki?: string;
  /** apiname da conquista na Steam quando o item é uma conquista sozinho (chefe, final...). */
  steam?: string;
}

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  note?: string;
  expected: number;
  /** Aviso de conferência (ex.: "1 fonte", "fontes divergem"). */
  flag?: string;
  wikiLinks?: boolean;
  /** apiname na Steam quando a conquista inteira é uma coleção (ex.: Master of Rings). */
  steam?: string;
  items: Item[];
}

export interface Game {
  id: string;
  slug: string;
  name: string;
  short: string;
  verified: boolean;
  verifiedAt?: string;
  cycles: string[];
  wikiBase?: string;
  steamAppId?: number;
  sources: string[];
  notes?: string;
  achievements: Achievement[];
}

const modules = import.meta.glob<{ default: Game }>("../data/games/*.json", { eager: true });
export const games: Game[] = Object.values(modules)
  .map(m => m.default)
  .sort((a, b) => a.name.localeCompare(b.name));

export const totalItems = (g: Game) => g.achievements.reduce((n, a) => n + a.items.length, 0);

/** Fextralife usa "+" no lugar de espaço; wikis MediaWiki (Fandom) usam "_". */
export const wikiUrl = (g: Game, it: Item) =>
  g.wikiBase + encodeURIComponent(it.wiki ?? it.name).replace(/%20/g, g.wikiBase?.includes("fandom.com") ? "_" : "+");
