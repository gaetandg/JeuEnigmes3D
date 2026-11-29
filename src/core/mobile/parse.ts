import type { MobileBar, MobileHook, MobilePuzzle } from './engine.ts';
import { BASKET } from './engine.ts';

/**
 * Une énigme de mobiles, écrite à la main :
 *   bars   : chaque barre : `on` = null (pend du plafond) ou [barre mère, distance sur la mère] ;
 *            `hooks` = distances de ses crochets à pierre (entiers non nuls, gauche < 0 < droite)
 *   stones : chaque pierre : son poids `w` (1 à 4) ; `at` = [barre, distance] où elle pend au
 *            départ (absent : dans le panier) ; `fixed` : collée là (on ne peut pas la prendre)
 */
export interface MobileBarDef {
  on: [number, number] | null;
  hooks: number[];
}

export interface MobileStoneDef {
  w: number;
  at?: [number, number];
  fixed?: boolean;
}

export interface MobilePuzzleDef {
  id: string;
  note?: string;
  bars: MobileBarDef[];
  stones: MobileStoneDef[];
}

export function parseMobile(def: MobilePuzzleDef): MobilePuzzle {
  const hooks: MobileHook[] = [];
  const bars: MobileBar[] = def.bars.map((b, i) => {
    if (b.on && (b.on[0] < 0 || b.on[0] >= i)) throw new Error(`${def.id} : la barre ${i} doit pendre à une barre déclarée avant elle`);
    const ids = b.hooks.map((d) => {
      if (!Number.isInteger(d) || d === 0) throw new Error(`${def.id} : crochet ${d} sur la barre ${i}`);
      hooks.push({ bar: i, d });
      return hooks.length - 1;
    });
    if (new Set(b.hooks).size !== b.hooks.length) throw new Error(`${def.id} : deux crochets au même endroit sur la barre ${i}`);
    return { parent: b.on ? b.on[0] : null, at: b.on ? b.on[1] : 0, hooks: ids, children: [] };
  });
  bars.forEach((b, i) => {
    if (b.parent === null) return;
    const mother = bars[b.parent]!;
    if (def.bars[b.parent]!.hooks.includes(b.at) || mother.children.some((c) => c.d === b.at)) throw new Error(`${def.id} : la barre ${i} pend à un endroit déjà pris`);
    mother.children.push({ bar: i, d: b.at });
  });
  const hookAt = (bar: number, d: number) => {
    const h = hooks.findIndex((k) => k.bar === bar && k.d === d);
    if (h < 0) throw new Error(`${def.id} : pas de crochet en [${bar}, ${d}]`);
    return h;
  };
  const start = def.stones.map((s) => (s.at ? hookAt(s.at[0], s.at[1]) : BASKET));
  if (new Set(start.filter((h) => h >= 0)).size !== start.filter((h) => h >= 0).length) throw new Error(`${def.id} : deux pierres au même crochet`);
  def.stones.forEach((s, i) => {
    if (!Number.isInteger(s.w) || s.w < 1 || s.w > 4) throw new Error(`${def.id} : poids ${s.w}`);
    if (s.fixed && !s.at) throw new Error(`${def.id} : la pierre ${i} est collée, mais où ?`);
  });
  return { id: def.id, bars, hooks, weights: def.stones.map((s) => s.w), fixed: def.stones.map((s) => !!s.fixed), start };
}
