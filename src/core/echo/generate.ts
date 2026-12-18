/**
 * La Grotte des Échos : des énigmes tirées au hasard, sans fin, une par langage, à trois tailles.
 * Chaque générateur construit une énigme à rebours (on part d'une solution), puis le solveur du
 * langage la valide : elle a une solution (souvent unique), et le nombre de gestes voulu.
 *
 * Tout est pur (aucun Three.js) : ça tourne dans un Worker, et dans les tests.
 */
import { E, N, S, W as WEST, checkRoots, parseRoots, rotateMask, solveRoots, undecided } from '../roots/index.ts';
import type { RootPuzzleDef } from '../roots/index.ts';
import { allMoves, isSolved as vasesSolved, parseVases, pour, solveVases } from '../vases/index.ts';
import type { VasePuzzle, VasePuzzleDef, VaseState } from '../vases/index.ts';
import { parseTilt, solveTilt } from '../tilt/index.ts';
import type { TiltPuzzleDef } from '../tilt/index.ts';
import { applyFold, checkFold, initialFoldState, legalFolds, litCells, solveFold } from '../fold/index.ts';
import type { FoldCellDef, FoldPuzzle, FoldPuzzleDef, Mark, MarkColor } from '../fold/index.ts';
import { analyze, blockedCells, initialState, movesBetween, parsePuzzle, simulate, solve, stateToGrid } from '../light/index.ts';
import type { LightPuzzle, LightPuzzleDef } from '../light/index.ts';
import { SHAPES, checkShadow, parseShadow, shadowSearch, solveShadow, startState } from '../shadow/index.ts';
import type { ShadowObjectDef, ShadowPuzzleDef, Wall } from '../shadow/index.ts';
import { generateMobile } from '../mobile/index.ts';
import { parseSlide, slide, solveSlide, startSlide } from '../slide/index.ts';
import type { SlideDir, SlidePuzzleDef } from '../slide/index.ts';
import type { MobileGenOptions, MobilePuzzleDef } from '../mobile/index.ts';
import { generateAtlas } from '../atlas/index.ts';
import type { AtlasGenOptions, AtlasPuzzleDef } from '../atlas/index.ts';

export type Rng = () => number;
/** 0 : petite ; 1 : moyenne ; 2 : grande */
export type Tier = 0 | 1 | 2;

