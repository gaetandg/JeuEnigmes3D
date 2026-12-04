import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LoreNote } from '../world/lore.ts';
import { heightAt } from '../world/terrain.ts';
import { stoneMaterial } from '../world/props.ts';
import { mergeMeshes } from './merge.ts';

/** Une étoile à quatre branches, douce : le reflet qui trahit un billet pas encore lu. */
function glintTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 10);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [w, h] of [[2.2, 30], [30, 2.2]] as const) {
    g.beginPath();
    g.ellipse(32, 32, w, h, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Le papier d'un billet déplié : crème, des lignes d'écriture à l'encre, une signature. */
function writingTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f6ecd2';
  g.fillRect(0, 0, 256, 192);
  // le grain et les bords jaunis
  const edge = g.createRadialGradient(128, 96, 60, 128, 96, 160);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(150,110,50,0.35)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 256, 192);
  // des lignes d'écriture : des vagues d'encre, de longueurs inégales
  g.strokeStyle = 'rgba(52,40,70,0.75)';
  g.lineWidth = 2;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 7; row++) {
    const y = 30 + row * 20;
    const len = row === 6 ? 90 : 170 + rnd() * 40;
    g.beginPath();
    for (let x = 26; x < 26 + len; x += 3) g.lineTo(x, y + Math.sin(x * 0.45 + row) * 2.2 + (rnd() - 0.5) * 1.5);
    g.stroke();
  }
  // un petit phare dessiné en signature
  g.fillStyle = 'rgba(52,40,70,0.8)';
  g.fillRect(205, 150, 6, 22);
  g.beginPath();
  g.moveTo(202, 150);
  g.lineTo(214, 150);
  g.lineTo(208, 142);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** portée de lecture d'un billet (m) */
export const NOTE_REACH = 4;

interface NoteView {
  note: LoreNote;
  /** le rouleau (pas encore lu), noué d'un ruban */
  scroll: THREE.Group;
  /** la feuille dépliée (lue) */
  sheet: THREE.Group;
  pick: THREE.Mesh;
  glint: THREE.Sprite;
  read: boolean;
  phase: number;
}

/**
 * Les billets du gardien : sur un petit socle de pierre, un rouleau de papier noué d'un ruban
 * rouge et scellé ; un reflet y passe de temps en temps (on le repère de loin, sans le prendre
 * pour une lampe). Lu, il se déplie sur le socle : une feuille écrite, posée.
 */
export class LoreNotes {
  readonly group = new THREE.Group();
  readonly pickables: THREE.Mesh[] = [];
  private views: NoteView[] = [];
  private paperMat: THREE.MeshStandardMaterial;
  private paperHot: THREE.MeshStandardMaterial;
  private sheetMat: THREE.MeshStandardMaterial;
  private sheetHot: THREE.MeshStandardMaterial;

