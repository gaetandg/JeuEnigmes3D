import { describe, expect, it } from 'vitest';
import { BASKET, barTorques, fitsSideBySide, generateMobile, isSolved, nextMove, parseMobile, placeStone, solveMobile } from '../../src/core/mobile/index.ts';

describe('Mobiles : équilibre', () => {
  // une barre, deux crochets à gauche (-2) et à droite (+1) ; pierres 1 et 2 : 1×(-2) + 2×1 = 0
  const simple = parseMobile({ id: 's', bars: [{ on: null, hooks: [-2, 1, 3] }], stones: [{ w: 1 }, { w: 2 }] });

  it('les moments : la barre penche du côté lourd', () => {
    let s = placeStone(simple, simple.start, 1, 1)!; // le 2 en +1
    expect(barTorques(simple, s)).toEqual([2]);
    s = placeStone(simple, s, 0, 0)!; // le 1 en -2
    expect(barTorques(simple, s)).toEqual([0]);
    expect(isSolved(simple, s)).toBe(true);
  });

  it('accrocher sur un crochet pris : les deux pierres échangent', () => {
    let s = placeStone(simple, simple.start, 0, 0)!;
    s = placeStone(simple, s, 1, 0)!;
    expect(s).toEqual([BASKET, 0]);
    expect(placeStone(simple, s, 1, 0)).toBeNull(); // déjà là
  });

  it('une pierre collée ne bouge pas, et son crochet ne se prend pas', () => {
    const p = parseMobile({ id: 'f', bars: [{ on: null, hooks: [-2, 1, 2] }], stones: [{ w: 1, at: [0, -2], fixed: true }, { w: 2 }] });
    expect(placeStone(p, p.start, 0, 1)).toBeNull();
    expect(placeStone(p, p.start, 1, 0)).toBeNull();
    expect(solveMobile(p).count).toBe(1);
  });

  it('une barre fille pèse tout ce qu’elle porte', () => {
    // haut : crochet -3, fille en +1 ; fille : crochets -1 et +2
    const p = parseMobile({
      id: 'f2',
      bars: [{ on: null, hooks: [-3] }, { on: [0, 1], hooks: [-1, 2] }],
      stones: [{ w: 1 }, { w: 2 }, { w: 1 }],
    });
    // fille : 2×(-1) + 1×2 = 0, poids 3 ; haut : 1×(-3) + 3×1 = 0
    const r = solveMobile(p, 5);
    expect(r.count).toBe(1);
    expect(r.solution).toEqual([1, 2, 1]);
    // l'aide mène à la solution en accrochant une pierre à la fois
    let s = p.start;
    for (let i = 0; i < 6 && !isSolved(p, s); i++) {
      const m = nextMove(p, s, r.solution!)!;
      s = placeStone(p, s, m.stone, m.hook)!;
    }
    expect(isSolved(p, s)).toBe(true);
  });

  it('une barre vide ne compte pas comme droite', () => {
    const p = parseMobile({ id: 'v', bars: [{ on: null, hooks: [-1, 1] }, { on: [0, 2], hooks: [-1, 1] }], stones: [{ w: 1 }, { w: 1 }] });
    // les deux pierres en haut (-1, +1) : le haut tient, mais la fille est vide
    const s = [0, 1];
    expect(barTorques(p, s)).toEqual([0, 0]);
    expect(isSolved(p, s)).toBe(false);
  });

  it('format : les erreurs sont signalées', () => {
    expect(() => parseMobile({ id: 'x', bars: [{ on: null, hooks: [0] }], stones: [] })).toThrow();
    expect(() => parseMobile({ id: 'x', bars: [{ on: null, hooks: [1] }, { on: [0, 1], hooks: [1] }], stones: [] })).toThrow();
    expect(() => parseMobile({ id: 'x', bars: [{ on: null, hooks: [1] }], stones: [{ w: 5 }] })).toThrow();
  });
});

describe('Mobiles : le générateur', () => {
  const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const sizes = [
    { bars: 1, depth: 1, hooks: [3, 3] as [number, number], reach: 3, maxW: 2, fixedMax: 0, minFree: 2 },
    { bars: 2, depth: 2, hooks: [2, 3] as [number, number], reach: 3, maxW: 3, fixedMax: 1, minFree: 4 },
    { bars: 3, depth: 3, hooks: [2, 3] as [number, number], reach: 4, maxW: 4, fixedMax: 2, minFree: 6 },
  ];
  for (const o of sizes) {
    it(`${o.bars} barre(s) : des mobiles à solution unique, lisibles, vite trouvés`, () => {
      const rnd = rng(o.bars * 97);
      let found = 0;
      const t0 = performance.now();
      for (let t = 0; t < 3000 && found < 5; t++) {
        const def = generateMobile(rnd, o);
        if (!def) continue;
        const p = parseMobile(def);
        expect(solveMobile(p, 2).count).toBe(1);
        expect(isSolved(p, p.start)).toBe(false);
        expect(fitsSideBySide(def.bars)).toBe(true);
        expect(def.stones.filter((s) => !s.fixed).length).toBeGreaterThanOrEqual(o.minFree);
        found++;
      }
      expect(found).toBe(5);
      expect(performance.now() - t0).toBeLessThan(3000);
    });
  }
});
