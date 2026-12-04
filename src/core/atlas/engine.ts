/**
 * Moteur de l'Atlas des étoiles (zone 10). Des étoiles, des fils entre elles : on part d'une étoile
 * et l'on passe d'étoile en étoile le long des fils, sans jamais lever la main ; chaque fil doit
 * être parcouru, et une seule fois (un chemin eulérien).
 * - une comète ne se parcourt que dans son sens (de sa queue vers sa tête) ;
 * - un fil double se parcourt deux fois (dans un sens ou dans l'autre) ;
 * - des étoiles marquées (une, deux, trois lunes) s'allument dans l'ordre : on n'atteint la
 *   deuxième qu'après la première, la troisième qu'après la deuxième.
 * Coincé (plus de fil libre depuis l'étoile où l'on est, et il en reste ailleurs) : le tracé se
 * défait. Logique pure, sans rendu : testable, et utilisée par le solveur.
 */

export interface AtlasStar {
  /** position sur la carte (colonne, rangée) */
  x: number;
  y: number;
  /** 0 : étoile ordinaire ; 1, 2, 3… : son rang dans l'ordre d'allumage */
  order: number;
}

export interface AtlasThread {
  a: number;
  b: number;
  /** comète : seulement de a vers b */
  oneWay: boolean;
  /** combien de fois le parcourir (1, ou 2 pour un fil double) */
  times: number;
}

export interface AtlasPuzzle {
  id: string;
  width: number;
  height: number;
  stars: AtlasStar[];
  threads: AtlasThread[];
  /** les fils de chaque étoile */
  adj: number[][];
  /** le plus grand rang d'ordre (0 : aucune étoile marquée) */
  orders: number;
}

export interface AtlasState {
  /** les étoiles parcourues, dans l'ordre (vide : rien de tracé) */
  path: number[];
  /** combien de fois chaque fil a été parcouru */
  used: number[];
}

/** Pourquoi on ne peut pas aller à cette étoile. */
export type AtlasBlock = 'none' | 'used' | 'way' | 'order' | 'same';

export function startAtlas(p: AtlasPuzzle): AtlasState {
  return { path: [], used: p.threads.map(() => 0) };
}

export function threadBetween(p: AtlasPuzzle, a: number, b: number): number {
  for (const t of p.adj[a] ?? []) {
    const th = p.threads[t]!;
    if ((th.a === a && th.b === b) || (th.a === b && th.b === a)) return t;
  }
  return -1;
}

/** le rang d'ordre atteint : combien d'étoiles marquées sont déjà allumées */
export function orderReached(p: AtlasPuzzle, path: number[]): number {
  let r = 0;
  for (const i of path) {
    const o = p.stars[i]!.order;
    if (o === r + 1) r = o;
  }
  return r;
}

/** Peut-on aller (ou commencer) à cette étoile ? null : oui ; sinon, ce qui l'empêche. */
export function blocked(p: AtlasPuzzle, s: AtlasState, to: number): AtlasBlock | null {
  if (to < 0 || to >= p.stars.length) return 'none';
  const o = p.stars[to]!.order;
  if (s.path.length === 0) return o > 1 ? 'order' : null;
  const head = s.path[s.path.length - 1]!;
  if (head === to) return 'same';
  const t = threadBetween(p, head, to);
  if (t < 0) return 'none';
  const th = p.threads[t]!;
  if (s.used[t]! >= th.times) return 'used';
  if (th.oneWay && th.a !== head) return 'way';
  if (o > 0 && !s.path.includes(to) && o !== orderReached(p, s.path) + 1) return 'order';
  return null;
}

/** Va à cette étoile (ou y commence le tracé). null : impossible. */
export function step(p: AtlasPuzzle, s: AtlasState, to: number): AtlasState | null {
  if (blocked(p, s, to) !== null) return null;
  const used = s.used.slice();
  if (s.path.length) used[threadBetween(p, s.path[s.path.length - 1]!, to)]!++;
  return { path: [...s.path, to], used };
}

/** Revient d'une étoile en arrière (le dernier fil tracé se défait). */
export function rewind(p: AtlasPuzzle, s: AtlasState): AtlasState {
  if (s.path.length <= 1) return startAtlas(p);
  const path = s.path.slice(0, -1);
  const used = s.used.slice();
  used[threadBetween(p, path[path.length - 1]!, s.path[s.path.length - 1]!)]!--;
  return { path, used };
}

/** Rejoue un tracé (sauvegarde) ; null s'il n'est pas valable. */
export function replayAtlas(p: AtlasPuzzle, path: number[]): AtlasState | null {
  let s: AtlasState | null = startAtlas(p);
  for (const i of path) {
    if (!Number.isInteger(i)) return null;
    s = step(p, s, i);
    if (!s) return null;
  }
  return s;
}

