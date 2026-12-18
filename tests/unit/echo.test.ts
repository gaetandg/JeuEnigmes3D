import { describe, expect, it } from 'vitest';
import { generateEcho } from '../../src/core/echo/generate.ts';
import type { EchoDef, EchoKind, Tier } from '../../src/core/echo/generate.ts';
import { initialState, parsePuzzle, simulate, solve } from '../../src/core/light/index.ts';
import type { LightState } from '../../src/core/light/index.ts';
import { checkFold, initialFoldState, parseFold, solveFold } from '../../src/core/fold/index.ts';
import { checkShadow, parseShadow, shadowSearch, solveShadow, startState } from '../../src/core/shadow/index.ts';
import { parseTilt, solveTilt } from '../../src/core/tilt/index.ts';
import { checkRoots, parseRoots, solveRoots } from '../../src/core/roots/index.ts';
import { isSolved as vasesSolved, parseVases, solveVases } from '../../src/core/vases/index.ts';
import { isSolved as mobileSolved, parseMobile, solveMobile } from '../../src/core/mobile/index.ts';
import { isSolved as slideSolved, parseSlide, solveSlide, startSlide } from '../../src/core/slide/index.ts';
import { isComplete, parseAtlas, solveAtlas, startAtlas } from '../../src/core/atlas/index.ts';

const KINDS: EchoKind[] = ['lumiere', 'pliage', 'ombres', 'inclinaison', 'racines', 'vases', 'mobiles', 'glisse', 'atlas', 'phare', 'pochoir'];
const TIERS: Tier[] = [0, 1, 2];

/** Chaque énigme générée : pas résolue au départ, une solution (unique), atteignable. */
function validate(e: EchoDef): { moves: number } {
  switch (e.kind) {
    case 'lumiere': {
      const p = parsePuzzle(e.def);
      const init = initialState(p);
      expect(simulate(p, init).solved).toBe(false);
      const r = solve(p, { keep: 2, initial: init });
      expect(r.distinct).toBe(1);
      return { moves: r.minClicks };
    }
    case 'pliage': {
      const p = parseFold(e.def);
      expect(checkFold(p, initialFoldState(p)).solved).toBe(false);
      const r = solveFold(p);
      expect(r.solvedStates).toBe(1);
      return { moves: r.minFolds! };
    }
    case 'ombres': {
      const p = parseShadow(e.def);
      expect(checkShadow(p, startState(e.def)).solved).toBe(false);
      expect(solveShadow(p).count).toBe(1);
      const path = shadowSearch(p, startState(e.def)).path;
      expect(path).not.toBeNull();
      return { moves: path!.length };
    }
    case 'inclinaison': {
      const r = solveTilt(parseTilt(e.def));
      expect(r.minMoves).not.toBeNull();
      return { moves: r.minMoves! };
    }
    case 'racines': {
      const { puzzle, start } = parseRoots(e.def);
      expect(checkRoots(puzzle, start).solved).toBe(false);
      expect(solveRoots(puzzle, 2).count).toBe(1);
      return { moves: 0 };
    }
    case 'vases': {
      const p = parseVases(e.def);
      expect(vasesSolved(p, p.start)).toBe(false);
      const r = solveVases(p);
      expect(r.minMoves).not.toBeNull();
      return { moves: r.minMoves! };
    }
    case 'mobiles': {
      const p = parseMobile(e.def);
      expect(mobileSolved(p, p.start)).toBe(false);
      expect(solveMobile(p, 2).count).toBe(1);
      return { moves: p.fixed.filter((f) => !f).length };
    }
    case 'glisse': {
      const p = parseSlide(e.def);
      expect(slideSolved(p, startSlide(p))).toBe(false);
      const r = solveSlide(p);
      expect(r.minMoves).not.toBeNull();
      return { moves: r.minMoves! };
    }
    case 'atlas': {
      const p = parseAtlas(e.def);
      expect(isComplete(p, startAtlas(p))).toBe(false);
      const r = solveAtlas(p);
      expect(r.path).not.toBeNull();
      // la longueur du tracé : un fil par pas (les doubles comptent deux fois)
      return { moves: r.path!.length - 1 };
    }
    case 'phare': {
      // des objets en cubes sur la grille de lumière : une seule empreinte au sol qui convient,
      // et chaque objet compte
      const p = parsePuzzle(e.def);
      expect(p.objects.length).toBeGreaterThan(0);
      const init = initialState(p);
      expect(simulate(p, init).solved).toBe(false);
      const r = solve(p, { keep: 16, initial: init });
      expect(r.distinct).toBe(1);
      for (const s of r.solutions) {
        p.objects.forEach((_, j) => {
          const turned = (d: number): LightState => s.map((v, i) => (i === p.interactive.length + j ? (v + d) % 4 : v));
          expect([1, 2, 3].some((d) => !simulate(p, turned(d)).solved), `objet ${j} inutile`).toBe(true);
        });
      }
      return { moves: r.minClicks };
    }
    case 'pochoir': {
      // une feuille trouée sur la table lumineuse : un seul motif de plis (à l'ordre près)
      const p = parseFold(e.def);
      expect(p.light?.size).toBeGreaterThan(0);
      expect(checkFold(p, initialFoldState(p)).solved).toBe(false);
      const r = solveFold(p);
      expect(r.minFolds).toBe(e.def.folds);
      expect(r.solvedStates).toBeLessThanOrEqual(3);
      return { moves: r.minFolds! };
    }
  }
}

describe('Grotte des Échos : énigmes tirées au hasard', () => {
  for (const kind of KINDS) {
    for (const tier of TIERS) {
      it(`${kind}, taille ${tier} : valides, variées, reproductibles, vite tirées`, () => {
        const seen = new Set<string>();
        const moves: number[] = [];
        for (let seed = 1; seed <= 6; seed++) {
          const t0 = performance.now();
          const e = generateEcho(kind, tier, seed * 101);
          expect(performance.now() - t0, 'trop lent pour être tiré en jouant').toBeLessThan(1500);
          expect(e, `aucune énigme (graine ${seed})`).not.toBeNull();
          moves.push(validate(e!).moves);
          seen.add(JSON.stringify(e!.def));
          // même graine, même énigme
          expect(JSON.stringify(generateEcho(kind, tier, seed * 101)!.def)).toBe(JSON.stringify(e!.def));
        }
        expect(seen.size, 'toujours la même énigme').toBeGreaterThanOrEqual(5);
      });
    }
  }

  it('plus grande, plus longue : la difficulté monte avec la taille', () => {
    for (const kind of ['vases', 'inclinaison', 'ombres', 'glisse', 'atlas', 'phare', 'pochoir'] as EchoKind[]) {
      const avg = (tier: Tier) => {
        let sum = 0;
        for (let seed = 1; seed <= 6; seed++) sum += validate(generateEcho(kind, tier, seed * 37)!).moves;
        return sum / 6;
      };
      const [a, b, c] = TIERS.map(avg);
      expect(a, kind).toBeLessThan(b!);
      expect(b, kind).toBeLessThan(c!);
    }
  });
});
