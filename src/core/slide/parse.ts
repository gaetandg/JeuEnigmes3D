import type { SlideCell, SlidePuzzle } from './engine.ts';

/**
 * Format texte (une ligne = une rangée, cases séparées par des espaces) :
 *   .  glace          #  pilier de glace      x  trou d'eau       ~  glace fêlée
 *   /  \  déflecteurs  *  l'anneau (la cible de la pierre dorée)
 *   G  la pierre dorée (sur la glace)          A B C D  d'autres pierres (des appuis)
 * Écrire les grilles avec String.raw`…` (pour garder les « \ »).
 */
export interface SlidePuzzleDef {
  id: string;
  note?: string;
  grid: string;
  /** à pied : on pousse en se tenant derrière (le Grand Lac) */
  push?: boolean;
}

export function parseSlide(def: SlidePuzzleDef): SlidePuzzle {
  const rows = def.grid.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(/\s+/));
  const height = rows.length;
  const width = Math.max(...rows.map((r) => r.length));
  const cells: SlideCell[] = [];
  const others: [string, number][] = [];
  let gold = -1;
  let targets = 0;
  const cracks: number[] = [];
  rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`${def.id} : rangée ${y} de longueur ${row.length}, attendu ${width}`);
    row.forEach((t, x) => {
      const i = y * width + x;
      if (t === '.') cells.push({ kind: 'ice' });
      else if (t === '#') cells.push({ kind: 'pillar' });
      else if (t === 'x') cells.push({ kind: 'hole' });
      else if (t === '~') {
        cells.push({ kind: 'crack' });
        cracks.push(i);
      } else if (t === '/' || t === '\\') cells.push({ kind: 'deflector', d: t });
      else if (t === '*') {
        cells.push({ kind: 'target' });
        targets++;
      } else if (t === 'G') {
        cells.push({ kind: 'ice' });
        if (gold >= 0) throw new Error(`${def.id} : deux pierres dorées`);
        gold = i;
      } else if (/^[A-D]$/.test(t)) {
        cells.push({ kind: 'ice' });
        others.push([t, i]);
      } else throw new Error(`${def.id} : case inconnue « ${t} » en (${x},${y})`);
    });
  });
  if (gold < 0) throw new Error(`${def.id} : pas de pierre dorée`);
  if (targets !== 1) throw new Error(`${def.id} : il faut exactement un anneau (${targets})`);
  if (cracks.length > 30) throw new Error(`${def.id} : trop de glace fêlée`);
  others.sort((a, b) => a[0].localeCompare(b[0]));
  return { id: def.id, width, height, cells, start: [gold, ...others.map(([, i]) => i)], cracks, ...(def.push ? { push: true } : {}) };
}