  constructor(notes: LoreNote[], read: Iterable<string>) {
    this.group.name = 'billets';
    const already = new Set(read);
    const stone = stoneMaterial('#cfc4ae');
    const pedestals: THREE.Mesh[] = [];
    // un socle bas, au plateau penché vers le lecteur
    const pedGeo = new THREE.CylinderGeometry(0.22, 0.3, 0.7, 7);
    const paper = { color: '#f3e6c4', roughness: 0.92, emissive: '#ffd98a' };
    this.paperMat = new THREE.MeshStandardMaterial({ ...paper, emissiveIntensity: 0 });
    this.paperHot = new THREE.MeshStandardMaterial({ ...paper, emissiveIntensity: 0.35 });
    const writing = writingTexture();
    this.sheetMat = new THREE.MeshStandardMaterial({ map: writing, roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffd98a', emissiveIntensity: 0 });
    this.sheetHot = new THREE.MeshStandardMaterial({ map: writing, roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffd98a', emissiveIntensity: 0.25 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: '#b3312a', roughness: 0.6 });
    // le rouleau, couché ; ses deux bouts un peu plus clairs (le papier enroulé)
    const rollGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.54, 16).rotateZ(Math.PI / 2);
    // le ruban noué, son sceau de cire, deux pans qui pendent
    const ribbonGeo = mergeGeometries([
      new THREE.TorusGeometry(0.079, 0.014, 6, 20).rotateY(Math.PI / 2).toNonIndexed(),
      new THREE.CylinderGeometry(0.035, 0.035, 0.014, 12).rotateX(Math.PI / 2).translate(0, 0, 0.088).toNonIndexed(),
      new THREE.BoxGeometry(0.018, 0.1, 0.006).rotateZ(0.35).translate(0.02, -0.08, 0.082).toNonIndexed(),
      new THREE.BoxGeometry(0.018, 0.09, 0.006).rotateZ(-0.3).translate(-0.02, -0.075, 0.082).toNonIndexed(),
    ])!;
    // la feuille dépliée : un plan, et ses bords encore roulés
    const sheetGeo = new THREE.PlaneGeometry(0.44, 0.32).rotateX(-Math.PI / 2);
    const curlGeo = mergeGeometries([-1, 1].map((s) => new THREE.CylinderGeometry(0.018, 0.018, 0.32, 10).rotateX(Math.PI / 2).translate(s * 0.225, 0.012, 0).toNonIndexed()))!;
    const glintTex = glintTexture();
    const pickGeo = new THREE.BoxGeometry(0.8, 1.4, 0.8);
    const pickMat = new THREE.MeshBasicMaterial({ visible: false });
    notes.forEach((note, i) => {
      const y = heightAt(note.x, note.z);
      const ped = new THREE.Mesh(pedGeo, stone);
      ped.position.set(note.x, y + 0.35, note.z);
      ped.rotation.y = i * 1.7;
      ped.castShadow = ped.receiveShadow = true;
      pedestals.push(ped);
      this.group.add(ped);
      const turn = i * 2.3;
      // pas encore lu : le rouleau noué
      const scroll = new THREE.Group();
      const roll = new THREE.Mesh(rollGeo, this.paperMat);
      roll.castShadow = true;
      scroll.add(roll, new THREE.Mesh(ribbonGeo, ribbonMat));
      scroll.position.set(note.x, y + 0.79, note.z);
      scroll.rotation.y = turn;
      this.group.add(scroll);
      // lu : la feuille dépliée, posée à plat
      const sheet = new THREE.Group();
      sheet.add(new THREE.Mesh(sheetGeo, this.sheetMat), new THREE.Mesh(curlGeo, this.paperMat));
      sheet.position.set(note.x, y + 0.715, note.z);
      sheet.rotation.y = turn;
      this.group.add(sheet);
      // le reflet : une petite étoile qui passe de temps en temps sur le rouleau
      const glint = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glintTex, color: '#fff3d0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      glint.scale.set(0.6, 0.6, 1);
      glint.position.set(note.x, y + 0.9, note.z);
      this.group.add(glint);
      const pick = new THREE.Mesh(pickGeo, pickMat);
      pick.position.set(note.x, y + 0.7, note.z);
      pick.userData = { note: note.id };
      this.group.add(pick);
      this.pickables.push(pick);
      const v: NoteView = { note, scroll, sheet, pick, glint, read: already.has(note.id), phase: i * 0.9 };
      this.views.push(v);
      this.show(v);
    });
    // les socles ne bougent pas : un seul maillage
    if (pedestals.length) mergeMeshes(pedestals, this.group, stone).castShadow = true;
  }

  private show(v: NoteView): void {
    v.scroll.visible = !v.read;
    v.sheet.visible = v.read;
    v.glint.visible = !v.read;
  }

  /** Billet survolé : le papier s'éclaire un peu. */
  private hovered: string | null = null;
  setHover(id: string | null): void {
    if (id === this.hovered) return;
    this.hovered = id;
    for (const v of this.views) {
      const hot = v.note.id === id;
      (v.scroll.children[0] as THREE.Mesh).material = hot ? this.paperHot : this.paperMat;
      (v.sheet.children[0] as THREE.Mesh).material = hot ? this.sheetHot : this.sheetMat;
    }
  }

  markRead(id: string): void {
    const v = this.views.find((w) => w.note.id === id);
    if (!v) return;
    v.read = true;
    this.show(v);
  }

  /** position d'un billet (tests : viser) */
  anchor(id: string): THREE.Vector3 | null {
    const v = this.views.find((w) => w.note.id === id);
    return v ? v.pick.position.clone() : null;
  }

  update(time: number): void {
    for (const v of this.views) {
      if (v.read) continue;
      // le rouleau se balance à peine (le vent), un reflet y passe toutes les quelques secondes
      v.scroll.rotation.z = Math.sin(time * 1.3 + v.phase) * 0.06;
      const k = Math.max(0, Math.sin(time * 0.9 + v.phase));
      (v.glint.material as THREE.SpriteMaterial).opacity = (this.hovered === v.note.id ? 0.4 : 0) + 0.9 * k ** 10;
      v.glint.material.rotation = time * 0.6 + v.phase;
    }
  }
}
