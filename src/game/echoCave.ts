import * as THREE from 'three';
import { generateEcho } from '../core/echo/generate.ts';
import type { EchoDef, Tier } from '../core/echo/generate.ts';
import { parsePuzzle } from '../core/light/index.ts';
import { parseFold } from '../core/fold/index.ts';
import { parseShadow, startState } from '../core/shadow/index.ts';
import { parseTilt } from '../core/tilt/index.ts';
import { parseRoots } from '../core/roots/index.ts';
import { parseVases } from '../core/vases/index.ts';
import { parseMobile } from '../core/mobile/index.ts';
import { MobileView } from '../render/mobileView.ts';
import { parseSlide } from '../core/slide/index.ts';
import { SlideView } from '../render/slideView.ts';
import { parseAtlas } from '../core/atlas/index.ts';
import { AtlasView } from '../render/atlasView.ts';
import { LightPanel } from '../render/panelView.ts';
import { FoldView } from '../render/foldView.ts';
import { ShadowView } from '../render/shadowView.ts';
import { TiltView } from '../render/tiltView.ts';
import { RootView } from '../render/rootView.ts';
import { VaseView } from '../render/vaseView.ts';
import type { PuzzleView } from '../render/puzzleView.ts';
import { ECHO_COLORS, buildEchoCave } from '../world/echo.ts';
import type { EchoWorld } from '../world/echo.ts';
import { ECHO, ECHO_MODULES } from '../world/layout.ts';
import type { EchoLang } from '../world/layout.ts';
import type { Colliders } from './colliders.ts';

/** Ce que la grotte demande au jeu. */
export interface EchoHost {
  /** inscrit une énigme (survol, clic, aide, sons) */
  addView(view: PuzzleView): void;
  /** la retire (et libère sa mémoire) */
  removeView(id: string): void;
  isSolved(id: string): boolean;
  /** une énigme de la grotte résolue : la fête habituelle (étincelles, son) */
  celebrate(view: PuzzleView): void;
  /** une nouvelle énigme se forme (étincelles, son) */
  chime(view: PuzzleView): void;
  /** où sont les yeux du joueur (le cristal gagné se forme sous son regard) */
  eye(): THREE.Vector3;
  /** le cristal gagné se plante dans la paroi (étincelles, son) */
  planted(at: THREE.Vector3, color: string): void;
  /** sauvegarder (une taille choisie, un compte qui monte) */
  persist(): void;
}

/** Ce que la grotte garde en mémoire : combien d'énigmes résolues par langage, et la taille choisie. */
export interface EchoSave {
  counts: Partial<Record<EchoLang, number>>;
  tiers: Partial<Record<EchoLang, number>>;
  /** on y est déjà entré (la carte du gardien montre l'entrée) */
  visited?: boolean;
}

/** id de l'énigme d'une alcôve */
export const echoId = (kind: EchoLang): string => `echo-${kind}`;
export const isEchoId = (id: string): boolean => id.startsWith('echo-');

/** après une énigme résolue, une nouvelle se forme au bout de… */
const NEXT_AFTER = 2.4;

/**
 * La Grotte des Échos : une alcôve par langage, chacune avec une énigme tirée au hasard.
 * Une alcôve s'allume quand on a maîtrisé son langage (sa grande énigme est résolue). Résoudre
 * fait pousser un cristal aux parois, puis une nouvelle énigme se forme. Trois boutons au pied
 * de chaque énigme choisissent la taille (petite, moyenne, grande) : un clic, une nouvelle énigme.
 */
export class EchoCave {
  readonly world: EchoWorld;
  private views = new Map<EchoLang, PuzzleView>();
  private unlocked = new Set<EchoLang>();
  private worker: Worker | null = null;
  private nextReq = 1;
  private waiting = new Map<number, EchoLang>();
  /** alcôves dont l'énigme est résolue et qui attendent la suivante (instant prévu) */
  private renew = new Map<EchoLang, number>();
  /** combien d'énigmes se sont déjà formées dans chaque alcôve (tests) */
  readonly gens = new Map<EchoLang, number>();
  private time = 0;

