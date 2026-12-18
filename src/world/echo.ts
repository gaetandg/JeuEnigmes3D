import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ECHO, ECHO_EXIT, ECHO_MODULES, ECHO_MOUTH, echoConsole } from './layout.ts';
import type { EchoLang } from './layout.ts';
import { heightAt } from './terrain.ts';
import { stoneMaterial } from './props.ts';
import { mulberry32 } from './noise.ts';
import type { Colliders } from '../game/colliders.ts';

/** La couleur de chaque langage (emblèmes, cristaux qui poussent aux parois). */
export const ECHO_COLORS: Record<EchoLang, string> = {
  lumiere: '#ffd36b',
  pliage: '#f5ecd6',
  ombres: '#9a8cff',
  inclinaison: '#ff7a5c',
  racines: '#7fe0b0',
  vases: '#6cc8ff',
  mobiles: '#f0a8d8',
  glisse: '#bff3ff',
  atlas: '#a9b8ff',
  phare: '#ffb15a',
  pochoir: '#fff1b8',
};

const CRYSTALS = 360;

export interface EchoWorld {
  /** le rocher creux de la côte ouest (toujours là) */
  outside: THREE.Group;
  /** la salle, sous la mer (dessinée seulement de près) */
  interior: THREE.Group;
  /** un langage maîtrisé : son emblème s'allume */
  setUnlocked(kind: EchoLang, on: boolean): void;
  /** la pierre de taille choisie (0 petite, 1 moyenne, 2 grande) s'éclaire */
  setTier(kind: EchoLang, tier: number): void;
  /** les boutons de taille (à viser) : userData = { echo: langage, tier } */
  buttons: THREE.Mesh[];
  /** le bouton survolé s'éclaire */
  hoverButton(b: THREE.Mesh | null): void;
  /** les cristaux des parois : un par énigme résolue, de la couleur de son langage */
  setCrystals(counts: Record<EchoLang, number>): void;
  /** une énigme vient d'être résolue ici : l'emblème rayonne un instant */
  pulse(kind: EchoLang, time: number): void;
  /**
   * Le cristal gagné (le dernier compté par setCrystals) : il se forme en `from`, au-dessus de
   * l'énigme, s'envole et va se planter dans la paroi, à sa place.
   */
  launch(kind: EchoLang, from: THREE.Vector3, time: number): void;
  /** cristaux encore en vol */
  flying(): number;
  /** un cristal vient de se planter (étincelles, son) */
  onPlant: ((at: THREE.Vector3, kind: EchoLang) => void) | null;
  update(time: number): void;
}

/** Un point rond et doux (les lueurs de l'entrée). */
function dotTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

