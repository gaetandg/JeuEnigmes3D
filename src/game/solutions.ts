import { initialState, movesBetween, objectPath, parsePuzzle, solve } from '../core/light/index.ts';
import type { LightPuzzleDef } from '../core/light/index.ts';
import { applyFold, initialFoldState, isLegal, parseFold, solveFold } from '../core/fold/index.ts';
import type { FoldPuzzleDef } from '../core/fold/index.ts';
import { parseShadow, shadowSearch, startState } from '../core/shadow/index.ts';
import type { ShadowPuzzleDef } from '../core/shadow/index.ts';
import { parseTilt, solveTilt } from '../core/tilt/index.ts';
import type { TiltPuzzleDef } from '../core/tilt/index.ts';
import { parseRoots, solveRoots } from '../core/roots/index.ts';
import type { RootPuzzleDef } from '../core/roots/index.ts';
import { parseVases, solveVases } from '../core/vases/index.ts';
import type { VasePuzzleDef } from '../core/vases/index.ts';
import { parseMobile, solveMobile } from '../core/mobile/index.ts';
import { STONE_NAMES } from '../render/stoneColors.ts';
import type { MobilePuzzleDef } from '../core/mobile/index.ts';
import { ZONE1, ZONE1_TOWERS } from '../puzzles/zone1.ts';
import { ZONE2, ZONE2_GRAND_PLI } from '../puzzles/zone2.ts';
import { ZONE3, ZONE3_CADRAN } from '../puzzles/zone3.ts';
import { ZONE4_FOLD, ZONE4_LIGHT } from '../puzzles/zone4.ts';
import { ZONE5, ZONE5_GRAND } from '../puzzles/zone5.ts';
import { ZONE6, ZONE6_MERE } from '../puzzles/zone6.ts';
import { ZONE7, ZONE7_GRANDE } from '../puzzles/zone7.ts';
import { ZONE8, ZONE8_GRAND } from '../puzzles/zone8.ts';
import { ZONE9, ZONE9_GRAND } from '../puzzles/zone9.ts';
import { parseSlide, slide as slideMove, solveSlide } from '../core/slide/index.ts';
import type { SlidePuzzleDef } from '../core/slide/index.ts';
import { ZONE10, ZONE10_GRAND } from '../puzzles/zone10.ts';
import { parseAtlas, solveAtlas } from '../core/atlas/index.ts';
import type { AtlasPuzzleDef } from '../core/atlas/index.ts';
import { SECRET_FOLD, SECRET_LIGHT, SECRET_ROOTS, SECRET_SHADOW, SECRET_TILT } from '../puzzles/secrets.ts';

/**
 * Les solutions de toutes les énigmes de l'histoire, en texte (menu triche) : calculées par les
 * solveurs du jeu, donc toujours à jour avec les énigmes.
 */
export interface SolutionGroup {
  group: string;
  /** comment lire les positions et les gestes de ce langage */
  legend: string;
  /** une ligne par étape (sinon : à la suite) */
  multiline?: boolean;
  items: { id: string; label: string; steps: string[] }[];
}

/** une case de grille : ligne (1 = au fond) et colonne (1 = à gauche) */
const cell = (i: number, width: number) => `L${Math.floor(i / width) + 1}·C${(i % width) + 1}`;
const mirror = (o: number) => (o === 0 ? '╱' : '╲');
const times = (n: number) => (n > 1 ? ` ×${n}` : '');

/** Des gestes sur des leviers (objets, manivelles), regroupés quand ils se répètent. */
function leverSteps(moves: { lever: number; reverse: boolean }[], name: string | ((lever: number) => string)): string[] {
  const out: string[] = [];
  const label = typeof name === 'string' ? (k: number) => `${name} ${k + 1}` : name;
  for (let i = 0; i < moves.length; ) {
    let j = i;
    while (j < moves.length && moves[j]!.lever === moves[i]!.lever && moves[j]!.reverse === moves[i]!.reverse) j++;
    out.push(`${label(moves[i]!.lever)} : ${moves[i]!.reverse ? 'clic droit' : 'clic gauche'}${times(j - i)}`);
    i = j;
  }
  return out;
}

export function lightSteps(def: LightPuzzleDef): string[] {
  const p = parsePuzzle(def);
  const init = initialState(p);
  const r = solve(p, { keep: 64, initial: init });
  if (!r.solutions.length) return ['(aucune solution trouvée)'];
  // la solution la plus proche du départ
  const best = r.solutions.reduce((a, b) => (movesBetween(p, init, b) < movesBetween(p, init, a) ? b : a));
  const out: string[] = [];
  p.interactive.forEach((ci, i) => {
    if (best[i] === init[i]) return;
    const c = p.cells[ci]!;
    const where = cell(ci, p.width);
    if (c.kind === 'socket') out.push(best[i] === -1 ? `${where} : socle vide` : `${where} : poser un miroir ${mirror(best[i]!)}`);
    else out.push(`${where} : ${c.kind === 'splitter' ? 'lame' : 'miroir'} ${mirror(best[i]!)}`);
  });
  const n = p.interactive.length;
  if (best.length > n) {
    const path = objectPath(p, init.slice(n), best.slice(n)) ?? [];
    out.push(...leverSteps(path, p.cranks ? 'manivelle' : 'objet'));
  }
  return out;
}

