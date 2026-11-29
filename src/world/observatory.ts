import * as THREE from 'three';
import { OBS, OBS_EXIT } from './layout.ts';
import { stoneMaterial } from './props.ts';
import { mulberry32 } from './noise.ts';
import { mergeMeshes } from '../render/merge.ts';
import type { Colliders } from '../game/colliders.ts';

const WALL_H = 3.6;

/** Une carte du ciel : un fond bleu nuit, des étoiles, quelques traits qui les relient. */
function starChart(seed: number): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b2440';
  g.fillRect(0, 0, 256, 160);
  g.strokeStyle = '#c9a45c';
  g.lineWidth = 4;
  g.strokeRect(4, 4, 248, 152);
  const rnd = mulberry32(seed);
  const pts: [number, number][] = [];
  for (let i = 0; i < 40; i++) {
    const x = 14 + rnd() * 228;
    const y = 14 + rnd() * 132;
    g.fillStyle = '#f4ecd8';
    g.beginPath();
    g.arc(x, y, 0.8 + rnd() * 1.8, 0, Math.PI * 2);
    g.fill();
    if (i < 7) pts.push([x, y]);
  }
  g.strokeStyle = 'rgba(244,236,216,0.5)';
  g.lineWidth = 1.2;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Observatory {
  group: THREE.Group;
  /** la porte de sortie brille doucement */
  update(time: number): void;
  /** la fin : les appliques et la rose des vents s'embrasent */
  setGlow(k: number): void;
}

/**
 * L'Observatoire du gardien, en haut du phare : une salle ronde au plancher de bois, des murs de
 * pierre où pendent des cartes du ciel, un télescope, et un dôme de verre nervuré de laiton par
 * lequel on voit le ciel. Les mobiles y pendent ; le grand, du sommet du dôme.
 */
export function buildObservatory(colliders: Colliders): Observatory {
  const g = new THREE.Group();
  g.name = 'observatoire';
  const y = OBS.y;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(OBS.r + 0.5, 48), new THREE.MeshStandardMaterial({ color: '#8a6a4f', roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(OBS.x, y - 0.01, OBS.z);
  floor.receiveShadow = true;
  g.add(floor);
  // une rose des vents de laiton incrustée
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a45c', roughness: 0.35, metalness: 0.7, emissive: '#000000' });
  const inlays: THREE.Mesh[] = [];
  for (const r of [3.2, 5.6]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.06, r + 0.06, 64), brass);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(OBS.x, y + 0.005, OBS.z);
    inlays.push(ring);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const len = i % 2 ? 3.4 : 5.4;
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.1, len), brass);
    ray.rotation.set(-Math.PI / 2, 0, a);
    ray.position.set(OBS.x - Math.sin(a) * len / 2, y + 0.006, OBS.z - Math.cos(a) * len / 2);
    inlays.push(ray);
  }
  mergeMeshes(inlays, g, brass);
  // le mur, vu de l'intérieur
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(OBS.r + 0.4, OBS.r + 0.4, WALL_H, 48, 1, true), stoneMaterial('#cfc4ae'));
  (wall.material as THREE.MeshStandardMaterial).side = THREE.BackSide;
  wall.position.set(OBS.x, y + WALL_H / 2, OBS.z);
  wall.receiveShadow = true;
  g.add(wall);
  const cornice = new THREE.Mesh(new THREE.TorusGeometry(OBS.r + 0.3, 0.14, 6, 48), stoneMaterial('#b8ad9a'));
  cornice.rotation.x = Math.PI / 2;
  cornice.position.set(OBS.x, y + WALL_H, OBS.z);
  g.add(cornice);
  // le dôme de verre et ses nervures
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(OBS.r + 0.4, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#d6ecff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }),
  );
  glass.scale.y = 0.62;
  glass.position.set(OBS.x, y + WALL_H, OBS.z);
  g.add(glass);
  const ribs: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(OBS.r + 0.38, 0.06, 4, 24, Math.PI), brass);
    rib.rotation.y = (i / 12) * Math.PI;
    rib.scale.y = 0.62;
    rib.position.set(OBS.x, y + WALL_H, OBS.z);
    ribs.push(rib);
  }
  mergeMeshes(ribs, g, brass);
  const apex = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.08, 6, 16), brass);
  apex.rotation.x = Math.PI / 2;
  apex.position.set(OBS.x, y + WALL_H + (OBS.r + 0.4) * 0.62 - 0.1, OBS.z);
  g.add(apex);
  // des cartes du ciel au mur, des appliques entre elles
  const sconceMat = new THREE.MeshStandardMaterial({ color: '#ffe2a8', emissive: '#ffb45a', emissiveIntensity: 0.9 });
  const sconces: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = OBS.x + Math.sin(a) * (OBS.r + 0.25);
    const z = OBS.z + Math.cos(a) * (OBS.r + 0.25);
    if (i % 2 === 0 && Math.abs(Math.cos(a) - 1) > 0.3 && typeof document !== 'undefined') {
      const chart = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.2), new THREE.MeshStandardMaterial({ map: starChart(10 + i), roughness: 0.9 }));
      chart.position.set(x, y + 1.9, z);
      chart.lookAt(OBS.x, y + 1.9, OBS.z);
      g.add(chart);
    } else {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), sconceMat);
      s.position.set(OBS.x + Math.sin(a) * (OBS.r + 0.05), y + 2.4, OBS.z + Math.cos(a) * (OBS.r + 0.05));
      sconces.push(s);
    }
  }
  if (sconces.length) mergeMeshes(sconces, g, sconceMat);
  // le télescope du gardien, pointé vers le ciel, à l'est
  const tx = OBS.x + 10.2;
  const tz = OBS.z - 1.5;
  const legMat = new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.7 });
  const legs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), legMat);
    leg.position.set(tx + Math.cos(a) * 0.25, y + 0.65, tz + Math.sin(a) * 0.25);
    leg.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
    legs.push(leg);
  }
  mergeMeshes(legs, g, legMat);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.6, 12), brass);
  tube.position.set(tx - 0.2, y + 1.55, tz);
  tube.rotation.z = 0.9;
  g.add(tube);
  colliders.addCircle(tx, tz, 0.55);
  // la porte de sortie : une arche sombre dans le mur, une pierre claire devant
  const ea = Math.atan2(OBS_EXIT.x - OBS.x, OBS_EXIT.z - OBS.z);
  const arch = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#16120e' }));
  const archLow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), new THREE.MeshBasicMaterial({ color: '#16120e' }));
  const door = new THREE.Group();
  arch.position.y = 1.4;
  archLow.position.y = 0.7;
  door.add(arch, archLow);
  door.position.set(OBS.x + Math.sin(ea) * (OBS.r + 0.3), y, OBS.z + Math.cos(ea) * (OBS.r + 0.3));
  door.lookAt(OBS.x, y, OBS.z);
  g.add(door);
  const exitGlow = new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const exitStone = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.1, 18), stoneMaterial('#d9cdb8'));
  exitStone.position.set(OBS_EXIT.x, y + 0.05, OBS_EXIT.z);
  g.add(exitStone);
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.4, 18, 1, true), exitGlow);
  halo.position.set(OBS_EXIT.x, y + 1.25, OBS_EXIT.z);
  g.add(halo);

  return {
    group: g,
    update(time) {
      exitGlow.opacity = 0.16 + 0.07 * Math.sin(time * 1.4);
    },
    setGlow(k) {
      brass.emissive.set('#ffb45a').multiplyScalar(k * 0.6);
      sconceMat.emissiveIntensity = 0.9 + k * 1.5;
    },
  };
}
