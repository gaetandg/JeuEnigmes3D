import { parseMobile } from './parse.ts';
import type { MobileBarDef, MobilePuzzleDef, MobileStoneDef } from './parse.ts';
import { solveMobile } from './engine.ts';

export interface MobileGenOptions {
  /** nombre de barres (la première pend du plafond) */
  bars: number;
  /** profondeur maximale (1 : une seule barre ; 2 : des filles ; 3 : des petites-filles) */
  depth: number;
  /** crochets à pierre par barre [min, max] */
  hooks: [number, number];
  /** distance maximale d'un crochet (de -reach à +reach) */
  reach: number;
  /** poids maximal d'une pierre */
  maxW: number;
  /** au plus autant de pierres collées (indices) pour rendre la solution unique */
  fixedMax: number;
  /** au moins autant de pierres à accrocher */
  minFree: number;
}

type Rng = () => number;
const ri = (rnd: Rng, a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const shuffle = <T>(rnd: Rng, a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

/**
 * Un mobile au hasard, à rebours : une structure (barres et crochets), puis une solution bâtie du
 * bas vers le haut (chaque barre équilibrée avec le poids de ses filles), puis les pierres dans le
 * panier ; on colle une ou deux pierres si la solution n'est pas unique. null : raté, recommencer.
 */
export function generateMobile(rnd: Rng, o: MobileGenOptions, id = 'gen'): MobilePuzzleDef | null {
  // ── la structure ──
  const bars: MobileBarDef[] = [{ on: null, hooks: [] }];
  const depth = [1];
  const taken: Set<number>[] = [new Set()];
  for (let b = 1; b < o.bars; b++) {
    const parents = bars.map((_, i) => i).filter((i) => depth[i]! < o.depth && taken[i]!.size < o.reach * 2 - 2);
    if (!parents.length) return null;
    const mother = parents[Math.floor(rnd() * parents.length)]!;
    const spots = [];
    for (let d = -o.reach; d <= o.reach; d++) if (d !== 0 && !taken[mother]!.has(d)) spots.push(d);
    const at = spots[Math.floor(rnd() * spots.length)]!;
    taken[mother]!.add(at);
    bars.push({ on: [mother, at], hooks: [] });
    depth.push(depth[mother]! + 1);
    taken.push(new Set());
  }
  bars.forEach((bar, b) => {
    const spots = [];
    for (let d = -o.reach; d <= o.reach; d++) if (d !== 0 && !taken[b]!.has(d)) spots.push(d);
    const n = Math.min(spots.length, ri(rnd, o.hooks[0], o.hooks[1]));
    bar.hooks = shuffle(rnd, spots).slice(0, n).sort((a, b2) => a - b2);
  });
  // ── lisible en 3D : deux barres d'un même étage ne se chevauchent pas ──
  if (!fitsSideBySide(bars)) return null;
  // ── une solution, du bas vers le haut ──
  const weightOf = new Array<number>(bars.length).fill(0);
  const hookW: number[][] = bars.map((b) => b.hooks.map(() => 0));
  const order: number[] = [];
  const post = (b: number) => {
    bars.forEach((c, i) => {
      if (c.on && c.on[0] === b) post(i);
    });
    order.push(b);
  };
  post(0);
  for (const b of order) {
    const bar = bars[b]!;
    const kids = bars.map((c, i) => ({ c, i })).filter(({ c }) => c.on && c.on[0] === b);
    const kidT = kids.reduce((a, { c, i }) => a + weightOf[i]! * c.on![1], 0);
    const kidW = kids.reduce((a, { i }) => a + weightOf[i]!, 0);
    // toutes les façons de pendre des poids 0..maxW à ses crochets qui l'équilibrent
    const n = bar.hooks.length;
    const ok: number[][] = [];
    const cur = new Array<number>(n).fill(0);
    const rec = (k: number, t: number) => {
      if (ok.length > 400) return;
      if (k === n) {
        const w = cur.reduce((a, x) => a + x, 0);
        if (t === 0 && w + kidW > 0 && w > 0) ok.push(cur.slice());
        return;
      }
      for (let v = 0; v <= o.maxW; v++) {
        cur[k] = v;
        rec(k + 1, t + v * bar.hooks[k]!);
      }
    };
    rec(0, kidT);
    if (!ok.length) return null;
    const pick = ok[Math.floor(rnd() * ok.length)]!;
    hookW[b] = pick;
    weightOf[b] = kidW + pick.reduce((a, x) => a + x, 0);
  }
  // ── les pierres : dans le panier ; on en colle si la solution n'est pas unique ──
  const placed: { bar: number; d: number; w: number }[] = [];
  bars.forEach((bar, b) => bar.hooks.forEach((d, k) => {
    if (hookW[b]![k]! > 0) placed.push({ bar: b, d, w: hookW[b]![k]! });
  }));
  const fixed = new Set<number>();
  const build = (): MobilePuzzleDef => ({
    id,
    bars,
    stones: placed.map((p, i): MobileStoneDef => (fixed.has(i) ? { w: p.w, at: [p.bar, p.d], fixed: true } : { w: p.w })),
  });
  for (let tries = 0; tries <= o.fixedMax; tries++) {
    const def = build();
    const r = solveMobile(parseMobile(def), 2);
    if (r.count === 1) return placed.length - fixed.size >= o.minFree ? def : null;
    if (tries === o.fixedMax) break;
    const free = placed.map((_, i) => i).filter((i) => !fixed.has(i));
    if (free.length <= o.minFree) return null;
    fixed.add(free[Math.floor(rnd() * free.length)]!);
  }
  return null;
}

/** Les barres d'un même étage ne se chevauchent pas (leur étendue, en unités, avec une marge). */
export function fitsSideBySide(bars: MobileBarDef[]): boolean {
  const absX: number[] = [];
  const level: number[] = [];
  bars.forEach((b, i) => {
    absX[i] = b.on ? absX[b.on[0]]! + b.on[1] : 0;
    level[i] = b.on ? level[b.on[0]]! + 1 : 0;
  });
  const extent = bars.map((b, i) => {
    const spots = [...b.hooks, ...bars.filter((c) => c.on && c.on[0] === i).map((c) => c.on![1]), 0];
    return [absX[i]! + Math.min(...spots), absX[i]! + Math.max(...spots)] as const;
  });
  for (let i = 0; i < bars.length; i++) {
    for (let j = i + 1; j < bars.length; j++) {
      if (level[i] !== level[j]) continue;
      if (extent[i]![0] < extent[j]![1] + 0.8 && extent[j]![0] < extent[i]![1] + 0.8) return false;
    }
  }
  return true;
}
