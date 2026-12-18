/**
 * Moteur de la glissade (zone 9, le Lac de Givre). Des pierres posées sur la glace : on en choisit
 * une et une direction, elle glisse tout droit jusqu'à buter (pilier, autre pierre, bord).
 * - un déflecteur (« / » ou « \ ») la renvoie à angle droit, comme un miroir renvoie la lumière ;
 * - un trou d'eau l'engloutit : tout le plateau revient à son départ ;
 * - une case de glace fêlée ne se traverse qu'une fois : en la quittant, la pierre la brise ;
 *   y revenir, c'est tomber à l'eau.
 * But : la pierre dorée (la première) s'arrête sur l'anneau.
 * Logique pure, sans rendu : testable, et utilisée par le solveur.
 */

/** 0 = nord (y-1), 1 = est (x+1), 2 = sud (y+1), 3 = ouest (x-1) */
export type SlideDir = 0 | 1 | 2 | 3;
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;

export type SlideCell =
  | { kind: 'ice' }
  | { kind: 'pillar' }
  | { kind: 'hole' }
  | { kind: 'crack' }
  | { kind: 'deflector'; d: '/' | '\\' }
  | { kind: 'target' };

export interface SlidePuzzle {
  id: string;
  width: number;
  height: number;
  /** ligne par ligne : index = y * width + x */
  cells: SlideCell[];
  /** case de départ de chaque pierre ; la première est la dorée */
  start: number[];
  /** les cases de glace fêlée, dans l'ordre (leur rang = leur bit dans `broken`) */
  cracks: number[];
  /**
   * À pied (le Grand Lac) : on pousse un bloc en se tenant derrière lui ; il faut donc pouvoir
   * s'y tenir (hors du plateau, ou sur de la glace libre : ni pilier, ni lame, ni trou, ni bloc).
   */
  push?: boolean;
}

export interface SlideState {
  /** case de chaque pierre */
  pos: number[];
  /** glaces fêlées déjà brisées (un bit par case de `cracks`) */
  broken: number;
}

export interface SlideMove {
  stone: number;
  dir: SlideDir;
}

export interface SlideResult {
  state: SlideState;
  /** les cases parcourues, départ compris (et la case du plongeon si elle tombe) */
  path: number[];
  /** tombée à l'eau : `state` est alors l'état de départ de l'énigme */
  fell: boolean;
}

export function startSlide(p: SlidePuzzle): SlideState {
  return { pos: p.start.slice(), broken: 0 };
}

/** Renvoi d'un déflecteur : « / » envoie l'est vers le nord, « \ » l'est vers le sud. */
export function deflect(d: '/' | '\\', dir: SlideDir): SlideDir {
  if (d === '/') return ([1, 0, 3, 2] as const)[dir];
  return ([3, 2, 1, 0] as const)[dir];
}

/**
 * Une lame dans un coin, tournée vers l'extérieur, ne renvoie jamais rien sur le plateau : elle
 * n'est qu'un mur déguisé (et paraît posée à l'envers). Dans un coin, seule la lame tournée vers
 * l'intérieur rebondit : « / » en haut à gauche et en bas à droite, « \ » dans les deux autres.
 */
export function cornerBlade(width: number, height: number, i: number): '/' | '\\' | null {
  const x = i % width;
  const y = Math.floor(i / width);
  const left = x === 0;
  const right = x === width - 1;
  const top = y === 0;
  const bottom = y === height - 1;
  if ((left || right) && (top || bottom)) return (left && top) || (right && bottom) ? '/' : '\\';
  return null;
}

/** les lames qui ne peuvent renvoyer aucune pierre (un coin, tournées vers l'extérieur) */
export function deadBlades(p: SlidePuzzle): number[] {
  const dead: number[] = [];
  p.cells.forEach((c, i) => {
    if (c.kind !== 'deflector') return;
    const want = cornerBlade(p.width, p.height, i);
    if (want && c.d !== want) dead.push(i);
  });
  return dead;
}

/**
 * Lance une pierre. null : elle ne bouge pas (bloquée d'emblée) ou tournerait sans fin entre des
 * déflecteurs.
 */
