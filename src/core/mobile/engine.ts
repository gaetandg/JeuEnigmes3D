/**
 * Moteur des Mobiles (l'Observatoire, en haut du phare). Logique pure, sans rendu.
 *
 * Des barres suspendues : la première pend du plafond, les autres pendent à un crochet d'une barre
 * mère. Chaque barre a des crochets à des distances entières de son point d'attache (gauche < 0 <
 * droite). On y accroche des pierres de poids 1 à 4. Une barre tient à l'horizontale quand ses
 * moments s'annulent : Σ poids × distance = 0, une barre fille pesant tout ce qu'elle porte.
 * Le but : accrocher toutes les pierres pour que chaque barre tienne droite (et porte quelque chose).
 *
 * Le geste : prendre une pierre, l'accrocher ailleurs (sur n'importe quelle barre, ou la reposer
 * dans le panier). Si le crochet est pris, les deux pierres échangent leurs places.
 */
export interface MobileHook {
  bar: number;
  /** distance au point d'attache de la barre (entier non nul) */
  d: number;
}

export interface MobileBar {
  /** barre mère (null : pend du plafond) */
  parent: number | null;
  /** distance de son attache sur la barre mère */
  at: number;
  /** ses crochets à pierre (indices dans `hooks`) */
  hooks: number[];
  /** ses barres filles et leur distance */
  children: { bar: number; d: number }[];
}

export interface MobilePuzzle {
  id: string;
  bars: MobileBar[];
  hooks: MobileHook[];
  /** poids de chaque pierre */
  weights: number[];
  /** pierres collées à leur crochet (on ne peut pas les prendre) */
  fixed: boolean[];
  /** crochet de chaque pierre au départ (-1 : dans le panier) */
  start: number[];
}

/** Crochet de chaque pierre (-1 : dans le panier). */
export type MobileState = number[];

export const BASKET = -1;

/** Accroche la pierre `stone` au crochet `hook` (ou au panier) ; échange si le crochet est pris.
 * null : geste impossible (pierre collée, déjà là, crochet tenu par une pierre collée). */
export function placeStone(p: MobilePuzzle, s: MobileState, stone: number, hook: number): MobileState | null {
  if (p.fixed[stone] || s[stone] === hook || stone < 0 || stone >= s.length) return null;
  if (hook !== BASKET && (hook < 0 || hook >= p.hooks.length)) return null;
  const next = s.slice();
  if (hook !== BASKET) {
    const other = s.indexOf(hook);
    if (other >= 0) {
      if (p.fixed[other]) return null;
      next[other] = s[stone]!;
    }
  }
  next[stone] = hook;
  return next;
}

/** Poids accroché à chaque crochet (0 : vide). */
export function hookWeights(p: MobilePuzzle, s: MobileState): number[] {
  const w = new Array<number>(p.hooks.length).fill(0);
  s.forEach((h, i) => {
    if (h >= 0) w[h] = p.weights[i]!;
  });
  return w;
}

/** Poids total porté par chaque barre (elle-même et ses filles). */
export function barWeights(p: MobilePuzzle, hw: number[]): number[] {
  const out = new Array<number>(p.bars.length).fill(0);
  const rec = (b: number): number => {
    const bar = p.bars[b]!;
    let w = bar.hooks.reduce((a, h) => a + hw[h]!, 0);
    for (const c of bar.children) w += rec(c.bar);
    out[b] = w;
    return w;
  };
  p.bars.forEach((bar, b) => {
    if (bar.parent === null) rec(b);
  });
  return out;
}

/** Moment de chaque barre (0 : elle tient droite ; > 0 : elle penche à droite). */
export function barTorques(p: MobilePuzzle, s: MobileState): number[] {
  const hw = hookWeights(p, s);
  const bw = barWeights(p, hw);
  return p.bars.map((bar) => bar.hooks.reduce((a, h) => a + hw[h]! * p.hooks[h]!.d, 0) + bar.children.reduce((a, c) => a + bw[c.bar]! * c.d, 0));
}

export function isSolved(p: MobilePuzzle, s: MobileState): boolean {
  if (s.some((h) => h === BASKET)) return false;
  const hw = hookWeights(p, s);
  const bw = barWeights(p, hw);
  return barTorques(p, s).every((t) => t === 0) && bw.every((w) => w > 0);
}

export interface MobileSolveReport {
  /** nombre de solutions distinctes (en poids par crochet), au plus `limit` */
  count: number;
  /** la première trouvée : poids voulu à chaque crochet (0 : vide) */
  solution: number[] | null;
}

/**
 * Toutes les façons d'accrocher les pierres (les pierres de même poids sont interchangeables) pour
 * que tout tienne droit : retour arrière barre par barre, des plus basses aux plus hautes ; une
 * barre est vérifiée dès que ses crochets et ses filles sont fixés.
 */