export function foldSteps(def: FoldPuzzleDef): string[] {
  const p = parseFold(def);
  const sol = solveFold(p).solution;
  if (!sol) return ['(aucune solution trouvée)'];
  let s = initialFoldState(p);
  return sol.map((f, k) => {
    const line = f.axis === 'x' ? `ligne verticale entre C${f.at} et C${f.at + 1}` : `ligne horizontale entre L${f.at} et L${f.at + 1}`;
    const half = f.axis === 'x' ? (f.side === -1 ? 'la gauche sur la droite' : 'la droite sur la gauche') : f.side === -1 ? 'le fond vers soi' : 'le devant vers le fond';
    // une ligne qui plie dans les deux sens : clic gauche, une moitié ; clic droit, l'autre
    const both = isLegal(s, { ...f, side: f.side === -1 ? 1 : -1 }, p.maxFolds);
    s = applyFold(s, f);
    return `${k + 1}. ${line} : rabattre ${half}${both ? (f.side === 1 ? ' (clic droit)' : ' (clic gauche)') : ''}`;
  });
}

export function shadowSteps(def: ShadowPuzzleDef): string[] {
  const p = parseShadow(def);
  const path = shadowSearch(p, startState(def)).path;
  if (!path) return ['(aucune solution trouvée)'];
  // un objet : sa forme et sa place sur la scène (colonnes de gauche à droite, rangées du fond vers soi)
  const cols = Math.max(...def.objects.map((o) => o.slot[0])) + 1;
  const rows = Math.max(...def.objects.map((o) => o.slot[1])) + 1;
  const objectName = (k: number) => {
    const o = def.objects[k]!;
    const where = [
      rows > 1 ? (o.slot[1] === 0 ? 'au fond' : 'devant') : '',
      cols > 1 ? (o.slot[0] === 0 ? 'à gauche' : o.slot[0] === cols - 1 ? 'à droite' : 'au milieu') : '',
    ].filter(Boolean).join(' ');
    return `objet « ${o.shape} »${where ? ` (${where})` : ''}`;
  };
  // les manivelles, de gauche à droite ; chacune fait tourner plusieurs objets
  const crankName = (k: number) => `manivelle ${k + 1} (${p.cranks![k]!.map((o) => def.objects[o]!.shape).join(' + ')})`;
  return leverSteps(path, p.cranks ? crankName : objectName);
}

const TILT = ['↑ vers le fond', '→ vers la droite', '↓ vers soi', '← vers la gauche'];
export function tiltSteps(def: TiltPuzzleDef): string[] {
  const path = solveTilt(parseTilt(def)).path;
  if (!path) return ['(aucune solution trouvée)'];
  return [`${path.map((d) => TILT[d]!.split(' ')[0]).join(' ')}  (${path.length} inclinaisons)`];
}

export function rootSteps(def: RootPuzzleDef): string[] {
  const { puzzle, start } = parseRoots(def);
  const sol = solveRoots(puzzle).solution;
  if (!sol) return ['(aucune solution trouvée)'];
  const out: string[] = [];
  puzzle.tiles.forEach((t, i) => {
    if (!t || t.fixed || t.seed) return;
    const turns = ((((sol[i] ?? 0) - (start[i] ?? 0)) % 4) + 4) % 4;
    if (turns === 0) return;
    // un clic gauche : un quart de tour dans le sens des aiguilles ; clic droit, l'inverse
    out.push(`${cell(i, puzzle.width)} : ${turns === 3 ? 'clic droit' : `clic gauche${times(turns)}`}`);
  });
  return out;
}

export function vaseSteps(def: VasePuzzleDef): string[] {
  const p = parseVases(def);
  const path = solveVases(p).path;
  if (!path) return ['(aucune solution trouvée)'];
  return path.map((m, k) => {
    const pipe = p.pipes[m.pipe]!;
    const [from, to] = m.reverse ? [pipe.b, pipe.a] : [pipe.a, pipe.b];
    return `${k + 1}. tube ${from + 1} → tube ${to + 1}`;
  });
}

/**
 * Un mobile résolu, barre par barre : ses crochets de gauche à droite, la couleur de la pierre
 * qui y pend ou « rien » ; « | » marque le point d'attache de la barre.
 */
