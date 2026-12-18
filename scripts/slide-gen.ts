/**
 * Générateur d'énigmes de glissade (le Lac de Givre) : plateaux tirés au hasard (piliers, trous,
 * déflecteurs, glace fêlée, pierres), gardés s'ils sont solubles en MIN..MAX gestes et si la
 * solution se sert de ce qu'on veut apprendre ; classés par « déclic » (échecs d'un agent glouton
 * qui pousse toujours la pierre dorée vers l'anneau) puis par longueur.
 *
 *   W=6 H=6 STONES=1 PILLARS=4 HOLES=1 DEFLECT=1 CRACKS=0 MIN=3 MAX=5 NEED=deflect TRIES=20000 node scripts/slide-gen.ts
 *   NEED : stone (une autre pierre doit bouger), deflect, crack, hole (un geste tentant y tombe)
 */
import { cornerBlade, isSolved, parseSlide, slide, solveSlide, startSlide } from '../src/core/slide/index.ts';
import type { SlideDir, SlidePuzzle, SlideState } from '../src/core/slide/index.ts';

const W = Number(process.env.W ?? 6);
const H = Number(process.env.H ?? 6);
const STONES = Number(process.env.STONES ?? 0);
const PILLARS = Number(process.env.PILLARS ?? 4);
const HOLES = Number(process.env.HOLES ?? 0);
const DEFLECT = Number(process.env.DEFLECT ?? 0);
const CRACKS = Number(process.env.CRACKS ?? 0);
const MIN = Number(process.env.MIN ?? 3);
const MAX = Number(process.env.MAX ?? 6);
const NEED = (process.env.NEED ?? '').split(',').filter(Boolean);
const TRIES = Number(process.env.TRIES ?? 20000);
const SHOW = Number(process.env.SHOW ?? 4);
/** à pied : on pousse en se tenant derrière */
const PUSH = process.env.PUSH === '1';
let seed = Number(process.env.SEED ?? 1);
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

function randomGrid(): string {
  const g: string[] = new Array(W * H).fill('.');
  const free = () => {
    for (;;) {
      const i = Math.floor(rnd() * W * H);
      if (g[i] === '.') return i;
    }
  };
  g[free()] = '*';
  g[free()] = 'G';
  for (let i = 0; i < STONES; i++) g[free()] = 'ABCD'[i]!;
  for (let i = 0; i < PILLARS; i++) g[free()] = '#';
  for (let i = 0; i < HOLES; i++) g[free()] = 'x';
  for (let i = 0; i < DEFLECT; i++) {
    const at = free();
    const d = rnd() < 0.5 ? '/' : '\\';
    // dans un coin, la lame est tournée vers l'intérieur (sinon elle ne renvoie rien)
    g[at] = cornerBlade(W, H, at) ?? d;
  }
  for (let i = 0; i < CRACKS; i++) g[free()] = '~';
  const rows: string[] = [];
  for (let y = 0; y < H; y++) rows.push(g.slice(y * W, y * W + W).join(' '));
  return rows.join('\n');
}

/** l'agent glouton : pousse la pierre dorée dans la direction qui la rapproche le plus de l'anneau */
function greedyFails(p: SlidePuzzle): number {
  const t = p.cells.findIndex((c) => c.kind === 'target');
  const dist = (i: number) => Math.abs((i % p.width) - (t % p.width)) + Math.abs(Math.floor(i / p.width) - Math.floor(t / p.width));
  let s: SlideState = startSlide(p);
  for (let step = 0; step < 12; step++) {
    if (isSolved(p, s)) return 0;
    let best: SlideState | null = null;
    let bd = Infinity;
    for (let d = 0 as SlideDir; d < 4; d = (d + 1) as SlideDir) {
      const r = slide(p, s, 0, d);
      if (!r || r.fell) continue;
      const v = dist(r.state.pos[0]!);
      if (v < bd) {
        bd = v;
        best = r.state;
      }
    }
    if (!best) return 1;
    s = best;
  }
  return isSolved(p, s) ? 0 : 1;
}

function uses(p: SlidePuzzle, path: { stone: number; dir: SlideDir }[], need: string): boolean {
  let s = startSlide(p);
  let ok = false;
  for (const m of path) {
    const r = slide(p, s, m.stone, m.dir)!;
    if (need === 'stone' && m.stone > 0) ok = true;
    if (need === 'deflect' && r.path.some((c) => p.cells[c]!.kind === 'deflector')) ok = true;
    if (need === 'crack' && r.path.slice(1).some((c) => p.cells[c]!.kind === 'crack')) ok = true;
    s = r.state;
  }
  if (need === 'hole') {
    // au départ, un geste tentant (qui bouge la pierre dorée) la jette à l'eau
    const s0 = startSlide(p);
    ok = ([0, 1, 2, 3] as SlideDir[]).some((d) => slide(p, s0, 0, d)?.fell);
  }
  return ok;
}

const found: { grid: string; moves: number; fails: number; states: number }[] = [];
const seen = new Set<string>();
for (let i = 0; i < TRIES; i++) {
  const grid = randomGrid();
  if (seen.has(grid)) continue;
  seen.add(grid);
  const p = parseSlide({ id: 'gen', grid, push: PUSH });
  const r = solveSlide(p, startSlide(p), 60_000);
  if (r.minMoves === null || r.minMoves < MIN || r.minMoves > MAX) continue;
  if (!NEED.every((n) => uses(p, r.path!, n))) continue;
  found.push({ grid, moves: r.minMoves, fails: greedyFails(p), states: r.reachable });
}
found.sort((a, b) => b.fails - a.fails || b.moves - a.moves || a.states - b.states);
console.log(`${found.length} trouvées`);
for (const f of found.slice(0, SHOW)) {
  console.log(`\n— ${f.moves} gestes, glouton ${f.fails ? 'perdu' : 'gagne'}, ${f.states} états`);
  console.log(f.grid);
}
