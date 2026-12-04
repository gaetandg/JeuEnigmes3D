import * as THREE from 'three';
import { BASKET, barTorques, barWeights, hookWeights, isSolved, nextMove, placeStone, solveMobile } from '../core/mobile/index.ts';
import type { MobilePuzzle } from '../core/mobile/index.ts';
import { heightAt } from '../world/terrain.ts';
import { stoneMaterial } from '../world/props.ts';
import type { InteractResult, PuzzleView } from './puzzleView.ts';
import { pulse } from './hints.ts';
import { mergeMeshes } from './merge.ts';
import { STONE_COLORS } from './stoneColors.ts';

export interface MobilePlacement {
  x: number;
  z: number;
  yaw: number;
  /** une unité de distance sur une barre (m) */
  unit: number;
  /** hauteur de la première barre */
  top: number;
  /** de combien chaque étage pend sous le précédent */
  drop: number;
  /** 'station' : un portique ; 'grand' : il pend du plafond, très haut */
  kind: 'station' | 'grand';
  /** 'grand' : la hauteur du plafond où il est accroché */
  ceiling?: number;
}

/** Couleur de chaque poids (1 à 4) : du galet clair à la pierre sombre. */

/** le Grand Mobile : sa tige de laiton s'arrête à cette hauteur au-dessus de la barre du haut */
const HANG = 1.1;

interface Bar {
  group: THREE.Group;
  /** inclinaison montrée (rad), et sa vitesse (le balancement) */
  angle: number;
  vel: number;
  mat: THREE.MeshStandardMaterial;
  pivot: THREE.Vector3;
}

interface Stone {
  mesh: THREE.Group;
  body: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  /** rayon */
  r: number;
  pos: THREE.Vector3;
}

/**
 * Un mobile : des barres de bois suspendues, qui penchent du côté lourd et se balancent, puis se
 * calent et s'éclairent quand elles tiennent droites. Des pierres (taille, teinte et points disent
 * leur poids) pendent aux crochets ou attendent dans le panier. On clique une pierre : elle se
 * soulève et brille ; on clique un crochet (ou le panier) : elle y va. Clic droit : on la repose.
 *
 * Pièces : k < S les pierres ; S ≤ k < S + H les crochets ; k = S + H le panier.
 */
export class MobileView implements PuzzleView {
  readonly group = new THREE.Group();
  readonly pickables: THREE.Mesh[] = [];
  readonly reach: number;
  state: number[];
  solved = false;
  powered = false;
  onSolved: (() => void) | null = null;
  /** on prend une pierre */
  onPick: (() => void) | null = null;
  /** on accroche une pierre (son poids) */
  onPlace: ((w: number) => void) | null = null;
  /** une barre de plus tient droite */
  onBalance: ((n: number) => void) | null = null;

  private bars: Bar[] = [];
  private stones: Stone[] = [];
  private hookPicks: THREE.Mesh[] = [];
  private hookRings: THREE.Mesh[] = [];
  private basket: THREE.Mesh;
  private basketAt = new THREE.Vector3();
  private strings: THREE.LineSegments;
  private held: number | null = null;
  private hovered: number | null = null;
  private hintK: number | null = null;
  /**
   * L'aide montre le geste : une pierre fantôme (la bonne) part de sa place et va se pendre à son
   * crochet (ou retourne au panier), en boucle.
   */
  private hintMove: { stone: number; hook: number; t0: number } | null = null;
  private ghostMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  private ghost: THREE.Mesh | null = null;
  private goal: number[] | null = null;
  private torques: number[] = [];
  private weightsOn: number[] = [];
  private balancedCount = 0;
  private time = 0;
  private solvedAt = -1;
  private hoverMat = new THREE.MeshBasicMaterial({ color: '#ffe7a3', toneMapped: false });
  private ringMat = new THREE.MeshStandardMaterial({ color: '#c9a45c', roughness: 0.35, metalness: 0.7, emissive: '#000000' });
  private readonly S: number;
  private readonly H: number;