/** Aléatoire reproductible (même graine, même énigme) ; deux graines voisines divergent aussitôt. */
export function rngFrom(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ri = (rnd: Rng, a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T>(rnd: Rng, a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;

// ── Racines ───────────────────────────────────────────────────────────────

const ROOT_TIERS = [
  { w: 3, h: 3, colors: 1, holes: 0, minHard: 0 },
  { w: 4, h: 4, colors: 1, holes: 1, minHard: 5 },
  { w: 5, h: 4, colors: 2, holes: 1, minHard: 8 },
] as const;

function rootShape(m: number): { sym: string; turns: number } {
  const forms: [string, number][] = [['o', N], ['|', N | S], ['L', N | E], ['T', N | E | S], ['+', 15]];
  for (const [sym, base] of forms) for (let r = 0; r < 4; r++) if (rotateMask(base, r) === m) return { sym, turns: r };
  throw new Error('forme ' + m);
}

/** Un arbre couvrant au hasard (une forêt, une couleur par graine), les rotations mélangées. */
export function generateRoots(rnd: Rng, tier: Tier): RootPuzzleDef | null {
  const { w: W, h: H, colors, holes, minHard } = ROOT_TIERS[tier];
  const BITS = [N, E, S, WEST];
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  const OPP = [S, WEST, N, E];
  const n = W * H;
  const mask = new Array<number>(n).fill(0);
  const hole = new Array<boolean>(n).fill(false);
  for (let k = 0; k < holes; k++) hole[Math.floor(rnd() * n)] = true;
  const owner = new Array<number>(n).fill(-1);
  const roots: number[] = [];
  const frontier: number[] = [];
  for (let c = 0; c < colors; c++) {
    let r = -1;
    for (let t = 0; t < 50 && r < 0; t++) {
      const i = Math.floor(rnd() * n);
      if (!hole[i] && owner[i] === -1) r = i;
    }
    if (r < 0) return null;
    owner[r] = c;
    roots.push(r);
    frontier.push(r);
  }
  while (frontier.length) {
    const k = Math.floor(rnd() * frontier.length);
    const i = frontier[k]!;
    const x = i % W;
    const y = Math.floor(i / W);
    const opts = [0, 1, 2, 3].filter((d) => {
      const nx = x + DX[d]!;
      const ny = y + DY[d]!;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
      const j = ny * W + nx;
      return !hole[j] && owner[j] === -1;
    });
    if (!opts.length) {
      frontier.splice(k, 1);
      continue;
    }
    const d = opts[Math.floor(rnd() * opts.length)]!;
    const j = (y + DY[d]!) * W + x + DX[d]!;
    owner[j] = owner[i]!;
    mask[i] |= BITS[d]!;
    mask[j] |= OPP[d]!;
    frontier.push(j);
  }
  if (owner.some((o, i) => o === -1 && !hole[i])) return null;
  const deg = (m: number) => BITS.filter((b) => m & b).length;
  if (roots.some((r) => deg(mask[r]!) === 0)) return null;
  const toks = mask.map((m, i) => {
    if (hole[i]) return '.';
    const { sym, turns } = rootShape(m);
    const blue = owner[i] === 1 ? 'b' : '';
    if (roots.includes(i)) return `${sym}*${blue}${turns}`;
    const spins = sym === '+' ? 1 : sym === '|' ? 2 : 4;
    const off = spins === 1 ? 0 : 1 + Math.floor(rnd() * (spins - 1));
    const t0 = (turns - off + 4) % 4;
    return deg(m) === 1 ? `${sym}c${blue}${t0}` : `${sym}${t0}`;
  });
  const grid = Array.from({ length: H }, (_, y) => toks.slice(y * W, y * W + W).join(' ')).join('\n');
  const def: RootPuzzleDef = { id: 'echo-racines', grid };
  const { puzzle, start } = parseRoots(def);
  if (checkRoots(puzzle, start).solved) return null;
  if (undecided(puzzle) < minHard) return null;
  if (solveRoots(puzzle, 2).count !== 1) return null;
  return def;
}

// ── Vases ─────────────────────────────────────────────────────────────────

const VASE_TIERS = [
  { n: [2, 3], caps: [3, 8], pipes: 'chain', oneWay: 0, rings: 1, moves: [2, 4] },
  { n: [3, 3], caps: [3, 11], pipes: 'full', oneWay: 0, rings: 1, moves: [5, 7] },
  { n: [3, 4], caps: [4, 13], pipes: 'full', oneWay: 1, rings: 1, moves: [8, 12] },
] as const;

/** Des tubes et des tuyaux au hasard ; la cible est un état qu'on n'atteint qu'en N gestes. */
export function generateVases(rnd: Rng, tier: Tier): VasePuzzleDef | null {
  const T = VASE_TIERS[tier];
  const n = ri(rnd, T.n[0], T.n[1]);
  const caps = Array.from({ length: n }, () => ri(rnd, T.caps[0], T.caps[1]));
  const start = caps.map(() => 0);
  const full = ri(rnd, 1, Math.max(1, n - 2));
  for (let k = 0; k < full; k++) start[ri(rnd, 0, n - 1)] = caps[ri(rnd, 0, n - 1)]!;
  start.forEach((v, i) => (start[i] = Math.min(v, caps[i]!)));
  if (start.every((v) => v === 0)) return null;
  const pairs: [number, number][] = [];
  if (T.pipes === 'chain') for (let i = 0; i + 1 < n; i++) pairs.push([i, i + 1]);
  else for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
  const oneWay = new Set<number>();
  while (oneWay.size < Math.min(T.oneWay, pairs.length)) oneWay.add(ri(rnd, 0, pairs.length - 1));
  const pipes = pairs.map(([a, b], k) => (oneWay.has(k) ? (rnd() < 0.5 ? `${a}>${b}` : `${b}>${a}`) : `${a}-${b}`)).join(' ');
  const base: VasePuzzle = parseVases({ id: 'echo-vases', caps, start, targets: caps.map(() => null), pipes });
  // les états atteignables et leur profondeur
  const depth = new Map<string, number>([[start.join(','), 0]]);
  const queue: VaseState[] = [start];
  for (let h = 0; h < queue.length; h++) {
    for (const m of allMoves(base)) {
      const nx = pour(base, queue[h]!, m);
      if (nx && !depth.has(nx.join(','))) {
        depth.set(nx.join(','), depth.get(queue[h]!.join(','))! + 1);
        queue.push(nx);
      }
    }
  }
  const deep = queue.filter((s) => {
    const d = depth.get(s.join(','))!;
    return d >= T.moves[0] && d <= T.moves[1];
  });
  if (!deep.length) return null;
  const goal = pick(rnd, deep);
  const idx = Array.from({ length: n }, (_, i) => i).sort(() => rnd() - 0.5).slice(0, T.rings);
  const targets = caps.map((_, i) => (idx.includes(i) ? goal[i]! : null));
  // pas d'anneau tout en haut ni tout en bas (trop évident), ni déjà atteint
  if (idx.some((i) => targets[i] === 0 || targets[i] === caps[i] || targets[i] === start[i])) return null;
  const def: VasePuzzleDef = { id: 'echo-vases', caps, start, targets, pipes };
  const p = parseVases(def);
  if (vasesSolved(p, p.start)) return null;
  const r = solveVases(p);
  if (r.minMoves === null || r.minMoves < T.moves[0] || r.minMoves > T.moves[1]) return null;
  return def;
}

// ── Inclinaison ───────────────────────────────────────────────────────────

const TILT_TIERS = [
  { w: 4, h: 4, balls: ['R'], walls: 2, pits: 0, moves: [2, 4] },
  { w: 5, h: 5, balls: ['R', 'B'], walls: 4, pits: 1, moves: [4, 6] },
  { w: 6, h: 5, balls: ['R', 'B', 'G'], walls: 5, pits: 1, moves: [6, 9] },
] as const;

/** Murs, puits, billes et creux au hasard ; gardé si soluble en N gestes. */
export function generateTilt(rnd: Rng, tier: Tier): TiltPuzzleDef | null {
  const T = TILT_TIERS[tier];
  const g: string[][] = Array.from({ length: T.h }, () => Array.from({ length: T.w }, () => '.'));
  const free = () => {
    for (let t = 0; t < 100; t++) {
      const x = Math.floor(rnd() * T.w);
      const y = Math.floor(rnd() * T.h);
      if (g[y]![x] === '.') return [x, y] as const;
    }
    return null;
  };
  for (let i = 0; i < T.walls; i++) {
    const c = free();
    if (c) g[c[1]]![c[0]] = '#';
  }
  for (let i = 0; i < T.pits; i++) {
    const c = free();
    if (c) g[c[1]]![c[0]] = 'x';
  }
  for (const b of T.balls) {
    const c = free();
    if (!c) return null;
    g[c[1]]![c[0]] = 'o' + b;
  }
  for (const b of T.balls) {
    const c = free();
    if (!c) return null;
    g[c[1]]![c[0]] = b;
  }
  const def: TiltPuzzleDef = { id: 'echo-inclinaison', grid: g.map((r) => r.join(' ')).join('\n') };
  const r = solveTilt(parseTilt(def));
  if (r.minMoves === null || r.minMoves < T.moves[0] || r.minMoves > T.moves[1]) return null;
  return def;
}

// ── Pliage ────────────────────────────────────────────────────────────────

const FOLD_TIERS = [
  { w: 4, h: 1, folds: 1, dots: 1, stains: 1, stars: 0, holes: 0, back: 0 },
  { w: 4, h: 2, folds: 2, dots: 2, stains: 1, stars: 1, holes: 0, back: 1 },
  { w: 4, h: 3, folds: 3, dots: 2, stains: 1, stars: 1, holes: 1, back: 1 },
] as const;

/** On plie une feuille vierge au hasard, on pose des marques qui vont avec, et l'on garde les
 * feuilles où ce pliage est le SEUL qui marche, dans la limite de plis. */
export function generateFold(rnd: Rng, tier: Tier): FoldPuzzleDef | null {
  const T = FOLD_TIERS[tier];
  const NONE: Mark = { kind: 'none' };
  const cells: FoldCellDef[] = [];
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) cells.push({ x, y, front: NONE, back: NONE, hole: false });
  let p: FoldPuzzle = { id: 'echo-pliage', width: T.w, height: T.h, cells, maxFolds: T.folds };
  let s = initialFoldState(p);
  for (let i = 0; i < T.folds; i++) {
    const legal = legalFolds(s);
    if (!legal.length) return null;
    s = applyFold(s, pick(rnd, legal));
  }
  const stacks = new Map<string, number[]>();
  s.poses.forEach((q, i) => {
    const k = `${q.x},${q.y}`;
    stacks.set(k, [...(stacks.get(k) ?? []), i]);
  });
  const sorted = [...stacks.values()].map((st) => st.sort((a, b) => s.poses[b]!.layer - s.poses[a]!.layer));
  const used = new Set<number>();
  const setFace = (i: number, up: boolean, m: Mark) => {
    const c = cells[i]!;
    const front = s.poses[i]!.flipped ? !up : up;
    if (front) c.front = m;
    else c.back = m;
    used.add(i);
  };
  const isFree = (i: number) => !used.has(i) && !cells[i]!.hole;
  for (let h = 0; h < T.holes; h++) {
    const cand = sorted.filter((t) => t.length >= 2 && isFree(t[0]!) && isFree(t[1]!));
    if (!cand.length) return null;
    const st = pick(rnd, cand);
    cells[st[0]!]!.hole = true;
    used.add(st[0]!);
    setFace(st[1]!, true, { kind: 'star' });
  }
  const colors: MarkColor[] = ['R', 'B', 'Y', 'G'];
  for (let d = 0; d < T.dots; d++) {
    const cand = sorted.filter((t) => t.filter(isFree).length >= 2);
    if (!cand.length) return null;
    const st = pick(rnd, cand);
    const [a, b] = st.filter(isFree).sort(() => rnd() - 0.5);
    setFace(a!, rnd() < 0.5 || !T.back, { kind: 'dot', color: colors[d]! });
    setFace(b!, rnd() < 0.5 || !T.back, { kind: 'dot', color: colors[d]! });
  }
  for (let k = 0; k < T.stars; k++) {
    const cand = sorted.filter((t) => isFree(t[0]!));
    if (!cand.length) return null;
    setFace(pick(rnd, cand)[0]!, true, { kind: 'star' });
  }
  for (let k = 0; k < T.stains; k++) {
    const cand = cells.map((_, i) => i).filter(isFree);
    if (!cand.length) return null;
    const i = pick(rnd, cand);
    const top = sorted.find((t) => t.includes(i))![0] === i;
    setFace(i, top ? false : rnd() < 0.5, { kind: 'stain' });
  }
  p = { ...p, cells };
  if (!checkFold(p, s).solved) return null;
  const r = solveFold(p);
  if (r.minFolds !== T.folds || r.solvedStates !== 1) return null;
  return { id: 'echo-pliage', note: '', folds: T.folds, grid: foldGrid(p) };
}

function foldGrid(p: FoldPuzzle): string {
  const tok = (m: Mark) => (m.kind === 'dot' ? m.color : m.kind === 'stain' ? 's' : m.kind === 'star' ? '*' : '.');
  const rows: string[] = [];
  for (let y = 0; y < p.height; y++) {
    const r: string[] = [];
    for (let x = 0; x < p.width; x++) {
      const c = p.cells.find((e) => e.x === x && e.y === y);
      if (!c) r.push('_');
      else if (c.hole) r.push('O');
      else r.push(c.back.kind === 'none' ? tok(c.front) : tok(c.front) + tok(c.back));
    }
    rows.push(r.join(' '));
  }
  return rows.join('\n');
}


// ── Lumière ───────────────────────────────────────────────────────────────

interface LightTier {
  w: number;
  h: number;
  sources: string[];
  turns: [number, number];
  splitters: boolean;
  filters: number;
  decoys: number;
  darks: number;
  walls: number;
  minSpace: number;
}

const LIGHT_TIERS: LightTier[] = [
  { w: 4, h: 4, sources: ['Y'], turns: [1, 2], splitters: false, filters: 0, decoys: 0, darks: 0, walls: 1, minSpace: 4 },
  { w: 5, h: 5, sources: ['R', 'B'], turns: [1, 2], splitters: false, filters: 0, decoys: 1, darks: 1, walls: 1, minSpace: 16 },
  { w: 6, h: 6, sources: ['W', 'W'], turns: [1, 3], splitters: true, filters: 2, decoys: 1, darks: 1, walls: 1, minSpace: 64 },
];

/**
 * À rebours : des chemins de rayons au hasard depuis le bord (un miroir à chaque virage, posé dans
 * le mauvais sens), un cristal au bout, puis des leurres, des cristaux noirs et des blocs ; on ne
 * garde que les grilles à solution UNIQUE où chaque pièce compte.
 */
export function generateLight(rnd: Rng, tier: Tier): LightPuzzleDef | null {
  const pr = LIGHT_TIERS[tier]!;
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  let g: string[][] = Array.from({ length: pr.h }, () => Array<string>(pr.w).fill('.'));
  let used = new Set<string>();
  const key = (x: number, y: number) => `${x},${y}`;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < pr.w && y < pr.h;
  for (const col of pr.sources) {
    let ok = false;
    for (let attempt = 0; attempt < 40 && !ok; attempt++) {
      const g2 = g.map((r) => r.slice());
      const used2 = new Set(used);
      ok = (() => {
        let x = 0;
        let y = 0;
        let d = 0;
        const side = Math.floor(rnd() * 4);
        if (side === 0) [x, y, d] = [Math.floor(rnd() * pr.w), 0, 2];
        if (side === 1) [x, y, d] = [pr.w - 1, Math.floor(rnd() * pr.h), 3];
        if (side === 2) [x, y, d] = [Math.floor(rnd() * pr.w), pr.h - 1, 0];
        if (side === 3) [x, y, d] = [0, Math.floor(rnd() * pr.h), 1];
        if (g2[y]![x] !== '.' || used2.has(key(x, y))) return false;
        g2[y]![x] = '^>v<'[d]! + col;
        used2.add(key(x, y));
        const turns = ri(rnd, pr.turns[0], pr.turns[1]);
        let color = col;
        let filtersLeft = pr.filters > 0 && 'WYCM'.includes(col) ? 1 : 0;
        for (let t = 0; t <= turns; t++) {
          const len = Math.floor(rnd() * 3);
          for (let s = 0; s < len; s++) {
            x += DX[d]!;
            y += DY[d]!;
            if (!inside(x, y) || g2[y]![x] !== '.') return false;
            used2.add(key(x, y));
            if (filtersLeft > 0 && rnd() < 0.5) {
              const comps = ({ W: ['R', 'G', 'B', 'Y', 'C', 'M'], Y: ['R', 'G'], C: ['G', 'B'], M: ['R', 'B'] } as Record<string, string[]>)[color] ?? [];
              const f = pick(rnd, comps);
              g2[y]![x] = 'f' + f;
              color = f;
              filtersLeft--;
            }
          }
          x += DX[d]!;
          y += DY[d]!;
          if (!inside(x, y) || g2[y]![x] !== '.' || used2.has(key(x, y))) return false;
          used2.add(key(x, y));
          if (t === turns) {
            g2[y]![x] = 'o' + color;
            return true;
          }
          const nd = rnd() < 0.5 ? (d + 1) % 4 : (d + 3) % 4;
          const orient = [[1, 0, 3, 2], [3, 2, 1, 0]].findIndex((m) => m[d] === nd);
          const wrong = orient === 0 ? '\\' : '/';
          g2[y]![x] = (pr.splitters && rnd() < 0.25 ? 'S' : 'M') + wrong;
          d = nd;
        }
        return true;
      })();
      if (ok) {
        g = g2;
        used = used2;
      }
    }
    if (!ok) return null;
  }
  const free = () => {
    for (let t = 0; t < 100; t++) {
      const x = Math.floor(rnd() * pr.w);
      const y = Math.floor(rnd() * pr.h);
      if (g[y]![x] === '.') return [x, y] as const;
    }
    return null;
  };
  const place = (n: number, f: () => string, offPath: boolean) => {
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < 30; t++) {
        const c = free();
        if (!c) return;
        if (offPath && used.has(key(c[0], c[1]))) continue;
        g[c[1]]![c[0]] = f();
        break;
      }
    }
  };
  place(pr.decoys, () => pick(rnd, ['M/', 'M\\']), false);
  place(pr.darks, () => 'x', true);
  place(pr.walls, () => '#', true);
  const grid = g.map((r) => r.join(' ')).join('\n');
  let p;
  try {
    p = parsePuzzle({ id: 'echo-lumiere', grid });
  } catch {
    return null;
  }
  const init = initialState(p);
  if (simulate(p, init).solved) return null;
  let a;
  try {
    a = analyze(p, init, 3);
  } catch {
    return null;
  }
  if (a.count === 0 || a.distinct > 1 || a.dead.length > 0 || a.space < pr.minSpace) return null;
  return { id: 'echo-lumiere', grid: stateToGrid(p, init) };
}


