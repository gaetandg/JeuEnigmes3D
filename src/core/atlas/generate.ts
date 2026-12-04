import { parseAtlas } from './parse.ts';
import type { AtlasPuzzleDef } from './parse.ts';
import { randomSuccess, solveAtlas } from './engine.ts';
import type { AtlasPuzzle } from './engine.ts';

export interface AtlasGenOptions {
  /** taille de la carte (colonnes, rangées) */
  w: number;
  h: number;
  /** étoiles semées (celles que le tracé n'atteint pas sont ôtées) */
  stars: number;
  /** nombre de fils [min, max] */
  threads: [number, number];
  /** comètes (fils à sens unique) */
  comets: number;
  /** fils doubles */
  doubles: number;
  /** étoiles marquées (ordre d'allumage) */
  orders: number;
  /** on garde si un tracé au hasard réussit au plus aussi souvent */
  maxSuccess: number;
}

type Rng = () => number;

/** deux segments se coupent-ils (hors extrémités communes) ? */
function crosses(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): boolean {
  const same = (p: [number, number], q: [number, number]) => p[0] === q[0] && p[1] === q[1];
  if (same(a, c) || same(a, d) || same(b, c) || same(b, d)) {
    // une extrémité commune : ils ne doivent pas se superposer (colinéaires, dans le même sens)
    const o = same(a, c) || same(a, d) ? a : b;
    const p = same(o, a) ? b : a;
    const q = same(o, c) ? d : c;
    const cr = (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
    const dot = (p[0] - o[0]) * (q[0] - o[0]) + (p[1] - o[1]) * (q[1] - o[1]);
    return cr === 0 && dot > 0;
  }
  const orient = (p: [number, number], q: [number, number], r: [number, number]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  // colinéaires qui se chevauchent
  const on = (p: [number, number], q: [number, number], r: [number, number]) => Math.min(p[0], q[0]) <= r[0] && r[0] <= Math.max(p[0], q[0]) && Math.min(p[1], q[1]) <= r[1] && r[1] <= Math.max(p[1], q[1]);
  return (o1 === 0 && on(a, b, c)) || (o2 === 0 && on(a, b, d)) || (o3 === 0 && on(c, d, a)) || (o4 === 0 && on(c, d, b));
}

/** un fil frôle-t-il une autre étoile (on la croirait sur le chemin) ? */
function grazes(a: [number, number], b: [number, number], s: [number, number]): boolean {
  const vx = b[0] - a[0];
  const vy = b[1] - a[1];
  const t = ((s[0] - a[0]) * vx + (s[1] - a[1]) * vy) / (vx * vx + vy * vy);
  if (t <= 0 || t >= 1) return false;
  return Math.hypot(a[0] + vx * t - s[0], a[1] + vy * t - s[1]) < 0.45;
}

export interface AtlasGenResult {
  def: AtlasPuzzleDef;
  puzzle: AtlasPuzzle;
  /** chance qu'un tracé au hasard aille au bout */
  success: number;
  solutions: number;
}

/**
 * Une carte d'étoiles au hasard, bâtie par un tracé : on sème des étoiles, puis on marche d'étoile
 * en étoile par des fils courts qui ne se croisent pas (le tracé lui-même est une solution). Un fil
 * repris devient double ; des fils du tracé deviennent des comètes (dans son sens) ; des étoiles
 * marquées prennent l'ordre où le tracé les atteint. Chaque règle doit compter (elle ôte des
 * solutions) et le tout ne pas se résoudre au hasard. null : raté, recommencer.
 */
export function generateAtlas(rnd: Rng, o: AtlasGenOptions, id = 'gen'): AtlasGenResult | null {
  // ── les étoiles ──
  const pts: [number, number][] = [];
  for (let k = 0; k < o.stars * 20 && pts.length < o.stars; k++) {
    const p: [number, number] = [Math.floor(rnd() * o.w), Math.floor(rnd() * o.h)];
    if (!pts.some((q) => q[0] === p[0] && q[1] === p[1])) pts.push(p);
  }
  // les fils possibles : courts, sans frôler d'autre étoile
  const cand: [number, number][] = [];
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i]![0] - pts[j]![0], pts[i]![1] - pts[j]![1]);
      if (d > 2.3) continue;
      if (pts.some((s, k) => k !== i && k !== j && grazes(pts[i]!, pts[j]!, s))) continue;
      cand.push([i, j]);
    }
  // ── le tracé ──
  const want = o.threads[0] + Math.floor(rnd() * (o.threads[1] - o.threads[0] + 1));
  const chosen: { a: number; b: number; times: number; dir: [number, number]; comet?: boolean }[] = [];
  const walk: number[] = [Math.floor(rnd() * pts.length)];
  let doubles = 0;
  for (let guard = 0; guard < want * 6 && chosen.length < want; guard++) {
    const head = walk[walk.length - 1]!;
    const opts: { to: number; reuse: number }[] = [];
    for (const [i, j] of cand) {
      if (i !== head && j !== head) continue;
      const to = i === head ? j : i;
      const k = chosen.findIndex((c) => (c.a === i && c.b === j));
      if (k >= 0) {
        // reprendre un fil : il devient double (une fois seulement)
        if (chosen[k]!.times === 1 && doubles < o.doubles && walk.length > 2) opts.push({ to, reuse: k });
        continue;
      }
      if (chosen.some((c) => crosses(pts[c.a]!, pts[c.b]!, pts[i]!, pts[j]!))) continue;
      opts.push({ to, reuse: -1 });
    }
    if (!opts.length) break;
    const pick = opts[Math.floor(rnd() * opts.length)]!;
    if (pick.reuse >= 0) {
      chosen[pick.reuse]!.times = 2;
      doubles++;
    } else {
      const a = Math.min(head, pick.to);
      const b = Math.max(head, pick.to);
      chosen.push({ a, b, times: 1, dir: [head, pick.to] });
    }
    walk.push(pick.to);
  }
  if (chosen.length < o.threads[0] || doubles < o.doubles) return null;
  // ── les règles ──
  const singles = chosen.filter((c) => c.times === 1);
  if (singles.length < o.comets) return null;
  for (let k = 0; k < o.comets; k++) {
    const c = singles.splice(Math.floor(rnd() * singles.length), 1)[0]!;
    c.comet = true;
  }
  // les étoiles atteintes, renumérotées dans l'ordre de la carte
  const used = [...new Set(walk)].sort((a, b) => pts[a]![1] - pts[b]![1] || pts[a]![0] - pts[b]![0]);
  const name = (i: number) => String.fromCharCode(97 + used.indexOf(i));
  const firstSeen = [...new Set(walk)];
  const marked = firstSeen.slice().sort(() => rnd() - 0.5).slice(0, o.orders).sort((a, b) => firstSeen.indexOf(a) - firstSeen.indexOf(b));
  // la carte, recadrée
  const xs = used.map((i) => pts[i]![0]);
  const ys = used.map((i) => pts[i]![1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const grid: string[][] = Array.from({ length: Math.max(...ys) - y0 + 1 }, () => Array.from({ length: Math.max(...xs) - x0 + 1 }, () => '.'));
  for (const i of used) grid[pts[i]![1] - y0]![pts[i]![0] - x0] = name(i);
  const threadTok = (c: (typeof chosen)[number], plain: boolean) =>
    c.comet && !plain ? `${name(c.dir[0])}>${name(c.dir[1])}` : `${name(c.a)}${c.times === 2 && !plain ? '=' : ''}${name(c.b)}`;
  const def: AtlasPuzzleDef = {
    id,
    stars: grid.map((r) => r.join(' ')).join('\n'),
    threads: chosen.map((c) => threadTok(c, false)).join(' '),
    ...(marked.length ? { order: marked.map(name).join(' ') } : {}),
  };
  const puzzle = parseAtlas(def);
  const rep = solveAtlas(puzzle, 5000);
  if (!rep.path) return null;
  // chaque règle compte : sans elle, il y aurait plus de façons de faire
  const loose = (patch: Partial<AtlasPuzzleDef>) => solveAtlas(parseAtlas({ ...def, ...patch }), 5000).solutions;
  if (o.comets && loose({ threads: chosen.map((c) => (c.comet ? `${name(c.a)}${name(c.b)}` : threadTok(c, false))).join(' ') }) <= rep.solutions) return null;
  if (o.orders && loose({ order: '' }) <= rep.solutions) return null;
  const success = randomSuccess(puzzle, 300, rnd);
  if (success > o.maxSuccess) return null;
  return { def, puzzle, success, solutions: rep.solutions };
}
