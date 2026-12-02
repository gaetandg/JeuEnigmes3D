import * as THREE from 'three';
import {
  applyFold, checkFold, initialFoldState, isLegal, legalFolds, litCells, solveFold,
} from '../core/fold/index.ts';
import type { Fold, FoldCellDef, FoldPuzzle, FoldState, Mark } from '../core/fold/index.ts';
import { heightAt } from '../world/terrain.ts';
import { stoneMaterial } from '../world/props.ts';
import type { GestureHint, InteractResult, PuzzleView } from './puzzleView.ts';
import { pulse } from './hints.ts';
import { EASEL_TILT } from '../world/puzzleColliders.ts';

/** Placement d'une feuille : sur un pupitre (panneau) ou à plat sur une estrade (paysage). */
export interface FoldPlacement {
  x: number;
  z: number;
  yaw: number;
  /** taille d'une case (m) */
  cell: number;
  /** pupitre incliné ou estrade */
  kind: 'desk' | 'easel';
}

const PAPER_FRONT = '#fbe9c6';
const PAPER_BACK = '#b9d2ea';
const DOT_COLORS: Record<string, string> = { R: '#e5483b', B: '#3b6fe5', G: '#3bb35a', Y: '#f2b51d' };

// ── textures des faces (mises en cache) ────────────────────────────────────
const texCache = new Map<string, THREE.Texture>();