// ── Ombres ────────────────────────────────────────────────────────────────

const SHADOW_TIERS = [
  { slots: [[0, 0]] as [number, number][], walls: [['back'], ['right']] as Wall[][], minPath: 1 },
  { slots: [[0, 0], [1, 0]] as [number, number][], walls: [['back', 'right']] as Wall[][], minPath: 2 },
  { slots: [[0, 0], [1, 0], [2, 0]] as [number, number][], walls: [['back', 'right']] as Wall[][], minPath: 4 },
];

/** Des formes au hasard, une orientation-solution au hasard (les silhouettes en découlent), un
 * départ mélangé ; on ne garde que les scènes où cette orientation est la SEULE qui convient. */
export function generateShadow(rnd: Rng, tier: Tier): ShadowPuzzleDef | null {
  const T = SHADOW_TIERS[tier]!;
  const shapes = Object.keys(SHAPES);
  const objects: ShadowObjectDef[] = T.slots.map((slot) => {
    const solution = Math.floor(rnd() * 4);
    return { shape: pick(rnd, shapes), slot, axis: rnd() < 0.35 ? 'x' : 'y', solution, start: (solution + 1 + Math.floor(rnd() * 3)) % 4 };
  });
  const def: ShadowPuzzleDef = { id: 'echo-ombres', note: '', walls: pick(rnd, T.walls), objects };
  let p;
  try {
    p = parseShadow(def);
  } catch {
    return null;
  }
  if (checkShadow(p, startState(def)).solved) return null;
  if (solveShadow(p).count !== 1) return null;
  const path = shadowSearch(p, startState(def)).path;
  if (!path || path.length < T.minPath) return null;
  return def;
}