/** Une forme simple par langage, qui flotte au-dessus de son alcôve. */
function emblemGeometry(kind: EchoLang): THREE.BufferGeometry {
  switch (kind) {
    case 'lumiere':
      return new THREE.OctahedronGeometry(0.32, 0);
    case 'pliage': {
      // un billet plié en tente
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-0.35, 0, -0.25, 0.35, 0, -0.25, 0, 0.3, 0, 0.35, 0, -0.25, 0.35, 0, 0.25, 0, 0.3, 0, 0.35, 0, 0.25, -0.35, 0, 0.25, 0, 0.3, 0, -0.35, 0, 0.25, -0.35, 0, -0.25, 0, 0.3, 0], 3));
      g.computeVertexNormals();
      return g;
    }
    case 'ombres':
      return new THREE.BoxGeometry(0.4, 0.4, 0.4);
    case 'inclinaison':
      return new THREE.SphereGeometry(0.26, 16, 10);
    case 'racines':
      return new THREE.ConeGeometry(0.2, 0.6, 5);
    case 'vases':
      return new THREE.CylinderGeometry(0.18, 0.18, 0.55, 14);
    case 'mobiles': {
      // une petite barre et ses deux pierres
      const bar = new THREE.BoxGeometry(0.7, 0.05, 0.05);
      const a = new THREE.SphereGeometry(0.11, 10, 8).translate(-0.3, -0.16, 0);
      const b = new THREE.SphereGeometry(0.16, 10, 8).translate(0.2, -0.2, 0);
      return mergeGeometries([bar.toNonIndexed(), a.toNonIndexed(), b.toNonIndexed()])!;
    }
    case 'atlas': {
      // une étoile à cinq branches, un peu épaisse
      const sh = new THREE.Shape();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? 0.32 : 0.13;
        const a = Math.PI / 2 + (k * Math.PI) / 5;
        if (k === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      sh.closePath();
      return new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }).translate(0, 0, -0.04);
    }
    case 'phare': {
      // un petit phare : la tour qui s'affine, sa lanterne, son chapeau
      const tower = new THREE.CylinderGeometry(0.09, 0.15, 0.42, 10).translate(0, -0.09, 0);
      const lamp = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10).translate(0, 0.17, 0);
      const cap = new THREE.ConeGeometry(0.13, 0.13, 10).translate(0, 0.285, 0);
      return mergeGeometries([tower.toNonIndexed(), lamp.toNonIndexed(), cap.toNonIndexed()])!;
    }
    case 'pochoir':
      // une feuille carrée percée d'un carré, debout comme un pochoir devant la lumière
      return new THREE.RingGeometry(0.12, 0.34, 4, 1).rotateZ(Math.PI / 4);
    case 'glisse': {
      // un palet sur sa glace, penché, et sa trace
      const puck = new THREE.CylinderGeometry(0.22, 0.24, 0.12, 18).rotateX(0.5);
      const knob = new THREE.SphereGeometry(0.08, 10, 8).translate(0, 0.1, -0.05);
      return mergeGeometries([puck.toNonIndexed(), knob.toNonIndexed()])!;
    }
  }
}

