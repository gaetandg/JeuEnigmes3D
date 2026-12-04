import { describe, expect, it } from 'vitest';
import {
  blocked, canFinish, generateAtlas, isComplete, isStuck, moves, nextAtlas, parseAtlas, randomSuccess, replayAtlas, rewind, solveAtlas, startAtlas, step, writeAtlas,
} from '../../src/core/atlas/index.ts';
import type { AtlasPuzzle, AtlasState } from '../../src/core/atlas/index.ts';

const P = (stars: string, threads: string, order?: string) => parseAtlas({ id: 't', stars, threads, ...(order ? { order } : {}) });
const walk = (p: AtlasPuzzle, path: number[]): AtlasState | null => replayAtlas(p, path);

describe('atlas : un seul trait, chaque fil une fois', () => {
  // un triangle et une queue :  a — b
  //                              \ /
  //                               c — d
  const tri = P(`
    a . b
    . c d`, 'ab bc ca cd');
  it('lit la carte : étoiles par ordre alphabétique, fils et voisins', () => {
    expect(tri.stars.map((s) => [s.x, s.y])).toEqual([[0, 0], [2, 0], [1, 1], [2, 1]]);
    expect(tri.threads).toHaveLength(4);
    expect(tri.adj[2]).toHaveLength(3);
  });
  it('on part de n\'importe quelle étoile, puis on suit les fils', () => {
    let s = step(tri, startAtlas(tri), 0)!;
    expect(s.path).toEqual([0]);
    expect(blocked(tri, s, 3)).toBe('none'); // pas de fil a—d
    expect(blocked(tri, s, 0)).toBe('same');
    s = step(tri, s, 1)!;
    expect(blocked(tri, s, 0)).toBe('used'); // le fil a—b est déjà pris
    expect(moves(tri, s)).toEqual([2]);
  });
  it('fini quand chaque fil est parcouru ; coincé si l\'on ne peut plus avancer', () => {
    expect(isComplete(tri, walk(tri, [0, 1, 2, 0])!)).toBe(false);
    expect(isStuck(tri, walk(tri, [0, 1, 2, 0])!)).toBe(true); // reste c—d, et l'on est en a
    expect(isComplete(tri, walk(tri, [3, 2, 0, 1, 2])!)).toBe(true);
  });
  it('revenir en arrière défait le dernier fil', () => {
    const s = rewind(tri, walk(tri, [3, 2, 0])!);
    expect(s.path).toEqual([3, 2]);
    expect(s.used).toEqual(walk(tri, [3, 2])!.used);
    expect(rewind(tri, walk(tri, [3])!)).toEqual(startAtlas(tri));
  });
  it('le solveur : il faut partir d\'une étoile impaire (c ou d)', () => {
    const r = solveAtlas(tri);
    expect(r.starts.sort()).toEqual([2, 3]);
    expect(isComplete(tri, walk(tri, r.path!)!)).toBe(true);
    // d c a b c, d c b a c, et leurs retours
    expect(r.solutions).toBe(4);
  });
  it('l\'aide : où aller, ou revenir en arrière si le tracé ne mène plus à rien', () => {
    expect(nextAtlas(tri, startAtlas(tri))).toEqual({ star: expect.any(Number) });
    const bad = walk(tri, [0, 1])!; // parti de a : perdu d'avance
    expect(canFinish(tri, bad)).toBe(false);
    expect(nextAtlas(tri, bad)).toEqual({ rewind: true });
    expect(nextAtlas(tri, walk(tri, [3, 2])!)).toEqual({ star: expect.any(Number) });
    expect(nextAtlas(tri, walk(tri, [3, 2, 0, 1, 2])!)).toBeNull();
  });
  it('un tracé de sauvegarde invalide est refusé', () => {
    expect(replayAtlas(tri, [0, 3])).toBeNull();
    expect(replayAtlas(tri, [0, 1, 0])).toBeNull();
    expect(replayAtlas(tri, [0.5])).toBeNull();
  });
});

describe('atlas : comètes, fils doubles, lunes', () => {
  it('une comète ne se suit que de sa queue vers sa tête', () => {
    const p = P('a b c', 'a>b bc');
    expect(blocked(p, walk(p, [1])!, 0)).toBe('way');
    expect(step(p, walk(p, [0])!, 1)).not.toBeNull();
    expect(solveAtlas(p).solutions).toBe(1); // a b c seulement
  });
  it('un fil double se suit deux fois', () => {
    const p = P('a b', 'a=b');
    const s = walk(p, [0, 1])!;
    expect(isComplete(p, s)).toBe(false);
    expect(isComplete(p, step(p, s, 0)!)).toBe(true);
    expect(blocked(p, walk(p, [0, 1, 0])!, 1)).toBe('used');
  });
  it('les lunes s\'allument dans l\'ordre', () => {
    // a — b — c, b marquée 2, c marquée 1 : il faut atteindre c avant b
    const p = P('a b c', 'ab bc', 'c b');
    expect(blocked(p, startAtlas(p), 1)).toBe('order'); // commencer par la deuxième
    expect(blocked(p, walk(p, [0])!, 1)).toBe('order');
    expect(solveAtlas(p).path).toEqual([2, 1, 0]);
    // repasser par une étoile déjà allumée est permis
    const q = P(`
      a b
      c d`, 'ab bd dc ca ad', 'b c');
    const r = solveAtlas(q);
    expect(r.path).not.toBeNull();
    for (const s of r.starts) expect(q.stars[s]!.order).not.toBe(2);
  });
  it('la carte se réécrit à l\'identique', () => {
    const def = { stars: 'a . b\n. c .', threads: 'a>b b=c ca', order: 'c a' };
    expect(writeAtlas(parseAtlas({ id: 'x', ...def }))).toEqual(def);
  });
  it('les cartes mal écrites sont refusées', () => {
    expect(() => P('a b', 'ab ba')).toThrow();
    expect(() => P('a b c', 'ab')).toThrow(); // c sans fil
    expect(() => P('a b', 'ac')).toThrow();
    expect(() => P('a B', 'ab')).toThrow();
  });
});

describe('atlas : le générateur', () => {
  it('des cartes solubles, où chaque règle compte, qui ne se font pas au hasard', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    let made = 0;
    for (let i = 0; i < 400 && made < 4; i++) {
      const r = generateAtlas(rnd, { w: 4, h: 4, stars: 7, threads: [8, 9], comets: 1, doubles: 1, orders: 2, maxSuccess: 0.2 });
      if (!r) continue;
      made++;
      expect(solveAtlas(r.puzzle).path).not.toBeNull();
      expect(r.puzzle.threads.some((t) => t.oneWay)).toBe(true);
      expect(r.puzzle.threads.some((t) => t.times === 2)).toBe(true);
      expect(r.puzzle.orders).toBe(2);
      expect(randomSuccess(r.puzzle, 200, rnd)).toBeLessThan(0.35);
    }
    expect(made).toBe(4);
  });
});