// ── Mobiles ───────────────────────────────────────────────────────────────

const MOBILE_TIERS: MobileGenOptions[] = [
  { bars: 1, depth: 1, hooks: [3, 3], reach: 3, maxW: 2, fixedMax: 0, minFree: 2 },
  { bars: 2, depth: 2, hooks: [2, 3], reach: 3, maxW: 3, fixedMax: 1, minFree: 4 },
  { bars: 3, depth: 3, hooks: [2, 3], reach: 4, maxW: 4, fixedMax: 2, minFree: 6 },
];

/** Une structure et une solution tirées au hasard, gardées si la solution est unique. */
export function generateMobiles(rnd: Rng, tier: Tier): MobilePuzzleDef | null {
  return generateMobile(rnd, MOBILE_TIERS[tier]!, 'echo-mobiles');
}

// ── Glisse ────────────────────────────────────────────────────────────────

const SLIDE_TIERS = [
  { w: 5, h: 5, stones: 0, pillars: 3, holes: 0, deflect: 0, cracks: 0, min: 2, max: 4 },
  { w: 6, h: 6, stones: 1, pillars: 4, holes: 1, deflect: 1, cracks: 0, min: 4, max: 7 },
  { w: 7, h: 6, stones: 1, pillars: 5, holes: 1, deflect: 1, cracks: 1, min: 6, max: 10 },
] as const;

