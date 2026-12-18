import type { SlidePuzzleDef } from '../core/slide/parse.ts';

/**
 * Zone 9 : le Lac de Givre, septième langage, la glissade. On choisit une pierre et une direction :
 * elle glisse tout droit jusqu'à buter (pilier, autre pierre, bord). La pierre dorée doit
 * s'arrêter sur l'anneau ; les autres pierres servent d'appuis. Puis les déflecteurs (renvoi à
 * angle droit), les trous d'eau (tout revient au départ) et la glace fêlée (une seule traversée).
 * Générées par scripts/slide-gen.ts, validées par le solveur (tests/unit/puzzles.test.ts).
 */
export interface FrostPuzzleDef extends SlidePuzzleDef {
  /** gestes minimum (vérifié par le solveur) */
  moves: number;
}

export const ZONE9: FrostPuzzleDef[] = [
  {
    id: 'g1', moves: 2, note: 'Elle glisse jusqu\'à buter : on ne l\'arrête pas où l\'on veut.',
    grid: String.raw`
      G . . # #
      . . . . #
      . . . . .
      . . . . .
      . . * . .
    `,
  },
  {
    id: 'g2', moves: 4, note: 'Une autre pierre peut servir d\'appui.',
    grid: String.raw`
      G A . . .
      # . . . .
      . . . . #
      . . . . .
      . . . . *
    `,
  },
  {
    id: 'g3', moves: 5, note: 'L\'eau : le chemin le plus court y mène.',
    grid: String.raw`
      . . . . x
      # . # . .
      . . . . .
      * . . . A
      x . . . G
    `,
  },
  {
    id: 'g4', moves: 4, note: 'Les lames de glace renvoient à angle droit.',
    grid: String.raw`
      G . \ . *
      # . . . .
      # . . . .
      . . . . .
      . . / . .
    `,
  },
  {
    id: 'g5', moves: 7, note: 'Lames et appui.',
    grid: String.raw`
      . G . . . .
      # . * . . .
      . / . A . .
      # . . . . .
      . . . . . #
      . . / . . .
    `,
  },
  {
    id: 'g6', moves: 6, note: 'La glace fêlée ne porte qu\'une fois.',
    grid: String.raw`
      . . . ~ *
      . . . . .
      . ~ . . ~
      # . . # A
      . . . G .
    `,
  },
  {
    id: 'g7', moves: 10, note: 'Tout ensemble.',
    grid: String.raw`
      G . . x A .
      . \ . ~ . .
      . . . \ . #
      . . . . ~ .
      . # . . x .
      . . # * . .
    `,
  },
  {
    id: 'g8', moves: 12, note: 'Trois pierres, et peu de glace sûre.',
    grid: String.raw`
      . . # . . x .
      . . . . / # .
      . # # . . . .
      ~ . . . . . .
      . / . / . . .
      B A x . . . #
      G ~ . . * . ~
    `,
  },
];

/**
 * Le Grand Lac : la grande énigme, à pied, sur le lac gelé. De gros blocs de glace qu'on pousse
 * en se tenant derrière eux (pas depuis un pilier, une lame, un trou ou un autre bloc) ; le bloc
 * d'or doit s'arrêter sur la rune.
 */
export const ZONE9_GRAND: FrostPuzzleDef = {
  id: 'grand-lac', moves: 13, push: true, note: 'À pied : on pousse depuis l\'arrière.',
  grid: String.raw`
    . . . A # . .
    . . . . . . .
    # . . x \ / .
    . . G # . B x
    . . . . . . .
    # * . ~ # ~ .
    . . . . . . .
  `,
};
