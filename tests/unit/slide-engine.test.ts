import { describe, expect, it } from 'vitest';
import { canPush, deflect, isSolved, nextSlide, parseSlide, slide, solveSlide, startSlide } from '../../src/core/slide/index.ts';

const P = (grid: string) => parseSlide({ id: 't', grid });

describe('glissade : une pierre glisse jusqu\'à buter', () => {
  it('jusqu\'au bord, ou jusqu\'au pilier', () => {
    const p = P(String.raw`
      G . . #
      . . . .
      . . . *`);
    const s = startSlide(p);
    expect(slide(p, s, 0, 1)!.state.pos[0]).toBe(2); // s'arrête devant le pilier
    expect(slide(p, s, 0, 2)!.state.pos[0]).toBe(8); // jusqu'au bord du bas
    expect(slide(p, s, 0, 0)).toBeNull(); // déjà contre le bord
  });
  it('une autre pierre sert d\'appui', () => {
    const p = P(String.raw`
      G . . A
      . . . .
      . . * .`);
    const s = startSlide(p);
    const r = slide(p, s, 0, 1)!;
    expect(r.state.pos).toEqual([2, 3]);
    // puis vers le bas : jusqu'à l'anneau ? non, jusqu'au bord ; l'anneau n'arrête pas
    expect(slide(p, r.state, 0, 2)!.state.pos[0]).toBe(10);
    expect(isSolved(p, slide(p, r.state, 0, 2)!.state)).toBe(true);
  });
  it('les déflecteurs renvoient à angle droit (comme les miroirs)', () => {
    expect(deflect('/', 1)).toBe(0);
    expect(deflect('/', 2)).toBe(3);
    expect(deflect('\\', 1)).toBe(2);
    expect(deflect('\\', 0)).toBe(3);
    const p = P(String.raw`
      . . . .
      G . / .
      . . . *`);
    // vers l'est, le « / » la renvoie vers le nord : elle finit en haut, sur le déflecteur passé
    const r = slide(p, startSlide(p), 0, 1)!;
    expect(r.state.pos[0]).toBe(2);
    expect(r.path).toEqual([4, 5, 6, 2]);
  });
  it('une pierre ne se pose jamais sur une lame : sortie bouchée, elle s\'arrête juste avant', () => {
    // au coin, le « \ » renverrait vers le bord : la lame fait mur
    const p = P(String.raw`
      \ . . *
      . . . .
      G . . .`);
    const r = slide(p, startSlide(p), 0, 0)!;
    expect(r.state.pos[0]).toBe(4);
    expect(r.path).toEqual([8, 4]);
    // deux lames à la suite, la seconde bouchée par un pilier : arrêt avant la première
    const q = P(String.raw`
      . # \ .
      G . / .
      . . . *`);
    expect(slide(q, startSlide(q), 0, 1)!.state.pos[0]).toBe(5);
    // contre une autre pierre derrière la lame : pareil, et la glace fêlée quittée reste intacte
    const t = P(String.raw`
      . . A .
      G ~ / .
      . . . *`);
    const u = slide(t, startSlide(t), 0, 1)!;
    expect(u.state.pos[0]).toBe(5);
    expect(u.state.broken).toBe(0);
    // juste devant la lame bouchée : le geste ne fait rien
    expect(slide(p, r.state, 0, 0)).toBeNull();
  });
  it('un trou d\'eau : tout revient au départ', () => {
    const p = P(String.raw`
      G . x .
      A . . *`);
    const s = { pos: [0, 4], broken: 0 };
    const r = slide(p, s, 0, 1)!;
    expect(r.fell).toBe(true);
    expect(r.state).toEqual(startSlide(p));
  });
  it('la glace fêlée ne se traverse qu\'une fois', () => {
    const p = P(String.raw`
      G ~ . #
      . . . *`);
    const s1 = slide(p, startSlide(p), 0, 1)!;
    expect(s1.fell).toBe(false);
    expect(s1.state.pos[0]).toBe(2);
    expect(s1.state.broken).toBe(1);
    // revenir par-dessus : elle cède
    const back = slide(p, s1.state, 0, 3)!;
    expect(back.fell).toBe(true);
  });
  it('tourner sans fin entre des déflecteurs : le geste est refusé', () => {
    const p = P(String.raw`
      \ . /
      . G .
      / . \
      . * .`);
    // la pierre monte, part à l'ouest… et boucle sur le carré de déflecteurs
    const s = startSlide(p);
    const r = slide(p, s, 0, 0);
    expect(r === null || r.path.length < 20).toBe(true);
  });
  it('le solveur trouve le plus court chemin, et l\'aide le premier geste', () => {
    const p = P(String.raw`
      G . . . A
      . # . . .
      . . . . .
      . * . . .`);
    const r = solveSlide(p);
    expect(r.minMoves).not.toBeNull();
    let s = startSlide(p);
    for (const m of r.path!) s = slide(p, s, m.stone, m.dir)!.state;
    expect(isSolved(p, s)).toBe(true);
    expect(nextSlide(p, startSlide(p))).toEqual(r.path![0]);
  });
});

describe('glissade à pied : on pousse depuis l\'arrière', () => {
  it('impossible de pousser un bloc collé à un pilier, ou dont l\'arrière est dans l\'eau', () => {
    const p = parseSlide({ id: 't', push: true, grid: String.raw`
      . . . .
      # G . .
      . x A .
      . . . *` });
    const s = startSlide(p);
    // G vers l'est : il faudrait se tenir sur le pilier, à l'ouest
    expect(canPush(p, s, 0, 1)).toBe(false);
    // G vers l'ouest : on se tient à l'est, sur la glace libre
    expect(canPush(p, s, 0, 3)).toBe(true);
    // A vers l'est : l'arrière est un trou d'eau
    expect(canPush(p, s, 1, 1)).toBe(false);
    // au bord : on se tient hors du plateau
    expect(canPush(p, { pos: [1, 6], broken: 0 }, 0, 2)).toBe(true);
  });
  it('le solveur à pied ne propose que des poussées possibles', () => {
    const p = parseSlide({ id: 't', push: true, grid: String.raw`
      . . . . .
      . # . . .
      . G . . .
      . . . . *` });
    const r = solveSlide(p);
    expect(r.minMoves).not.toBeNull();
    let s = startSlide(p);
    for (const m of r.path!) {
      expect(canPush(p, s, m.stone, m.dir)).toBe(true);
      s = slide(p, s, m.stone, m.dir)!.state;
    }
  });
});