/**
 * Un plateau tiré au hasard (piliers, pierres, trous, déflecteurs, glace fêlée), gardé s'il se
 * résout dans la fourchette voulue ; en moyenne et en grande taille, la solution doit se servir
 * de ce qui fait le sel du langage (une autre pierre comme appui, un déflecteur).
 */
export function generateSlide(rnd: Rng, tier: Tier): SlidePuzzleDef | null {
  const T = SLIDE_TIERS[tier];
  const g: string[] = new Array(T.w * T.h).fill('.');
  const free = () => {
    for (;;) {
      const i = Math.floor(rnd() * g.length);
      if (g[i] === '.') return i;
    }
  };
  g[free()] = '*';
  g[free()] = 'G';
  for (let i = 0; i < T.stones; i++) g[free()] = 'ABCD'[i]!;
  for (let i = 0; i < T.pillars; i++) g[free()] = '#';
  for (let i = 0; i < T.holes; i++) g[free()] = 'x';
  for (let i = 0; i < T.deflect; i++) g[free()] = rnd() < 0.5 ? '/' : '\\';
  for (let i = 0; i < T.cracks; i++) g[free()] = '~';
  const rows: string[] = [];
  for (let y = 0; y < T.h; y++) rows.push(g.slice(y * T.w, y * T.w + T.w).join(' '));
  const def: SlidePuzzleDef = { id: 'echo-glisse', grid: rows.join('\n') };
  const p = parseSlide(def);
  const r = solveSlide(p, startSlide(p), 20_000);
  if (r.minMoves === null || r.minMoves < T.min || r.minMoves > T.max) return null;
  if (tier > 0) {
    // la solution se sert d'une autre pierre, ou d'un déflecteur
    let s = startSlide(p);
    let used = false;
    for (const m of r.path!) {
      const step = slide(p, s, m.stone, m.dir as SlideDir)!;
      if (m.stone > 0 || step.path.some((c) => p.cells[c]!.kind === 'deflector')) used = true;
      s = step.state;
    }
    if (!used) return null;
  }
  return def;
}

