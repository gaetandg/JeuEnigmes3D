import * as THREE from 'three';
import { DX, DY, canPush, isSolved, nextSlide, slide, solveSlide, startSlide } from '../core/slide/index.ts';
import type { SlideDir, SlidePuzzle, SlideState } from '../core/slide/index.ts';
import { heightAt } from '../world/terrain.ts';
import { stoneMaterial } from '../world/props.ts';
import type { InteractResult, PuzzleView } from './puzzleView.ts';
import { pulse } from './hints.ts';
import { mergeMeshes } from './merge.ts';

export interface SlidePlacement {
  x: number;
  z: number;
  yaw: number;
  /** taille d'une case (m) */
  cell: number;
  /**
   * « table » : un plateau sur un socle, on choisit une pierre puis sa direction ; « lac » : le
   * Grand Lac, à même la glace, de gros blocs qu'on pousse à pied (vers l'opposé de là où l'on est)
   */
  kind?: 'table' | 'lake';
  /** hauteur de la glace (le lac) */
  y?: number;
}

/** une flèche : 100 + direction ; la pierre de remise à zéro */
export const SLIDE_ARROW = 100;
export const SLIDE_RESET = 99;
const STONE_COLORS = ['#e8b93a', '#8f9aa6', '#6f7f95', '#a39587', '#7e8a74'];
/** cases par seconde, en glissant */
const SPEED = 9;

