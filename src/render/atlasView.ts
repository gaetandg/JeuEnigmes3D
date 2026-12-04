import * as THREE from 'three';
import { blocked, isComplete, isStuck, nextAtlas, replayAtlas, rewind, solveAtlas, startAtlas, step, threadBetween } from '../core/atlas/index.ts';
import type { AtlasPuzzle, AtlasState } from '../core/atlas/index.ts';
import { heightAt } from '../world/terrain.ts';
import { stoneMaterial } from '../world/props.ts';
import type { InteractResult, PuzzleView } from './puzzleView.ts';
import { pulse } from './hints.ts';

export interface AtlasPlacement {
  x: number;
  z: number;
  yaw: number;
  /** écart entre deux étoiles voisines (m) */
  cell: number;
  /**
   * « desk » : une carte du ciel sur un pupitre, on touche les étoiles ; « ground » : le Grand
   * Atlas, à même l'île, des pierres levées (on en touche une, puis on marche de pierre en pierre)
   */
  kind?: 'desk' | 'ground';
  /** hauteur du sol (le Grand Atlas) */
  y?: number;
}

/** la pierre de remise à zéro */
export const ATLAS_RESET = 99;
/** les couleurs des lunes (première, deuxième, troisième étoile à allumer) */
export const MOON_COLORS = ['#ff86a8', '#7fd8ff', '#c39bff', '#9dffb0'];
const DIM = new THREE.Color('#5d6ea8');
const LIT = new THREE.Color('#ffd36b');
const RED = new THREE.Color('#ff6a5a');
const WHITE = new THREE.Color('#ffffff');
const HINT = new THREE.Color('#9fe8ff');
/** à pied : à quelle distance d'une pierre on « y est » */
export const STAND_R = 1.5;

/** Le fond de la carte : une nuit piquetée d'étoiles, et des graduations sur le pourtour. */
function chartTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(256, 256, 20, 256, 256, 256);
  grd.addColorStop(0, '#1d2552');
  grd.addColorStop(1, '#0b0f27');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 380; i++) {
    g.fillStyle = `rgba(220,230,255,${0.15 + rnd() * 0.45})`;
    g.beginPath();
    g.arc(rnd() * 512, rnd() * 512, 0.5 + rnd() * 1.3, 0, Math.PI * 2);
    g.fill();
  }
  // la voie lactée, un voile en biais
  g.save();
  g.translate(256, 256);
  g.rotate(-0.6);
  const band = g.createLinearGradient(0, -70, 0, 70);
  band.addColorStop(0, 'rgba(160,170,255,0)');
  band.addColorStop(0.5, 'rgba(160,170,255,0.12)');
  band.addColorStop(1, 'rgba(160,170,255,0)');
  g.fillStyle = band;
  g.fillRect(-300, -70, 600, 140);
  g.restore();
  // graduations
  g.strokeStyle = 'rgba(214,180,110,0.7)';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r0 = i % 6 === 0 ? 232 : 242;
    g.lineWidth = i % 6 === 0 ? 3 : 1.5;
    g.beginPath();
    g.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    g.lineTo(256 + Math.cos(a) * 252, 256 + Math.sin(a) * 252);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface StarView {
  /** centre de l'étoile dans le repère de la carte */
  at: THREE.Vector3;
  mat: THREE.MeshStandardMaterial;
  base: THREE.Color;
  moons: THREE.Group | null;
  pick: THREE.Mesh;
  /** rouge : on a voulu y aller, c'est interdit */
  flash: number;
}

interface LineView {
  thread: number;
  /** quel passage du fil (0, ou 1 pour la deuxième ligne d'un fil double) */
  lane: number;
  mat: THREE.MeshBasicMaterial;
  /** vient d'être tracé : un éclair blanc qui s'éteint */
  flash: number;
}

/**
 * L'Atlas des étoiles. Une carte du ciel : des étoiles et des fils. On touche une étoile pour
 * commencer, puis ses voisines, d'un seul trait, chaque fil une fois. Les comètes ne se suivent
 * que dans leur sens (une petite comète y court), les fils doubles se suivent deux fois, et les
 * étoiles à lunes s'allument dans l'ordre (une lune, puis deux, puis trois). Toucher l'étoile où
 * l'on est revient d'un pas ; coincé, le tracé rougit et se défait.
 */