// ── Atlas ─────────────────────────────────────────────────────────────────

const ATLAS_TIERS: AtlasGenOptions[] = [
  { w: 3, h: 3, stars: 6, threads: [5, 7], comets: 0, doubles: 0, orders: 0, maxSuccess: 0.6 },
  { w: 4, h: 3, stars: 7, threads: [7, 9], comets: 1, doubles: 1, orders: 0, maxSuccess: 0.3 },
  { w: 4, h: 4, stars: 9, threads: [10, 12], comets: 1, doubles: 1, orders: 2, maxSuccess: 0.12 },
];

/** Une carte d'étoiles tracée au hasard (comètes, fils doubles, lunes selon la taille). */
export function generateStars(rnd: Rng, tier: Tier): AtlasPuzzleDef | null {
  return generateAtlas(rnd, ATLAS_TIERS[tier]!, 'echo-atlas')?.def ?? null;
}

// ── Phare : lumière + objets en cubes ─────────────────────────────────────

const PHARE_TIERS = [
  { w: 5, h: 5, objects: 1, sources: 2, cranks: false, extras: [0, 1], moves: [2, 2], minCrystals: 2, maxCrystals: 4 },
  { w: 8, h: 5, objects: 2, sources: 3, cranks: false, extras: [1, 2], moves: [3, 4], minCrystals: 3, maxCrystals: 6 },
  { w: 8, h: 6, objects: 3, sources: 4, cranks: true, extras: [1, 3], moves: [4, 6], minCrystals: 3, maxCrystals: 7 },
] as const;

/**
 * Comme au pied du phare : des objets en cubes sur la grille de lumière, dont l'empreinte au sol
 * arrête les rayons. Des sources sur les bords, qui traversent les boîtes des objets ; on choisit
 * une orientation des objets qui éclaire bien le pourtour, puis l'on pose des cristaux (allumés ou
 * noirs) sur le pourtour jusqu'à ce qu'elle soit la SEULE qui convienne (à empreinte près). Chaque
 * objet compte, et le départ est loin de la solution. En grande taille, des manivelles en chaîne.
 */