export function isComplete(p: AtlasPuzzle, s: AtlasState): boolean {
  return s.path.length > 0 && p.threads.every((th, t) => s.used[t] === th.times);
}

/** les étoiles où l'on peut aller depuis là où l'on est (ou commencer) */
export function moves(p: AtlasPuzzle, s: AtlasState): number[] {
  if (s.path.length === 0) return p.stars.map((_, i) => i).filter((i) => blocked(p, s, i) === null);
  const head = s.path[s.path.length - 1]!;
  const out: number[] = [];
  for (const t of p.adj[head]!) {
    const th = p.threads[t]!;
    const to = th.a === head ? th.b : th.a;
    if (blocked(p, s, to) === null) out.push(to);
  }
  return out;
}

/** Coincé : il reste des fils, mais aucun ne part d'ici. */
export function isStuck(p: AtlasPuzzle, s: AtlasState): boolean {
  return s.path.length > 0 && !isComplete(p, s) && moves(p, s).length === 0;
}

export interface AtlasSolveReport {
  /** un tracé complet (null : impossible) */
  path: number[] | null;
  /** nombre de tracés complets (plafonné à `cap`) */
  solutions: number;
  /** les étoiles d'où l'on peut partir et finir */
  starts: number[];
}

const keyOf = (p: AtlasPuzzle, s: AtlasState) => `${s.path[s.path.length - 1]}|${s.used.join('')}|${orderReached(p, s.path)}`;

/**
 * Compte les fins possibles depuis cet état (plafonné), avec mémoire : deux tracés qui arrivent à
 * la même étoile avec les mêmes fils parcourus et le même ordre atteint ont le même avenir.
 */
function countFrom(p: AtlasPuzzle, s: AtlasState, cap: number, memo: Map<string, number>): number {
  if (isComplete(p, s)) return 1;
  const key = keyOf(p, s);
  const known = memo.get(key);
  if (known !== undefined) return known;
  let n = 0;
  for (const to of moves(p, s)) {
    n += countFrom(p, step(p, s, to)!, cap, memo);
    if (n >= cap) {
      n = cap;
      break;
    }
  }
  memo.set(key, n);
  return n;
}

/** Une fin depuis cet état (null : aucune). */
function finishFrom(p: AtlasPuzzle, s: AtlasState, dead: Set<string>): number[] | null {
  if (isComplete(p, s)) return s.path;
  const key = keyOf(p, s);
  if (dead.has(key)) return null;
  for (const to of moves(p, s)) {
    const r = finishFrom(p, step(p, s, to)!, dead);
    if (r) return r;
  }
  dead.add(key);
  return null;
}

export function solveAtlas(p: AtlasPuzzle, cap = 100_000): AtlasSolveReport {
  const s0 = startAtlas(p);
  const memo = new Map<string, number>();
  const dead = new Set<string>();
  let solutions = 0;
  const starts: number[] = [];
  let path: number[] | null = null;
  for (const a of moves(p, s0)) {
    const s = step(p, s0, a)!;
    const n = countFrom(p, s, cap, memo);
    if (n > 0) {
      starts.push(a);
      path ??= finishFrom(p, s, dead);
    }
    solutions = Math.min(cap, solutions + n);
  }
  return { path, solutions, starts };
}

/** Peut-on encore finir depuis cet état ? */
export function canFinish(p: AtlasPuzzle, s: AtlasState): boolean {
  if (s.path.length === 0) return solveAtlas(p, 1).path !== null;
  return finishFrom(p, s, new Set()) !== null;
}

/**
 * Le prochain geste vers une fin : l'étoile où aller (ou commencer), ou « revenir en arrière »
 * si le tracé ne mène plus à rien. null : déjà fini, ou impossible.
 */
export function nextAtlas(p: AtlasPuzzle, s: AtlasState): { star: number } | { rewind: true } | null {
  if (isComplete(p, s)) return null;
  const end = s.path.length === 0 ? solveAtlas(p, 1).path : finishFrom(p, s, new Set());
  if (end) return { star: end[s.path.length]! };
  return s.path.length ? { rewind: true } : null;
}

/**
 * Difficulté : la chance qu'un tracé fait au hasard (une étoile de départ au hasard, puis à chaque
 * étoile un fil libre au hasard) aille jusqu'au bout. Petite : il faut réfléchir.
 */
export function randomSuccess(p: AtlasPuzzle, tries: number, rnd: () => number): number {
  let ok = 0;
  for (let i = 0; i < tries; i++) {
    let s = startAtlas(p);
    for (;;) {
      const m = moves(p, s);
      if (!m.length) break;
      s = step(p, s, m[Math.floor(rnd() * m.length)]!)!;
    }
    if (isComplete(p, s)) ok++;
  }
  return ok / tries;
}