export function buildEchoCave(colliders: Colliders): EchoWorld {
  // ── dehors : un rocher creux, son ouverture sombre tournée vers la mer ──
  const outside = new THREE.Group();
  outside.name = 'grotte des échos (entrée)';
  const y0 = heightAt(ECHO_MOUTH.x, ECHO_MOUTH.z);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#8a8378', roughness: 1, flatShading: true });
  const rocks: [number, number, number, number, number][] = [
    // dx, dy, dz, rayon, aplatissement
    [4.2, 1.6, 0, 3.6, 0.9],
    [1.4, 0.6, -2.6, 2.2, 1],
    [1.4, 0.6, 2.6, 2.3, 1],
    [2.2, 3.4, 0, 2.6, 0.7],
    [5.5, 0.4, -3.8, 2, 0.8],
  ];
  for (const [dx, dy, dz, r, flat] of rocks) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    m.scale.y = flat;
    m.rotation.set(dx, dz, dy);
    m.position.set(ECHO_MOUTH.x + dx, y0 + dy, ECHO_MOUTH.z + dz);
    m.castShadow = m.receiveShadow = true;
    outside.add(m);
    if (Math.abs(dz) > 1) colliders.addCircle(m.position.x, m.position.z, r * 0.85);
  }
  colliders.addCircle(ECHO_MOUTH.x + 4.2, ECHO_MOUTH.z, 3.2);
  // l'ouverture : un ovale d'ombre profonde
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), new THREE.MeshBasicMaterial({ color: '#07060a' }));
  mouth.scale.y = 1.35;
  mouth.rotation.y = -Math.PI / 2;
  mouth.position.set(ECHO_MOUTH.x + 1.05, y0 + 1.2, ECHO_MOUTH.z);
  outside.add(mouth);
  // des lueurs qui s'en échappent lentement : il y a quelque chose là-dedans
  const motes = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(10 * 3), 3)),
    new THREE.PointsMaterial({ color: '#d9c8ff', size: 0.22, map: dotTexture(), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  motes.frustumCulled = false;
  outside.add(motes);

  // ── la salle ──
  const interior = new THREE.Group();
  interior.name = 'grotte des échos';
  const floor = new THREE.Mesh(new THREE.CircleGeometry(ECHO.r + 1, 48), stoneMaterial('#5f566b'));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(ECHO.x, ECHO.y - 0.02, ECHO.z);
  floor.receiveShadow = true;
  interior.add(floor);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(ECHO.r + 1.5, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#4a4152', roughness: 1, flatShading: true, side: THREE.BackSide }),
  );
  dome.scale.y = 0.55;
  dome.position.set(ECHO.x, ECHO.y - 0.1, ECHO.z);
  interior.add(dome);
  // le bassin des échos, au centre ; son cristal brille à mesure que la grotte se remplit
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.5, 24, 1, true), stoneMaterial('#a89fb2'));
  basin.position.set(ECHO.x, ECHO.y + 0.25, ECHO.z);
  interior.add(basin);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.15, 24), new THREE.MeshStandardMaterial({ color: '#3d3360', emissive: '#6a52c8', emissiveIntensity: 0.3, roughness: 0.2 }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(ECHO.x, ECHO.y + 0.4, ECHO.z);
  interior.add(pool);
  const heartMat = new THREE.MeshStandardMaterial({ color: '#e6dcff', emissive: '#b49cff', emissiveIntensity: 0.3, flatShading: true, roughness: 0.3 });
  const heart = new THREE.Group();
  for (const [dx, dz, h, tilt] of [[0, 0, 1.6, 0], [0.45, 0.2, 1.0, 0.35], [-0.4, 0.25, 0.9, -0.3], [0.05, -0.45, 1.1, 0.25]] as const) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), heartMat);
    c.scale.set(1, h / 0.64, 1);
    c.position.set(dx, 0.4 + h / 2, dz);
    c.rotation.z = tilt;
    heart.add(c);
  }
  heart.position.set(ECHO.x, ECHO.y, ECHO.z);
  interior.add(heart);
  colliders.addCircle(ECHO.x, ECHO.z, 2.5);

  // les alcôves : un emblème au-dessus de chaque module, trois pierres de taille à côté
  const emblems = new Map<EchoLang, { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; on: boolean; pulseAt: number; baseY: number }>();
  // les pupitres des tailles : trois boutons ronds (petit, moyen, grand), au pied de chaque énigme
  const consoles = new Map<EchoLang, { group: THREE.Group; buttons: THREE.Mesh[]; mats: THREE.MeshStandardMaterial[] }>();
  const buttons: THREE.Mesh[] = [];
  const consoleMat = stoneMaterial('#b9b0c4');
  const dotMat = new THREE.MeshBasicMaterial({ color: '#fffaf0' });
  for (const m of ECHO_MODULES) {
    const mat = new THREE.MeshStandardMaterial({ color: '#6d6675', roughness: 0.4, flatShading: true, emissive: '#000000', side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(emblemGeometry(m.kind), mat);
    // un peu en retrait derrière le module, à hauteur des yeux et au-dessus
    const back = 1.3;
    const baseY = ECHO.y + 2.9;
    mesh.position.set(m.x + Math.cos(m.a) * back, baseY, m.z + Math.sin(m.a) * back);
    interior.add(mesh);
    emblems.set(m.kind, { mesh, mat, on: false, pulseAt: -10, baseY });
    // un tapis de pierre claire sous le module
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.6, 20), stoneMaterial('#857a96'));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(m.x, ECHO.y + 0.01, m.z);
    rug.receiveShadow = true;
    interior.add(rug);
    colliders.addCircle(m.x, m.z, 0.95);
    // le pupitre : un pied de pierre, un plateau penché vers soi, trois boutons de gauche à droite
    const c = echoConsole(m);
    const cg = new THREE.Group();
    cg.position.set(c.x, ECHO.y, c.z);
    cg.rotation.y = m.yaw; // son avant (+z) vers le joueur, sa droite (+x) à la droite du joueur
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.62, 8), consoleMat);
    foot.position.y = 0.31;
    cg.add(foot);
    const plate = new THREE.Group();
    plate.position.y = 0.66;
    plate.rotation.x = 0.55; // penché vers le joueur
    cg.add(plate);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.28), consoleMat);
    plate.add(top);
    const mats: THREE.MeshStandardMaterial[] = [];
    const btns: THREE.Mesh[] = [];
    [0.055, 0.075, 0.095].forEach((r, tier) => {
      const bmat = new THREE.MeshStandardMaterial({ color: '#8f86a0', roughness: 0.4, emissive: '#000000' });
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.045, 18), bmat);
      b.position.set((tier - 1) * 0.2, 0.045, 0);
      b.userData = { echo: m.kind, tier };
      plate.add(b);
      // autant de points que la taille (1, 2, 3)
      for (let d = 0; d <= tier; d++) {
        const dot = new THREE.Mesh(new THREE.CircleGeometry(r * 0.16, 8), dotMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set((tier - 1) * 0.2 + (d - tier / 2) * r * 0.45, 0.069, 0);
        plate.add(dot);
      }
      mats.push(bmat);
      btns.push(b);
      buttons.push(b);
    });
    cg.visible = false;
    interior.add(cg);
    colliders.addCircle(c.x, c.z, 0.25);
    consoles.set(m.kind, { group: cg, buttons: btns, mats });
  }
  let hovered: THREE.Mesh | null = null;
  const chosen = new Map<EchoLang, number>();
  const paintConsole = (kind: EchoLang) => {
    const k = consoles.get(kind)!;
    k.mats.forEach((mat, tier) => {
      const on = chosen.get(kind) === tier;
      const hot = hovered === k.buttons[tier];
      mat.color.set(on ? '#ffd36b' : '#8f86a0');
      mat.emissive.set(hot ? '#6a5520' : on ? '#7a5410' : '#000000');
    });
  };

  // la pierre du retour
  const exitGlow = new THREE.MeshBasicMaterial({ color: '#d9c8ff', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const exitDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.35, 0.25, 20), stoneMaterial('#d9d0e6'));
  exitDisc.position.set(ECHO_EXIT.x, ECHO.y + 0.12, ECHO_EXIT.z);
  interior.add(exitDisc);
  const exitHalo = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5, 20, 1, true), exitGlow);
  exitHalo.position.set(ECHO_EXIT.x, ECHO.y + 2.6, ECHO_EXIT.z);
  interior.add(exitHalo);

  // les cristaux des parois : ils poussent, un par énigme résolue
  // (de bonne taille : on les voit de l'autre bout de la salle)
  const crystalGeo = new THREE.OctahedronGeometry(0.25, 0);
  crystalGeo.scale(1, 1.8, 1);
  const crystals = new THREE.InstancedMesh(crystalGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.3, flatShading: true }), CRYSTALS);
  crystals.count = 0;
  // chaque place de la paroi : où, dans quel axe (depuis le milieu de la salle, comme lancé de là), quelle taille.
  // Chaque langage a ses places sur la paroi d'en face de son alcôve : celle que l'on regarde en
  // résolvant (on se tient côté paroi, face au milieu) ; elle se tapisse peu à peu de sa couleur.
  const M = ECHO_MODULES.length;
  const PER = Math.floor(CRYSTALS / M);
  const slotPos: THREE.Vector3[] = [];
  const slotAxis: THREE.Vector3[] = [];
  const slotMat: THREE.Matrix4[] = [];
  const slotScale: number[] = [];
  const UP = new THREE.Vector3(0, 1, 0);
  const rngs: (() => number)[] = [];
  const hub = new THREE.Vector3(ECHO.x, ECHO.y, ECHO.z);
  for (let i = 0; i < M * PER; i++) {
    const ki = Math.floor(i / PER);
    const rnd = rngs[ki] ??= mulberry32(31 + ki);
    // en face de l'alcôve, surtout bas sur la paroi : c'est ce qu'on en voit en regardant l'énigme
    const a = ECHO_MODULES[ki]!.a + Math.PI + (rnd() - 0.5) * 0.8;
    const h = 0.25 + rnd() ** 2.2 * 3.4;
    // la paroi (la voûte à facettes, un peu en deçà de son rayon), le cristal à peine enfoncé
    const rr = (ECHO.r + 1.5) * Math.cos(Math.PI / 28) * Math.sqrt(Math.max(0.05, 1 - (h / ((ECHO.r + 1.5) * 0.55)) ** 2)) - 0.12;
    const pos = new THREE.Vector3(ECHO.x + Math.cos(a) * rr, ECHO.y + h, ECHO.z + Math.sin(a) * rr);
    // l'axe d'arrivée : vers la paroi en plongeant ; ce qui dépasse pointe vers la salle et vers le haut
    const axis = new THREE.Vector3(pos.x - hub.x, 0, pos.z - hub.z).normalize().multiplyScalar(0.8);
    axis.y = -0.6;
    axis.x += (rnd() - 0.5) * 0.45;
    axis.y += (rnd() - 0.5) * 0.35;
    axis.z += (rnd() - 0.5) * 0.45;
    axis.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, axis).multiply(new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6));
    const sc = 0.7 + rnd() * 0.9;
    slotPos.push(pos);
    slotAxis.push(axis);
    slotScale.push(sc);
    slotMat.push(new THREE.Matrix4().compose(pos, q, new THREE.Vector3(sc, sc, sc)));
  }
  const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CRYSTALS; i++) crystals.setMatrixAt(i, HIDDEN);
  crystals.count = M * PER;
  crystals.frustumCulled = false;
  interior.add(crystals);
  const color = new THREE.Color();
  // la j-ième énigme d'un langage a toujours la même place (un cristal qui arrive ne déplace pas les autres)
  const slotOf = (ki: number, j: number) => ki * PER + (j % PER);
  const shown: Partial<Record<EchoLang, number>> = {};

  // ── le cristal gagné, en vol ──
  const FORM = 0.5;
  const HOVER = 0.35;
  const FLY = 1.6;
  const SETTLE = 0.5;
  const dot = dotTexture();
  interface Flight {
    kind: EchoLang;
    slot: number;
    p0: THREE.Vector3;
    ctrl: THREE.Vector3;
    t0: number;
    mesh: THREE.Mesh;
    glow: THREE.Sprite;
    trail: THREE.Points;
    landed: boolean;
    /** une place à lui (sinon il rejoint un cristal déjà là) */
    fresh: boolean;
  }
  const flights: Flight[] = [];
  const TRAIL = 14;
  const bez = (f: Flight, t: number, out: THREE.Vector3) => {
    const to = slotPos[f.slot]!;
    const u = 1 - t;
    return out.set(0, 0, 0).addScaledVector(f.p0, u * u).addScaledVector(f.ctrl, 2 * u * t).addScaledVector(to, t * t);
  };
  const tmpV = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const spinQ = new THREE.Quaternion();
  const tmpM = new THREE.Matrix4();
  const tmpS = new THREE.Vector3();
  const easeOutBack = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
  const dispose = (f: Flight) => {
    interior.remove(f.mesh, f.trail);
    (f.mesh.material as THREE.Material).dispose();
    f.glow.material.dispose();
    f.trail.geometry.dispose();
    (f.trail.material as THREE.Material).dispose();
  };
  /** la place d'un cristal en vol reste vide jusqu'à ce qu'il arrive */
  const holdFlying = () => {
    for (const f of flights) if (!f.landed && f.fresh) crystals.setMatrixAt(f.slot, HIDDEN);
  };

  let total = 0;
  return {
    outside,
    interior,
    buttons,
    hoverButton(b) {
      const before = hovered;
      hovered = b;
      for (const x of [before, b]) if (x) paintConsole(x.userData.echo as EchoLang);
    },
    setUnlocked(kind, on) {
      consoles.get(kind)!.group.visible = on;
      const e = emblems.get(kind)!;
      e.on = on;
      e.mat.color.set(on ? ECHO_COLORS[kind] : '#6d6675');
      e.mat.emissive.set(on ? ECHO_COLORS[kind] : '#000000');
      e.mat.emissiveIntensity = on ? 0.45 : 0;
    },
    setTier(kind, tier) {
      chosen.set(kind, tier);
      paintConsole(kind);
    },
    setCrystals(counts) {
      // un cristal par énigme résolue, chacun à sa place, de la couleur de son langage
      for (let k = 0; k < M * PER; k++) crystals.setMatrixAt(k, HIDDEN);
      total = 0;
      ECHO_MODULES.forEach((m, ki) => {
        const n = counts[m.kind] ?? 0;
        shown[m.kind] = n;
        total += n;
        color.set(ECHO_COLORS[m.kind]);
        for (let jj = 0; jj < Math.min(n, PER); jj++) {
          const k = slotOf(ki, jj);
          crystals.setMatrixAt(k, slotMat[k]!);
          crystals.setColorAt(k, color);
        }
      });
      holdFlying();
      crystals.instanceMatrix.needsUpdate = true;
      if (crystals.instanceColor) crystals.instanceColor.needsUpdate = true;
      heartMat.emissiveIntensity = 0.3 + Math.min(1.4, total / 60);
    },
    launch(kind, from, time) {
      const ki = ECHO_MODULES.findIndex((m) => m.kind === kind);
      const j = Math.max(0, (shown[kind] ?? 1) - 1);
      // au-delà de ses places, il rejoint un cristal de sa couleur (qui frémit en le recevant)
      const slot = slotOf(ki, j);
      const col = new THREE.Color(ECHO_COLORS[kind]);
      const mesh = new THREE.Mesh(crystalGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.3, roughness: 0.3, flatShading: true }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.setScalar(4.5);
      mesh.add(glow);
      mesh.scale.setScalar(0.001);
      mesh.position.copy(from);
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
      const trail = new THREE.Points(trailGeo, new THREE.PointsMaterial({ map: dot, color: col, size: 0.2, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      trail.visible = false;
      trail.frustumCulled = false;
      interior.add(mesh, trail);
      // il arrive pointe la première, dans l'axe de sa place : la fin de la courbe suit cet axe
      const p0 = from.clone().add(new THREE.Vector3(0, 0.25, 0));
      // une courbe basse, qui reste sous le regard de qui vient de résoudre
      const ctrl = slotPos[slot]!.clone().addScaledVector(slotAxis[slot]!, -6).add(new THREE.Vector3(0, 0.6, 0));
      flights.push({ kind, slot, p0, ctrl, t0: time, mesh, glow, trail, landed: false, fresh: j < PER });
      holdFlying();
      crystals.instanceMatrix.needsUpdate = true;
    },
    flying() {
      return flights.length;
    },
    onPlant: null,
    pulse(kind, time) {
      emblems.get(kind)!.pulseAt = time;
    },
    update(time) {
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i]!;
        const u = time - f.t0;
        if (u < FORM + HOVER) {
          // il se forme au-dessus de l'énigme, tourne sur lui-même
          const g = Math.min(1, Math.max(0, u) / FORM);
          f.mesh.position.copy(f.p0).y += -0.25 * (1 - g) + Math.sin(u * 5) * 0.04;
          f.mesh.quaternion.setFromAxisAngle(UP, u * 7);
          f.mesh.scale.setScalar(Math.max(0.001, easeOutBack(g) * 0.65));
          f.glow.material.opacity = 0.35 + 0.25 * Math.sin(u * 14);
        } else if (u < FORM + HOVER + FLY) {
          // il file vers la paroi en accélérant, pointe en avant, une traînée derrière lui
          const k = (u - FORM - HOVER) / FLY;
          const t = k * k;
          bez(f, t, f.mesh.position);
          const to = slotPos[f.slot]!;
          tmpT.copy(f.ctrl).sub(f.p0).multiplyScalar(2 * (1 - t)).addScaledVector(tmpV.copy(to).sub(f.ctrl), 2 * t);
          tmpQ.setFromUnitVectors(UP, tmpT.normalize());
          f.mesh.quaternion.copy(tmpQ).multiply(spinQ.setFromAxisAngle(UP, u * 12));
          f.mesh.scale.setScalar(0.65 + (slotScale[f.slot]! - 0.65) * k);
          f.glow.material.opacity = 0.6;
          const pos = f.trail.geometry.attributes.position as THREE.BufferAttribute;
          for (let n = 0; n < TRAIL; n++) {
            bez(f, Math.max(0, t - n * 0.018 * (0.4 + k)), tmpV);
            pos.setXYZ(n, tmpV.x, tmpV.y, tmpV.z);
          }
          pos.needsUpdate = true;
          f.trail.visible = true;
          (f.trail.material as THREE.PointsMaterial).opacity = 0.8 * (1 - k * 0.4);
        } else {
          if (!f.landed) {
            // planté : le cristal en vol devient celui de la paroi
            f.landed = true;
            dispose(f);
            crystals.setColorAt(f.slot, color.set(ECHO_COLORS[f.kind]));
            if (crystals.instanceColor) crystals.instanceColor.needsUpdate = true;
            this.onPlant?.(slotPos[f.slot]!.clone(), f.kind);
          }
          // le choc : il s'enfonce un peu, frémit, puis se tient à sa place
          const k = Math.min(1, (u - FORM - HOVER - FLY) / SETTLE);
          const ring = Math.sin(k * Math.PI * 3) * (1 - k);
          const sc = slotScale[f.slot]! * (1 + 0.18 * ring);
          slotMat[f.slot]!.decompose(tmpV, tmpQ, tmpS);
          tmpV.addScaledVector(slotAxis[f.slot]!, 0.12 * Math.sin(k * Math.PI) * (1 - k));
          crystals.setMatrixAt(f.slot, k >= 1 ? slotMat[f.slot]! : tmpM.compose(tmpV, tmpQ, tmpS.setScalar(sc)));
          crystals.instanceMatrix.needsUpdate = true;
          if (k >= 1) flights.splice(i, 1);
        }
      }
      for (const [kind, e] of emblems) {
        const since = time - e.pulseAt;
        const burst = since >= 0 && since < 2 ? 1 - since / 2 : 0;
        e.mesh.rotation.y = time * (e.on ? 0.6 : 0.15);
        e.mesh.position.y = e.baseY + (e.on ? Math.sin(time * 1.3 + kind.length) * 0.08 : 0);
        e.mesh.scale.setScalar(1 + burst * 0.6);
        if (e.on) e.mat.emissiveIntensity = 0.45 + burst * 2;
      }
      exitGlow.opacity = 0.18 + 0.07 * Math.sin(time * 1.4);
      heart.rotation.y = time * 0.1;
      // les lueurs de l'entrée : elles sortent de l'ombre, montent et s'effacent
      const pos = motes.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const u = (time * 0.12 + i / pos.count) % 1;
        const side = Math.sin(i * 12.9898) * 0.8;
        pos.setXYZ(i, ECHO_MOUTH.x + 0.8 - u * 2.2, y0 + 0.6 + u * 2.4 + Math.sin(time + i) * 0.1, ECHO_MOUTH.z + side + Math.sin(time * 0.7 + i) * 0.2);
      }
      pos.needsUpdate = true;
      (motes.material as THREE.PointsMaterial).opacity = 0.75;
    },
  };
}
