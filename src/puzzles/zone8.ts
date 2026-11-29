import type { MobilePuzzleDef } from '../core/mobile/parse.ts';

/**
 * Énigmes de la zone 8 (l'Observatoire, en haut du phare) : les Mobiles. Dans l'ordre
 * d'apprentissage ; chacune a une solution unique (tests/unit/puzzles.test.ts). Toutes les pierres
 * partent du panier. Générées (scripts/mobile-gen.ts), puis choisies à la main.
 */
export const ZONE8: MobilePuzzleDef[] = [
  // la leçon : une barre, deux pierres ; le lourd près du fil, le léger loin
  { id: 'm1', note: 'Le lourd près du fil, le léger loin.', bars: [{ on: null, hooks: [-2, 1, 2] }], stones: [{ w: 1 }, { w: 2 }] },
  // trois pierres, quatre crochets : l'un reste vide
  { id: 'm2', note: 'Trois pierres, quatre crochets : un crochet reste vide.', bars: [{ on: null, hooks: [-3, -2, -1, 3] }], stones: [{ w: 1 }, { w: 3 }, { w: 2 }] },
  // une barre fille : elle pèse tout ce qu'elle porte
  {
    id: 'm3', note: 'Une barre fille pèse tout ce qu’elle porte.',
    bars: [{ on: null, hooks: [-3, 1] }, { on: [0, 2], hooks: [-1, 3] }],
    stones: [{ w: 3 }, { w: 1 }, { w: 3 }, { w: 1 }],
  },
  {
    id: 'm4', note: 'Cinq pierres sur deux étages.',
    bars: [{ on: null, hooks: [-2, 2, 3] }, { on: [0, -1], hooks: [-3, 2, 3] }],
    stones: [{ w: 2 }, { w: 3 }, { w: 1 }, { w: 2 }, { w: 3 }],
  },
  {
    id: 'm5', note: 'Deux filles, de part et d’autre.',
    bars: [{ on: null, hooks: [-3, 1, 3] }, { on: [0, -2], hooks: [-3, -2, 1] }, { on: [0, 2], hooks: [-2, -1, 3] }],
    stones: [{ w: 3 }, { w: 3 }, { w: 1 }, { w: 2 }, { w: 2 }, { w: 2 }, { w: 2 }],
  },
  {
    id: 'm6', note: 'Huit pierres, du plus léger au plus lourd.',
    bars: [{ on: null, hooks: [-3, 1, 2] }, { on: [0, 3], hooks: [-3, 1, 2] }, { on: [0, -2], hooks: [-3, -2, 1] }],
    stones: [{ w: 3 }, { w: 4 }, { w: 4 }, { w: 1 }, { w: 1 }, { w: 1 }, { w: 2 }, { w: 4 }],
  },
];

/** Le Grand Mobile : cinq barres sur trois étages, neuf pierres. */
export const ZONE8_GRAND: MobilePuzzleDef = {
  id: 'grand-mobile', note: 'Trois étages ; chaque barre porte la suivante.',
  bars: [
    { on: null, hooks: [-4, 2] },
    { on: [0, 4], hooks: [-3, -1, 2] },
    { on: [0, -3], hooks: [-2, 1, 3] },
    { on: [2, -3], hooks: [-3, 2] },
    { on: [1, -2], hooks: [-1, 3] },
  ],
  stones: [{ w: 1 }, { w: 4 }, { w: 4 }, { w: 3 }, { w: 4 }, { w: 2 }, { w: 3 }, { w: 3 }, { w: 1 }],
};