export function generatePhare(rnd: Rng, tier: Tier): LightPuzzleDef | null {
  const T = PHARE_TIERS[tier];
  const { w: W, h: H } = T;
  const N = T.objects;
  const cranks = T.cranks ? (N === 2 ? [[0, 1], [1]] : [[0, 1], [1, 2], [2]]) : undefined;
  const g: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('.'));
  // les boîtes 3×3 des objets, sans chevauchement, hors de la colonne de gauche
  const boxes: [number, number][] = [];
  for (let t = 0; boxes.length < N && t < 200; t++) {
    const ax = 1 + Math.floor(rnd() * (W - 4));
    const ay = Math.floor(rnd() * (H - 2));
    if (boxes.some(([bx, by]) => Math.abs(bx - ax) < 3 && Math.abs(by - ay) < 3)) continue;
    boxes.push([ax, ay]);
  }
  if (boxes.length < N) return null;
  boxes.sort((a, b) => a[0] - b[0] || a[1] - b[1]); // de gauche à droite (comme les manivelles)
  const inBox = (x: number, y: number) => boxes.some(([bx, by]) => x >= bx && x < bx + 3 && y >= by && y < by + 3);
  // les sources, à gauche (vers l'est) ou en haut (vers le sud), chacune en face d'une boîte
  const palette = pick(rnd, tier === 0 ? [['R', 'B'], ['Y', 'B'], ['W', 'R']] : [['R', 'G', 'B', 'W'], ['W', 'R', 'B', 'G'], ['R', 'G', 'B', 'Y'], ['Y', 'C', 'R', 'B']]);
  for (const c of palette.slice(0, T.sources)) {
    for (let t = 0; t < 50; t++) {
      const [bx, by] = pick(rnd, boxes);
      const left = rnd() < 0.6 || by === 0;
      const x = left ? 0 : bx + Math.floor(rnd() * 3);
      const y = left ? by + Math.floor(rnd() * 3) : 0;
      if (g[y]![x] !== '.' || inBox(x, y)) continue;
      g[y]![x] = (left ? '>' : 'v') + c;
      break;
    }
  }
  // quelques miroirs fixes ou lames, hors des boîtes et du pourtour
  const extras = ri(rnd, T.extras[0], T.extras[1]);
  for (let e = 0; e < extras; e++) {
    const x = 1 + Math.floor(rnd() * (W - 2));
    const y = 1 + Math.floor(rnd() * (H - 2));
    if (g[y]![x] !== '.' || inBox(x, y)) continue;
    g[y]![x] = pick(rnd, ['/', '\\', 's/', 's\\']);
  }
  const shapes = Object.keys(SHAPES).filter((s) => s !== 'marche'); // la marche couvre tout le sol
  const objects = boxes.map(([ax, ay]) => ({ shape: pick(rnd, shapes), at: [ax, ay] as [number, number], axis: (rnd() < 0.6 ? 'y' : 'x') as 'x' | 'y', start: 0 }));
  const text = () => g.map((r) => r.map((c) => c.padEnd(2)).join(' ')).join('\n');
  const all: number[][] = [];
  for (let a = 0; a < 4 ** N; a++) all.push(Array.from({ length: N }, (_, j) => (a >> (2 * (N - 1 - j))) & 3));
  const isBorder = (x: number, y: number) => x === 0 || y === 0 || x === W - 1 || y === H - 1;
  let p: LightPuzzle;
  try {
    p = parsePuzzle({ id: 'echo-phare', grid: text(), objects, cranks });
  } catch {
    return null;
  }
  // la solution : l'orientation qui éclaire le plus le pourtour (de belles cibles)
  let sol = all[0]!;
  let bestLit = -1;
  for (const st of all) {
    const rr = simulate(p, st);
    let lit = rnd() * 0.9; // départage au hasard
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isBorder(x, y) && rr.received[y * W + x] && !inBox(x, y)) lit++;
    if (lit > bestLit) {
      bestLit = lit;
      sol = st;
    }
  }
  // les cristaux sur le pourtour, chacun écartant le plus d'orientations encore possibles
  const border: [number, number][] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isBorder(x, y) && g[y]![x] === '.' && !inBox(x, y)) border.push([x, y]);
  const solFoot = blockedCells(p, sol).join('');
  const letter: Record<number, string> = { 1: 'R', 2: 'G', 3: 'Y', 4: 'B', 5: 'M', 6: 'C', 7: 'W' };
  for (let step = 0; step < 8; step++) {
    p = parsePuzzle({ id: 'echo-phare', grid: text(), objects, cranks });
    const res = all.map((s) => simulate(p, s));
    const solR = res[all.indexOf(sol)]!;
    const compatible = all.filter((s, i) => blockedCells(p, s).join('') !== solFoot && res[i]!.crystals.every((c) => c.received === solR.crystals.find((d) => d.index === c.index)!.received));
    if (step > 0 && compatible.length === 0) break;
    let best: [number, number] | null = null;
    let bestKill = 0;
    for (const [x, y] of border) {
      if (g[y]![x] !== '.') continue;
      const i = y * W + x;
      const want = solR.received[i]!;
      const kill = compatible.filter((s) => res[all.indexOf(s)]!.received[i] !== want).length + (want ? 0.5 : 0);
      if (kill > bestKill) {
        bestKill = kill;
        best = [x, y];
      }
    }
    if (!best || bestKill < 1) break;
    const want = solR.received[best[1] * W + best[0]]!;
    g[best[1]]![best[0]] = want ? 'o' + letter[want]! : 'x';
  }
  const def: LightPuzzleDef = { id: 'echo-phare', grid: text(), objects, cranks };
  p = parsePuzzle(def);
  if (!p.cells.some((c) => c.kind === 'target')) return null;
  const crystals = p.cells.filter((c) => c.kind === 'target' || c.kind === 'dark').length;
  if (crystals < T.minCrystals || crystals > T.maxCrystals) return null;
  const r = solve(p, { keep: 16 });
  if (r.count < 1 || r.distinct !== 1) return null;
  // chaque objet compte : le tourner seul défait chaque solution
  for (const s2 of r.solutions) {
    for (let j = 0; j < N; j++) {
      if (![1, 2, 3].some((d) => !simulate(p, s2.map((v, i) => (i === j ? (v + d) % 4 : v))).solved)) return null;
    }
  }
  // le départ : le plus loin possible de toutes les solutions (en gestes), dans la fourchette
  let start: number[] | null = null;
  let bestLen = -1;
  for (const s of all) {
    if (simulate(p, s).solved) continue;
    const len = Math.min(...r.solutions.map((x) => movesBetween(p, s, x)));
    if (len !== Infinity && len > bestLen && len <= T.moves[1]) {
      bestLen = len;
      start = s;
    }
  }
  if (!start || bestLen < T.moves[0]) return null;
  objects.forEach((o, j) => (o.start = start![j]!));
  return def;
}