export class AtlasView implements PuzzleView {
  readonly group = new THREE.Group();
  readonly pickables: THREE.Mesh[] = [];
  readonly reach: number;
  readonly ground: boolean;
  state: number[] = [];
  solved = false;
  powered = false;
  onSolved: (() => void) | null = null;
  /** un fil se trace (son : la note monte avec la longueur du tracé) */
  onTrace: ((n: number) => void) | null = null;
  /** le tracé se défait (son) */
  onUnravel: (() => void) | null = null;

  private s: AtlasState;
  private chart = new THREE.Group();
  private detail = new THREE.Group();
  private stars: StarView[] = [];
  private lines: LineView[] = [];
  private comets: { dot: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; phase: number }[] = [];
  private resetMat: THREE.MeshStandardMaterial;
  private rimMat: THREE.MeshStandardMaterial;
  private hovered: number | null = null;
  private hintK: number | null = null;
  /** coincé : le tracé rougit, puis se défait */
  private failTimer = 0;
  private time = 0;
  private solvedAt = -1;
  private c: number;
  /** à pied : la pierre où l'on se tient (-1 : aucune) */
  private standing = -1;
  private starWorldPos: THREE.Vector3[] = [];

  constructor(readonly puzzle: AtlasPuzzle, readonly place: AtlasPlacement) {
    const c = (this.c = place.cell);
    this.ground = place.kind === 'ground';
    this.reach = this.ground ? 7 : 3.6;
    this.s = startAtlas(puzzle);
    this.group.name = `atlas ${puzzle.id}`;
    this.group.position.set(place.x, place.y ?? heightAt(place.x, place.z), place.z);
    this.group.rotation.y = place.yaw;
    const W = (puzzle.width - 1) * c;
    const H = (puzzle.height - 1) * c;
    const brass = new THREE.MeshStandardMaterial({ color: '#c9a45c', metalness: 0.8, roughness: 0.32 });
    this.rimMat = new THREE.MeshStandardMaterial({ color: '#c9a45c', metalness: 0.8, roughness: 0.32, emissive: '#000000' });
    // la carte : dans son repère, les étoiles sont dans le plan XY, la rangée 0 en haut, et +Z sort
    // de la carte (vers le joueur sur le pupitre, vers le ciel à même l'île)
    if (this.ground) {
      this.chart.rotation.x = -Math.PI / 2;
    } else {
      // le pupitre : une colonne de laiton, un disque de nuit penché vers le lecteur
      const R = Math.hypot(W, H) / 2 + c * 0.75;
      const top = 1.05;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, top, 10), brass);
      col.position.y = top / 2;
      col.castShadow = true;
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.1, 16), stoneMaterial('#3c4058'));
      foot.position.y = 0.05;
      foot.receiveShadow = true;
      this.group.add(col, foot);
      this.chart.position.set(0, top + R * 0.42, 0);
      this.chart.rotation.x = -0.62;
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.05, 48).rotateX(Math.PI / 2), [
        new THREE.MeshStandardMaterial({ color: '#2b2f45', roughness: 0.6 }),
        new THREE.MeshStandardMaterial({ map: chartTexture(), roughness: 0.75, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 }),
        new THREE.MeshStandardMaterial({ color: '#2b2f45', roughness: 0.6 }),
      ]);
      // la face avant (le chapeau du cylindre tourné vers +Z) porte la carte
      slab.position.z = -0.025;
      slab.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.028, 8, 64), this.rimMat);
      this.chart.add(slab, rim);
    }
    this.group.add(this.chart);
    this.chart.add(this.detail);
    // ── les étoiles ──
    const starR = this.ground ? 0.34 : c * 0.1;
    const lift = this.ground ? 1.75 : 0.03;
    const starGeo = this.ground ? new THREE.OctahedronGeometry(starR, 0) : new THREE.SphereGeometry(starR, 16, 12);
    const stoneGeo = new THREE.CylinderGeometry(0.32, 0.46, 1.4, 7).rotateX(Math.PI / 2);
    const stone = stoneMaterial('#5a5f78');
    const moonGeo = new THREE.SphereGeometry(this.ground ? 0.09 : c * 0.035, 8, 6);
    puzzle.stars.forEach((st, i) => {
      const at = new THREE.Vector3((st.x - (puzzle.width - 1) / 2) * c, ((puzzle.height - 1) / 2 - st.y) * c, lift);
      const base = st.order ? new THREE.Color(MOON_COLORS[(st.order - 1) % MOON_COLORS.length]) : DIM.clone();
      const mat = new THREE.MeshStandardMaterial({ color: base.clone().lerp(WHITE, 0.35), emissive: base.clone(), emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.1, flatShading: this.ground });
      const m = new THREE.Mesh(starGeo, mat);
      m.position.copy(at);
      if (this.ground) {
        m.castShadow = true;
        const pillar = new THREE.Mesh(stoneGeo, stone);
        pillar.position.set(at.x, at.y, 0.7);
        pillar.rotation.z = i * 1.3;
        pillar.castShadow = pillar.receiveShadow = true;
        this.chart.add(pillar);
      }
      this.detail.add(m);
      // ses lunes : une, deux ou trois petites perles qui tournent autour
      let moons: THREE.Group | null = null;
      if (st.order) {
        moons = new THREE.Group();
        moons.position.copy(at);
        const mm = new THREE.MeshBasicMaterial({ color: base });
        for (let k = 0; k < st.order; k++) {
          const moon = new THREE.Mesh(moonGeo, mm);
          const a = (k / st.order) * Math.PI * 2;
          const r = this.ground ? 0.62 : c * 0.24;
          moon.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
          moons.add(moon);
        }
        this.detail.add(moons);
      }
      const pick = this.ground
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.3, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false }))
        : new THREE.Mesh(new THREE.SphereGeometry(c * 0.36, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      pick.position.set(at.x, at.y, this.ground ? 1.15 : at.z);
      pick.userData = { panel: this, k: i, aim: new THREE.Vector3(0, 0, this.ground ? 0.6 : 0) };
      this.chart.add(pick);
      this.pickables.push(pick);
      this.stars.push({ at, mat, base, moons, pick, flash: 0 });
    });
    // ── les fils ──
    const lw = this.ground ? 0.26 : c * 0.045;
    const lz = this.ground ? 0.06 : 0.008;
    const cometMat = new THREE.MeshBasicMaterial({ color: '#fff3c8', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const cometGeo = new THREE.SphereGeometry(lw * 1.3, 10, 8);
    puzzle.threads.forEach((th, t) => {
      const a = this.stars[th.a]!.at;
      const b = this.stars[th.b]!.at;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      // les fils s'arrêtent au bord des étoiles
      const gap = this.ground ? 0.75 : starR * 1.5;
      const pa = new THREE.Vector3(a.x + ux * gap, a.y + uy * gap, lz);
      const pb = new THREE.Vector3(b.x - ux * gap, b.y - uy * gap, lz);
      const lanes = th.times === 2 ? [-1, 1] : [0];
      lanes.forEach((off, lane) => {
        const nx = -uy * off * lw * 1.3;
        const ny = ux * off * lw * 1.3;
        // une comète s'évase de sa queue (a) vers sa tête (b)
        const w0 = th.oneWay ? lw * 0.25 : lw / 2;
        const w1 = th.oneWay ? lw * 1.15 : lw / 2;
        const geo = new THREE.BufferGeometry();
        const q = [
          [pa.x + nx - uy * w0, pa.y + ny + ux * w0],
          [pa.x + nx + uy * w0, pa.y + ny - ux * w0],
          [pb.x + nx + uy * w1, pb.y + ny - ux * w1],
          [pb.x + nx - uy * w1, pb.y + ny + ux * w1],
        ];
        geo.setAttribute('position', new THREE.Float32BufferAttribute([...q[0]!, lz, ...q[1]!, lz, ...q[2]!, lz, ...q[3]!, lz], 3));
        geo.setIndex([0, 1, 2, 0, 2, 3]);
        const mat = new THREE.MeshBasicMaterial({ color: DIM.clone(), side: THREE.DoubleSide, toneMapped: false });
        const m = new THREE.Mesh(geo, mat);
        m.renderOrder = 2;
        this.detail.add(m);
        this.lines.push({ thread: t, lane, mat, flash: 0 });
      });
      if (th.oneWay) {
        const dot = new THREE.Mesh(cometGeo, cometMat.clone());
        dot.renderOrder = 3;
        this.detail.add(dot);
        this.comets.push({ dot, a: pa.clone().setZ(lz + lw), b: pb.clone().setZ(lz + lw), phase: t * 0.37 });
      }
    });
    // ── la pierre de remise à zéro ──
    this.resetMat = new THREE.MeshStandardMaterial({ color: '#8a8fa8', roughness: 0.5, metalness: 0.3, emissive: '#000000' });
    const reset = this.ground
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.5, 10).rotateX(Math.PI / 2), this.resetMat)
      : new THREE.Mesh(new THREE.CylinderGeometry(c * 0.16, c * 0.16, c * 0.1, 14).rotateX(Math.PI / 2), this.resetMat);
    if (this.ground) reset.position.set(W / 2 + c * 0.55, -H / 2 - c * 0.45, 0.25);
    else {
      const R = Math.hypot(W, H) / 2 + c * 0.75;
      reset.position.set(Math.cos(-Math.PI / 4) * R * 0.86, Math.sin(-Math.PI / 4) * R * 0.86, 0.02);
    }
    this.chart.add(reset);
    const rp = new THREE.Mesh(this.ground ? new THREE.BoxGeometry(1.6, 1.6, 1.6) : new THREE.SphereGeometry(c * 0.3, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    rp.position.copy(reset.position);
    rp.userData = { panel: this, k: ATLAS_RESET };
    this.chart.add(rp);
    this.pickables.push(rp);
    this.group.updateMatrixWorld(true);
    this.starWorldPos = this.stars.map((s) => this.chart.localToWorld(s.at.clone()));
    this.state = this.encode();
    this.setPowered(false);
  }

  private encode(): number[] {
    return this.s.path.slice();
  }

  get id(): string {
    return this.puzzle.id;
  }

  /** position d'une étoile dans le monde (tests, collisions) */
  starWorld(i: number): THREE.Vector3 {
    return this.starWorldPos[i]!.clone();
  }

  get starCount(): number {
    return this.stars.length;
  }

  /** le tracé en cours (étoiles) */
  get path(): number[] {
    return this.s.path.slice();
  }

  /** à pied : les pierres levées et la pierre de remise à zéro (collisions) */
  obstacles(): { x: number; z: number; r: number }[] {
    if (!this.ground) return [];
    return this.starWorldPos.map((p) => ({ x: p.x, z: p.z, r: 0.5 }));
  }

  setPowered(on: boolean): void {
    this.powered = on;
    this.refresh();
  }

  setDetail(visible: boolean): void {
    if (this.detail.visible !== visible) this.detail.visible = visible;
  }

  setHover(k: number | null): void {
    this.hovered = this.powered && !this.solved ? k : null;
  }

  goalPoints(): { pos: THREE.Vector3; r: number }[] {
    this.chart.updateWorldMatrix(true, false);
    const out: { pos: THREE.Vector3; r: number }[] = [];
    this.puzzle.threads.forEach((th, t) => {
      if (this.s.used[t]! >= th.times) return;
      const mid = this.stars[th.a]!.at.clone().add(this.stars[th.b]!.at).multiplyScalar(0.5);
      mid.z = this.ground ? 0.3 : 0.02;
      out.push({ pos: this.chart.localToWorld(mid), r: this.ground ? 1.4 : this.c * 0.3 });
    });
    return out;
  }

  hint(): number | null {
    if (!this.powered || this.solved || this.failTimer > 0) return null;
    const n = nextAtlas(this.puzzle, this.s);
    if (!n) return null;
    this.hintK = 'star' in n ? n.star : this.s.path[this.s.path.length - 1]!;
    return this.hintK;
  }

  activeHint(): { k: number; reverse: boolean } | null {
    return this.hintK !== null && this.powered && !this.solved ? { k: this.hintK, reverse: false } : null;
  }

  interact(k: number, reverse = false): InteractResult {
    if (!this.powered || this.solved) return 'locked';
    if (this.failTimer > 0) return 'denied';
    if (k === ATLAS_RESET) {
      this.hintK = null;
      if (!this.s.path.length) return 'denied';
      this.applyState([], true);
      return 'ok';
    }
    if (k < 0 || k >= this.stars.length) return 'locked';
    const head = this.s.path[this.s.path.length - 1];
    // clic droit, ou l'étoile où l'on est : un pas en arrière
    if (reverse || k === head) {
      if (!this.s.path.length) return 'denied';
      this.s = rewind(this.puzzle, this.s);
      this.hintK = null;
      this.after(false);
      return 'ok';
    }
    return this.goTo(k);
  }

  private goTo(k: number): InteractResult {
    const why = blocked(this.puzzle, this.s, k);
    if (why !== null) {
      this.stars[k]!.flash = 0.45;
      return 'denied';
    }
    const from = this.s.path[this.s.path.length - 1];
    this.s = step(this.puzzle, this.s, k)!;
    if (from !== undefined) {
      const t = threadBetween(this.puzzle, from, k);
      const l = this.lines.find((ln) => ln.thread === t && ln.lane === this.s.used[t]! - 1);
      if (l) l.flash = 0.5;
    }
    if (this.hintK === k) this.hintK = null;
    this.onTrace?.(this.s.path.length);
    this.after(true);
    return 'ok';
  }

  /** après un pas : fini ? coincé ? */
  private after(forward: boolean): void {
    this.state = this.encode();
    this.refresh();
    if (!forward) return;
    if (isComplete(this.puzzle, this.s)) {
      this.solved = true;
      this.solvedAt = this.time;
      this.hintK = null;
      this.onSolved?.();
    } else if (isStuck(this.puzzle, this.s)) {
      this.failTimer = 1.3;
    }
  }

  /**
   * À pied (le Grand Atlas) : le joueur arrive près d'une pierre voisine, par un fil libre — le fil
   * se trace. Rien tant qu'on n'a pas touché une première pierre. Renvoie ce qui s'est passé.
   */
  walk(px: number, pz: number): InteractResult | null {
    if (!this.ground || !this.powered || this.solved) return null;
    let at = -1;
    for (let i = 0; i < this.starWorldPos.length; i++) {
      const p = this.starWorldPos[i]!;
      if (Math.hypot(p.x - px, p.z - pz) < STAND_R) at = i;
    }
    if (at === this.standing) return null;
    this.standing = at;
    if (at < 0 || this.failTimer > 0 || !this.s.path.length || at === this.s.path[this.s.path.length - 1]) return null;
    // en passant près d'une pierre sans fil vers elle : on se promène, rien de plus
    if (blocked(this.puzzle, this.s, at) === 'none') return null;
    return this.goTo(at);
  }

  /** État = le tracé (les étoiles, dans l'ordre) ; un tracé abîmé repart de rien. */
  applyState(st: number[], instant = true): void {
    void instant;
    this.failTimer = 0;
    this.s = (Array.isArray(st) && replayAtlas(this.puzzle, st)) || startAtlas(this.puzzle);
    this.state = this.encode();
    if (!this.solved && isComplete(this.puzzle, this.s)) {
      this.solved = true;
      this.solvedAt = this.time;
      this.refresh();
      this.onSolved?.();
    }
    this.refresh();
  }

  markSolved(): void {
    this.solved = true;
    this.solvedAt = -100;
    const path = solveAtlas(this.puzzle, 1).path;
    if (path && !isComplete(this.puzzle, this.s)) this.s = replayAtlas(this.puzzle, path)!;
    this.state = this.encode();
    this.refresh();
  }

  /** une copie conforme d'une autre carte (le plan du Grand Atlas) : son tracé, son éclat, ses erreurs */
  mirror(src: AtlasView): void {
    const changed = src.s !== this.s || src.powered !== this.powered || src.solved !== this.solved;
    this.s = src.s;
    this.powered = src.powered;
    this.solved = src.solved;
    this.solvedAt = src.solvedAt;
    this.failTimer = src.failTimer;
    this.hintK = src.hintK;
    if (changed) {
      this.state = this.encode();
      this.refresh();
    }
  }

  solution(): number[] | null {
    return solveAtlas(this.puzzle, 1).path;
  }

  /** couleurs de base : étoiles allumées (du tracé), fils parcourus */
  private refresh(): void {
    const on = new Set(this.s.path);
    this.stars.forEach((st, i) => {
      const lit = on.has(i) || this.solved;
      st.mat.emissive.copy(lit ? (this.puzzle.stars[i]!.order ? st.base : LIT) : st.base);
      st.mat.emissiveIntensity = !this.powered ? 0.05 : lit ? 1.6 : 0.45;
    });
    for (const l of this.lines) {
      const done = this.s.used[l.thread]! > l.lane || this.solved;
      l.mat.color.copy(done ? LIT : DIM).multiplyScalar(this.powered ? (done ? 1.25 : 0.55) : 0.18);
    }
  }

  update(dt: number, time: number): void {
    this.time = time;
    const head = this.s.path[this.s.path.length - 1];
    // coincé : le tracé rougit et clignote, puis se défait
    let blink = false;
    if (this.failTimer > 0) {
      this.failTimer -= dt;
      blink = Math.sin(time * 16) > 0;
      this.rimMat.emissive.set(blink ? '#7a1a12' : '#000000');
      if (this.failTimer <= 0) {
        blink = false;
        this.rimMat.emissive.set('#000000');
        this.onUnravel?.();
        this.applyState([], true);
      }
    }
    // l'étoile visée, si l'on peut y aller : son fil s'éclaire déjà
    const preview = this.hovered !== null && this.hovered < this.stars.length && head !== undefined && this.failTimer <= 0 && blocked(this.puzzle, this.s, this.hovered) === null
      ? threadBetween(this.puzzle, head, this.hovered) : -1;
    for (const l of this.lines) {
      const done = this.s.used[l.thread]! > l.lane || this.solved;
      if (!this.powered) l.mat.color.copy(DIM).multiplyScalar(0.18);
      else if (l.flash > 0) {
        l.flash = Math.max(0, l.flash - dt);
        l.mat.color.copy(LIT).lerp(WHITE, l.flash * 1.6).multiplyScalar(1.25 + l.flash * 2);
      } else if (done) l.mat.color.copy(blink ? RED : LIT).multiplyScalar(1.25);
      else if (l.thread === preview && this.s.used[l.thread] === l.lane) l.mat.color.copy(DIM).lerp(LIT, 0.45 + 0.25 * Math.sin(time * 6)).multiplyScalar(0.9);
      else l.mat.color.copy(DIM).multiplyScalar(0.55);
    }
    // les étoiles : celle où l'on est palpite, l'aide luit, l'interdit rougit
    this.stars.forEach((st, i) => {
      const lit = this.s.path.includes(i) || this.solved;
      let k = !this.powered ? 0.05 : lit ? 1.6 : 0.45;
      const col = lit && !this.puzzle.stars[i]!.order ? LIT : st.base;
      st.mat.emissive.copy(col);
      if (this.powered && i === head && !this.solved) k = 1.8 + 1.4 * pulse(time * 1.6);
      if (this.powered && this.hovered === i && !this.solved) k += 0.8;
      if (this.hintK === i && !this.solved) st.mat.emissive.copy(col).lerp(HINT, 0.6 * pulse(time));
      if (st.flash > 0) {
        st.flash = Math.max(0, st.flash - dt);
        if (Math.sin(time * 30) > 0) st.mat.emissive.copy(RED);
        k = 1.8;
      }
      // résolue : une vague de lumière court le long du tracé
      if (this.solved && this.solvedAt > 0) {
        const idx = this.s.path.indexOf(i);
        const u = time - this.solvedAt - idx * 0.12;
        if (u > 0 && u < 0.6) k += 3 * Math.sin((u / 0.6) * Math.PI);
      }
      st.mat.emissiveIntensity = k;
      if (st.moons) st.moons.rotation.z = time * (0.6 + 0.15 * i);
    });
    // les petites comètes courent dans leur sens
    for (const cm of this.comets) {
      const u = ((time * 0.55 + cm.phase) % 1 + 1) % 1;
      cm.dot.position.lerpVectors(cm.a, cm.b, u);
      (cm.dot.material as THREE.MeshBasicMaterial).opacity = this.powered ? 0.9 * Math.sin(u * Math.PI) : 0;
    }
    // la pierre de remise à zéro
    if (this.hovered === ATLAS_RESET) this.resetMat.emissive.set('#6b5320');
    else this.resetMat.emissive.set('#000000');
  }
}