export function mobileSteps(def: MobilePuzzleDef): string[] {
  const p = parseMobile(def);
  // la solution : le poids voulu à chaque crochet (0 : vide) ; les pierres d'un même poids se valent
  const sol = solveMobile(p, 1).solution;
  if (!sol) return ['(aucune solution trouvée)'];
  const depth = (b: number): number => (p.bars[b]!.parent === null ? 0 : depth(p.bars[b]!.parent!) + 1);
  const xOf = (b: number): number => (p.bars[b]!.parent === null ? 0 : xOf(p.bars[b]!.parent!) + p.bars[b]!.at);
  const levels = Math.max(...p.bars.map((_, b) => depth(b))) + 1;
  const levelName = (l: number) => (l === 0 ? 'du haut' : l === levels - 1 ? 'du bas' : levels > 3 ? `de l'étage ${l + 1}` : 'du milieu');
  const SIDES: Record<number, string[]> = { 1: [''], 2: ['à gauche', 'à droite'], 3: ['à gauche', 'au centre', 'à droite'] };
  const glued = new Set(p.start.filter((_, i) => p.fixed[i]));
  const out: string[] = [];
  for (let l = 0; l < levels; l++) {
    const row = p.bars.map((_, b) => b).filter((b) => depth(b) === l).sort((a, b) => xOf(a) - xOf(b));
    row.forEach((b, k) => {
      const side = SIDES[row.length]?.[k] ?? `n° ${k + 1} depuis la gauche`;
      const hooks = p.bars[b]!.hooks.slice().sort((a, c) => p.hooks[a]!.d - p.hooks[c]!.d);
      const name = (h: number) => {
        const w = sol[h] ?? 0;
        return w > 0 ? `${STONE_NAMES[w - 1] ?? `${w} points`}${glued.has(h) ? '*' : ''}` : 'rien';
      };
      const left = hooks.filter((h) => p.hooks[h]!.d < 0).map(name);
      const right = hooks.filter((h) => p.hooks[h]!.d > 0).map(name);
      out.push(`barre ${levelName(l)}${side ? ` ${side}` : ''} : ${left.join(' / ') || '—'} | ${right.join(' / ') || '—'}`);
    });
  }
  return out;
}

/** la glissade : quelle pierre, vers où ; la pierre dorée d'abord nommée « dorée » */
export function slideSteps(def: SlidePuzzleDef): string[] {
  const p = parseSlide(def);
  const path = solveSlide(p).path;
  if (!path) return ['(aucune solution trouvée)'];
  const ARROW = ['↑', '→', '↓', '←'];
  const W = p.width;
  let s = { pos: p.start.slice(), broken: 0 };
  return path.map((m, k) => {
    const from = s.pos[m.stone]!;
    s = slideMove(p, s, m.stone, m.dir)!.state;
    const name = m.stone === 0 ? 'dorée' : `pierre ${'ABCD'[m.stone - 1]}`;
    return `${k + 1}. ${name} (L${Math.floor(from / W) + 1}·C${(from % W) + 1}) ${ARROW[m.dir]}`;
  });
}

/**
 * Un tracé d'étoiles : l'étoile de départ par sa place sur la carte, puis, à chaque pas, la
 * direction du fil à suivre (une flèche, ↑ = vers le haut de la carte) et l'étoile où il mène.
 */
export function atlasSteps(def: AtlasPuzzleDef): string[] {
  const p = parseAtlas(def);
  const path = solveAtlas(p, 1).path;
  if (!path) return ['(aucune solution trouvée)'];
  const place = (i: number) => `L${p.stars[i]!.y + 1}·C${p.stars[i]!.x + 1}`;
  const ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  return path.map((i, k) => {
    if (k === 0) return `départ ${place(i)}`;
    const a = p.stars[path[k - 1]!]!;
    const b = p.stars[i]!;
    const sector = Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4));
    return `${ARROWS[(sector + 8) % 8]} ${place(i)}`;
  });
}

const GRID = 'L = ligne (1 = au fond), C = colonne (1 = à gauche), vu de là où l\'on se tient.';