function faceTexture(face: 'front' | 'back', mark: Mark, hole: boolean): THREE.Texture {
  const key = `${face}|${JSON.stringify(mark)}|${hole}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = face === 'front' ? PAPER_FRONT : PAPER_BACK;
  g.fillRect(0, 0, S, S);
  // fibres du papier
  g.globalAlpha = 0.08;
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = i % 2 ? '#8a7a5a' : '#ffffff';
    g.beginPath();
    const y = (i * 37) % S;
    g.moveTo(0, y);
    g.lineTo(S, (y + 19) % S);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.strokeStyle = face === 'front' ? '#d9ccb0' : '#aebfcc';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, S - 3, S - 3);
  if (hole) {
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.arc(S / 2, S / 2, S * 0.3, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#c9952e';
    g.lineWidth = 9;
    g.beginPath();
    g.arc(S / 2, S / 2, S * 0.3 + 3, 0, Math.PI * 2);
    g.stroke();
  } else if (mark.kind === 'dot') {
    g.fillStyle = DOT_COLORS[mark.color]!;
    g.beginPath();
    g.arc(S / 2, S / 2, S * 0.22, 0, Math.PI * 2);
    g.fill();
  } else if (mark.kind === 'stain') {
    g.fillStyle = '#1d1a22';
    g.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = S * (0.2 + 0.08 * Math.sin(i * 2.7) + 0.05 * Math.cos(i * 5.1));
      const x = S / 2 + Math.cos(a) * r;
      const y = S / 2 + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.fill();
    g.beginPath();
    g.arc(S * 0.78, S * 0.3, S * 0.05, 0, Math.PI * 2);
    g.fill();
  } else if (mark.kind === 'star') {
    g.fillStyle = '#f2b51d';
    g.strokeStyle = '#a8740b';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? S * 0.3 : S * 0.13;
      const x = S / 2 + Math.cos(a) * r;
      const y = S / 2 + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

/** Case de papier : une face avant (groupe 0, vers le haut) et une face arrière (groupe 1). */
function sheetGeometry(size: number, thick: number): THREE.BufferGeometry {
  const h = size / 2;
  const y = thick / 2;
  const pos = [
    // avant (+y)
    -h, y, -h, -h, y, h, h, y, h, h, y, -h,
    // arrière (-y)
    -h, -y, -h, h, -y, -h, h, -y, h, -h, -y, h,
  ];
  const nor = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0];
  // la face arrière est vue « à l'envers » : on miroite ses coordonnées de texture
  const uv = [0, 1, 0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  g.addGroup(0, 6, 0);
  g.addGroup(6, 6, 1);
  return g;
}

/** Table lumineuse du pochoir : cases à éclairer cerclées d'or. */
function lightTableTexture(p: FoldPuzzle, bright: boolean): THREE.Texture {
  const px = 64;
  const c = document.createElement('canvas');
  c.width = p.width * px;
  c.height = p.height * px;
  const g = c.getContext('2d')!;
  g.fillStyle = bright ? '#fff3d1' : '#4d4637';
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const on = p.light!.has(`${x},${y}`);
      g.fillStyle = on ? (bright ? '#ffd776' : '#6b5a33') : bright ? '#f3e7c8' : '#433d31';
      g.fillRect(x * px + 4, y * px + 4, px - 8, px - 8);
      if (on) {
        g.strokeStyle = '#c08a24';
        g.lineWidth = 6;
        g.strokeRect(x * px + 6, y * px + 6, px - 12, px - 12);
      }
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Sheet {
  def: FoldCellDef;
  mesh: THREE.Mesh;
  mats: THREE.MeshStandardMaterial[];
  quat: THREE.Quaternion;
}

interface Anim {
  t: number;
  fold: Fold;
  moving: { s: Sheet; p0: THREE.Vector3; q0: THREE.Quaternion; p1: THREE.Vector3; q1: THREE.Quaternion }[];
  pivot: THREE.Vector3;
  axis: THREE.Vector3;
  sign: number;
}

const RESET_K = 1000;
/** géométrie et matériau partagés par toutes les lignes de pli (mises à l'échelle) : rien à libérer */
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const PICK_MAT = new THREE.MeshBasicMaterial({ visible: false });

/**
 * Feuille de papier pliable. Les « pièces » manipulables sont les lignes de pli
 * possibles (k = axe * 100 + position) et une pierre de remise à zéro (k = 1000).
 */
export class FoldView implements PuzzleView {
  readonly group = new THREE.Group();
  readonly board = new THREE.Group();
  readonly pickables: THREE.Mesh[] = [];
  readonly reach: number;
  state: number[] = [];
  solved = false;
  powered = false;
  onSolved: (() => void) | null = null;

  private fs: FoldState;
  private sheets: Sheet[] = [];
  private cell: number;
  private thick: number;
  private lineGroup = new THREE.Group();
  private lineMat = new THREE.MeshBasicMaterial({ color: '#7a6a4f', toneMapped: false });
  private lineHot = new THREE.MeshBasicMaterial({ color: '#ffd36b', toneMapped: false });
  private lineHint = new THREE.MeshBasicMaterial({ color: '#9fe8ff', toneMapped: false });
  /**
   * Aperçu du pli : la moitié qui va se rabattre s'éclaire au survol d'une ligne ; si la ligne
   * plie dans les deux sens, l'autre moitié (clic droit) s'éclaire faiblement. L'aide, elle,
   * montre la moitié à plier (pas seulement la ligne).
   */
  private previewMain = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: '#ffb81f', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }));
  private previewAlt = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: '#c9b8ff', transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
  private previewHint = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.25, depthWrite: false, toneMapped: false }));
  /** plis possibles sur chaque ligne affichée */
  private lineFolds = new Map<number, Fold[]>();
  /** prochain pli de la solution désigné par l'aide (avec son côté) */
  private hintFold: Fold | null = null;
  /**
   * L'aide montre le pli lui-même : un fantôme de la partie qui se rabat tourne autour de la
   * ligne et vient se poser de l'autre côté, en boucle.
   */
  private ghostPivot = new THREE.Group();
  private ghostMat = new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  private ghost = new THREE.Mesh(UNIT_BOX, this.ghostMat);
  private ghostTurn: { axis: THREE.Vector3; sign: number; t0: number } | null = null;
  private previewY = 0;
  /** aide : ligne de pli à suivre (k) ou pierre de remise à zéro (RESET_K) */
  private hintK: number | null = null;
  private tokens: THREE.Mesh[] = [];
  private tokenOn = new THREE.MeshStandardMaterial({ color: '#f5ecd6', roughness: 0.8 });
  private tokenOff = new THREE.MeshStandardMaterial({ color: '#5a5046', roughness: 0.9 });
  private resetMesh: THREE.Mesh;
  private resetMat = new THREE.MeshStandardMaterial({ color: '#c9a45c', roughness: 0.4, metalness: 0.6 });
  private frameGlow = new THREE.MeshBasicMaterial({ color: '#4a4236', toneMapped: false });
  private anim: Anim | null = null;
  private queue: Fold[] = [];
  private hovered: number | null = null;
  private failTimer = 0;
  /** pochoir : cases fautives (éclairées à tort, ou couvertes à tort), qui clignotent en rouge */
  private lightErrors = new THREE.InstancedMesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }), 64);
  private bad = new Set<number>();
  private time = 0;
  private solvedAt = -1;

  constructor(readonly puzzle: FoldPuzzle, readonly place: FoldPlacement) {
    this.cell = place.cell;
    this.thick = Math.max(0.006, place.cell * 0.025);
    // le chevalet se manipule de loin : on recule pour voir toute la feuille
    this.reach = place.kind === 'easel' ? 26 : 3.4;
    this.fs = initialFoldState(puzzle);
    this.group.name = `pliage ${puzzle.id}`;
    this.group.position.set(place.x, heightAt(place.x, place.z), place.z);
    this.group.rotation.y = place.yaw;
    const W = puzzle.width * this.cell;
    const H = puzzle.height * this.cell;

    if (place.kind === 'desk') {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.5), stoneMaterial('#e8dcc6'));
      ped.position.y = 0.45;
      ped.castShadow = ped.receiveShadow = true;
      this.group.add(ped);
      this.board.position.set(0, 1.12, 0);
      this.board.rotation.x = 0.62;
    } else {
      // grand chevalet de bois incliné vers le joueur
      const tilt = EASEL_TILT;
      const wood = new THREE.MeshStandardMaterial({ color: '#7a5a40', roughness: 0.9, flatShading: true });
      const topY = 0.9 + H * Math.sin(tilt);
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, topY + 0.8, 0.5), wood);
        post.position.set(s * (W / 2 + 0.6), (topY + 0.8) / 2, -H * Math.cos(tilt) / 2 - 0.4);
        post.castShadow = true;
        this.group.add(post);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 0.9, 1.2), stoneMaterial('#e2d6c2'));
      sill.position.set(0, 0.45, H * Math.cos(tilt) / 2 + 0.2);
      sill.castShadow = sill.receiveShadow = true;
      this.group.add(sill);
      this.board.position.set(0, 0.9 + (H / 2) * Math.sin(tilt), 0);
      this.board.rotation.x = tilt;
    }
    this.group.add(this.board);

    // plateau de bois sombre + cadre
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(W + this.cell * 0.3, 0.05, H + this.cell * 0.3),
      new THREE.MeshStandardMaterial({ color: '#a7845c', roughness: 0.85 }),
    );
    base.position.y = -0.026;
    base.receiveShadow = true;
    this.board.add(base);
    const fw = Math.max(0.05, this.cell * 0.08);
    for (const [sx, sz, lx, lz] of [
      [0, -(H / 2 + fw), W + fw * 4, fw],
      [0, H / 2 + fw, W + fw * 4, fw],
      [-(W / 2 + fw), 0, fw, H + fw * 2],
      [W / 2 + fw, 0, fw, H + fw * 2],
    ] as const) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.06, lz), stoneMaterial('#efe7da'));
      f.position.set(sx, 0.0, sz);
      this.board.add(f);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(lx * 0.95, 0.01, lz * 0.35), this.frameGlow);
      gl.position.set(sx, 0.032, sz);
      this.board.add(gl);
    }

    // pochoir : table lumineuse sous la feuille et petit modèle au fond
    if (puzzle.light) {
      const on = lightTableTexture(puzzle, true);
      const off = lightTableTexture(puzzle, false);
      const mat = new THREE.MeshBasicMaterial({ map: off, toneMapped: false });
      const table = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
      table.rotation.x = -Math.PI / 2;
      table.position.y = 0.001;
      this.board.add(table);
      this.lightTable = { mat, on, off };
      this.lightErrors.count = 0;
      this.lightErrors.renderOrder = 4;
      this.lightErrors.frustumCulled = false;
      this.board.add(this.lightErrors);
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.4, H * 0.4), new THREE.MeshBasicMaterial({ map: on, toneMapped: false }));
      plaque.position.set(0, H * 0.22, -H / 2 - fw * 2);
      plaque.rotation.x = -0.25;
      this.board.add(plaque);
      const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(W * 0.44, H * 0.44, 0.02), stoneMaterial('#efe7da'));
      plaqueFrame.position.copy(plaque.position).add(new THREE.Vector3(0, 0, -0.012));
      plaqueFrame.rotation.x = -0.25;
      this.board.add(plaqueFrame);
    }

    // cases de papier
    const geo = sheetGeometry(this.cell * 0.97, this.thick);
    for (const def of puzzle.cells) {
      // le papier est légèrement lumineux : il reste lisible même à l'ombre
      const front = new THREE.MeshStandardMaterial({
        map: faceTexture('front', def.front, def.hole), roughness: 0.85, alphaTest: 0.5,
        emissive: '#ffffff', emissiveMap: faceTexture('front', def.front, def.hole), emissiveIntensity: 0.22,
      });
      const back = new THREE.MeshStandardMaterial({
        map: faceTexture('back', def.back, def.hole), roughness: 0.85, alphaTest: 0.5,
        emissive: '#ffffff', emissiveMap: faceTexture('back', def.back, def.hole), emissiveIntensity: 0.22,
      });
      const mesh = new THREE.Mesh(geo, [front, back]);
      mesh.castShadow = place.kind === 'easel';
      mesh.receiveShadow = true;
      this.board.add(mesh);
      this.sheets.push({ def, mesh, mats: [front, back], quat: new THREE.Quaternion() });
    }
    this.board.add(this.lineGroup);
    for (const m of [this.previewMain, this.previewAlt, this.previewHint]) {
      m.visible = false;
      m.renderOrder = 3;
      this.board.add(m);
    }
    this.ghost.renderOrder = 4;
    this.ghostPivot.visible = false;
    this.ghostPivot.add(this.ghost);
    this.board.add(this.ghostPivot);

    // réserve de plis : encoches sur le bord proche
    for (let i = 0; i < puzzle.maxFolds; i++) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(this.cell * 0.32, 0.03, this.cell * 0.12), this.tokenOn);
      t.position.set(-W / 2 + this.cell * 0.25 + i * this.cell * 0.45, 0.04, H / 2 + fw);
      this.board.add(t);
      this.tokens.push(t);
    }
    // pierre de remise à zéro (coin proche droit)
    this.resetMesh = new THREE.Mesh(new THREE.CylinderGeometry(this.cell * 0.18, this.cell * 0.22, this.cell * 0.12, 16), this.resetMat);
    this.resetMesh.position.set(W / 2 + fw + this.cell * 0.05, 0.06, H / 2 + fw + this.cell * 0.05);
    this.board.add(this.resetMesh);
    const resetPick = new THREE.Mesh(new THREE.BoxGeometry(this.cell * 0.6, this.cell * 0.4, this.cell * 0.6), new THREE.MeshBasicMaterial({ visible: false }));
    resetPick.position.copy(this.resetMesh.position);
    resetPick.userData = { panel: this, k: RESET_K };
    this.board.add(resetPick);
    this.resetPick = resetPick;

    this.layout(true);
    this.setPowered(false);
  }

  private resetPick: THREE.Mesh;
  private lightTable: { mat: THREE.MeshBasicMaterial; on: THREE.Texture; off: THREE.Texture } | null = null;

  get id(): string {
    return this.puzzle.id;
  }

  // ── géométrie ─────────────────────────────────────────────────────────
  private cellCenter(x: number, y: number, layer: number): THREE.Vector3 {
    const { width: w, height: h } = this.puzzle;
    return new THREE.Vector3((x + 0.5 - w / 2) * this.cell, (layer + 0.5) * this.thick * 1.15 + 0.002, (y + 0.5 - h / 2) * this.cell);
  }

  /** Place les feuilles selon l'état logique (sans animation). */
  private layout(resetQuats: boolean): void {
    this.fs.poses.forEach((pose, i) => {
      const sh = this.sheets[i]!;
      if (resetQuats) sh.quat.identity();
      sh.mesh.position.copy(this.cellCenter(pose.x, pose.y, pose.layer));
      sh.mesh.quaternion.copy(sh.quat);
    });
    this.rebuildLines();
  }

  /** traits visibles des lignes de pli, par clé (pour changer leur couleur au survol) */
  private lines = new Map<number, THREE.Mesh>();

  /** Couleur des traits selon le survol et l'aide, sans rien reconstruire. */
  private paintLines(): void {
    for (const [k, line] of this.lines) {
      line.material = this.hovered === k ? this.lineHot : this.hintK === k ? this.lineHint : this.lineMat;
    }
    this.previewMain.visible = this.previewAlt.visible = this.previewHint.visible = false;
    const opts = this.hovered !== null ? this.lineFolds.get(this.hovered) : undefined;
    if (opts && opts.length) {
      // clic gauche : la seule option, ou la moitié gauche / haute ; clic droit : l'autre
      const main = opts.length === 1 ? opts[0]! : opts.find((o) => o.side === -1)!;
      this.placePreview(this.previewMain, main);
      const alt = opts.find((o) => o !== main);
      if (alt) this.placePreview(this.previewAlt, alt);
    }
    // l'aide montre la moitié à plier, même pendant qu'on survole une autre ligne
    if (this.hintFold && this.hintK !== null && this.hintK !== RESET_K && this.lines.has(this.hintK)) {
      this.placePreview(this.previewHint, this.hintFold);
      this.showGhost(this.hintFold);
    } else {
      this.ghostPivot.visible = false;
      this.ghostTurn = null;
    }
  }

  /** Le fantôme du pli : la partie qui se rabat, accrochée à la ligne (il tourne autour). */
  private showGhost(f: Fold): void {
    const { axis, sign, pivot } = this.foldRotation(f);
    this.placePreview(this.ghost, f);
    // posé juste au-dessus du papier, la ligne pour charnière
    this.ghostPivot.position.set(pivot.x, this.previewY + 0.012, pivot.z);
    this.ghost.position.set(this.ghost.position.x - pivot.x, 0, this.ghost.position.z - pivot.z);
    this.ghostPivot.quaternion.identity();
    this.ghostPivot.visible = true;
    if (!this.ghostTurn || !this.ghostTurn.axis.equals(axis) || this.ghostTurn.sign !== sign) this.ghostTurn = { axis, sign, t0: this.time };
  }

  /** tests : le pli fantôme de l'aide est-il montré ? */
  ghostShown(): boolean {
    return this.ghostPivot.visible;
  }

  /** Le pli fantôme, en boucle : il apparaît, se rabat, se pose un instant, s'efface. */
  private animateGhost(time: number): void {
    const g = this.ghostTurn;
    if (!g || !this.ghostPivot.visible) return;
    if (this.anim || this.solved) {
      this.ghostPivot.visible = false;
      return;
    }
    const PERIOD = 2.4;
    const t = ((time - g.t0) % PERIOD + PERIOD) % PERIOD;
    const k = Math.min(1, Math.max(0, (t - 0.35) / 0.9));
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    this.ghostPivot.quaternion.setFromAxisAngle(g.axis, g.sign * Math.PI * e);
    this.ghostMat.opacity = 0.55 * Math.min(1, t / 0.3) * Math.min(1, Math.max(0, (PERIOD - t) / 0.4));
  }

  /** Recouvre la partie de la feuille qui se rabat avec ce pli. */
  private placePreview(m: THREE.Mesh, f: Fold): void {
    const { width: w, height: h } = this.puzzle;
    const b = this.fs.bounds;
    const lo = f.side === -1 ? (f.axis === 'x' ? b.x0 : b.y0) : f.at;
    const hi = f.side === -1 ? f.at : f.axis === 'x' ? b.x1 : b.y1;
    const [x0, x1, y0, y1] = f.axis === 'x' ? [lo, hi, b.y0, b.y1] : [b.x0, b.x1, lo, hi];
    m.scale.set((x1 - x0) * this.cell * 0.98, 0.002, (y1 - y0) * this.cell * 0.98);
    m.position.set(((x0 + x1) / 2 - w / 2) * this.cell, this.previewY + (m === this.previewHint ? 0.001 : 0), ((y0 + y1) / 2 - h / 2) * this.cell);
    m.visible = true;
  }

  /** Lignes de pli cliquables pour l'état courant. */
  private rebuildLines(): void {
    this.lineGroup.clear();
    this.lines.clear();
    this.lineFolds.clear();
    this.pickables.length = 0;
    this.pickables.push(this.resetPick);
    if (!this.powered || this.solved) {
      this.paintLines();
      return;
    }
    const folds = legalFolds(this.fs, this.puzzle.maxFolds);
    const { width: w, height: h } = this.puzzle;
    const b = this.fs.bounds;
    const top = Math.max(...this.fs.poses.map((p) => p.layer)) + 1;
    const y = (top + 0.3) * this.thick * 1.15 + 0.004;
    this.previewY = y - 0.002;
    const seen = new Set<number>();
    for (const f of folds) {
      const k = (f.axis === 'x' ? 0 : 100) + f.at;
      this.lineFolds.set(k, [...(this.lineFolds.get(k) ?? []), f]);
      if (seen.has(k)) continue;
      seen.add(k);
      const len = (f.axis === 'x' ? b.y1 - b.y0 : b.x1 - b.x0) * this.cell;
      const th = Math.max(0.012, this.cell * 0.045);
      const line = new THREE.Mesh(UNIT_BOX, this.lineMat);
      if (f.axis === 'x') line.scale.set(th, th * 0.5, len);
      else line.scale.set(len, th * 0.5, th);
      this.lines.set(k, line);
      if (f.axis === 'x') line.position.set((f.at - w / 2) * this.cell, y, ((b.y0 + b.y1) / 2 - h / 2) * this.cell);
      else line.position.set(((b.x0 + b.x1) / 2 - w / 2) * this.cell, y, (f.at - h / 2) * this.cell);
      this.lineGroup.add(line);
      // zone de clic plus large que le trait
      const pick = new THREE.Mesh(UNIT_BOX, PICK_MAT);
      if (f.axis === 'x') pick.scale.set(this.cell * 0.45, this.cell * 0.3, len);
      else pick.scale.set(len, this.cell * 0.3, this.cell * 0.45);
      pick.position.copy(line.position);
      pick.userData = { panel: this, k };
      this.lineGroup.add(pick);
      this.pickables.push(pick);
    }
    this.paintLines();
  }

  // ── interface PuzzleView ──────────────────────────────────────────────
  setPowered(on: boolean): void {
    this.powered = on;
    if (this.lightTable) {
      this.lightTable.mat.map = on ? this.lightTable.on : this.lightTable.off;
      this.lightTable.mat.needsUpdate = true;
    }
    for (const sh of this.sheets) for (const m of sh.mats) m.color.set(on ? '#ffffff' : '#8a8478');
    this.rebuildLines();
    this.refreshTokens();
  }

  setDetail(visible: boolean): void {
    if (this.board.visible !== visible) this.board.visible = visible;
  }

  setHover(k: number | null): void {
    if (k === this.hovered) return;
    this.hovered = k;
    this.paintLines();
    this.resetMat.emissive.set(k === RESET_K ? '#6b5320' : '#000000');
  }

  private hintPulse(time: number): void {
    if (this.hintK === null || this.solved) return;
    const p = pulse(time);
    this.lineHint.color.set('#7a6a4f').lerp(new THREE.Color('#9fe8ff'), p);
    (this.previewHint.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.35 * p;
    if (this.hintK === RESET_K && this.hovered !== RESET_K) this.resetMat.emissive.set('#2a8fb0').multiplyScalar(p);
  }

  hint(): number | null {
    if (!this.powered || this.solved || this.anim) return null;
    const sol = solveFold(this.puzzle).solution;
    if (!sol) return null;
    const done = this.fs.folds;
    const onTrack = done.length < sol.length && done.every((f, i) => f.axis === sol[i]!.axis && f.at === sol[i]!.at && f.side === sol[i]!.side);
    const next = sol[done.length];
    this.hintK = onTrack && next ? (next.axis === 'x' ? 0 : 100) + next.at : RESET_K;
    this.hintFold = onTrack && next ? next : null;
    this.paintLines();
    return this.hintK;
  }

  /** Une ligne qui plie dans les deux sens : chaque bouton plie la moitié de sa couleur. */
  gestureHint(k: number): GestureHint | null {
    return (this.lineFolds.get(k)?.length ?? 0) > 1 ? { kind: 'colors', main: '#ffb81f', alt: '#c9b8ff' } : null;
  }

  /** clic droit si la ligne plie dans les deux sens et que l'aide veut l'autre moitié */
  activeHint(): { k: number; reverse: boolean } | null {
    if (this.hintK === null || !this.powered || this.solved || this.anim) return null;
    const two = (this.lineFolds.get(this.hintK)?.length ?? 0) > 1;
    return { k: this.hintK, reverse: two && this.hintFold?.side === 1 };
  }

  interact(k: number, reverse = false): InteractResult {
    if (!this.powered || this.solved) return 'locked';
    if (this.anim || this.failTimer > 0) return 'denied';
    if (this.hintK !== null) {
      this.hintK = null;
      this.hintFold = null;
      this.lineHint.color.set('#9fe8ff');
      this.paintLines();
    }
    if (k === RESET_K) {
      if (this.fs.folds.length === 0) return 'denied';
      this.applyState([], false);
      return 'ok';
    }
    const axis = k >= 100 ? 'y' : 'x';
    const at = k % 100;
    const options = legalFolds(this.fs, this.puzzle.maxFolds).filter((f) => f.axis === axis && f.at === at);
    if (!options.length) return 'denied';
    const f = options.length === 1 ? options[0]! : options.find((o) => o.side === (reverse ? 1 : -1))!;
    this.startFold(f);
    return 'ok';
  }

  /** État = suite de plis encodée [axe, position, côté, …]. */
  applyState(s: number[], instant = true): void {
    this.anim = null;
    this.queue = [];
    this.bad.clear();
    this.failTimer = 0;
    this.lightErrors.count = 0;
    this.fs = initialFoldState(this.puzzle);
    for (const sh of this.sheets) sh.quat.identity();
    for (let i = 0; i + 2 < s.length; i += 3) {
      const f: Fold = { axis: s[i] === 1 ? 'y' : 'x', at: s[i + 1]!, side: s[i + 2]! < 0 ? -1 : 1 };
      // une sauvegarde abîmée ou ancienne ne doit jamais produire une feuille impossible
      if (instant) {
        if (!isLegal(this.fs, f, this.puzzle.maxFolds)) break;
        this.commitFold(f);
      } else this.queue.push(f);
    }
    if (instant) this.layout(false);
    else this.layout(true);
    this.state = this.encode();
    this.refreshTokens();
    if (instant) this.evaluate(false);
  }

  markSolved(): void {
    this.solved = true;
    this.solvedAt = -100;
    this.rebuildLines();
  }

  solution(): number[] | null {
    const r = solveFold(this.puzzle);
    return r.solution ? r.solution.flatMap((f) => [f.axis === 'y' ? 1 : 0, f.at, f.side]) : null;
  }

  // ── plis ──────────────────────────────────────────────────────────────
  private encode(): number[] {
    return this.fs.folds.flatMap((f) => [f.axis === 'y' ? 1 : 0, f.at, f.side]);
  }

  private foldRotation(f: Fold): { axis: THREE.Vector3; sign: number; pivot: THREE.Vector3 } {
    const { width: w, height: h } = this.puzzle;
    if (f.axis === 'x') {
      return { axis: new THREE.Vector3(0, 0, 1), sign: f.side === -1 ? -1 : 1, pivot: new THREE.Vector3((f.at - w / 2) * this.cell, 0, 0) };
    }
    return { axis: new THREE.Vector3(1, 0, 0), sign: f.side === -1 ? 1 : -1, pivot: new THREE.Vector3(0, 0, (f.at - h / 2) * this.cell) };
  }

  /** Applique un pli à l'état logique et aux orientations (sans animation). */
  private commitFold(f: Fold): void {
    const before = this.fs;
    this.fs = applyFold(before, f);
    const { axis, sign } = this.foldRotation(f);
    const rot = new THREE.Quaternion().setFromAxisAngle(axis, sign * Math.PI);
    before.poses.forEach((p, i) => {
      const q = this.fs.poses[i]!;
      if (q !== p) this.sheets[i]!.quat.premultiply(rot);
    });
  }

  private startFold(f: Fold): void {
    const before = this.fs;
    const quatsBefore = this.sheets.map((s) => s.quat.clone());
    this.commitFold(f);
    const { axis, sign, pivot } = this.foldRotation(f);
    const moving: Anim['moving'] = [];
    before.poses.forEach((p, i) => {
      const q = this.fs.poses[i]!;
      if (q === p) return;
      const sh = this.sheets[i]!;
      moving.push({
        s: sh,
        p0: this.cellCenter(p.x, p.y, p.layer),
        q0: quatsBefore[i]!,
        p1: this.cellCenter(q.x, q.y, q.layer),
        q1: sh.quat.clone(),
      });
    });
    this.anim = { t: 0, fold: f, moving, pivot, axis, sign };
    this.lineGroup.clear();
    this.lines.clear();
    this.lineFolds.clear();
    this.previewMain.visible = this.previewAlt.visible = this.previewHint.visible = false;
    this.ghostPivot.visible = false;
    this.ghostTurn = null;
    this.pickables.length = 0;
    this.pickables.push(this.resetPick);
    this.state = this.encode();
    this.refreshTokens();
    this.onFoldSound?.();
  }

  /** son de papier (branché par le jeu) */
  onFoldSound: (() => void) | null = null;
  onFailSound: (() => void) | null = null;

  private refreshTokens(): void {
    const used = this.fs.folds.length;
    this.tokens.forEach((t, i) => (t.material = i < this.puzzle.maxFolds - used ? this.tokenOn : this.tokenOff));
  }

  /** Vérifie la feuille. `feedback` : montrer les erreurs quand la réserve est vide. */
  private evaluate(feedback: boolean): void {
    const chk = checkFold(this.puzzle, this.fs);
    if (chk.solved) {
      if (!this.solved) {
        this.solved = true;
        this.solvedAt = this.time;
        this.rebuildLines();
        this.onSolved?.();
      }
      return;
    }
    if (feedback && this.fs.folds.length >= this.puzzle.maxFolds) {
      this.bad = new Set([...chk.badDots, ...chk.badStains, ...chk.badStars]);
      this.showLightErrors();
      // un peu plus de temps pour lire le pochoir quand des cases sont fausses
      this.failTimer = this.lightErrors.count > 0 ? 2.4 : 1.6;
      this.onFailSound?.();
    }
  }

  /** Pochoir raté : on marque les cases dont l'éclairage ne correspond pas au modèle. */
  private showLightErrors(): void {
    const want = this.puzzle.light;
    if (!want) return;
    const lit = litCells(this.puzzle, this.fs);
    const { width: w, height: h } = this.puzzle;
    const m = new THREE.Matrix4();
    let n = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = `${x},${y}`;
        if (lit.has(k) === want.has(k)) continue;
        // au-dessus de la feuille, pour qu'une case couverte à tort se voie aussi
        m.compose(
          new THREE.Vector3((x + 0.5 - w / 2) * this.cell, this.previewY + 0.004, (y + 0.5 - h / 2) * this.cell),
          new THREE.Quaternion(),
          new THREE.Vector3(this.cell * 0.9, 0.002, this.cell * 0.9),
        );
        this.lightErrors.setMatrixAt(n++, m);
      }
    this.lightErrors.count = n;
    this.lightErrors.instanceMatrix.needsUpdate = true;
  }

  /** nombre de cases du pochoir marquées fautives (tests) */
  get lightErrorCount(): number {
    return this.failTimer > 0 ? this.lightErrors.count : 0;
  }

  update(dt: number, time: number): void {
    this.time = time;
    this.hintPulse(time);
    this.animateGhost(time);
    if (this.anim) {
      const a = this.anim;
      a.t = Math.min(1, a.t + dt / 0.55);
      const e = a.t < 0.5 ? 2 * a.t * a.t : 1 - Math.pow(-2 * a.t + 2, 2) / 2;
      const ang = a.sign * Math.PI * e;
      const rot = new THREE.Quaternion().setFromAxisAngle(a.axis, ang);
      const lift = Math.sin(Math.PI * e) * this.cell * 0.05;
      for (const m of a.moving) {
        const rel = m.p0.clone().sub(a.pivot);
        rel.y = 0;
        rel.applyQuaternion(rot);
        const p = a.pivot.clone().add(rel);
        // hauteur : arc de rotation + passage progressif à la bonne couche
        p.y += m.p0.y + (m.p1.y - m.p0.y) * e + lift;
        m.s.mesh.position.copy(p);
        m.s.mesh.quaternion.copy(rot).multiply(m.q0);
      }
      if (a.t >= 1) {
        this.anim = null;
        this.layout(false);
        // file d'attente (réinitialisation animée) : on s'arrête au premier pli devenu illégal
        const next = this.queue.shift();
        if (next && isLegal(this.fs, next, this.puzzle.maxFolds)) this.startFold(next);
        else {
          this.queue = [];
          this.evaluate(true);
        }
      }
    }
    // erreurs : les marques fautives clignotent, puis la feuille se déplie
    if (this.failTimer > 0) {
      this.failTimer -= dt;
      const on = Math.sin(time * 14) > 0;
      this.sheets.forEach((sh, i) => {
        const c = this.bad.has(i) && on ? '#ff9a8a' : '#ffffff';
        for (const m of sh.mats) m.color.set(c);
      });
      // cases du pochoir fautives : toujours visibles, en pulsant (pas de phase éteinte)
      (this.lightErrors.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(time * 9));
      if (this.failTimer <= 0) {
        this.lightErrors.count = 0;
        this.sheets.forEach((sh) => sh.mats.forEach((m) => m.color.set('#ffffff')));
        this.applyState([], true);
      }
    }
    if (this.solved) {
      const flash = this.solvedAt < 0 ? 0 : Math.max(0, 1 - (time - this.solvedAt) / 1.5);
      const t = this.solvedAt < 0 ? 1 : Math.min(1, (time - this.solvedAt) / 0.6);
      this.frameGlow.color.set('#4a4236').lerp(new THREE.Color('#ffc23d').lerp(new THREE.Color('#ffffff'), flash), t);
    }
  }
}