// ── Pochoir : pliage + table lumineuse ────────────────────────────────────

const STENCIL_TIERS = [
  { w: 4, h: 2, folds: 1, holes: 2, stacked: 0, wins: 1 },
  { w: 4, h: 3, folds: 2, holes: 3, stacked: 0, wins: 1 },
  // en trois plis, des ordres différents laissent la même feuille (comme au phare, f4) : trois
  // états gagnants au plus, qui éclairent tous le même motif
  { w: 4, h: 4, folds: 3, holes: 3, stacked: 1, wins: 3 },
] as const;

/**
 * Comme au phare : une feuille trouée sur une table lumineuse. On plie au hasard, le motif éclairé
 * devient le modèle ; on garde les feuilles où ce pliage est le seul qui marche (à l'ordre des plis
 * près), en autant de plis
 * (en grande taille, une case ne s'allume qu'à travers des trous superposés).
 */
export function generateStencil(rnd: Rng, tier: Tier): FoldPuzzleDef | null {
  const T = STENCIL_TIERS[tier];
  const holes = new Set<number>();
  while (holes.size < T.holes) holes.add(Math.floor(rnd() * T.w * T.h));
  const NONE: Mark = { kind: 'none' };
  const cells: FoldCellDef[] = Array.from({ length: T.w * T.h }, (_, i) => ({ x: i % T.w, y: Math.floor(i / T.w), front: NONE, back: NONE, hole: holes.has(i) }));
  const base: FoldPuzzle = { id: 'echo-pochoir', width: T.w, height: T.h, cells, maxFolds: T.folds };
  let s = initialFoldState(base);
  for (let k = 0; k < T.folds; k++) {
    const legal = legalFolds(s, T.folds);
    if (!legal.length) return null;
    s = applyFold(s, pick(rnd, legal));
  }
  const light = litCells(base, s);
  if (!light.size) return null;
  // des cases éclairées à travers des trous superposés (au moins deux épaisseurs)
  const stack = new Map<string, { n: number; holes: number }>();
  s.poses.forEach((q, i) => {
    const k = `${q.x},${q.y}`;
    const e = stack.get(k) ?? { n: 0, holes: 0 };
    e.n++;
    if (cells[i]!.hole) e.holes++;
    stack.set(k, e);
  });
  if ([...stack.values()].filter((e) => e.n >= 2 && e.holes === e.n).length < T.stacked) return null;
  const p: FoldPuzzle = { ...base, light };
  if (checkFold(p, initialFoldState(p)).solved) return null;
  const r = solveFold(p);
  if (r.minFolds !== T.folds || r.solvedStates > T.wins) return null;
  const rows = (f: (x: number, y: number) => string) => Array.from({ length: T.h }, (_, y) => Array.from({ length: T.w }, (_, x) => f(x, y)).join(' ')).join('\n');
  return {
    id: 'echo-pochoir', note: '', folds: T.folds,
    grid: rows((x, y) => (holes.has(y * T.w + x) ? 'O' : '.')),
    light: rows((x, y) => (light.has(`${x},${y}`) ? 'o' : '.')),
  };
}

// ── l'appel commun ────────────────────────────────────────────────────────

export type EchoKind = 'lumiere' | 'pliage' | 'ombres' | 'inclinaison' | 'racines' | 'vases' | 'mobiles' | 'glisse' | 'atlas' | 'phare' | 'pochoir';

export type EchoDef =
  | { kind: 'racines'; def: RootPuzzleDef }
  | { kind: 'vases'; def: VasePuzzleDef }
  | { kind: 'inclinaison'; def: TiltPuzzleDef }
  | { kind: 'pliage'; def: FoldPuzzleDef }
  | { kind: 'lumiere'; def: LightPuzzleDef }
  | { kind: 'ombres'; def: ShadowPuzzleDef }
  | { kind: 'mobiles'; def: MobilePuzzleDef }
  | { kind: 'glisse'; def: SlidePuzzleDef }
  | { kind: 'atlas'; def: AtlasPuzzleDef }
  | { kind: 'phare'; def: LightPuzzleDef }
  | { kind: 'pochoir'; def: FoldPuzzleDef };

const GENERATORS = {
  racines: generateRoots,
  vases: generateVases,
  inclinaison: generateTilt,
  pliage: generateFold,
  lumiere: generateLight,
  ombres: generateShadow,
  mobiles: generateMobiles,
  glisse: generateSlide,
  atlas: generateStars,
  phare: generatePhare,
  pochoir: generateStencil,
} as const;

/**
 * Une énigme du langage `kind`, à la taille `tier`, à partir de la graine `seed` : on tire
 * jusqu'à en trouver une bonne (au plus `tries` essais). null : aucune trouvée (très rare).
 */
export function generateEcho(kind: EchoKind, tier: Tier, seed: number, tries = 3000): EchoDef | null {
  const rnd = rngFrom(seed);
  const gen = GENERATORS[kind] as (r: Rng, t: Tier) => EchoDef['def'] | null;
  for (let t = 0; t < tries; t++) {
    const def = gen(rnd, tier);
    if (def) return { kind, def } as EchoDef;
  }
  return null;
}
