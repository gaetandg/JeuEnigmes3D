import type { AtlasPuzzleDef } from '../core/atlas/parse.ts';

/**
 * Zone 10 : l'Atlas des étoiles, huitième langage, le tracé d'un seul trait. On part d'une étoile
 * et l'on suit les fils d'étoile en étoile, chaque fil une fois et une seule. Puis les comètes (un
 * seul sens), les fils doubles (deux passages) et les étoiles marquées (elles s'allument dans
 * l'ordre de leurs lunes). Générées par scripts/atlas-gen.ts, validées par le solveur
 * (tests/unit/puzzles.test.ts).
 */
export interface StarPuzzleDef extends AtlasPuzzleDef {
  /** nombre de tracés complets (vérifié par le solveur ; un tracé et son retour comptent deux fois) */
  solutions: number;
}

export const ZONE10: StarPuzzleDef[] = [
  {
    id: 'e1', solutions: 12, note: 'D\'un seul trait : tout dépend d\'où l\'on part.',
    stars: `
      . a b
      . . .
      c d e
    `,
    threads: 'ed ea ca cd da ab',
  },
  {
    id: 'e2', solutions: 16, note: 'Deux étoiles impaires : on part de l\'une, on finit sur l\'autre.',
    stars: `
      a b c .
      d e . .
      . . f .
      . g . h
    `,
    threads: 'cf fg hg hf fe ae da de ce cb',
  },
  {
    id: 'e3', solutions: 2, note: 'Une comète ne se suit que dans son sens.',
    stars: `
      a b . c
      . . . d
      . e . f
    `,
    threads: 'ae fe f>d d>c cb db de',
  },
  {
    id: 'e4', solutions: 2, note: 'Les comètes décident du départ.',
    stars: `
      a b . .
      c d . .
      . e f g
      . . h .
    `,
    threads: 'fe f>h hg gf df d>b ab da de e>c',
  },
  {
    id: 'e5', solutions: 12, note: 'Un fil double se suit deux fois.',
    stars: `
      . a b .
      . c . .
      d . e f
    `,
    threads: 'dc ec b=e fe bf bc ca',
  },
  {
    id: 'e6', solutions: 2, order: 'f e', note: 'Les lunes : une, puis deux.',
    stars: `
      . a b .
      c . . d
      . . e f
    `,
    threads: 'fd ef ea ab db ed ec',
  },
  {
    id: 'e7', solutions: 12, note: 'Comètes et fils doubles.',
    stars: `
      . . a .
      b . . .
      c d e .
      f . g h
    `,
    threads: 'd=c cb b>a a=d ae eh gh eg ed c>f',
  },
  {
    id: 'e8', solutions: 1, order: 'g b d', note: 'Tout à la fois : un seul tracé.',
    stars: `
      a . b . c
      . . d e .
      . f . . g
      h . . i .
    `,
    threads: 'hf fi gi gc b=c ec ei di d>a af fd d>b',
  },
];

/**
 * Le Grand Atlas : la même chose à pied, sur l'île. Les étoiles sont des pierres levées ; on en
 * touche une pour commencer, puis l'on marche de pierre en pierre le long des fils.
 */
export const ZONE10_GRAND: StarPuzzleDef = {
  id: 'grand-atlas', solutions: 2, order: 'h e l', note: 'Treize étoiles, à pied.',
  stars: `
    a . b c d e
    . . f . g .
    . h i j . .
    k . . . . .
    l m . . . .
  `,
  threads: 'ih ji jf c=f c=d ed e>g dg f>b ab ah h>k kl lm im if',
};