export function solveMobile(p: MobilePuzzle, limit = 2): MobileSolveReport {
  const hw = new Array<number>(p.hooks.length).fill(-1);
  // les pierres collées sont déjà à leur place
  const left = new Map<number, number>();
  p.weights.forEach((w, i) => {
    if (p.fixed[i]) hw[p.start[i]!] = w;
    else left.set(w, (left.get(w) ?? 0) + 1);
  });
  // ordre : chaque barre après ses filles
  const order: number[] = [];
  const post = (b: number) => {
    for (const c of p.bars[b]!.children) post(c.bar);
    order.push(b);
  };
  p.bars.forEach((bar, b) => {
    if (bar.parent === null) post(b);
  });
  const freeHooks = order.flatMap((b) => p.bars[b]!.hooks.filter((h) => hw[h] === -1));
  const bw = new Array<number>(p.bars.length).fill(0);
  const report: MobileSolveReport = { count: 0, solution: null };
  let remaining = [...left.values()].reduce((a, b) => a + b, 0);
  const values = [...left.keys()].sort((a, b) => a - b);

  // vérifie la barre b (tous ses crochets fixés) ; renvoie faux si elle penche ou ne porte rien
  const checkBar = (b: number): boolean => {
    const bar = p.bars[b]!;
    let t = 0;
    let w = 0;
    for (const h of bar.hooks) {
      t += hw[h]! * p.hooks[h]!.d;
      w += hw[h]!;
    }
    for (const c of bar.children) {
      t += bw[c.bar]! * c.d;
      w += bw[c.bar]!;
    }
    bw[b] = w;
    return t === 0 && w > 0;
  };
  // pour chaque barre : l'indice (dans freeHooks) de son dernier crochet libre
  const lastFree = new Map<number, number>();
  freeHooks.forEach((h, i) => lastFree.set(p.hooks[h]!.bar, i));
  const barsDone = (upTo: number): number[] => order.filter((b) => {
    const lf = lastFree.get(b);
    return lf === upTo;
  });

  const rec = (i: number, slots: number): void => {
    if (report.count >= limit) return;
    if (i === freeHooks.length) {
      if (remaining !== 0) return;
      // barres sans crochet libre (toutes collées ou seulement des filles) : à vérifier aussi
      for (const b of order) if (!checkBar(b)) return;
      report.count++;
      if (!report.solution) report.solution = hw.slice();
      return;
    }
    const h = freeHooks[i]!;
    const slotsAfter = slots - 1;
    const tryValue = (v: number) => {
      hw[h] = v;
      // les barres dont c'est le dernier crochet libre : leurs filles sont prêtes, on vérifie
      let ok = true;
      for (const b of barsDone(i)) {
        if (!checkSubtreeReady(b) || !checkBar(b)) {
          ok = false;
          break;
        }
      }
      if (ok) rec(i + 1, slotsAfter);
      hw[h] = -1;
    };
    // vide (s'il reste assez de crochets pour les pierres restantes)
    if (slotsAfter >= remaining) tryValue(0);
    for (const v of values) {
      const n = left.get(v)!;
      if (n <= 0) continue;
      left.set(v, n - 1);
      remaining--;
      tryValue(v);
      left.set(v, n);
      remaining++;
    }
  };
  // une barre fille sans crochet libre a été fixée d'avance : son poids doit être calculé
  const checkSubtreeReady = (b: number): boolean => {
    for (const c of p.bars[b]!.children) {
      if (!lastFree.has(c.bar) && !checkSubtreeReady(c.bar)) return false;
      if (!lastFree.has(c.bar) && !checkBar(c.bar)) return false;
    }
    return true;
  };
  rec(0, freeHooks.length);
  return report;
}

/**
 * L'aide : le prochain geste vers la solution (prendre telle pierre, l'accrocher là).
 * `goal` : poids voulu à chaque crochet (solveMobile). null : déjà résolu.
 */
export function nextMove(p: MobilePuzzle, s: MobileState, goal: number[]): { stone: number; hook: number } | null {
  const hw = hookWeights(p, s);
  // un crochet qui n'a pas le bon poids
  for (let h = 0; h < p.hooks.length; h++) {
    if (hw[h] === goal[h]) continue;
    if (goal[h] === 0) {
      // il doit rester vide : la pierre qui y pend retourne au panier (ou mieux, à sa place)
      const stone = s.indexOf(h);
      const dest = goal.findIndex((g, k) => g === p.weights[stone] && hw[k] !== g);
      return { stone, hook: dest >= 0 ? dest : BASKET };
    }
    // une pierre du bon poids qui n'est pas déjà bien placée
    const stone = s.findIndex((at, i) => !p.fixed[i] && p.weights[i] === goal[h] && (at === BASKET || hw[at] !== goal[at]));
    if (stone >= 0) return { stone, hook: h };
  }
  return null;
}

/** Combien de pierres ne sont pas à leur place (mesure de la distance à la solution). */
export function misplaced(p: MobilePuzzle, s: MobileState, goal: number[]): number {
  const hw = hookWeights(p, s);
  return p.hooks.reduce((a, _, h) => a + (hw[h] !== goal[h] && goal[h]! > 0 ? 1 : 0), 0);
}