/** Toutes les solutions, zone par zone (quelques secondes de calcul : à demander au besoin). */
export function allSolutions(): SolutionGroup[] {
  const item = (id: string, label: string, steps: string[]) => ({ id, label, steps });
  const final = [...ZONE4_LIGHT.map((d) => ({ d, steps: () => lightSteps(d) })), ...ZONE4_FOLD.map((d) => ({ d, steps: () => foldSteps(d) }))]
    .sort((a, b) => a.d.id.localeCompare(b.d.id, 'fr', { numeric: true }));
  return [
    {
      group: 'Zone 1 · Lumière',
      legend: `${GRID} ╱ ╲ : sens du miroir (un clic le bascule).`,
      items: [...ZONE1.map((d) => item(d.id, d.id, lightSteps(d))), item(ZONE1_TOWERS.id, 'Tours-Miroirs', lightSteps(ZONE1_TOWERS))],
    },
    {
      group: 'Zone 2 · Pliage',
      legend: `${GRID} Les plis dans l'ordre.`,
      items: [...ZONE2.map((d) => item(d.id, d.id, foldSteps(d))), item(ZONE2_GRAND_PLI.id, 'Grand Pli', foldSteps(ZONE2_GRAND_PLI))],
    },
    {
      group: 'Zone 3 · Ombres',
      legend: 'Un objet est nommé par sa forme et sa place ; manivelles comptées de gauche à droite ; un clic = un quart de tour.',
      items: [...ZONE3.map((d) => item(d.id, d.id, shadowSteps(d))), item(ZONE3_CADRAN.id, 'Cadran', shadowSteps(ZONE3_CADRAN))],
    },
    {
      group: 'Zone 4 · Phare',
      legend: `${GRID} Objets et manivelles comptés de gauche à droite.`,
      items: final.map(({ d, steps }) => item(d.id, d.id, steps())),
    },
    {
      group: 'Zone 5 · Ciel',
      legend: 'Les inclinaisons dans l\'ordre : ↑ vers le fond, ↓ vers soi, ← gauche, → droite.',
      items: [...ZONE5.map((d) => item(d.id, d.id, tiltSteps(d))), item(ZONE5_GRAND.id, 'Grand Plateau', tiltSteps(ZONE5_GRAND))],
    },
    {
      group: 'Zone 6 · Racines',
      legend: `${GRID} Clic gauche : un quart de tour dans le sens des aiguilles d'une montre.`,
      items: [...ZONE6.map((d) => item(d.id, d.id, rootSteps(d))), item(ZONE6_MERE.id, 'Racine-mère', rootSteps(ZONE6_MERE))],
    },
    {
      group: 'Zone 7 · Bulle',
      legend: 'Tubes comptés de gauche à droite, vus de face ; on verse dans l\'ordre.',
      items: [...ZONE7.map((d) => item(d.id, d.id, vaseSteps(d))), item(ZONE7_GRANDE.id, 'Grande Écluse', vaseSteps(ZONE7_GRANDE))],
    },
    {
      group: 'Zone 8 · Observatoire',
      multiline: true,
      legend: 'Chaque barre, ses crochets de gauche à droite (| : son point d\'attache) : la pierre qui y pend (blanc 1 point, bleu 2, ocre 3, violet 4) ou rien ; * : pierre collée, déjà en place.',
      items: [...ZONE8.map((d) => item(d.id, d.id, mobileSteps(d))), item(ZONE8_GRAND.id, 'Grand Mobile', mobileSteps(ZONE8_GRAND))],
    },
    {
      group: 'Zone 9 · Lac de Givre',
      legend: `${GRID} Dans l'ordre : la pierre (la dorée, ou une autre désignée par sa case à ce moment-là) et sa flèche (↑ vers le fond, ↓ vers soi). Grand Lac : vu du ponton (↑ = vers le nord), on pousse le bloc dans le sens de la flèche en se tenant du côté opposé.`,
      items: [...ZONE9.map((d) => item(d.id, d.id, slideSteps(d))), item(ZONE9_GRAND.id, 'Grand Lac', slideSteps(ZONE9_GRAND))],
    },
    {
      group: 'Zone 10 · Atlas des étoiles',
      legend: "On touche l'étoile de départ, puis, à chaque pas, on suit le fil dans le sens de la flèche (↑ = vers le haut de la carte) jusqu'à l'étoile indiquée. L = rangée (1 = en haut), C = colonne (1 = à gauche), sur la grille régulière où sont posées les étoiles. Grand Atlas : vu de son plan, face au nord (↑ = nord) ; on touche la première pierre, puis on marche de pierre en pierre.",
      items: [...ZONE10.map((d) => item(d.id, d.id, atlasSteps(d))), item(ZONE10_GRAND.id, 'Grand Atlas', atlasSteps(ZONE10_GRAND))],
    },
    {
      group: 'Éclats (secrets)',
      legend: GRID,
      items: [
        ...SECRET_LIGHT.map((d) => item(d.id, d.id, lightSteps(d))),
        ...SECRET_FOLD.map((d) => item(d.id, d.id, foldSteps(d))),
        ...SECRET_SHADOW.map((d) => item(d.id, d.id, shadowSteps(d))),
        ...SECRET_TILT.map((d) => item(d.id, d.id, tiltSteps(d))),
        ...SECRET_ROOTS.map((d) => item(d.id, d.id, rootSteps(d))),
      ],
    },
  ];
}
