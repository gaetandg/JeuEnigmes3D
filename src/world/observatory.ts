import * as THREE from 'three';
import { OBS, OBS_BALCONY, OBS_EXIT } from './layout.ts';
import { stoneMaterial } from './props.ts';
import { mulberry32 } from './noise.ts';
import { mergeMeshes } from '../render/merge.ts';
import type { Colliders } from '../game/colliders.ts';

const WALL_H = 3.6;
/** hauteur du sommet du dôme au-dessus du plancher (le Grand Mobile y est accroché) */
export const OBS_APEX_H = WALL_H + (OBS.r + 0.4) * 0.62 - 0.1;

/** Un cylindre d'un point à un autre (pieds de trépied, entretoises). */
function strut(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/**
 * La lunette du gardien : un trépied de bois, une monture à fourche, un long tube de laiton
 * cerclé de bagues, un pare-soleil, l'objectif qui luit, un oculaire et une petite lunette
 * chercheuse ; pointée vers le ciel, à travers le dôme.
 */
export function buildTelescope(brass: THREE.MeshStandardMaterial): THREE.Group {
  const t = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2420', roughness: 0.5, metalness: 0.4 });
  const head = new THREE.Vector3(0, 1.15, 0);
  // le trépied : trois pieds de la tête au plancher, une tablette entre eux
  const legs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    legs.push(strut(head.clone().add(new THREE.Vector3(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08)), new THREE.Vector3(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62), 0.035, wood));
  }
  mergeMeshes(legs, t, wood);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 3), wood);
  tray.position.y = 0.5;
  tray.rotation.y = 0.3;
  t.add(tray);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 12), dark);
  hub.position.copy(head);
  t.add(hub);
  // la colonne et la fourche
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.3, 10), brass);
  column.position.set(0, 1.35, 0);
  t.add(column);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.08), brass);
    arm.position.set(0, 1.6, s * 0.17);
    t.add(arm);
  }
  // le tube, qui bascule autour de l'axe de la fourche
  const tilt = new THREE.Group();
  tilt.position.set(0, 1.68, 0);
  tilt.rotation.z = -(Math.PI / 2 - 0.62); // à 35° au-dessus de l'horizon, vers l'extérieur (+x)
  t.add(tilt);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), dark);
  axle.rotation.x = Math.PI / 2;
  tilt.add(axle);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.1, 2.1, 20), brass);
  tube.position.y = 0.35;
  tilt.add(tube);
  for (const by of [-0.55, 0.05, 0.75, 1.3]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 20), dark);
    ring.position.y = by;
    tilt.add(ring);
  }
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.4, 20, 1, true), brass);
  hood.position.y = 1.58;
  tilt.add(hood);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.135, 20), new THREE.MeshStandardMaterial({ color: '#9fd4ff', emissive: '#4a86b8', emissiveIntensity: 0.6, roughness: 0.05, metalness: 0.3 }));
  lens.rotation.x = -Math.PI / 2;
  lens.position.y = 1.5;
  tilt.add(lens);
  const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 12), dark);
  eyepiece.position.y = -0.83;
  tilt.add(eyepiece);
  const eyecup = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 6, 14), dark);
  eyecup.rotation.x = Math.PI / 2;
  eyecup.position.y = -0.98;
  tilt.add(eyecup);
  // la lunette chercheuse, sur le dessus du tube
  const finder = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 10), brass);
  finder.position.set(-0.19, 0.6, 0);
  tilt.add(finder);
  for (const fy of [0.42, 0.78]) {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), dark);
    clamp.position.set(-0.14, fy, 0);
    tilt.add(clamp);
  }
  return t;
}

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
  /** la montgolfière attend : la porte-fenêtre de la galerie palpite */
  setBalconyCall(on: boolean): void;
  /** la lunette (à viser, pour y regarder) */
  scopePick: THREE.Mesh;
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
  // la lunette du gardien, pointée vers le ciel, à l'est
  const tx = OBS.x + 9.6;
  const tz = OBS.z - 1.5;
  const scope = buildTelescope(brass);
  scope.position.set(tx, y, tz);
  g.add(scope);
  const scopePick = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.8, 1.3), new THREE.MeshBasicMaterial({ visible: false }));
  scopePick.position.set(tx, y + 1.5, tz);
  scopePick.userData = { scope: true };
  g.add(scopePick);
  colliders.addCircle(tx, tz, 0.7);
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
  // la porte-fenêtre de la galerie, au nord : du ciel derrière les carreaux
  const ba = Math.atan2(OBS_BALCONY.x - OBS.x, OBS_BALCONY.z - OBS.z);
  const balcony = new THREE.Group();
  balcony.position.set(OBS.x + Math.sin(ba) * (OBS.r + 0.3), y, OBS.z + Math.cos(ba) * (OBS.r + 0.3));
  balcony.lookAt(OBS.x, y, OBS.z);
  const skyMat = new THREE.MeshBasicMaterial({ color: '#9cc8f0', toneMapped: false });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.3), skyMat);
  pane.position.set(0, 1.25, 0.02);
  balcony.add(pane);
  const mullions: THREE.Mesh[] = [];
  for (const [w, h, px, py] of [[1.5, 0.08, 0, 2.42], [1.5, 0.08, 0, 0.08], [0.08, 2.4, -0.7, 1.25], [0.08, 2.4, 0.7, 1.25], [0.05, 2.3, 0, 1.25], [1.3, 0.05, 0, 1.55], [1.3, 0.05, 0, 0.85]] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), brass);
    m.position.set(px, py, 0.05);
    mullions.push(m);
  }
  mergeMeshes(mullions, balcony, brass);
  g.add(balcony);
  const balconyStone = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.1, 18), stoneMaterial('#cfe0ee'));
  balconyStone.position.set(OBS_BALCONY.x, y + 0.05, OBS_BALCONY.z);
  g.add(balconyStone);
  const balconyGlow = new THREE.MeshBasicMaterial({ color: '#bfe0ff', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const balconyHalo = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.4, 18, 1, true), balconyGlow);
  let calling = false;
  balconyHalo.position.set(OBS_BALCONY.x, y + 1.25, OBS_BALCONY.z);
  g.add(balconyHalo);

  return {
    group: g,
    scopePick,
    update(time) {
      exitGlow.opacity = 0.16 + 0.07 * Math.sin(time * 1.4);
      // la porte-fenêtre : un appel doux, tant que la montgolfière attend son premier voyage
      balconyGlow.opacity = calling ? 0.3 + 0.25 * Math.sin(time * 2.6) : 0.18;
      skyMat.color.set(calling ? '#b9dcff' : '#9cc8f0').multiplyScalar(calling ? 1 + 0.35 * Math.sin(time * 2.6) : 1);
    },
    setBalconyCall(on) {
      calling = on;
    },
    setGlow(k) {
      brass.emissive.set('#ffb45a').multiplyScalar(k * 0.6);
      sconceMat.emissiveIntensity = 0.9 + k * 1.5;
    },
  };
}