export function slide(p: SlidePuzzle, s: SlideState, stone: number, dir: SlideDir): SlideResult | null {
  const occupied = new Set(s.pos.filter((_, i) => i !== stone));
  let at = s.pos[stone]!;
  let d = dir;
  let broken = s.broken;
  const path = [at];
  /** la glace brisée quand la pierre est sur path[i] */
  const brokenAt = [broken];
  const seen = new Set<number>();
  for (;;) {
    const x = (at % p.width) + DX[d];
    const y = Math.floor(at / p.width) + DY[d];
    if (x < 0 || y < 0 || x >= p.width || y >= p.height) break;
    const next = y * p.width + x;
    const cell = p.cells[next]!;
    if (cell.kind === 'pillar' || occupied.has(next)) break;
    // en quittant une glace fêlée, la pierre la brise
    const ci = p.cracks.indexOf(at);
    if (ci >= 0) broken |= 1 << ci;
    path.push(next);
    brokenAt.push(broken);
    const ni = p.cracks.indexOf(next);
    if (cell.kind === 'hole' || (ni >= 0 && broken & (1 << ni))) return { state: startSlide(p), path, fell: true };
    at = next;
    if (cell.kind === 'deflector') d = deflect(cell.d, d);
    const key = at * 4 + d;
    if (seen.has(key)) return null;
    seen.add(key);
  }
  // une pierre ne se pose jamais sur une lame : si elle ne peut pas la franchir (le bord, un
  // pilier, une autre pierre derrière), la lame l'arrête juste avant, comme un mur
  let end = path.length - 1;
  while (end > 0 && p.cells[path[end]!]!.kind === 'deflector') end--;
  if (end === 0) return null;
  const pos = s.pos.slice();
  pos[stone] = path[end]!;
  return { state: { pos, broken: brokenAt[end]! }, path: path.slice(0, end + 1), fell: false };
}

/** À pied : peut-on se tenir derrière la pierre pour la pousser dans cette direction ? */
export function canPush(p: SlidePuzzle, s: SlideState, stone: number, dir: SlideDir): boolean {
  if (!p.push) return true;
  const at = s.pos[stone]!;
  const x = (at % p.width) - DX[dir];
  const y = Math.floor(at / p.width) - DY[dir];
  if (x < 0 || y < 0 || x >= p.width || y >= p.height) return true;
  const i = y * p.width + x;
  const cell = p.cells[i]!;
  if (cell.kind === 'pillar' || cell.kind === 'hole' || cell.kind === 'deflector') return false;
  const ci = p.cracks.indexOf(i);
  if (ci >= 0 && s.broken & (1 << ci)) return false;
  return !s.pos.includes(i);
}

export function isSolved(p: SlidePuzzle, s: SlideState): boolean {
  return p.cells[s.pos[0]!]!.kind === 'target';
}

export const encodeSlide = (s: SlideState) => `${s.pos.join(',')}|${s.broken}`;

export interface SlideSolveReport {
  /** gestes minimum (null : impossible) */
  minMoves: number | null;
  /** un plus court chemin */
  path: SlideMove[] | null;
  /** états atteignables (sans tomber à l'eau) */
  reachable: number;
}

/** Parcours en largeur des états atteignables depuis `from` (les plongeons ne mènent nulle part). */
export function solveSlide(p: SlidePuzzle, from: SlideState = startSlide(p), maxStates = 300_000): SlideSolveReport {
  if (isSolved(p, from)) return { minMoves: 0, path: [], reachable: 1 };
  const prev = new Map<string, { parent: string; move: SlideMove } | null>([[encodeSlide(from), null]]);
  const queue: SlideState[] = [from];
  let found: string | null = null;
  for (let qi = 0; qi < queue.length && prev.size < maxStates; qi++) {
    const s = queue[qi]!;
    const key = encodeSlide(s);
    for (let stone = 0; stone < s.pos.length && found === null; stone++) {
      for (let dir = 0 as SlideDir; dir < 4; dir = (dir + 1) as SlideDir) {
        if (!canPush(p, s, stone, dir)) continue;
        const r = slide(p, s, stone, dir);
        if (!r || r.fell) continue;
        const nk = encodeSlide(r.state);
        if (prev.has(nk)) continue;
        prev.set(nk, { parent: key, move: { stone, dir } });
        queue.push(r.state);
        if (isSolved(p, r.state)) {
          found = nk;
          break;
        }
      }
    }
    if (found !== null) break;
  }
  if (found === null) return { minMoves: null, path: null, reachable: prev.size };
  const path: SlideMove[] = [];
  for (let k = found; prev.get(k); k = prev.get(k)!.parent) path.unshift(prev.get(k)!.move);
  return { minMoves: path.length, path, reachable: prev.size };
}

/** Le prochain geste vers la solution la plus courte, depuis l'état donné (null : déjà résolue ou impossible). */
export function nextSlide(p: SlidePuzzle, s: SlideState): SlideMove | null {
  const r = solveSlide(p, s);
  return r.path && r.path.length ? r.path[0]! : null;
}