/** La dalle de glace vue de dessus : un quadrillage à peine marqué, les trous, l'anneau. */
function iceTexture(p: SlidePuzzle): THREE.Texture {
  const px = 64;
  const c = document.createElement('canvas');
  c.width = p.width * px;
  c.height = p.height * px;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9eef7';
  g.fillRect(0, 0, c.width, c.height);
  // des reflets, des bulles prises dans la glace
  for (let i = 0; i < p.width * p.height * 3; i++) {
    g.fillStyle = `rgba(255,255,255,${0.15 + 0.25 * ((i * 37) % 7) / 7})`;
    g.beginPath();
    g.arc((i * 97) % c.width, (i * 61) % c.height, 1 + ((i * 13) % 3), 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(120,160,190,0.35)';
  g.lineWidth = 2;
  for (let x = 1; x < p.width; x++) {
    g.beginPath();
    g.moveTo(x * px, 0);
    g.lineTo(x * px, c.height);
    g.stroke();
  }
  for (let y = 1; y < p.height; y++) {
    g.beginPath();
    g.moveTo(0, y * px);
    g.lineTo(c.width, y * px);
    g.stroke();
  }
  p.cells.forEach((cell, i) => {
    const cx = (i % p.width) * px + px / 2;
    const cy = Math.floor(i / p.width) * px + px / 2;
    if (cell.kind === 'hole') {
      // de l'eau sombre, un bord de glace cassée
      g.fillStyle = '#1d3a52';
      g.beginPath();
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        const r = px * (0.36 + 0.06 * Math.sin(k * 2.3));
        g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = '#f4fbff';
      g.lineWidth = 3;
      g.stroke();
    } else if (cell.kind === 'target') {
      g.strokeStyle = '#d9a93a';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(cx, cy, px * 0.34, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, px * 0.2, 0, Math.PI * 2);
      g.stroke();
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Une case de glace fêlée : des fissures (intacte), ou un trou d'eau (brisée). */
function crackTexture(broken: boolean): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  if (broken) {
    g.fillStyle = '#1d3a52';
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const r = 26 + 5 * Math.sin(k * 3.1);
      g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = '#f4fbff';
    g.lineWidth = 2;
    g.stroke();
  } else {
    g.strokeStyle = 'rgba(70,110,140,0.85)';
    g.lineWidth = 2.2;
    const lines = [[32, 32, 4, 10], [32, 32, 60, 18], [32, 32, 50, 60], [32, 32, 8, 50], [18, 22, 26, 2], [44, 44, 62, 40]];
    for (const [a, b, cx, cy] of lines) {
      g.beginPath();
      g.moveTo(a!, b!);
      g.lineTo((a! + cx!) / 2 + 3, (b! + cy!) / 2 - 2);
      g.lineTo(cx!, cy!);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Anim {
  stone: number;
  path: number[];
  t: number;
  fell: boolean;
  next: SlideState;
}

/**
 * Table de glisse (le Lac de Givre). On choisit une pierre (elle se soulève, quatre flèches
 * paraissent autour d'elle), puis une flèche : elle glisse tout droit jusqu'à buter. Déflecteurs,
 * trous d'eau, glace fêlée. La pierre dorée doit s'arrêter sur l'anneau.
 */
export class SlideView implements PuzzleView {
  readonly group = new THREE.Group();
  readonly pickables: THREE.Mesh[] = [];
  readonly reach: number;
  /** le regard du joueur (le Grand Lac : on pousse depuis là où l'on se tient) */
  static viewer: THREE.Camera | null = null;
  /** le Grand Lac : à pied, sans socle */
  readonly lake: boolean;
  /** l'aide, à pied : où se tenir pour pousser */
  private standMark: THREE.Mesh | null = null;
  state: number[] = [];
  solved = false;
  powered = false;
  onSolved: (() => void) | null = null;
  /** une pierre part : durée de la glissade (son) */
  onSlide: ((dur: number) => void) | null = null;
  /** elle s'arrête (son) */
  onStop: (() => void) | null = null;
  /** la glace cède (son) */
  onCrack: (() => void) | null = null;
  /** elle tombe à l'eau (son) */
  onSplash: (() => void) | null = null;

  private s: SlideState;
  private board = new THREE.Group();
  private detail = new THREE.Group();
  private stones: { mesh: THREE.Group; mat: THREE.MeshStandardMaterial; pick: THREE.Mesh }[] = [];
  private arrows: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; pick: THREE.Mesh }[] = [];
  private trail: THREE.Mesh[] = [];
  private trailMat = new THREE.MeshBasicMaterial({ color: '#bff3ff', transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false });
  /** la trace montrée : pour quelle direction et quel état */
  private trailKey = '';
  private cracks: { mesh: THREE.Mesh; intact: THREE.Texture; broken: THREE.Texture }[] = [];
  private frameMat: THREE.MeshStandardMaterial;
  private resetMat: THREE.MeshStandardMaterial;
  private selected: number | null = null;
  private hovered: number | null = null;
  private hintK: number | null = null;
  /** l'aide montre la glissade : une pierre fantôme parcourt le chemin, en boucle */
  private ghost: { mesh: THREE.Mesh; path: number[]; t0: number } | null = null;
  private ghostMat = new THREE.MeshBasicMaterial({ color: '#bff3ff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  private anim: Anim | null = null;
  private failTimer = 0;
  private time = 0;
  private solvedAt = -1;
  private c: number;
  private topY = 0.95;

  constructor(readonly puzzle: SlidePuzzle, readonly place: SlidePlacement) {
    const c = (this.c = place.cell);
    this.lake = place.kind === 'lake';
    this.reach = this.lake ? 7 : 3.8;
    this.s = startSlide(puzzle);
    this.state = this.encode();
    const W = puzzle.width * c;
    const D = puzzle.height * c;
    this.group.name = `glisse ${puzzle.id}`;
    this.group.position.set(place.x, place.y ?? heightAt(place.x, place.z), place.z);
    this.group.rotation.y = place.yaw;
    const stone = stoneMaterial('#b9c3cc');
    this.frameMat = new THREE.MeshStandardMaterial({ color: '#7d8a96', roughness: 0.55, metalness: 0.2, emissive: '#000000' });
    if (this.lake) {
      // à même la glace : un liseré de givre autour de l'aire de jeu (il rougit, il dore)
      this.topY = 0.04;
      const rim = new THREE.Mesh(new THREE.RingGeometry(Math.max(W, D) * 0.72, Math.max(W, D) * 0.75, 48), this.frameMat);
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.01;
      this.group.add(rim);
    } else {
      // le socle : un bloc de pierre enneigé
      const leg = new THREE.Mesh(new THREE.BoxGeometry(W * 0.45, this.topY - 0.06, D * 0.45), stone);
      leg.position.y = (this.topY - 0.06) / 2;
      leg.castShadow = leg.receiveShadow = true;
      this.group.add(leg);
      const snowCap = new THREE.Mesh(new THREE.BoxGeometry(W * 0.5, 0.06, D * 0.5), new THREE.MeshStandardMaterial({ color: '#f4f8fb', roughness: 0.9 }));
      snowCap.position.y = 0.04;
      this.group.add(snowCap);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(W + c * 0.5, c * 0.25, D + c * 0.5), this.frameMat);
      frame.position.y = -c * 0.13;
      frame.castShadow = frame.receiveShadow = true;
      this.board.add(frame);
    }
    this.board.position.y = this.topY;
    this.group.add(this.board);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: iceTexture(puzzle), roughness: 0.15, metalness: 0.05, transparent: this.lake, opacity: this.lake ? 0.6 : 1 }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.002;
    top.receiveShadow = true;
    this.board.add(top);
    // piliers de glace (un maillage), déflecteurs (des lames de glace en biais)
    const iceMat = new THREE.MeshStandardMaterial({ color: '#bfe6f7', roughness: 0.1, metalness: 0.1, emissive: '#3a7a9a', emissiveIntensity: 0.15, flatShading: true });
    const pillars: THREE.Mesh[] = [];
    const blades: THREE.Mesh[] = [];
    const pillarGeo = new THREE.CylinderGeometry(c * 0.36, c * 0.42, c * 0.7, 6);
    const bladeGeo = new THREE.BoxGeometry(c * 1.25, c * 0.42, c * 0.12);
    puzzle.cells.forEach((cell, i) => {
      const x = i % puzzle.width;
      const y = Math.floor(i / puzzle.width);
      if (cell.kind === 'pillar') {
        const m = new THREE.Mesh(pillarGeo, iceMat);
        m.position.copy(this.cellPos(x, y, c * 0.35));
        m.rotation.y = (i * 1.3) % Math.PI;
        pillars.push(m);
      } else if (cell.kind === 'deflector') {
        const m = new THREE.Mesh(bladeGeo, iceMat);
        m.position.copy(this.cellPos(x, y, c * 0.21));
        // « / » relie le coin proche gauche au coin lointain droit (la rangée 0 est au fond)
        m.rotation.y = cell.d === '/' ? Math.PI / 4 : -Math.PI / 4;
        blades.push(m);
      } else if (cell.kind === 'crack') {
        const intact = crackTexture(false);
        const broken = crackTexture(true);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(c * 0.96, c * 0.96), new THREE.MeshBasicMaterial({ map: intact, transparent: true, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.copy(this.cellPos(x, y, 0.004));
        this.board.add(m);
        this.cracks.push({ mesh: m, intact, broken });
      }
    });
    if (pillars.length) mergeMeshes(pillars, this.board, iceMat).castShadow = true;
    if (blades.length) mergeMeshes(blades, this.board, iceMat).castShadow = true;
    // les pierres : la dorée, puis les autres (des palets de granit poli)
    this.board.add(this.detail);
    const body = this.lake ? new THREE.BoxGeometry(c * 0.78, c * 0.62, c * 0.78) : new THREE.CylinderGeometry(c * 0.34, c * 0.37, c * 0.24, 20);
    const knob = this.lake ? new THREE.BoxGeometry(c * 0.5, c * 0.08, c * 0.5) : new THREE.SphereGeometry(c * 0.11, 12, 8);
    puzzle.start.forEach((_, i) => {
      const mat = new THREE.MeshStandardMaterial({ color: STONE_COLORS[Math.min(i, STONE_COLORS.length - 1)], roughness: i === 0 ? 0.25 : 0.45, metalness: i === 0 ? 0.6 : 0.1, emissive: '#000000' });
      const g = new THREE.Group();
      const b = new THREE.Mesh(body, mat);
      b.position.y = this.lake ? c * 0.31 : c * 0.12;
      b.castShadow = true;
      const k = new THREE.Mesh(knob, mat);
      k.position.y = this.lake ? c * 0.66 : c * 0.26;
      g.add(b, k);
      this.detail.add(g);
      const pick = this.lake
        ? new THREE.Mesh(new THREE.BoxGeometry(c * 0.84, c * 0.72, c * 0.84), new THREE.MeshBasicMaterial({ visible: false }))
        : new THREE.Mesh(new THREE.CylinderGeometry(c * 0.46, c * 0.46, c * 0.6, 8), new THREE.MeshBasicMaterial({ visible: false }));
      pick.position.y = this.lake ? c * 0.34 : c * 0.2;
      pick.userData = { panel: this, k: i, aim: new THREE.Vector3(0, this.lake ? c * 0.1 : c * 0.15, 0) };
      g.add(pick);
      this.pickables.push(pick);
      this.stones.push({ mesh: g, mat, pick });
    });
    // les quatre flèches autour de la pierre choisie
    const arrowGeo = new THREE.ConeGeometry(c * 0.22, c * 0.38, 3);
    arrowGeo.rotateX(Math.PI / 2);
    for (let d = 0; d < 4; d++) {
      const mat = new THREE.MeshStandardMaterial({ color: '#9fe8ff', emissive: '#2a8fb0', emissiveIntensity: 0.6, transparent: true, opacity: 0.9 });
      const m = new THREE.Mesh(arrowGeo, mat);
      m.rotation.y = Math.atan2(-DX[d], -DY[d]) + Math.PI;
      m.visible = false;
      this.board.add(m);
      // sa zone à viser : tout un quart du plateau, de la pierre vers deux coins (on vise large)
      const zone = new THREE.BufferGeometry();
      zone.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      const pick = new THREE.Mesh(zone, new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
      pick.userData = { panel: this, k: SLIDE_ARROW + d };
      pick.visible = false;
      pick.frustumCulled = false;
      this.board.add(pick);
      this.arrows.push({ mesh: m, mat, pick });
    }
    // la trace de la glissade, quand on vise une direction : des points lumineux sur la glace
    const dotGeo = new THREE.CircleGeometry(c * 0.1, 12).rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const dot = new THREE.Mesh(dotGeo, this.trailMat);
      dot.visible = false;
      dot.renderOrder = 4;
      this.board.add(dot);
      this.trail.push(dot);
    }
    // la pierre de remise à zéro, au coin proche droit
    this.resetMat = new THREE.MeshStandardMaterial({ color: '#7a8590', roughness: 0.6, emissive: '#000000' });
    const reset = new THREE.Mesh(new THREE.CylinderGeometry(c * 0.35, c * 0.4, c * 0.3, 10), this.resetMat);
    reset.position.set(W / 2 + c * 0.6, c * 0.1, D / 2 + c * 0.6);
    this.board.add(reset);
    const rp = new THREE.Mesh(new THREE.BoxGeometry(c, c, c), new THREE.MeshBasicMaterial({ visible: false }));
    rp.position.copy(reset.position);
    rp.userData = { panel: this, k: SLIDE_RESET };
    this.board.add(rp);
    this.pickables.push(rp);
    if (this.lake) {
      // l'aide, à pied : un anneau sur la glace, là où se tenir pour pousser
      const mark = new THREE.Mesh(new THREE.RingGeometry(c * 0.22, c * 0.36, 32).rotateX(-Math.PI / 2), this.ghostMat);
      mark.visible = false;
      mark.renderOrder = 5;
      this.board.add(mark);
      this.standMark = mark;
    }
    this.placeStones();
    this.setPowered(false);
  }

  /**
   * Le Grand Lac : on pousse un bloc droit devant soi, vers l'opposé de là où l'on se tient (l'axe
   * le plus franc). null : personne pour pousser.
   */
  pushDir(k: number): SlideDir | null {
    const v = SlideView.viewer;
    if (!v || k < 0 || k >= this.stones.length) return null;
    this.board.updateWorldMatrix(true, false);
    const eye = this.board.worldToLocal(v.getWorldPosition(new THREE.Vector3()));
    const at = this.posOf(this.s.pos[k]!);
    const dx = at.x - eye.x;
    const dz = at.z - eye.z;
    if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 1 : 3;
    return dz > 0 ? 2 : 0;
  }

  /** Grand Lac : la position (monde) du bloc i, glissade comprise (pour les collisions). */
  stoneWorld(i: number, out: THREE.Vector3): THREE.Vector3 {
    this.board.updateWorldMatrix(true, false);
    return this.board.localToWorld(out.copy(this.stones[i]!.mesh.position));
  }

  get stoneCount(): number {
    return this.stones.length;
  }

  /** la case sous un point du monde (−1 : hors du plateau) */
  cellAt(x: number, z: number): number {
    this.board.updateWorldMatrix(true, false);
    const p = this.board.worldToLocal(new THREE.Vector3(x, this.group.position.y, z));
    const { width: w, height: h } = this.puzzle;
    const cx = Math.floor(p.x / this.c + w / 2);
    const cy = Math.floor(p.z / this.c + h / 2);
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return -1;
    return cy * w + cx;
  }

  /** Grand Lac : de l'eau sous ce point (un trou, ou une glace fêlée qui a cédé) ? Le cœur de la case. */
  waterAt(x: number, z: number): boolean {
    const i = this.cellAt(x, z);
    if (i < 0) return false;
    const p = this.board.worldToLocal(new THREE.Vector3(x, this.group.position.y, z));
    const fx = p.x / this.c + this.puzzle.width / 2;
    const fz = p.z / this.c + this.puzzle.height / 2;
    if (Math.abs(fx - Math.floor(fx) - 0.5) > 0.36 || Math.abs(fz - Math.floor(fz) - 0.5) > 0.36) return false;
    if (this.puzzle.cells[i]!.kind === 'hole') return true;
    const ci = this.puzzle.cracks.indexOf(i);
    return ci >= 0 && (this.s.broken & (1 << ci)) !== 0;
  }

  /** Grand Lac : les obstacles fixes (monde) : piliers (cercles) et lames (segments). */
  obstacles(): { circles: { x: number; z: number; r: number }[]; segments: { ax: number; az: number; bx: number; bz: number }[] } {
    this.board.updateWorldMatrix(true, false);
    const circles: { x: number; z: number; r: number }[] = [];
    const segments: { ax: number; az: number; bx: number; bz: number }[] = [];
    const w = this.puzzle.width;
    this.puzzle.cells.forEach((cell, i) => {
      const at = this.cellPos(i % w, Math.floor(i / w), 0);
      if (cell.kind === 'pillar') {
        const p = this.board.localToWorld(at.clone());
        circles.push({ x: p.x, z: p.z, r: this.c * 0.4 });
      } else if (cell.kind === 'deflector') {
        const t = cell.d === '/' ? Math.PI / 4 : -Math.PI / 4;
        const ex = Math.cos(t) * this.c * 0.62;
        const ez = -Math.sin(t) * this.c * 0.62;
        const a = this.board.localToWorld(new THREE.Vector3(at.x - ex, 0, at.z - ez));
        const b = this.board.localToWorld(new THREE.Vector3(at.x + ex, 0, at.z + ez));
        segments.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z });
      }
    });
    return { circles, segments };
  }

  /** Lance une pierre (déjà vérifié : elle peut partir). */
  private launch(stone: number, dir: SlideDir): InteractResult {
    const r = slide(this.puzzle, this.s, stone, dir);
    if (!r) return 'denied';
    this.hintK = null;
    this.clearGhost();
    this.anim = { stone, path: r.path, t: 0, fell: r.fell, next: r.state };
    this.selected = null;
    this.placeArrows();
    this.onSlide?.((r.path.length - 1) / SPEED);
    return 'ok';
  }

  get id(): string {
    return this.puzzle.id;
  }

  /** centre d'une case (repère du plateau) ; la rangée 0 est au fond */
  private cellPos(x: number, y: number, h: number): THREE.Vector3 {
    const { width: w, height: hh } = this.puzzle;
    return new THREE.Vector3((x + 0.5 - w / 2) * this.c, h, (y + 0.5 - hh / 2) * this.c);
  }

  private posOf(i: number, h = 0): THREE.Vector3 {
    return this.cellPos(i % this.puzzle.width, Math.floor(i / this.puzzle.width), h);
  }

  private encode(): number[] {
    return [...this.s.pos, this.s.broken];
  }

  private placeStones(): void {
    this.s.pos.forEach((at, i) => {
      this.stones[i]!.mesh.position.copy(this.posOf(at, this.selected === i ? this.c * 0.12 : 0));
      this.stones[i]!.mesh.visible = true;
      this.stones[i]!.mesh.scale.setScalar(1);
    });
    this.cracks.forEach((cr, k) => {
      const mat = cr.mesh.material as THREE.MeshBasicMaterial;
      const tex = this.s.broken & (1 << k) ? cr.broken : cr.intact;
      if (mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }
    });
    this.placeArrows();
  }

  /**
   * Les flèches autour de la pierre choisie (seulement là où elle peut aller), et leurs zones : le
   * plateau partagé en quatre par les diagonales qui partent de la pierre vers les coins ; viser
   * n'importe où dans un quart l'envoie de ce côté.
   */
  private placeArrows(): void {
    const sel = this.selected;
    const { width: w, height: h } = this.puzzle;
    const X = (w / 2) * this.c + this.c * 0.6;
    const Z = (h / 2) * this.c + this.c * 0.6;
    // les coins, dans l'ordre : fond-gauche, fond-droit, devant-droit, devant-gauche
    const corners = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]] as const;
    this.arrows.forEach((a, d) => {
      const can = sel !== null && !this.anim && !this.solved && slide(this.puzzle, this.s, sel, d as SlideDir) !== null;
      a.mesh.visible = a.pick.visible = can;
      if (!can) return;
      const center = this.posOf(this.s.pos[sel]!);
      const at = center.clone().setY(this.c * 0.18);
      at.x += DX[d] * this.c * 0.62;
      at.z += DY[d] * this.c * 0.62;
      a.mesh.position.copy(at);
      // nord : les deux coins du fond ; est : ceux de droite ; sud : ceux de devant ; ouest : de gauche
      const [p, q] = [corners[d]!, corners[(d + 1) % 4]!];
      const pos = a.pick.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, center.x, 0.012, center.z);
      pos.setXYZ(1, p[0], 0.012, p[1]);
      pos.setXYZ(2, q[0], 0.012, q[1]);
      pos.needsUpdate = true;
      a.pick.geometry.computeBoundingSphere();
      a.pick.geometry.computeBoundingBox();
      // (pour viser la zone : le milieu du triangle)
      a.pick.userData.aim = new THREE.Vector3((center.x + p[0] + q[0]) / 3, 0.012, (center.z + p[1] + q[1]) / 3);
    });
    // les flèches ne se visent que lorsqu'elles se voient
    for (const a of this.arrows) {
      const i = this.pickables.indexOf(a.pick);
      if (a.pick.visible && i < 0) this.pickables.push(a.pick);
      if (!a.pick.visible && i >= 0) this.pickables.splice(i, 1);
    }
  }

  setPowered(on: boolean): void {
    this.powered = on;
    this.stones.forEach((st, i) => st.mat.color.set(on ? STONE_COLORS[Math.min(i, STONE_COLORS.length - 1)]! : '#6f747a'));
  }

  setDetail(visible: boolean): void {
    if (this.detail.visible !== visible) this.detail.visible = visible;
  }

  setHover(k: number | null): void {
    this.hovered = this.powered && !this.solved ? k : null;
  }

  goalPoints(): { pos: THREE.Vector3; r: number }[] {
    this.board.updateWorldMatrix(true, false);
    const t = this.puzzle.cells.findIndex((cell) => cell.kind === 'target');
    return [{ pos: this.board.localToWorld(this.posOf(t, this.c * 0.05)), r: this.c * 0.6 }];
  }

  hint(): number | null {
    if (!this.powered || this.solved || this.anim || this.failTimer > 0) return null;
    const m = nextSlide(this.puzzle, this.s);
    if (!m) {
      this.hintK = SLIDE_RESET;
      this.ghost = null;
      return this.hintK;
    }
    // d'abord la bonne pierre, puis la bonne flèche (à pied : le bon bloc, et où se tenir)
    this.hintK = this.lake ? m.stone : this.selected === m.stone ? SLIDE_ARROW + m.dir : m.stone;
    const r = slide(this.puzzle, this.s, m.stone, m.dir);
    if (r && (!this.ghost || this.ghost.path.join() !== r.path.join())) this.showGhost(r.path);
    if (this.standMark) {
      const at = this.s.pos[m.stone]!;
      const w = this.puzzle.width;
      this.standMark.position.copy(this.cellPos((at % w) - DX[m.dir], Math.floor(at / w) - DY[m.dir], 0.03));
    }
    return this.hintK;
  }

  /** En visant une direction : la trace de la glissade, des points lumineux sur la glace. */
  private showTrail(time: number): void {
    const k = this.hovered;
    // à pied : viser un bloc montre où il partirait si on le poussait d'ici (rien si on ne peut pas)
    let stone = this.selected;
    let dir: SlideDir | null = k !== null && k >= SLIDE_ARROW && k < SLIDE_ARROW + 4 ? ((k - SLIDE_ARROW) as SlideDir) : null;
    if (this.lake && k !== null && k < this.stones.length) {
      stone = k;
      dir = this.pushDir(k);
      if (dir !== null && !canPush(this.puzzle, this.s, k, dir)) dir = null;
    }
    const on = dir !== null && stone !== null && !this.anim && !this.solved && this.failTimer <= 0;
    const key = on ? `${dir}|${stone}|${this.state.join(',')}` : '';
    if (key !== this.trailKey) {
      this.trailKey = key;
      for (const d of this.trail) d.visible = false;
      if (on) {
        const r = slide(this.puzzle, this.s, stone!, dir!);
        if (r) {
          r.path.slice(1).forEach((cell, i) => {
            const dot = this.trail[i];
            if (!dot) return;
            dot.position.copy(this.posOf(cell, 0.006));
            dot.visible = true;
          });
          // tombée à l'eau : la trace finit en rouge
          this.trailMat.color.set(r.fell ? '#ff8a7a' : '#bff3ff');
        }
      }
    }
    if (on) this.trailMat.opacity = 0.45 + 0.3 * Math.sin(time * 5);
  }

  /** La pierre fantôme : la glissade à faire, en boucle. */
  private showGhost(path: number[]): void {
    if (!this.ghost) {
      const geo = this.lake ? new THREE.BoxGeometry(this.c * 0.78, this.c * 0.62, this.c * 0.78) : new THREE.CylinderGeometry(this.c * 0.34, this.c * 0.37, this.c * 0.24, 20);
      const mesh = new THREE.Mesh(geo, this.ghostMat);
      mesh.renderOrder = 5;
      this.board.add(mesh);
      this.ghost = { mesh, path, t0: this.time };
    } else {
      this.ghost.path = path;
      this.ghost.t0 = this.time;
    }
  }

  private clearGhost(): void {
    if (!this.ghost) return;
    this.board.remove(this.ghost.mesh);
    this.ghost.mesh.geometry.dispose();
    this.ghost = null;
  }

  /** tests : la glissade fantôme de l'aide est-elle montrée ? */
  ghostShown(): boolean {
    return !!this.ghost;
  }

  activeHint(): { k: number; reverse: boolean } | null {
    return this.hintK !== null && this.powered && !this.solved ? { k: this.hintK, reverse: false } : null;
  }

  interact(k: number, reverse = false): InteractResult {
    if (!this.powered || this.solved) return 'locked';
    if (this.anim || this.failTimer > 0) return 'denied';
    if (k === SLIDE_RESET) {
      this.hintK = null;
      this.selected = null;
      if (this.s.pos.every((p, i) => p === this.puzzle.start[i]) && this.s.broken === 0) return 'denied';
      this.applyState([], true);
      return 'ok';
    }
    if (this.lake) {
      // à pied : le bloc part droit devant soi, s'il y a de quoi se tenir derrière lui
      if (reverse) return 'denied';
      if (k < 0 || k >= this.stones.length) return 'locked';
      const dir = this.pushDir(k);
      if (dir === null || !canPush(this.puzzle, this.s, k, dir)) return 'denied';
      return this.launch(k, dir);
    }
    // clic droit : on repose la pierre choisie
    if (reverse) {
      if (this.selected === null) return 'denied';
      this.selected = null;
      this.placeStones();
      return 'ok';
    }
    if (k >= SLIDE_ARROW && k < SLIDE_ARROW + 4) {
      if (this.selected === null) return 'denied';
      return this.launch(this.selected, (k - SLIDE_ARROW) as SlideDir);
    }
    if (k < 0 || k >= this.stones.length) return 'locked';
    // choisir une pierre (ou la reposer en la recliquant)
    this.selected = this.selected === k ? null : k;
    if (this.hintK === k) this.hintK = null;
    this.placeStones();
    return 'ok';
  }

  /** État = [case de chaque pierre…, glaces brisées] ; un état abîmé repart du départ (une pierre
   *  posée sur une lame, d'une ancienne sauvegarde, aussi). */
  applyState(st: number[], instant = true): void {
    void instant;
    this.anim = null;
    this.failTimer = 0;
    this.selected = null;
    this.clearGhost();
    const p = this.puzzle;
    const n = p.start.length;
    let s = startSlide(p);
    if (Array.isArray(st) && st.length === n + 1 && st.every((v) => Number.isInteger(v))) {
      const pos = st.slice(0, n);
      const broken = st[n]!;
      const ok = new Set(pos).size === n && pos.every((i) => i >= 0 && i < p.cells.length && ['ice', 'target', 'crack'].includes(p.cells[i]!.kind)) && broken >= 0 && broken < 1 << p.cracks.length;
      if (ok) s = { pos, broken };
    }
    this.s = s;
    this.state = this.encode();
    this.placeStones();
    if (!this.solved && isSolved(p, s)) {
      this.solved = true;
      this.solvedAt = this.time;
      this.onSolved?.();
    }
  }

  markSolved(): void {
    this.solved = true;
    this.solvedAt = -100;
    this.selected = null;
    this.placeArrows();
  }

  solution(): number[] | null {
    const r = solveSlide(this.puzzle);
    if (!r.path) return null;
    let s = startSlide(this.puzzle);
    for (const m of r.path) s = slide(this.puzzle, s, m.stone, m.dir)!.state;
    return [...s.pos, s.broken];
  }

  update(dt: number, time: number): void {
    this.time = time;
    if (this.anim) {
      const a = this.anim;
      const steps = a.path.length - 1;
      a.t += dt;
      const u = Math.min(steps, a.t * SPEED);
      const j = Math.min(steps - 1, Math.floor(u));
      const f = u - j;
      const p0 = this.posOf(a.path[j]!);
      const p1 = this.posOf(a.path[j + 1]!);
      const m = this.stones[a.stone]!.mesh;
      m.position.lerpVectors(p0, p1, f);
      if (!this.lake) m.rotation.y += dt * 4;
      // la glace fêlée cède derrière elle
      for (let q = 1; q <= j; q++) {
        const ci = this.puzzle.cracks.indexOf(a.path[q - 1]!);
        if (ci >= 0 && !(this.s.broken & (1 << ci))) {
          this.s = { ...this.s, broken: this.s.broken | (1 << ci) };
          const cr = this.cracks[ci]!;
          (cr.mesh.material as THREE.MeshBasicMaterial).map = cr.broken;
          (cr.mesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
          this.onCrack?.();
        }
      }
      if (u >= steps) {
        this.anim = null;
        if (a.fell) {
          // à l'eau : elle s'enfonce, la table rougit, tout revient au départ
          m.position.y = -this.c * 0.3;
          m.scale.setScalar(0.6);
          this.failTimer = 1.1;
          this.onSplash?.();
        } else {
          this.s = a.next;
          this.state = this.encode();
          this.placeStones();
          this.onStop?.();
          if (isSolved(this.puzzle, this.s)) {
            this.solved = true;
            this.solvedAt = time;
            this.placeArrows();
            this.onSolved?.();
          }
        }
      }
    }
    if (this.failTimer > 0) {
      this.failTimer -= dt;
      this.frameMat.emissive.set(Math.sin(time * 14) > 0 ? '#7a1a12' : '#000000');
      if (this.failTimer <= 0) {
        this.frameMat.emissive.set('#000000');
        this.applyState([], true);
      }
    }
    // la pierre choisie flotte un peu ; survol et aide
    this.stones.forEach((st, i) => {
      if (this.selected === i && !this.anim) st.mesh.position.y = this.c * (0.12 + 0.03 * Math.sin(time * 4));
      if (this.hovered === i || this.selected === i) st.mat.emissive.set('#5a4620');
      else if (this.hintK === i && !this.solved) st.mat.emissive.set('#2a8fb0').multiplyScalar(0.8 * pulse(time));
      else st.mat.emissive.set('#000000');
    });
    this.arrows.forEach((a, d) => {
      const k = SLIDE_ARROW + d;
      a.mat.emissiveIntensity = this.hovered === k ? 1.4 : this.hintK === k ? 0.6 + 0.8 * pulse(time) : 0.5;
    });
    this.showTrail(time);
    if (this.hovered === SLIDE_RESET) this.resetMat.emissive.set('#6b5320');
    else if (this.hintK === SLIDE_RESET && !this.solved) this.resetMat.emissive.set('#2a8fb0').multiplyScalar(pulse(time));
    else this.resetMat.emissive.set('#000000');
    if (this.standMark) this.standMark.visible = !!this.ghost;
    // la glissade fantôme (aide)
    if (this.ghost) {
      const g = this.ghost;
      const steps = g.path.length - 1;
      const PERIOD = steps / SPEED + 1.4;
      const t = ((time - g.t0) % PERIOD + PERIOD) % PERIOD;
      const u = Math.min(steps, Math.max(0, t - 0.4) * SPEED);
      const j = Math.min(steps - 1, Math.floor(u));
      const gy = this.c * (this.lake ? 0.31 : 0.13);
      g.mesh.position.lerpVectors(this.posOf(g.path[j]!, gy), this.posOf(g.path[j + 1]!, gy), u - j);
      this.ghostMat.opacity = 0.55 * Math.min(1, t / 0.3) * Math.min(1, Math.max(0, (PERIOD - t) / 0.4));
      if (this.solved || this.anim) this.clearGhost();
    }
    if (this.solved) {
      const flash = this.solvedAt < 0 ? 0 : Math.max(0, 1 - (time - this.solvedAt) / 1.5);
      this.frameMat.emissive.set('#ffc23d').multiplyScalar(0.25 + 0.6 * flash);
    }
  }
}