  constructor(readonly puzzle: MobilePuzzle, readonly place: MobilePlacement, start?: number[]) {
    const u = place.unit;
    const grand = place.kind === 'grand';
    this.reach = grand ? 14 : 3.4;
    this.S = puzzle.weights.length;
    this.H = puzzle.hooks.length;
    this.state = (start ?? puzzle.start).slice();
    this.group.name = `mobile ${puzzle.id}`;
    this.group.position.set(place.x, heightAt(place.x, place.z), place.z);
    this.group.rotation.y = place.yaw;

    // ── le support : un portique (station) ou un fil qui descend du plafond (grand) ──
    const wood = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.8, flatShading: true });
    if (!grand) {
      // une potence sur le côté (le poteau ne cache pas le mobile), son bras au-dessus
      const side = -(Math.max(...puzzle.hooks.map((h) => Math.abs(h.d))) * u + 0.45);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, place.top + 0.45, 0.11), wood);
      post.position.set(side, (place.top + 0.45) / 2, 0);
      post.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(-side + 0.06, 0.08, 0.08), wood);
      arm.position.set(side / 2, place.top + 0.4, 0);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.12, 10), stoneMaterial('#9a8f86'));
      foot.position.set(side, 0.06, 0);
      this.group.add(post, arm, foot);
    } else {
      // accroché au sommet du dôme : une rosace, une tige de laiton, un anneau où pend le fil
      const ceiling = place.ceiling ?? place.top + 4;
      const brass = new THREE.MeshStandardMaterial({ color: '#c9a45c', roughness: 0.35, metalness: 0.7 });
      const low = place.top + HANG;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, ceiling - low, 8), brass);
      rod.position.set(0, (ceiling + low) / 2, 0);
      const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.3, 0.14, 16), brass);
      rose.position.set(0, ceiling - 0.02, 0);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 18), brass);
      ring.position.set(0, low - 0.06, 0);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), brass);
      knob.position.set(0, low + 0.04, 0);
      this.group.add(rod, rose, ring, knob);
    }
    // ── les barres ──
    const rodMat = (b: number) => new THREE.MeshStandardMaterial({ color: b === 0 ? '#8a6a4a' : '#9c7a55', roughness: 0.6, emissive: '#000000' });
    puzzle.bars.forEach((bar, b) => {
      const spots = [...bar.hooks.map((h) => puzzle.hooks[h]!.d), ...bar.children.map((c) => c.d), 0];
      const x0 = Math.min(...spots) * u - u * 0.35;
      const x1 = Math.max(...spots) * u + u * 0.35;
      const g = new THREE.Group();
      const mat = rodMat(b);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(u * 0.07, u * 0.07, x1 - x0, 8), mat);
      rod.rotation.z = Math.PI / 2;
      rod.position.x = (x0 + x1) / 2;
      rod.castShadow = true;
      g.add(rod);
      // le nœud d'attache (au milieu du fil)
      const knot = new THREE.Mesh(new THREE.SphereGeometry(u * 0.13, 10, 8), this.ringMat);
      g.add(knot);
      // une petite encoche à chaque unité, pour compter les distances (avec la barre, un seul maillage)
      const parts: THREE.Mesh[] = [rod];
      for (let d = Math.ceil(x0 / u); d <= Math.floor(x1 / u); d++) {
        if (d === 0) continue;
        const notch = new THREE.Mesh(new THREE.BoxGeometry(u * 0.03, u * 0.17, u * 0.17), mat);
        notch.position.x = d * u;
        g.add(notch);
        parts.push(notch);
      }
      mergeMeshes(parts, g, mat).castShadow = true;
      // les crochets : un anneau de laiton dessous
      for (const h of bar.hooks) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(u * 0.11, u * 0.025, 6, 14), this.ringMat);
        ring.position.set(puzzle.hooks[h]!.d * u, -u * 0.16, 0);
        g.add(ring);
        this.hookRings[h] = ring;
      }
      this.group.add(g);
      this.bars.push({ group: g, angle: 0, vel: 0, mat, pivot: new THREE.Vector3() });
    });
    // ── les crochets à viser (invisibles), là où une pierre pendrait ──
    const pickMat = new THREE.MeshBasicMaterial({ visible: false });
    puzzle.hooks.forEach((_, h) => {
      const pick = new THREE.Mesh(new THREE.SphereGeometry(u * 0.42, 8, 6), pickMat);
      pick.userData = { panel: this, k: this.S + h };
      this.group.add(pick);
      this.hookPicks[h] = pick;
    });
    // ── le panier : un bol de pierre au pied, sur le côté ──
    const maxX = Math.max(...puzzle.hooks.map((h) => Math.abs(h.d))) * u;
    this.basketAt.set(grand ? 0 : maxX + 0.55, grand ? 0.9 : 0.85, grand ? 3.2 : 0.35);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, this.basketAt.y - 0.08, 8), stoneMaterial('#9a8f86'));
    ped.position.set(this.basketAt.x, (this.basketAt.y - 0.08) / 2, this.basketAt.z);
    this.group.add(ped);
    const bw = Math.max(0.32, 0.09 * this.S + 0.1);
    this.basket = new THREE.Mesh(new THREE.CylinderGeometry(bw, bw * 0.8, 0.14, 16, 1, true), stoneMaterial('#b8ad9f'));
    (this.basket.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    this.basket.position.copy(this.basketAt);
    this.basket.userData = { panel: this, k: this.S + this.H };
    this.group.add(this.basket);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(bw * 0.8, 16), stoneMaterial('#8f8476'));
    bottom.rotation.x = -Math.PI / 2;
    bottom.position.set(this.basketAt.x, this.basketAt.y - 0.06, this.basketAt.z);
    this.group.add(bottom);
    // ── les pierres ──
    const dotMat = new THREE.MeshBasicMaterial({ color: '#fffaf0' });
    puzzle.weights.forEach((w, i) => {
      const r = u * (0.3 + 0.1 * w) * (grand ? 0.9 : 1);
      const mat = new THREE.MeshStandardMaterial({ color: STONE_COLORS[w - 1], roughness: 0.55, flatShading: true, emissive: '#000000' });
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
      body.scale.y = 0.85;
      body.castShadow = true;
      body.userData = { panel: this, k: i };
      const mesh = new THREE.Group();
      mesh.add(body);
      // des points blancs autour : autant que son poids (sans compter sur la couleur)
      const dots: THREE.Mesh[] = [];
      for (let d = 0; d < w; d++) {
        const a = (d / w) * Math.PI * 2 + 0.4;
        const dot = new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 6, 4), dotMat);
        dot.position.set(Math.cos(a) * r * 0.97, 0, Math.sin(a) * r * 0.97);
        mesh.add(dot);
        dots.push(dot);
      }
      mergeMeshes(dots, mesh, dotMat);
      // une pierre collée : un anneau sombre (on ne la prend pas)
      if (puzzle.fixed[i]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, r * 0.12, 6, 18), new THREE.MeshStandardMaterial({ color: '#2b2430', roughness: 0.8 }));
        band.rotation.x = Math.PI / 2;
        mesh.add(band);
      }
      this.group.add(mesh);
      this.stones.push({ mesh, body, mat, r, pos: new THREE.Vector3() });
    });
    // ── les fils : une seule géométrie, mise à jour à chaque image ──
    const segs = 1 + puzzle.bars.length + this.S;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs * 6), 3));
    this.strings = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#3a3228' }));
    this.strings.frustumCulled = false;
    this.group.add(this.strings);

    this.refresh();
    this.layout(true);
  }

  get id(): string {
    return this.puzzle.id;
  }

  /** Pièces visées : les pierres, les crochets, le panier. */
  private refreshPickables(): void {
    this.pickables.length = 0;
    this.stones.forEach((s, i) => {
      if (!this.puzzle.fixed[i]) this.pickables.push(s.body);
    });
    this.pickables.push(...this.hookPicks, this.basket);
  }

  setPowered(on: boolean): void {
    this.powered = on;
    this.refreshPickables();
  }

  setDetail(visible: boolean): void {
    void visible;
  }

  setHover(k: number | null): void {
    this.hovered = this.powered && !this.solved ? k : null;
  }

  /** Les moments et les poids de chaque barre (après chaque geste). */
  private refresh(): void {
    this.torques = barTorques(this.puzzle, this.state);
    this.weightsOn = barWeights(this.puzzle, hookWeights(this.puzzle, this.state));
    const n = this.torques.filter((t, b) => t === 0 && this.weightsOn[b]! > 0).length;
    if (n > this.balancedCount && this.powered) this.onBalance?.(n);
    this.balancedCount = n;
  }

  interact(k: number, reverse = false): InteractResult {
    if (!this.powered || this.solved) return 'locked';
    this.hintK = null;
    // (le fantôme reste tant que la pierre montrée n'a pas été accrochée : prendre la pierre ne l'efface pas)
    const { S, H } = this;
    // clic droit : on repose la pierre qu'on tient
    if (reverse) {
      if (this.held === null) return 'denied';
      this.held = null;
      return 'ok';
    }
    if (k < S) {
      if (this.held === null) {
        if (this.puzzle.fixed[k]) return 'denied';
        this.held = k;
        this.onPick?.();
        return 'ok';
      }
      if (this.held === k) {
        this.held = null;
        return 'ok';
      }
      // une autre pierre : la nôtre prend sa place (elles échangent)
      return this.put(this.held, this.state[k]!);
    }
    if (k < S + H) {
      const h = k - S;
      if (this.held === null) {
        const st = this.state.indexOf(h);
        if (st < 0 || this.puzzle.fixed[st]) return 'denied';
        this.held = st;
        this.onPick?.();
        return 'ok';
      }
      return this.put(this.held, h);
    }
    if (k === S + H) {
      if (this.held === null) return 'denied';
      return this.put(this.held, BASKET);
    }
    return 'denied';
  }

  private put(stone: number, hook: number): InteractResult {
    if (this.state[stone] === hook) {
      this.held = null;
      return 'ok';
    }
    const next = placeStone(this.puzzle, this.state, stone, hook);
    if (!next) return 'denied';
    this.state = next;
    this.held = null;
    this.refresh();
    this.onPlace?.(this.puzzle.weights[stone]!);
    if (isSolved(this.puzzle, this.state)) {
      this.solved = true;
      this.solvedAt = this.time;
      this.onSolved?.();
    }
    return 'ok';
  }

  private goalLayout(): number[] | null {
    return (this.goal ??= solveMobile(this.puzzle, 1).solution);
  }

  /** tests : la pierre fantôme de l'aide est-elle montrée ? */
  ghostShown(): boolean {
    return !!this.ghost?.visible;
  }

  /** La pierre fantôme : elle s'élève de sa place, file à son crochet, s'y tient, s'efface ; en boucle. */
  private animateGhost(time: number): void {
    const m = this.hintMove;
    // fini : la pierre montrée est à sa place (ou l'énigme est résolue)
    if (m && (this.solved || !this.powered || this.state[m.stone] === m.hook)) this.hintMove = null;
    if (!this.hintMove) {
      if (this.ghost) this.ghost.visible = false;
      return;
    }
    const s = this.stones[this.hintMove.stone]!;
    if (!this.ghost || this.ghost.userData.stone !== this.hintMove.stone) {
      if (this.ghost) this.group.remove(this.ghost);
      this.ghost = new THREE.Mesh(s.body.geometry, this.ghostMat);
      this.ghost.scale.copy(s.body.scale);
      this.ghost.userData.stone = this.hintMove.stone;
      this.ghost.renderOrder = 5;
      this.group.add(this.ghost);
      this.ghostMat.color.copy(s.mat.color).lerp(new THREE.Color('#bff3ff'), 0.2);
    }
    // d'où, vers où
    const from = s.pos;
    const to = new THREE.Vector3();
    if (this.hintMove.hook === BASKET) to.copy(this.basketAt).setY(this.basketAt.y + s.r * 0.6);
    else to.copy(this.hookPicks[this.hintMove.hook]!.position).setY(this.hookPicks[this.hintMove.hook]!.position.y + this.place.unit * 0.25 - s.r);
    const PERIOD = 2.2;
    const t = ((time - this.hintMove.t0) % PERIOD + PERIOD) % PERIOD;
    const k = Math.min(1, Math.max(0, (t - 0.3) / 1.0));
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const lift = 0.18 + from.distanceTo(to) * 0.25;
    this.ghost.position.lerpVectors(from, to, e);
    this.ghost.position.y += Math.sin(Math.PI * e) * lift;
    this.ghost.visible = true;
    this.ghostMat.opacity = 0.7 * Math.min(1, t / 0.25) * Math.min(1, Math.max(0, (PERIOD - t) / 0.35));
  }

  hint(): number | null {
    if (!this.powered || this.solved) return null;
    const goal = this.goalLayout();
    if (!goal) return null;
    const m = nextMove(this.puzzle, this.state, goal);
    if (!m) return null;
    const target = m.hook === BASKET ? this.S + this.H : this.S + m.hook;
    // d'abord prendre la bonne pierre (ou reposer celle qu'on tient), puis l'accrocher
    this.hintK = this.held === null ? m.stone : this.held === m.stone ? target : this.held;
    if (!this.hintMove || this.hintMove.stone !== m.stone || this.hintMove.hook !== m.hook) {
      this.hintMove = { stone: m.stone, hook: m.hook, t0: this.time };
    }
    return this.hintK;
  }

  activeHint(): { k: number; reverse: boolean } | null {
    if (this.hintK === null || !this.powered || this.solved) return null;
    // tenir une autre pierre que la bonne : la reposer (clic droit)
    const wrongHeld = this.held !== null && this.hintK === this.held;
    return { k: this.hintK, reverse: wrongHeld };
  }

  goalPoints(): { pos: THREE.Vector3; r: number }[] {
    const out: { pos: THREE.Vector3; r: number }[] = [];
    this.group.updateWorldMatrix(true, false);
    this.bars.forEach((b, i) => {
      if (this.torques[i] !== 0 || this.weightsOn[i] === 0) out.push({ pos: this.group.localToWorld(b.pivot.clone()), r: this.place.unit * 2 });
    });
    if (this.state.includes(BASKET)) out.push({ pos: this.group.localToWorld(this.basketAt.clone()), r: 0.35 });
    return out;
  }

  applyState(s: number[], instant = true): void {
    const ok = Array.isArray(s) && s.length === this.S
      && s.every((h, i) => Number.isInteger(h) && h >= BASKET && h < this.H && (!this.puzzle.fixed[i] || h === this.puzzle.start[i]))
      && new Set(s.filter((h) => h >= 0)).size === s.filter((h) => h >= 0).length;
    this.state = (ok ? s : this.puzzle.start).slice();
    this.held = null;
    this.hintMove = null;
    this.refresh();
    this.layout(instant);
    if (!this.solved && this.powered && isSolved(this.puzzle, this.state)) {
      this.solved = true;
      this.solvedAt = this.time;
      this.onSolved?.();
    }
  }

  markSolved(): void {
    this.solved = true;
    this.solvedAt = -100;
  }

  /** La solution, en crochet par pierre (les pierres de même poids sont interchangeables). */
  solution(): number[] | null {
    const goal = this.goalLayout();
    if (!goal) return null;
    const out = this.puzzle.start.map((h, i) => (this.puzzle.fixed[i] ? h : BASKET));
    const used = new Set(out.filter((h) => h >= 0));
    goal.forEach((w, h) => {
      if (w === 0 || used.has(h)) return;
      const st = out.findIndex((at, i) => at === BASKET && this.puzzle.weights[i] === w);
      if (st >= 0) {
        out[st] = h;
        used.add(h);
      }
    });
    return out;
  }

  /** Où pend chaque barre, où sont les crochets, et où va chaque pierre. */
  private layout(instant: boolean, dt = 0): void {
    const u = this.place.unit;
    const p = this.puzzle;
    const order: number[] = [];
    const walk = (b: number) => {
      order.push(b);
      for (const c of p.bars[b]!.children) walk(c.bar);
    };
    p.bars.forEach((bar, b) => {
      if (bar.parent === null) walk(b);
    });
    const at = (b: number, d: number) => {
      const bar = this.bars[b]!;
      return new THREE.Vector3(bar.pivot.x + Math.cos(bar.angle) * d * u, bar.pivot.y + Math.sin(bar.angle) * d * u, bar.pivot.z);
    };
    const pos = this.strings.geometry.attributes.position as THREE.BufferAttribute;
    let seg = 0;
    const line = (a: THREE.Vector3, b: THREE.Vector3) => {
      pos.setXYZ(seg * 2, a.x, a.y, a.z);
      pos.setXYZ(seg * 2 + 1, b.x, b.y, b.z);
      seg++;
    };
    const grand = this.place.kind === 'grand';
    for (const b of order) {
      const bar = this.bars[b]!;
      const pb = p.bars[b]!;
      if (pb.parent === null) {
        bar.pivot.set(0, this.place.top, 0);
        line(new THREE.Vector3(0, this.place.top + (grand ? HANG - 0.14 : 0.38), 0), bar.pivot);
      } else {
        const a = at(pb.parent, pb.at);
        bar.pivot.set(a.x, a.y - this.place.drop, a.z);
        line(a, bar.pivot);
      }
      // le balancement : un ressort amorti vers l'inclinaison due au moment
      const torque = this.torques[b] ?? 0;
      const target = this.weightsOn[b] === 0 ? 0 : -THREE.MathUtils.clamp(torque * 0.07, -0.42, 0.42);
      if (instant) {
        bar.angle = target;
        bar.vel = 0;
      } else {
        bar.vel += ((target - bar.angle) * 26 - bar.vel * 4.2) * dt;
        bar.angle += bar.vel * dt;
      }
      bar.group.position.copy(bar.pivot);
      bar.group.rotation.z = bar.angle;
    }
    // les crochets (et leur zone à viser)
    p.hooks.forEach((h, i) => {
      const a = at(h.bar, h.d);
      this.hookPicks[i]!.position.set(a.x, a.y - u * 0.55, a.z);
    });
    // les pierres
    let inBasket = 0;
    const basketCount = this.state.filter((h) => h === BASKET).length;
    this.stones.forEach((s, i) => {
      const h = this.state[i]!;
      const target = new THREE.Vector3();
      if (h >= 0) {
        const a = at(p.hooks[h]!.bar, p.hooks[h]!.d);
        target.set(a.x, a.y - u * 0.3 - s.r, a.z);
      } else {
        const n = inBasket++;
        const span = Math.max(1, basketCount - 1);
        target.set(this.basketAt.x + (basketCount > 1 ? (n / span - 0.5) * 0.08 * basketCount : 0), this.basketAt.y + s.r * 0.6, this.basketAt.z + (n % 2 ? 0.05 : -0.05));
      }
      if (this.held === i) target.y += 0.22 + Math.sin(this.time * 4) * 0.03;
      if (instant) s.pos.copy(target);
      else s.pos.lerp(target, Math.min(1, dt * 10));
      s.mesh.position.copy(s.pos);
      if (h >= 0 && this.held !== i) {
        const a = at(p.hooks[h]!.bar, p.hooks[h]!.d);
        line(new THREE.Vector3(a.x, a.y - u * 0.16, a.z), new THREE.Vector3(s.pos.x, s.pos.y + s.r * 0.8, s.pos.z));
      }
    });
    // les fils inutilisés : repliés
    for (let k = seg * 2; k < pos.count; k++) pos.setXYZ(k, 0, this.place.top, 0);
    pos.needsUpdate = true;
  }

  update(dt: number, time: number): void {
    this.time = time;
    this.layout(false, Math.min(dt, 0.05));
    this.animateGhost(time);
    const flash = this.solvedAt < 0 ? 0 : Math.max(0, 1 - (time - this.solvedAt) / 2);
    this.bars.forEach((b, i) => {
      const ok = this.torques[i] === 0 && this.weightsOn[i]! > 0;
      b.mat.emissive.set(ok ? '#ffc65a' : '#000000').multiplyScalar(ok ? (this.solved ? 0.35 + flash : 0.22) : 0);
    });
    this.stones.forEach((s, i) => {
      const hot = this.hovered === i || this.held === i;
      const hinted = this.hintK === i && !this.solved;
      if (hot) s.mat.emissive.set('#5a4620');
      else if (hinted) s.mat.emissive.set('#2a8fb0').multiplyScalar(0.8 * pulse(time));
      else s.mat.emissive.set('#000000');
    });
    this.hookRings.forEach((r, h) => {
      const k = this.S + h;
      const hot = this.hovered === k || (this.hovered !== null && this.hovered < this.S && this.held !== null && this.state[this.hovered] === h);
      r.scale.setScalar(hot ? 1.5 : 1);
      r.material = hot ? this.hoverMat : this.ringMat;
      if (this.hintK === k && !this.solved) r.scale.setScalar(1.2 + 0.4 * pulse(time));
    });
    const bm = this.basket.material as THREE.MeshStandardMaterial;
    const bk = this.S + this.H;
    bm.emissive.set(this.hovered === bk ? '#5a4620' : this.hintK === bk && !this.solved ? '#2a8fb0' : '#000000');
    if (this.hintK === bk && !this.solved && this.hovered !== bk) bm.emissive.multiplyScalar(0.8 * pulse(time));
    // résolu : le mobile tourne doucement sur lui-même
    if (this.solved) this.bars.forEach((b) => (b.group.rotation.y = Math.sin(time * 0.4) * 0.15));
  }
}