  constructor(private readonly host: EchoHost, readonly save: EchoSave, colliders: Colliders) {
    this.world = buildEchoCave(colliders);
    this.world.onPlant = (at, kind) => host.planted(at, ECHO_COLORS[kind]);
    for (const m of ECHO_MODULES) this.world.setTier(m.kind, this.tierOf(m.kind));
    this.world.setCrystals(this.countsAll());
    try {
      this.worker = new Worker(new URL('../core/echo/worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<{ req: number; result: EchoDef | null }>) => this.receive(e.data.req, e.data.result);
    } catch {
      this.worker = null; // sans Worker : on tire sur place
    }
  }

  tierOf(kind: EchoLang): Tier {
    const t = this.save.tiers[kind] ?? 0;
    return (t === 1 || t === 2 ? t : 0) as Tier;
  }

  private countsAll(): Record<EchoLang, number> {
    const out = {} as Record<EchoLang, number>;
    for (const m of ECHO_MODULES) out[m.kind] = this.save.counts[m.kind] ?? 0;
    return out;
  }

  /** Total des énigmes résolues dans la grotte. */
  get total(): number {
    return Object.values(this.save.counts).reduce((a, b) => a + (b ?? 0), 0);
  }

  /** L'énigme en cours d'une alcôve (tests). */
  view(kind: EchoLang): PuzzleView | null {
    return this.views.get(kind) ?? null;
  }

  /** Les alcôves s'allument à mesure qu'on maîtrise les langages. */
  refreshUnlocks(): void {
    for (const m of ECHO_MODULES) {
      const on = this.host.isSolved(m.unlock);
      if (on === this.unlocked.has(m.kind)) continue;
      this.world.setUnlocked(m.kind, on);
      if (on) {
        this.unlocked.add(m.kind);
        this.request(m.kind);
      } else {
        this.unlocked.delete(m.kind);
        this.drop(m.kind);
      }
    }
  }

  /** Demande une nouvelle énigme pour une alcôve. */
  private request(kind: EchoLang): void {
    const tier = this.tierOf(kind);
    const seed = (Math.random() * 2 ** 31) >>> 0;
    const req = this.nextReq++;
    this.waiting.set(req, kind);
    if (this.worker) this.worker.postMessage({ req, kind, tier, seed });
    else queueMicrotask(() => this.receive(req, generateEcho(kind, tier, seed)));
  }

  private receive(req: number, result: EchoDef | null): void {
    const kind = this.waiting.get(req);
    this.waiting.delete(req);
    // une réponse périmée (la taille a changé, ou l'alcôve s'est éteinte entre-temps)
    if (!kind || !this.unlocked.has(kind) || [...this.waiting.values()].includes(kind)) return;
    if (!result) {
      this.request(kind);
      return;
    }
    this.drop(kind);
    const view = this.build(result);
    if (!view) return;
    this.views.set(kind, view);
    this.gens.set(kind, (this.gens.get(kind) ?? 0) + 1);
    this.host.addView(view);
    view.setPowered(true);
    this.host.chime(view);
  }

  private drop(kind: EchoLang): void {
    const v = this.views.get(kind);
    if (!v) return;
    this.views.delete(kind);
    this.host.removeView(v.id);
  }

  /** Le bon pupitre pour l'énigme tirée, dans son alcôve (face au centre). */
  private build(e: EchoDef): PuzzleView | null {
    const m = ECHO_MODULES.find((x) => x.kind === e.kind)!;
    const at = { x: m.x, z: m.z, yaw: m.yaw };
    try {
      switch (e.kind) {
        case 'lumiere':
          return new LightPanel(parsePuzzle(e.def), { id: e.def.id, ...at, requires: [] });
        case 'pliage':
          return new FoldView(parseFold(e.def), { ...at, cell: 0.34, kind: 'desk' });
        case 'ombres':
          return new ShadowView(parseShadow(e.def), { ...at, voxel: 0.2, stageY: 0.8 }, startState(e.def));
        case 'inclinaison':
          return new TiltView(parseTilt(e.def), { ...at, cell: 0.24, kind: 'table' });
        case 'racines': {
          const { puzzle, start } = parseRoots(e.def);
          return new RootView(puzzle, { ...at, cell: 0.2, kind: 'lectern' }, start);
        }
        case 'vases':
          return new VaseView(parseVases(e.def), { ...at, unit: 0.11, kind: 'station' });
        case 'mobiles':
          return new MobileView(parseMobile(e.def), { ...at, unit: 0.2, top: 2.15, drop: 0.55, kind: 'station' });
        case 'glisse':
          return new SlideView(parseSlide(e.def), { ...at, cell: 0.28 });
        case 'atlas':
          return new AtlasView(parseAtlas(e.def), { ...at, cell: 0.28 });
        case 'phare':
          return new LightPanel(parsePuzzle(e.def), { id: e.def.id, ...at, requires: [] });
        case 'pochoir':
          return new FoldView(parseFold(e.def), { ...at, cell: 0.34, kind: 'desk' });
      }
    } catch {
      return null;
    }
  }

  /** Une énigme de la grotte est résolue : un cristal de plus, puis une nouvelle énigme. */
  onSolved(view: PuzzleView): void {
    const m = ECHO_MODULES.find((x) => echoId(x.kind) === view.id);
    if (!m) return;
    this.save.counts[m.kind] = (this.save.counts[m.kind] ?? 0) + 1;
    this.world.setCrystals(this.countsAll());
    // le cristal gagné se forme au-dessus de l'énigme, puis va se planter dans la paroi
    // (entre ses yeux et l'énigme, un peu plus haut : là où il regarde)
    const box = new THREE.Box3().setFromObject(view.group);
    const center = box.getCenter(new THREE.Vector3());
    const from = center.clone().lerp(this.host.eye(), 0.3);
    from.y = Math.min(Math.max(from.y, center.y) + 0.25, ECHO.y + 3.2);
    this.world.launch(m.kind, from, this.time);
    this.world.pulse(m.kind, this.time);
    this.host.celebrate(view);
    this.renew.set(m.kind, this.time + NEXT_AFTER);
  }

  /**
   * Un bouton de taille : une NOUVELLE énigme de cette taille se forme, toujours (même si c'est
   * déjà la taille choisie : c'est ainsi qu'on en demande une autre quand celle-ci ne plaît pas).
   */
  renewWith(kind: EchoLang, tier: Tier): void {
    this.save.tiers[kind] = tier;
    this.world.setTier(kind, tier);
    this.host.persist();
    if (this.unlocked.has(kind)) {
      this.renew.delete(kind);
      this.request(kind);
    }
  }

  /** Changer de taille seulement (sans nouvelle énigme si c'est déjà celle-là). */
  setTier(kind: EchoLang, tier: Tier): void {
    if (this.tierOf(kind) === tier && this.views.has(kind)) return;
    this.renewWith(kind, tier);
  }

  /** Les énigmes résolues se renouvellent. */
  update(dt: number, time: number): void {
    void dt;
    this.time = time;
    this.world.update(time);
    for (const [kind, at] of this.renew) {
      if (time < at) continue;
      this.renew.delete(kind);
      if (this.unlocked.has(kind)) this.request(kind);
    }
  }

  /** Un bouton de taille : une NOUVELLE énigme de cette taille, toujours. */
  press(button: THREE.Mesh): void {
    const kind = button.userData.echo as EchoLang;
    if (!this.unlocked.has(kind)) return;
    this.renewWith(kind, button.userData.tier as Tier);
  }
}
